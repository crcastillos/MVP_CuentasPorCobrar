using System.Security.Cryptography;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using TributoSV.Api.Proveedores;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Domain.Entities;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Persistence.Configurations;
using TributoSV.Infrastructure.Proveedores;

namespace TributoSV.Api.Controllers;

public sealed record ConfirmarCompraRequest(string Comprobante, bool ConfirmarReceptor);

[ApiController]
[Route("api/compras")]
[Authorize(Policy = RequisitoAccesoCuenta.Compras)]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class ComprasController(AppDbContext db, AccesoCuenta acceso, ICurrentUserService usuario,
    ProveedoresService proveedores, IDataProtectionProvider proteccion) : ControllerBase
{
    private const string ReceptorAjeno = "Este documento no corresponde a la empresa seleccionada. Revisa el archivo.";
    private const string RevisionVencida = "La revisión venció. Vuelve a cargar el archivo.";
    private readonly ITimeLimitedDataProtector comprobantes =
        proteccion.CreateProtector("TributoSV.Compras.Confirmacion.v1").ToTimeLimitedDataProtector();

    private sealed record Revision(long EmpresaId, string UsuarioId, string Tipo, int Version, DatosDteCompra Datos,
        string? TipoReceptor, string? NumeroReceptor, string? NrcReceptor, bool RequiereConfirmarReceptor,
        string Emisor, string Nrc, long ProveedorId);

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

        var confirmar = AltaProveedorDesdeJson.ConfirmacionRequerida(empresa, dte.Tipo, dte.TipoReceptor,
            dte.NumeroReceptor, dte.NrcReceptor, ReceptorAjeno);
        var proveedor = await proveedores.ResolverDesdeDteAsync(empresa.Id, dte.IdentificadorEmisor, dte.NrcEmisor, ct);
        string? comprobante = null;
        if (proveedor is not null)
        {
            var revision = new Revision(empresa.Id, usuario.UserId!, dte.Tipo, dte.Version, dte.Datos,
                dte.TipoReceptor, dte.NumeroReceptor, dte.NrcReceptor, confirmar,
                dte.IdentificadorEmisor, dte.NrcEmisor, proveedor.Id);
            comprobante = comprobantes.Protect(JsonSerializer.Serialize(revision), TimeSpan.FromMinutes(15));
        }

        return Ok(new { comprobante, empresa = empresa.RazonSocial, proveedor = proveedor?.Nombre,
            requiereConfirmarReceptor = confirmar, dte.Tipo, dte.Version, dte.Datos });
    }

    [HttpPost("confirmar")]
    [RequestSizeLimit(8192)]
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

        var datos = revision.Datos;
        var compra = new Compra
        {
            EmpresaId = empresa.Id, ProveedorId = proveedor.Id, CodigoGeneracion = datos.CodigoGeneracion,
            Tipo = revision.Tipo, Version = revision.Version, Ambiente = datos.Ambiente,
            NumeroControl = datos.NumeroControl, FechaEmision = datos.FechaEmision, Moneda = datos.Moneda,
            Total = datos.Total, IdentificadorEmisor = revision.Emisor, NrcEmisor = revision.Nrc,
            ConfirmadoPor = revision.UsuarioId, ConfirmadoEnUtc = DateTime.UtcNow, ReceptorConfirmadoExpresamente = confirmar,
        };
        db.Compras.Add(compra);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: CompraConfiguration.CodigoUnico })
        {
            db.Entry(compra).State = EntityState.Detached;
            var previa = await db.Compras.AsNoTracking().SingleAsync(x =>
                x.EmpresaId == empresa.Id && x.CodigoGeneracion == datos.CodigoGeneracion, ct);
            var coincide = previa.ProveedorId == compra.ProveedorId && previa.IdentificadorEmisor == compra.IdentificadorEmisor
                && previa.NrcEmisor == compra.NrcEmisor && previa.Tipo == compra.Tipo && previa.Version == compra.Version
                && previa.Ambiente == compra.Ambiente && previa.NumeroControl == compra.NumeroControl
                && previa.FechaEmision == compra.FechaEmision && previa.Moneda == compra.Moneda && previa.Total == compra.Total;

            if (coincide)
                return Conflict(new { codigo = "COMPRA_REGISTRADA", detail = "Esta compra ya está registrada.", recursoId = previa.Id });
            return Conflict(new { codigo = "COMPRA_DATOS_DISTINTOS",
                detail = "Ya hay una compra con este código, pero los datos no coinciden. Revisa el documento." });
        }
        return CreatedAtAction(nameof(Consultar), new { id = compra.Id }, new { compraId = compra.Id });
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> Consultar(long id, CancellationToken ct)
    {
        var empresa = await EmpresaAsync(ct);
        var compra = await db.Compras.AsNoTracking().Where(x => x.EmpresaId == empresa.Id && x.Id == id)
            .Select(x => new { x.Id, empresa = empresa.RazonSocial, proveedor = x.Proveedor.Nombre, x.Tipo, x.Version,
                datos = new DatosDteCompra(x.CodigoGeneracion, x.Ambiente, x.NumeroControl, x.FechaEmision, x.Moneda, x.Total) })
            .SingleOrDefaultAsync(ct);
        return compra is null ? NotFound() : Ok(compra);
    }

    private Revision LeerRevision(string comprobante)
    {
        if (string.IsNullOrEmpty(comprobante) || comprobante.Length > 4096) throw Error("comprobante", RevisionVencida);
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
