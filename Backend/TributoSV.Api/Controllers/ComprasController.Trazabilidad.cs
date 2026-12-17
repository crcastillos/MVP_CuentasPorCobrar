using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed partial class ComprasController
{
    private sealed record FilaFisicaEdicion(long CompraLineaId, long IngresoLineaId, long IngresoId, long ProductoId,
        DateOnly FechaRecepcion, DateTime ConfirmadoEnUtc, decimal Cantidad, decimal Costo,
        string? Lote, string? Serie, string Bodega, string Estante, bool Compensada);

    private sealed record EstadoLineaEdicion(long Id, int Numero, string Destino, string Estado, string? Codigo,
        string? Motivo, decimal CantidadRecibida, bool PuedeEditarDatos);

    private sealed record EvaluacionEdicion(string Revision, bool PuedeEditarDocumento, string? MotivoBloqueoDocumento,
        bool PuedeEditarReferencia, bool PuedeEditarObservacion, EstadoLineaEdicion[] Lineas);

    private sealed record EvidenciaFiscalEdicion(DateOnly PrimeraFechaFisicaVerificable, DateOnly? UltimaEmision,
        DateTime? UltimoRegistroUtc);

    private async Task<List<FilaFisicaEdicion>> FilasFisicasAsync(Compra compra, CancellationToken ct)
    {
        var recepciones = db.LineasIngresoInventario.AsNoTracking().Where(x => x.EmpresaId == compra.EmpresaId);
        var directas = recepciones.Where(x => x.Ingreso.CompraId == compra.Id && x.CompraLineaId != null)
            .Select(x => new { CompraLineaId = x.CompraLineaId!.Value, IngresoLineaId = x.Id });
        var reconocidas = db.Set<AsignacionConciliacion>().AsNoTracking().Where(x =>
            x.Activa && x.Conciliacion.EmpresaId == compra.EmpresaId && x.Conciliacion.CompraId == compra.Id)
            .Select(x => new { x.CompraLineaId, x.IngresoLineaId });
        return await directas.Union(reconocidas).Join(recepciones, v => v.IngresoLineaId, x => x.Id, (v, x) => new { v, x })
            .OrderBy(r => r.x.Id).Select(r => new FilaFisicaEdicion(r.v.CompraLineaId, r.x.Id, r.x.IngresoId, r.x.ProductoId,
                r.x.Ingreso.FechaRecepcion, r.x.Ingreso.ConfirmadoEnUtc, r.x.Cantidad, r.x.CostoUnitario, r.x.Lote, r.x.Serie,
                r.x.Estante.Bodega.Nombre, r.x.Estante.Codigo, r.x.Compensacion != null)).ToListAsync(ct);
    }

    private async Task<EvaluacionEdicion> EvaluarEdicionAsync(Compra compra, List<FilaFisicaEdicion> fisicas, CancellationToken ct)
    {
        var candidatos = (await RecepcionCompra.CandidatosAsync(db, compra.EmpresaId, [compra], ct))[compra.Id];
        var huboConciliacion = await db.Set<ConciliacionIngreso>().AnyAsync(x => x.EmpresaId == compra.EmpresaId &&
            x.CompraId == compra.Id, ct);
        var lineasFisicas = fisicas.ToLookup(x => x.CompraLineaId);
        EvidenciaFiscalEdicion? evidenciaFiscal = null;
        var movimientosPosteriores = new List<(long Producto, DateTime Confirmado, DateOnly Fecha)>();
        if (fisicas.Count > 0)
        {
            var fecha = fisicas.Min(x => x.FechaRecepcion);
            var confirmado = fisicas.Min(x => x.ConfirmadoEnUtc);
            // Los DTE de venta no enlazan posiciones físicas. Una venta o devolución que
            // puede ser posterior impide demostrar que la unidad sigue intacta.
            evidenciaFiscal = await db.Database.SqlQuery<EvidenciaFiscalEdicion>($"""
                SELECT (greatest(cobertura.desde_utc, huella.historial_incompleto_hasta_utc)
                            AT TIME ZONE 'America/El_Salvador')::date + 1 AS primera_fecha_fisica_verificable,
                       greatest(vivos.emision, huella.ultima_emision) AS ultima_emision,
                       greatest(vivos.registro, huella.ultimo_registro_utc) AS ultimo_registro_utc
                  FROM public.cobertura_fiscal_compras cobertura
                  LEFT JOIN public.huellas_fiscales_compras huella ON huella.empresa_id = {compra.EmpresaId}
                 CROSS JOIN (
                    SELECT max(fecha_emision) AS emision, max(created_at) AS registro
                      FROM public.documentos
                     WHERE empresa_id = {compra.EmpresaId}
                       AND (fecha_emision >= {fecha} OR created_at >= {confirmado})
                 ) vivos
                """).SingleOrDefaultAsync(ct);

            var ids = fisicas.Select(x => x.IngresoLineaId).ToArray();
            var productos = fisicas.Select(x => x.ProductoId).Distinct().ToArray();
            var otros = await db.LineasIngresoInventario.AsNoTracking().Where(x => x.EmpresaId == compra.EmpresaId &&
                    productos.Contains(x.ProductoId) && !ids.Contains(x.Id) &&
                    (x.Ingreso.ConfirmadoEnUtc >= confirmado || x.Ingreso.FechaRecepcion > fecha))
                .Select(x => new { x.ProductoId, x.Ingreso.ConfirmadoEnUtc, x.Ingreso.FechaRecepcion }).ToListAsync(ct);
            movimientosPosteriores.AddRange(otros.Select(x => (x.ProductoId, x.ConfirmadoEnUtc, x.FechaRecepcion)));
            var compensados = await db.Set<CompensacionCompra>().AsNoTracking().Where(x => x.EdicionCompra.EmpresaId == compra.EmpresaId &&
                    x.EdicionCompra.CompraId != compra.Id && productos.Contains(x.IngresoLinea.ProductoId) &&
                    x.EdicionCompra.FechaUtc >= confirmado)
                .Select(x => new { x.IngresoLinea.ProductoId, x.EdicionCompra.FechaUtc, x.FechaMovimiento }).ToListAsync(ct);
            movimientosPosteriores.AddRange(compensados.Select(x => (x.ProductoId, x.FechaUtc, x.FechaMovimiento)));
        }

        var evaluadas = compra.Lineas.OrderBy(l => l.Numero).Select(l =>
        {
            var filas = lineasFisicas[l.Id].ToArray();
            var recibida = filas.Where(f => !f.Compensada).Sum(f => f.Cantidad);
            var (codigo, motivo) = candidatos.Count > 0
                ? ("INGRESO_POR_REVISAR", "Hay un ingreso sin conciliar que podría corresponder a esta factura.")
                : filas.Any(x => x.Compensada)
                    ? ("REVERSION_PREVIA", "La línea ya tiene una compensación. Consulta el historial.")
                    : filas.Length > 0 && (l.Destino != LineaCompra.Inventario || recibida > l.Cantidad)
                        ? ("RECEPCION_INCOMPATIBLE", "La recepción existente requiere revisión antes de cambiar esta línea.")
                        : filas.Any(f => evidenciaFiscal?.UltimaEmision >= f.FechaRecepcion ||
                                         evidenciaFiscal?.UltimoRegistroUtc >= f.ConfirmadoEnUtc)
                            ? ("TRAZABILIDAD_FISCAL_INCIERTA", "Hay evidencia de un documento fiscal posterior y no se puede comprobar qué unidades utilizó.")
                        // La fecha física carece de hora. Confirmar el ingreso después del corte
                        // no demuestra que la recepción de ese día haya ocurrido después.
                        : filas.Any(f => evidenciaFiscal is null || f.FechaRecepcion < evidenciaFiscal.PrimeraFechaFisicaVerificable)
                            ? ("COBERTURA_FISCAL_INCOMPLETA", "La recepción es anterior al primer día con cobertura fiscal completa.")
                            : filas.Any(f => movimientosPosteriores.Any(o => o.Producto == f.ProductoId &&
                                (o.Confirmado >= f.ConfirmadoEnUtc || o.Fecha > f.FechaRecepcion)))
                                ? ("MOVIMIENTO_POSTERIOR", "Existe un movimiento posterior del mismo producto. Revisa su trazabilidad.")
                                : ((string?)null, (string?)null);
            var estado = codigo is not null ? "bloqueada" : recibida > 0 ? "requiere_compensacion" : "editable";
            return new EstadoLineaEdicion(l.Id, l.Numero, l.Destino, estado, codigo, motivo, recibida, false);
        }).ToArray();
        var bloqueo = evaluadas.FirstOrDefault(l => l.Estado == "bloqueada")?.Motivo;
        if (candidatos.Count > 0) bloqueo ??= "Hay un ingreso sin conciliar que podría corresponder a esta factura.";
        var manual = compra.Origen == Compra.Manual;
        var puedeEditarDocumento = manual && bloqueo is null;
        if (puedeEditarDocumento)
            evaluadas = evaluadas.Select(l => l with { PuedeEditarDatos = true }).ToArray();
        var huella = HuellaEdicion(new
        {
            compra.Id, compra.RevisionEdicion, lineas = evaluadas.Select(l => new { l.Id, l.Estado, l.Codigo }),
            fisicas = fisicas.Select(f => new { f.CompraLineaId, f.IngresoLineaId, f.Compensada }),
            candidatos = candidatos.Select(c => c.IngresoId).Order(), huboConciliacion,
        });
        return new EvaluacionEdicion(huella, puedeEditarDocumento,
            manual ? bloqueo : "Los datos documentados en el DTE son de solo lectura.",
            puedeEditarDocumento && fisicas.Count == 0 && !huboConciliacion, bloqueo is null, evaluadas);
    }
}
