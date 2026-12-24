using System.Security.Cryptography;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Api.Proveedores;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Proveedores;

namespace TributoSV.Api.Controllers;

public sealed record DestinoLineaCompra(int Numero, string? Destino);
public sealed record ConfirmarCompraRequest(string Comprobante, bool ConfirmarReceptor, DestinoLineaCompra[]? Lineas,
    string? EvidenciaDistincion = null);

[ApiController]
[Route("api/compras")]
[Authorize(Policy = RequisitoAccesoCuenta.Compras)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed partial class ComprasController(AppDbContext db, AccesoCuenta acceso, ICurrentUserService usuario,
    ProveedoresService proveedores, IDataProtectionProvider proteccion) : ControllerBase
{
    private const int MaxConfirmacion = 4 * LectorCompraJson.MaxBytes + 65536;
    private const string ReceptorAjeno = "Este documento no corresponde a la empresa seleccionada. Revisa el archivo.";
    private const string RevisionVencida = "La revisión venció. Vuelve a cargar el archivo.";
    private readonly ITimeLimitedDataProtector comprobantes =
        proteccion.CreateProtector("TributoSV.Compras.Confirmacion.v3").ToTimeLimitedDataProtector();

    private sealed record Revision(long EmpresaId, string UsuarioId, string Tipo, int Version, DatosDteCompra Datos,
        string? TipoReceptor, string? NumeroReceptor, string? NrcReceptor, bool RequiereConfirmarReceptor,
        string Emisor, string Nrc, long ProveedorId, ItemDteCompra[] Lineas);

    [HttpPost("previsualizar")]
    [Consumes("application/json")]
    [RequestSizeLimit(LectorCompraJson.MaxBytes)]
    public async Task<IActionResult> Previsualizar(CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        CompraLeida dte;
        try { dte = await LectorCompraJson.LeerAsync(Request.Body, ct); }
        catch (ValidationException ex) when (ex.Errors.Any(e => e.ErrorMessage == "El archivo no contiene JSON UTF-8 válido."))
        { throw Error("archivo", "No pudimos leer el archivo. Selecciona el JSON original."); }

        ValidarImporte(dte.Datos.Total, "total");
        var confirmar = AltaProveedorDesdeJson.ConfirmacionRequerida(empresa, dte.Tipo, dte.TipoReceptor,
            dte.NumeroReceptor, dte.NrcReceptor, ReceptorAjeno);
        var proveedor = await proveedores.ResolverDesdeDteAsync(empresa.Id, dte.IdentificadorEmisor, dte.NrcEmisor, ct);
        if (dte.Lineas.Select(x => x.Numero).Distinct().Count() != dte.Lineas.Length)
            throw Error("archivo", "El documento repite un número de línea. Revisa el archivo.");
        string? comprobante = null;
        if (proveedor is not null)
        {
            var revision = new Revision(empresa.Id, usuario.UserId!, dte.Tipo, dte.Version, dte.Datos,
                dte.TipoReceptor, dte.NumeroReceptor, dte.NrcReceptor, confirmar,
                dte.IdentificadorEmisor, dte.NrcEmisor, proveedor.Id, dte.Lineas);
            comprobante = comprobantes.Protect(JsonSerializer.Serialize(revision), TimeSpan.FromMinutes(15));
        }

        return Ok(new { comprobante, empresa = empresa.RazonSocial, proveedor = proveedor?.Nombre,
            requiereConfirmarReceptor = confirmar, dte.Tipo, dte.Version, datos = DatosConTotalExacto(dte.Datos),
            lineas = dte.Lineas.Select(l => new { l.Numero, l.Descripcion, l.Cantidad, l.Unidad, l.Importe,
                importeExacto = DecimalExacto(l.Importe) }).ToArray() });
    }

    [HttpPost("confirmar")]
    [RequestSizeLimit(MaxConfirmacion)]
    public async Task<IActionResult> Confirmar(ConfirmarCompraRequest request, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var revision = LeerRevision(request.Comprobante);
        if (revision.EmpresaId != empresa.Id || revision.UsuarioId != usuario.UserId)
            throw Error("comprobante", "Esta revisión pertenece a otra sesión. Vuelve a cargar el archivo.");

        var confirmar = AltaProveedorDesdeJson.ConfirmacionRequerida(empresa, revision.Tipo, revision.TipoReceptor,
            revision.NumeroReceptor, revision.NrcReceptor, ReceptorAjeno);
        if (confirmar != revision.RequiereConfirmarReceptor)
            throw Error("comprobante", "La revisión cambió. Vuelve a cargar el archivo.");
        if (confirmar && !request.ConfirmarReceptor)
            throw Error("receptor", $"El documento no identifica a la empresa receptora. Confirma que corresponde a {empresa.RazonSocial}.");

        var proveedor = await proveedores.ResolverDesdeDteAsync(empresa.Id, revision.Emisor, revision.Nrc, ct);
        if (proveedor?.Id != revision.ProveedorId)
            throw Error("comprobante", "La ficha del proveedor cambió. Vuelve a cargar el archivo.");

        var elecciones = request.Lineas;
        if (elecciones is null || elecciones.Length != revision.Lineas.Length
            || elecciones.Any(x => x is null || x.Destino is not (LineaCompra.Inventario or LineaCompra.Gasto))
            || elecciones.Select(x => x.Numero).Distinct().Count() != elecciones.Length)
            throw Error("lineas", "Selecciona el destino de cada línea de la compra.");
        var destinos = elecciones.ToDictionary(x => x.Numero, x => x.Destino!);
        if (revision.Lineas.Any(x => !destinos.ContainsKey(x.Numero)))
            throw Error("lineas", "Las líneas no coinciden con el documento revisado. Vuelve a cargar el archivo.");

        var datos = revision.Datos;
        var compra = new Compra
        {
            EmpresaId = empresa.Id, ProveedorId = proveedor.Id, CodigoGeneracion = datos.CodigoGeneracion,
            Tipo = revision.Tipo, Version = revision.Version, Ambiente = datos.Ambiente,
            NumeroControl = datos.NumeroControl, FechaEmision = datos.FechaEmision, Moneda = datos.Moneda,
            Total = datos.Total, IdentificadorEmisor = revision.Emisor, NrcEmisor = revision.Nrc,
            ConfirmadoPor = revision.UsuarioId, ReceptorConfirmadoExpresamente = confirmar,
            Lineas = revision.Lineas.Select(x => new LineaCompra
            {
                Numero = x.Numero, Descripcion = x.Descripcion, Cantidad = x.Cantidad, Destino = destinos[x.Numero],
                Unidad = x.Unidad, Importe = x.Importe,
            }).ToList(),
        };
        compra.EvidenciaDistincion = TextoCompra(request.EvidenciaDistincion, "evidenciaDistincion", 500);
        return await GuardarCompraAsync(compra, ct, datos.CondicionDocumentada);
    }

    private Revision LeerRevision(string comprobante)
    {
        if (string.IsNullOrEmpty(comprobante) || comprobante.Length > MaxConfirmacion) throw Error("comprobante", RevisionVencida);
        try
        {
            return JsonSerializer.Deserialize<Revision>(comprobantes.Unprotect(comprobante))
                ?? throw Error("comprobante", RevisionVencida);
        }
        catch (Exception ex) when (ex is CryptographicException or JsonException or FormatException)
        { throw Error("comprobante", RevisionVencida); }
    }

    private async Task<Empresa> EmpresaAsync(CancellationToken ct)
    {
        var empresa = (await acceso.ConsultarAsync(ct))?.Empresa?.Id ?? throw new UnauthorizedAccessException();
        return await db.Empresas.AsNoTracking().SingleAsync(x => x.Id == empresa, ct);
    }

    private static ValidationException Error(string campo, string mensaje) => new([new ValidationFailure(campo, mensaje)]);
}
