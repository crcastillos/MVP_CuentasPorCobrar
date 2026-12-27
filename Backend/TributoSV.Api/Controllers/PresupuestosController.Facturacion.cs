using System.Globalization;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.Json.Serialization;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Application.Documents;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Enums;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Api.Controllers;

public sealed record DatosFiscalesVenta(string? CodigoGeneracion, string? NumeroControl, string? SelloRecibido);
public sealed record UnidadFiscalVenta(long LineaId, string Codigo);
public sealed record SeleccionDescargoVenta(long LineaId, long IngresoLineaId,
    [property: JsonNumberHandling(JsonNumberHandling.AllowReadingFromString)] decimal Cantidad);
public sealed record CapturaVentaPresupuesto(Guid Clave, Guid Revision, string Modo, DateOnly FechaEmision,
    TimeOnly? HoraEmision, int CondicionOperacion, DateOnly? Vencimiento, UnidadFiscalVenta[]? Unidades,
    SeleccionDescargoVenta[]? Descargos, DatosFiscalesVenta? DatosFiscales);
public sealed record CompletarFiscalVenta(Guid Clave, int RevisionFiscal, DatosFiscalesVenta? DatosFiscales);

public sealed partial class PresupuestosController
{
    private sealed record OrigenFiscal(long IngresoLineaId, long ProductoId, string Bodega, string Estante,
        string? Lote, string? Serie, DateOnly? Caducidad, string? Unidad, decimal Saldo);

    [HttpGet("{id:long}/facturacion")]
    public async Task<IActionResult> ConsultarFacturacion(long id, CancellationToken ct)
    {
        if (await acceso.ConsultarAsync(ct) is not { Empresa: { } cuenta, CarteraEmpresa: true }) return Forbid();
        var p = await PresupuestoParaFacturar(cuenta.Id, id, ct);
        if (p is null) return NotFound();

        var venta = await VentasDelGrupo(p).SingleOrDefaultAsync(ct);
        var motivo = venta switch
        {
            null => await MotivoFacturacion(p, ct),
            { ContenidoPendiente: not null } => "Esta venta tiene datos fiscales pendientes. Complétalos en DTE registrados.",
            _ => "Esta venta ya tiene datos fiscales registrados.",
        };
        var unidades = await NombresUnidades(p.Lineas, ct);
        var productos = p.Lineas.Where(RequiereDescargo).Select(x => x.ProductoId!.Value).Distinct().ToArray();
        var origenes = motivo is null ? await OrigenesFacturacion(p.EmpresaId, productos, null, ct) : [];
        var bajoPedido = motivo is null
            ? await AtribucionesFacturacion(p, origenes.Select(x => x.IngresoLineaId).ToArray(), ct)
            : new AtribucionesVenta([], []);
        return Ok(new
        {
            presupuestoId = p.Id, p.NumeroVersion, p.Revision, tipoDte = p.Tipo,
            cliente = p.NombreClienteRevisado ?? p.Cliente.Nombre, total = Dinero(p.Subtotal + p.Iva),
            puedeFacturar = motivo is null, motivo, venta = venta is null ? null : ResultadoVenta(venta),
            lineas = p.Lineas.OrderBy(l => l.Posicion).Select(l =>
            {
                var asignada = bajoPedido.Lineas.GetValueOrDefault(l.Id);
                var requiere = RequiereDescargo(l);
                return new
                {
                    lineaId = l.Id, nombre = l.Nombre ?? l.Comentario, l.UnidadCodigo, unidadNombre = unidades.GetValueOrDefault(l.UnidadCodigo ?? ""),
                    cantidad = l.Cantidad is { } c ? Abastecimiento.Exacta(c) : null,
                    cantidadBajoPedido = Abastecimiento.Exacta(asignada), requiereDescargo = requiere,
                    origenes = !requiere ? [] : origenes.Where(x => x.ProductoId == l.ProductoId && x.Unidad == l.UnidadCodigo)
                        .Select(x => new { Origen = x, Atribuida = DisponibleBajoPedido(bajoPedido, l.Id, x) })
                        .Where(x => asignada < l.Cantidad || x.Atribuida > 0m)
                        .Select(x => new
                        {
                            x.Origen.IngresoLineaId, x.Origen.Bodega, x.Origen.Estante, x.Origen.Lote,
                            x.Origen.Serie, x.Origen.Caducidad, x.Origen.Unidad,
                            disponible = Abastecimiento.Exacta(x.Origen.Saldo),
                            disponibleBajoPedido = Abastecimiento.Exacta(x.Atribuida),
                        }).ToArray(),
                };
            }),
        });
    }

