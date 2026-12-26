using System.Data;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed partial class ComprasController
{
    [JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
    public sealed record RevisarSituacionFinanciera(Guid Clave, int Revision, int RevisionCompra,
        string? Estado, DateOnly? Vencimiento, string? Motivo, string? Evidencia, string? CondicionDocumentada);

    private sealed record FilaCxP(long CompraId, string Proveedor, string NumeroDocumento, DateOnly FechaEmision,
        string Moneda, string TotalDocumentado, string? SaldoConfirmado, string? CondicionDocumentada,
        string Estado, DateOnly? Vencimiento, int Revision, int RevisionCompra, bool PuedeRevisar,
        string PagadoRegistrado, bool PuedeRegistrarPago, bool PuedeGestionarPagos);

    private async Task<bool> PuedeVerCxP(CancellationToken ct) =>
        await acceso.ConsultarAsync(ct) is { CarteraEmpresa: true, SoloRevisionPresupuestos: false, Empresa: not null };

    private static string EstadoInicialCxP(Compra compra) => compra.Ambiente == "00" ? CuentaPorPagar.ExcluidaPruebas
        : compra.Total == 0 ? CuentaPorPagar.SinImporte : CuentaPorPagar.PagoPorComprobar;

    private Task<long?> CondicionCatalogoCxP(string? codigo, CancellationToken ct) =>
        db.CondicionesOperacion.AsNoTracking().Where(c => c.Codigo == codigo).Select(c => (long?)c.Id).SingleOrDefaultAsync(ct);

    private static string ImporteCxP(decimal monto) => monto.ToString("0.00", CultureInfo.InvariantCulture);

    private IQueryable<AplicacionPagoProveedor> AplicacionesVigentes(long empresa) =>
        db.Set<AplicacionPagoProveedor>().Where(a => a.EmpresaId == empresa && a.Pago.AnuladoEnUtc == null);

    private Task<decimal> PagadoCxP(Compra compra, CancellationToken ct) =>
        AplicacionesVigentes(compra.EmpresaId).Where(a => a.CompraId == compra.Id).SumAsync(a => a.Importe, ct);

    private static FilaCxP FichaCxP(Compra compra, decimal pagado = 0)
    {
        var ficha = compra.CuentaPorPagar;
        var estado = ficha?.Estado ?? (EstadoInicialCxP(compra) == CuentaPorPagar.PagoPorComprobar
            ? CuentaPorPagar.PorConciliar : EstadoInicialCxP(compra));
        var puedeRevisar = estado is CuentaPorPagar.PorConciliar or CuentaPorPagar.PagoPorComprobar or CuentaPorPagar.PendienteConfirmado;
        var saldo = estado == CuentaPorPagar.PendienteConfirmado ? compra.Total - pagado : (decimal?)null;
        if (puedeRevisar && pagado >= compra.Total)
        {
            saldo = 0;
            estado = "pagada";
        }
        else if (saldo.HasValue && pagado > 0) estado = "pago_parcial";
        return new(compra.Id, compra.Proveedor.Nombre, compra.NumeroControl, compra.FechaEmision,
            compra.Moneda, ImporteCxP(compra.Total),
            saldo is decimal conocido ? ImporteCxP(conocido) : null,
            ficha?.CondicionDocumentada, estado, ficha?.Vencimiento, ficha?.Revision ?? 0, compra.RevisionEdicion, puedeRevisar,
            ImporteCxP(pagado), puedeRevisar && pagado < compra.Total, puedeRevisar);
    }

    [HttpGet("~/api/cuentas-por-pagar")]
    public async Task<IActionResult> ListarCxP(string? buscar, string? estado, string? moneda,
        string? vencimientoDesde, string? vencimientoHasta, CancellationToken ct,
        int pagina = 1, int tamano = 20)
    {
        if (!await PuedeVerCxP(ct)) return Forbid();
        var desde = LeerFiltroVencimiento(vencimientoDesde, nameof(vencimientoDesde));
        var hasta = LeerFiltroVencimiento(vencimientoHasta, nameof(vencimientoHasta));
        if (desde > hasta)
            throw Error(nameof(vencimientoDesde), "La fecha inicial debe ser anterior o igual a la fecha final.");
        var empresa = (await EmpresaAsync(ct)).Id;
        var consulta = db.Compras.AsNoTracking().Where(c => c.EmpresaId == empresa);
        if (!string.IsNullOrWhiteSpace(buscar))
        {
            var texto = buscar.Trim().ToUpperInvariant();
            consulta = consulta.Where(c => c.NumeroControl.ToUpper().Contains(texto) || c.Proveedor.Nombre.ToUpper().Contains(texto));
        }
        if (!string.IsNullOrWhiteSpace(moneda))
        {
            var codigo = moneda.Trim().ToUpperInvariant();
            if (codigo.Length != 3 || codigo.Any(c => !char.IsAsciiLetterUpper(c)))
                throw Error("moneda", "Ingresa un código de moneda de tres letras.");
            consulta = consulta.Where(c => c.Moneda == codigo);
        }
        if (estado is not (null or "" or CuentaPorPagar.PorConciliar or CuentaPorPagar.SinImporte or CuentaPorPagar.ExcluidaPruebas
            or CuentaPorPagar.PagoPorComprobar or CuentaPorPagar.PendienteConfirmado or "pago_parcial" or "pagada"))
            throw Error("estado", "Selecciona una situación financiera disponible.");
        if (desde is { } inicio)
            consulta = consulta.Where(c => c.CuentaPorPagar != null && c.CuentaPorPagar.Vencimiento >= inicio);
        if (hasta is { } fin)
            consulta = consulta.Where(c => c.CuentaPorPagar != null && c.CuentaPorPagar.Vencimiento <= fin);
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        tamano = tamano is 10 or 20 or 50 ? tamano : 20;
        var aplicaciones = AplicacionesVigentes(empresa);
        var filas = from c in consulta.Include(c => c.Proveedor).Include(c => c.CuentaPorPagar)
                    let pagado = aplicaciones.Where(a => a.CompraId == c.Id).Sum(a => a.Importe)
                    let baseEstado = c.CuentaPorPagar == null ? CuentaPorPagar.PorConciliar : c.CuentaPorPagar.Estado
                    let situacion = c.Ambiente == "00" ? CuentaPorPagar.ExcluidaPruebas : c.Total == 0 ? CuentaPorPagar.SinImporte
                        : pagado >= c.Total ? "pagada" : baseEstado == CuentaPorPagar.PendienteConfirmado && pagado > 0 ? "pago_parcial" : baseEstado
                    where estado == null || estado == "" ? situacion != CuentaPorPagar.ExcluidaPruebas : situacion == estado
                    select new { Compra = c, Pagado = pagado };
        var total = await filas.CountAsync(ct);
        pagina = Math.Clamp(pagina, 1, Math.Max(1, (int)Math.Ceiling(total / (double)tamano)));
        var compras = await filas.OrderByDescending(c => c.Compra.FechaEmision).ThenByDescending(c => c.Compra.Id)
            .Skip((pagina - 1) * tamano).Take(tamano).ToListAsync(ct);
        return Ok(new { items = compras.Select(c => FichaCxP(c.Compra, c.Pagado)), total, pagina, tamano });
    }

    private static DateOnly? LeerFiltroVencimiento(string? valor, string campo)
    {
        if (string.IsNullOrEmpty(valor)) return null;
        if (DateOnly.TryParseExact(valor, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var fecha))
            return fecha;
        throw Error(campo, "Ingresa una fecha válida en formato AAAA-MM-DD.");
    }

    [HttpGet("~/api/cuentas-por-pagar/{compraId:long}")]
    public async Task<IActionResult> ConsultarCxP(long compraId, CancellationToken ct)
    {
        if (!await PuedeVerCxP(ct)) return Forbid();
        await using var tx = await db.IniciarTransaccionAsync(ct, IsolationLevel.RepeatableRead);
        var compra = await CompraCxP((await EmpresaAsync(ct)).Id, compraId).AsNoTracking().SingleOrDefaultAsync(ct);
        return compra is null ? NotFound() : Ok(await DetalleCxP(compra, ct));
    }

    [HttpPut("{id:long}/situacion-financiera")]
    public async Task<IActionResult> ActualizarCxP(long id, RevisarSituacionFinanciera request, CancellationToken ct)
    {
        if (!await PuedeVerCxP(ct)) return Forbid();
        if (request.Clave == Guid.Empty || request.Revision < 0 || request.RevisionCompra < 0)
            throw Error("revision", "Vuelve a consultar la situación financiera.");
        if (request.Estado is not (CuentaPorPagar.PagoPorComprobar or CuentaPorPagar.PendienteConfirmado))
            throw Error("estado", "Selecciona Pago por comprobar o Pendiente confirmado.");
        var motivo = TextoCompra(request.Motivo, "motivo", 150) ?? throw Error("motivo", "Explica el motivo de la revisión.");
        var evidencia = TextoCompra(request.Evidencia, "evidencia", 150);
        if (request.Estado == CuentaPorPagar.PendienteConfirmado && evidencia is null)
            throw Error("evidencia", "Indica el respaldo del saldo pendiente.");

        var empresa = (await EmpresaAsync(ct)).Id;
        var actor = usuario.UserId!;
        var huella = HuellaEdicion(new { request.Revision, request.RevisionCompra, request.Estado, request.Vencimiento,
            request.CondicionDocumentada, motivo, evidencia });
        await using var tx = await db.IniciarTransaccionAsync(ct);
        var baseCompra = await db.Compras.AsNoTracking().SingleOrDefaultAsync(c => c.EmpresaId == empresa && c.Id == id, ct);
        if (baseCompra is null) return NotFound();
        await RecepcionCompra.BloquearProveedorAsync(db, empresa, baseCompra.ProveedorId, ct);
        var compra = await CompraCxP(empresa, id).SingleAsync(ct);
        var registrada = await db.Set<RevisionCuentaPorPagar>().AsNoTracking()
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.CompraId == id && x.Clave == request.Clave, ct);
        if (registrada is not null)
            return registrada.ActorId == actor && registrada.Huella == huella ? Ok(await DetalleCxP(compra, ct))
                : Conflict(new { codigo = "CXP_CLAVE_REUTILIZADA", detail = "Esta revisión se usó con otros datos." });

        var pagado = await PagadoCxP(compra, ct);
        var antes = FichaCxP(compra, pagado);
        if (!antes.PuedeRevisar)
            return Conflict(new { codigo = "CXP_NO_APLICA", detail = "Esta compra no tiene una obligación operativa para revisar." });
        if (antes.Revision != request.Revision || antes.RevisionCompra != request.RevisionCompra)
            return Conflict(new { codigo = "CXP_REVISION_CAMBIO", detail = "La compra cambió. Consulta la situación actual antes de guardar." });

        var condicion = request.CondicionDocumentada ?? antes.CondicionDocumentada;
        if (request.CondicionDocumentada is not null && request.CondicionDocumentada != antes.CondicionDocumentada
            && (compra.Origen == Compra.Json && antes.CondicionDocumentada is not null
                || request.CondicionDocumentada is not ("1" or "2" or "3")))
            throw Error("condicionDocumentada", "Conserva la condición del documento o selecciona una condición disponible.");
        if (request.Vencimiento < compra.FechaEmision)
            throw Error("vencimiento", "El vencimiento no puede ser anterior a la emisión.");
        if (condicion == "2" && request.Estado == CuentaPorPagar.PendienteConfirmado && request.Vencimiento is null)
            throw Error("vencimiento", "Indica el vencimiento documentado del crédito.");

        compra.CuentaPorPagar ??= new CuentaPorPagar { EmpresaId = empresa, CompraId = id, Compra = compra,
            Estado = CuentaPorPagar.PagoPorComprobar };
        var ficha = compra.CuentaPorPagar;
        ficha.CondicionDocumentada = condicion;
        ficha.CondicionOperacionId = await CondicionCatalogoCxP(condicion, ct);
        ficha.Estado = request.Estado;
        ficha.Vencimiento = request.Vencimiento;
        ficha.Revision++;
        AuditarCxP(compra, antes, request.Clave, huella, actor, motivo, evidencia, pagado);
        await db.SaveChangesAsync(ct);
        var resultado = await DetalleCxP(compra, ct);
        await tx.CommitAsync(ct);
        return Ok(resultado);
    }

    private IQueryable<Compra> CompraCxP(long empresa, long id) => db.Compras
        .Where(c => c.EmpresaId == empresa && c.Id == id).Include(c => c.Proveedor).Include(c => c.CuentaPorPagar);

    private void AuditarCxP(Compra compra, FilaCxP antes, Guid clave, string huella, string actor, string motivo, string? evidencia, decimal pagado = 0) =>
        db.Add(new RevisionCuentaPorPagar { EmpresaId = compra.EmpresaId, CompraId = compra.Id, Clave = clave, Huella = huella,
            ActorId = actor, FechaUtc = DateTime.UtcNow, Motivo = motivo, Evidencia = evidencia,
            Antes = JsonSerializer.Serialize(antes, JsonSerializerOptions.Web),
            Despues = JsonSerializer.Serialize(FichaCxP(compra, pagado), JsonSerializerOptions.Web) });

    private async Task<object> DetalleCxP(Compra compra, CancellationToken ct)
    {
        var fila = FichaCxP(compra, await PagadoCxP(compra, ct));
        var revisiones = await (from r in db.Set<RevisionCuentaPorPagar>().AsNoTracking()
            join u in db.Users on r.ActorId equals u.Id
            where r.EmpresaId == compra.EmpresaId && r.CompraId == compra.Id
            orderby r.Id descending
            select new { r.Id, r.FechaUtc, r.Motivo, r.Evidencia, r.Antes, r.Despues, autor = u.NombreCompleto ?? u.Email })
            .ToListAsync(ct);
        return new { fila.CompraId, fila.Proveedor, fila.NumeroDocumento, fila.FechaEmision, fila.Moneda,
            fila.TotalDocumentado, fila.SaldoConfirmado, fila.CondicionDocumentada, fila.Estado, fila.Vencimiento,
            fila.Revision, fila.RevisionCompra, fila.PuedeRevisar,
            fila.PagadoRegistrado, fila.PuedeRegistrarPago, fila.PuedeGestionarPagos,
            historial = revisiones.Select(r => new { r.Id, r.FechaUtc, r.Motivo, r.Evidencia, r.autor,
                antes = JsonSerializer.Deserialize<JsonElement>(r.Antes), despues = JsonSerializer.Deserialize<JsonElement>(r.Despues) }) };
    }
}