    [HttpPost("{id:long}/facturacion")]
    public async Task<IActionResult> RegistrarFacturacion(long id, CapturaVentaPresupuesto captura, CancellationToken ct)
    {
        if (await acceso.ConsultarAsync(ct) is not { Empresa: { } cuenta, CarteraEmpresa: true }) return Forbid();
        var empresa = cuenta.Id;
        var actor = usuario.UserId!;
        var p = await PresupuestoParaFacturar(empresa, id, ct);
        if (p is null) return NotFound();
        if (captura.Clave == Guid.Empty) throw ErrorFacturacion("clave", "Vuelve a abrir la facturación.");

        var huella = HuellaFacturacion(captura);
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"facturacion:empresa:{empresa}", ct);
        await RecepcionCompra.BloquearAsync(db, $"presupuesto-version:{empresa}:{p.GrupoVersion}", ct);
        var anterior = await db.Set<VentaPresupuesto>().Include(v => v.Documento)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.Clave == captura.Clave, ct);
        if (anterior is not null)
        {
            if (anterior.PresupuestoId != id || anterior.Huella != huella || anterior.Documento.UsuarioId != actor)
                throw ConflictoFacturacion("Esta confirmación ya se usó con otros datos.");
            return Ok(ResultadoVenta(anterior));
        }
        p = (await PresupuestoParaFacturar(empresa, id, ct))!;
        if (await VentasDelGrupo(p).AnyAsync(ct))
            throw ConflictoFacturacion("Este presupuesto ya tiene una venta registrada.", "VENTA_EXISTENTE");
        if (p.Revision != captura.Revision)
            throw ConflictoFacturacion("El presupuesto cambió. Revisa la versión actual.");
        if (await MotivoFacturacion(p, ct) is { } motivo) throw ConflictoFacturacion(motivo);

        var pendiente = captura.Modo == "pendiente" && captura.DatosFiscales is null;
        if (!pendiente && (captura.Modo != "completo" || captura.DatosFiscales is null))
            throw ErrorFacturacion("modo", "Elige si ya tienes los tres datos fiscales.");
        var hoy = FechaFacturacion();
        if (captura.FechaEmision == default || captura.FechaEmision > hoy || captura.HoraEmision is null)
            throw ErrorFacturacion("fechaEmision", "Indica la fecha y hora de emisión de la operación.");
        if (captura.CondicionOperacion is not (1 or 2) ||
            (captura.CondicionOperacion == 2 ? captura.Vencimiento is null || captura.Vencimiento < captura.FechaEmision
                : captura.Vencimiento is not null))
            throw ErrorFacturacion("condicionOperacion", "Selecciona contado o indica un vencimiento válido para crédito.");

        var lineas = p.Lineas.Where(l => l.ProductoId != null).ToArray();
        if (lineas.Length == 0 || p.Subtotal + p.Iva >= 100000000000m)
            throw ErrorFacturacion("lineas", "Revisa los renglones y el total del presupuesto.");
        var unidades = await UnidadesFacturacion(lineas, captura.Unidades, ct);
        ValidarImportesFacturacion(p, lineas);
        var descargos = await ValidarDescargos(p, captura.Descargos ?? [], unidades, ct);
        var perfil = await db.Set<Empresa>().AsNoTracking().SingleAsync(x => x.Id == empresa, ct);
        var actividades = await db.ActividadesEconomicas.Where(x => x.Codigo == perfil.Actividad || x.Codigo == p.Cliente.Actividad)
            .ToDictionaryAsync(x => x.Codigo, x => x.Nombre, ct);
        var observaciones = ObservacionesFacturacion(p);
        var fiscal = ContenidoFiscalVenta.Crear(p, perfil, actividades.GetValueOrDefault(perfil.Actividad ?? ""),
            actividades.GetValueOrDefault(p.Cliente.Actividad ?? ""), captura.FechaEmision, captura.HoraEmision.Value,
            captura.CondicionOperacion, unidades.ToDictionary(x => x.Key, x => int.Parse(x.Value, CultureInfo.InvariantCulture)), observaciones);
        if (!pendiente) await IdentificadoresFacturacion(fiscal, p.Tipo, empresa, captura.DatosFiscales!, ct);
        var instancia = ValidarContenidoFiscal(fiscal, p.Tipo, pendiente);
        var texto = instancia.GetRawText();
        var documento = DteNormalizer.Normalizar(instancia, actor, pendiente ? null : texto, pendiente ? null : HuellaTextoFacturacion(texto));
        if (pendiente)
        {
            var receptor = documento.Receptor.Nit ?? documento.Receptor.NumDocumento;
            if (await db.Documentos.AnyAsync(d => d.EmpresaId == empresa && d.VentaPresupuesto == null
                && d.TipoDte == documento.TipoDte && d.Ambiente == documento.Ambiente
                && d.TotalPagar == documento.TotalPagar && d.Emisor.Nit == documento.Emisor.Nit
                && d.FechaEmision == documento.FechaEmision && (receptor == null ||
                    d.Receptor.Nit == receptor || d.Receptor.NumDocumento == receptor), ct))
                throw ConflictoFacturacion("Puede existir un DTE importado para esta venta. Revisa DTE registrados antes de continuar.", "POSIBLE_DTE_EXISTENTE");
        }
        documento.EmpresaId = empresa;
        documento.Estado = pendiente ? EstadoDocumento.PendienteFiscal : EstadoDocumento.Validado;
        documento.SelloRecibido = pendiente ? null : captura.DatosFiscales!.SelloRecibido!.Trim();
        documento.CondicionPago = new DocumentoCondicionPago
        {
            Condicion = (CondicionPago)captura.CondicionOperacion, FechaVencimiento = captura.Vencimiento,
            CreatedAt = documento.CreatedAt, UpdatedAt = documento.CreatedAt,
        };
        await AsociarPartesFacturacion(documento, ct);
        var venta = new VentaPresupuesto
        {
            EmpresaId = empresa, PresupuestoId = id, GrupoVersion = p.GrupoVersion, Clave = captura.Clave,
            FechaDescargo = hoy, Huella = huella, Documento = documento, ContenidoPendiente = pendiente ? texto : null,
            ClaveFiscal = pendiente ? null : captura.Clave, HuellaFiscal = pendiente ? null : huella,
            RegistradoFiscalPor = pendiente ? null : actor, RegistradoFiscalEnUtc = pendiente ? null : documento.CreatedAt,
            SeguimientoDespacho = true,
            Descargos = descargos,
        };
        db.Add(venta);
        await GuardarFacturacion(ct);
        await tx.CommitAsync(ct);
        return Created($"/api/dte/{documento.Id}", ResultadoVenta(venta));
    }

    [HttpPut("/api/dte/{id:long}/datos-fiscales")]
    public async Task<IActionResult> CompletarFacturacion(long id, CompletarFiscalVenta captura, CancellationToken ct)
    {
        if (await acceso.ConsultarAsync(ct) is not { Empresa: { } cuenta, CarteraEmpresa: true }) return Forbid();
        if (captura.Clave == Guid.Empty || captura.DatosFiscales is null)
            throw ErrorFacturacion("datosFiscales", "Ingresa los tres datos fiscales.");
        var empresa = cuenta.Id;
        var huella = HuellaFacturacion(captura);
        await using var tx = await db.IniciarTransaccionAsync(ct);
        await RecepcionCompra.BloquearAsync(db, $"facturacion:empresa:{empresa}", ct);
        var venta = await db.Set<VentaPresupuesto>().Include(x => x.Documento)
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.DocumentoId == id, ct);
        if (venta is null) return NotFound();
        if (venta.ContenidoPendiente is null)
        {
            if (venta.ClaveFiscal == captura.Clave && venta.HuellaFiscal == huella && venta.RegistradoFiscalPor == usuario.UserId)
                return Ok(ResultadoVenta(venta));
            throw ConflictoFacturacion("Los datos fiscales de esta venta ya se registraron.", "DATOS_FISCALES_REGISTRADOS");
        }
        if (captura.RevisionFiscal != 0) throw ConflictoFacturacion("La ficha cambió. Actualiza el detalle.");
        var documento = venta.Documento;
        var fiscal = JsonNode.Parse(venta.ContenidoPendiente)!.AsObject();
        await IdentificadoresFacturacion(fiscal, documento.TipoDte, empresa, captura.DatosFiscales, ct);
        var instancia = ValidarContenidoFiscal(fiscal, documento.TipoDte, false);
        documento.CodigoGeneracion = instancia.GetProperty("identificacion").GetProperty("codigoGeneracion").GetString();
        documento.NumeroControl = instancia.GetProperty("identificacion").GetProperty("numeroControl").GetString();
        documento.SelloRecibido = captura.DatosFiscales.SelloRecibido!.Trim();
        documento.JsonOriginal = instancia.GetRawText();
        documento.HashSha256 = HuellaTextoFacturacion(documento.JsonOriginal);
        documento.Estado = EstadoDocumento.Validado;
        documento.UpdatedAt = DateTime.UtcNow;
        venta.ContenidoPendiente = null;
        venta.ClaveFiscal = captura.Clave;
        venta.HuellaFiscal = huella;
        venta.RegistradoFiscalPor = usuario.UserId;
        venta.RegistradoFiscalEnUtc = documento.UpdatedAt;
        await GuardarFacturacion(ct);
        await tx.CommitAsync(ct);
        return Ok(ResultadoVenta(venta));
    }

    private static object ResultadoVenta(VentaPresupuesto venta) => new
    {
        documentoId = venta.DocumentoId, estadoFiscal = venta.ContenidoPendiente is null ? "registrado" : "pendiente",
        revisionFiscal = venta.ContenidoPendiente is null ? 1 : 0, puedeExportar = venta.ContenidoPendiente is null,
    };

    private IQueryable<VentaPresupuesto> VentasDelGrupo(Presupuesto p) => db.Set<VentaPresupuesto>().AsNoTracking()
        .Where(v => v.EmpresaId == p.EmpresaId && v.GrupoVersion == p.GrupoVersion);

    private Task<Presupuesto?> PresupuestoParaFacturar(long empresa, long id, CancellationToken ct) =>
        db.Presupuestos.AsNoTracking().Include(p => p.Cliente).Include(p => p.Lineas)
            .SingleOrDefaultAsync(p => p.EmpresaId == empresa && p.Id == id && p.Cliente.EmpresaId == empresa, ct);

    private async Task<string?> MotivoFacturacion(Presupuesto p, CancellationToken ct)
    {
        if (p.Estado != Presupuesto.Aprobado || (await UltimaAprobada(p, ct))?.Id != p.Id)
            return "Selecciona la última versión aprobada.";
        var lineas = p.Lineas.Where(l => l.ProductoId != null).ToArray();
        var ids = lineas.Select(l => l.ProductoId!.Value).Distinct().ToArray();
        var codigos = lineas.Select(l => l.UnidadCodigo).OfType<string>().Distinct().ToArray();
        var unidadPorVerificar = await db.Productos.AnyAsync(x => x.EmpresaId == p.EmpresaId && ids.Contains(x.Id) && x.UnidadCodigo == null, ct);
        var unidadesActivas = await db.UnidadesMedida.CountAsync(u => u.Activo && codigos.Contains(u.Codigo), ct) == codigos.Length;
        var anticipoOtraVersion = await db.Set<AnticipoPresupuesto>().AnyAsync(a => a.EmpresaId == p.EmpresaId &&
            a.GrupoVersion == p.GrupoVersion && a.PresupuestoId != p.Id, ct);
        return MotivoDatosFacturacion(p, lineas, unidadPorVerificar, unidadesActivas, anticipoOtraVersion);
    }

    private static string? MotivoDatosFacturacion(Presupuesto p, LineaPresupuesto[] lineas, bool unidadPorVerificar,
        bool unidadesActivas, bool anticipoOtraVersion)
    {
        if (Vencido(p.ValidoHasta)) return "El presupuesto venció. Revisa su vigencia.";
        if (unidadPorVerificar || lineas.Any(l => !ProductosController.CodigoFiscalUnidad(l.UnidadCodigo)))
            return "Hay unidades históricas por verificar. Revisa los renglones del presupuesto.";
        if (!unidadesActivas)
            return "Hay una unidad de medida inactiva. Revisa el presupuesto antes de facturar.";
        if (anticipoOtraVersion)
            return "El anticipo corresponde a otra versión. Revisa la conciliación antes de facturar.";
        return null;
    }

    private static bool RequiereDescargo(LineaPresupuesto l) => l.ProductoId is not null && l.TipoItemCodigo == "1";

    private static DateOnly FechaFacturacion() => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow,
        TimeZoneInfo.FindSystemTimeZoneById("America/El_Salvador")));

    private static ValidationException ErrorFacturacion(string campo, string mensaje) => new([new ValidationFailure(campo, mensaje)]);

    private static ConflictException ConflictoFacturacion(string mensaje, string codigo = "FACTURACION_CAMBIO") => new(mensaje, codigo);

    private static string HuellaFacturacion<T>(T captura) => HuellaTextoFacturacion(JsonSerializer.Serialize(captura));

    private static string HuellaTextoFacturacion(string texto) =>
        Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(texto)));

    private async Task GuardarFacturacion(CancellationToken ct)
    {
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException e) when (e.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        { throw ConflictoFacturacion("Ya existe un registro con estos datos. Revisa la venta y los identificadores."); }
    }
}
