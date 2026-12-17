using System.Security.Cryptography;
using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using TributoSV.Application.Catalogos;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;
using TributoSV.Infrastructure.Persistence;
using TributoSV.Infrastructure.Proveedores;

namespace TributoSV.Api.Proveedores;

public sealed record PrevisualizacionProveedorJson(string Comprobante, string Tipo, int Version, string Empresa,
    bool RequiereConfirmarReceptor, string IdentificadorEmisor, ProveedorDto? Existente,
    AltaProveedorRequest? Ficha, bool RevisarTerritorio);
public sealed record ConfirmarProveedorJson(string Comprobante, bool ConfirmarReceptor, AltaProveedorRequest? Ficha);
public sealed record ResultadoProveedorJson(ProveedorDto Proveedor, bool Creado);

public sealed class AltaProveedorDesdeJson(AppDbContext db, ProveedoresService proveedores, CatalogosMaestrosService catalogos,
    IDataProtectionProvider proteccion, ILogger<AltaProveedorDesdeJson> logger)
{
    private readonly ITimeLimitedDataProtector comprobantes =
        proteccion.CreateProtector("TributoSV.Proveedores.Json.v1").ToTimeLimitedDataProtector();

    private sealed record Comprobante(long EmpresaId, string Usuario, string Huella, string Tipo,
        string? TipoReceptor, string? NumeroReceptor, string? NrcReceptor, bool ReceptorNoIdentificable,
        string IdentificadorEmisor, string NrcEmisor, long? ProveedorId);

    public async Task<PrevisualizacionProveedorJson> PrevisualizarAsync(
        long idEmpresa, string usuario, Stream archivo, CancellationToken ct)
    {
        var compra = await LectorCompraJson.LeerAsync(archivo, ct);
        var empresa = await EmpresaAsync(idEmpresa, ct);
        var noIdentificable = ConfirmacionRequerida(empresa, compra.Tipo, compra.TipoReceptor, compra.NumeroReceptor, compra.NrcReceptor);
        var existente = await proveedores.ResolverDesdeDteAsync(idEmpresa, compra.IdentificadorEmisor, compra.NrcEmisor, ct);
        var comprobante = new Comprobante(idEmpresa, usuario, compra.Huella, compra.Tipo, compra.TipoReceptor,
            compra.NumeroReceptor, compra.NrcReceptor, noIdentificable, compra.IdentificadorEmisor, compra.NrcEmisor, existente?.Id);
        var ficha = existente is null ? await PrecargarAsync(compra.Ficha, ct) : null;
        var revisar = ficha is not null && (ficha.Departamento is null || ficha.Municipio is null || ficha.Distrito is null);
        return new(comprobantes.Protect(JsonSerializer.Serialize(comprobante), TimeSpan.FromMinutes(15)),
            compra.Tipo, compra.Version, empresa.RazonSocial, noIdentificable, compra.IdentificadorEmisor, existente, ficha, revisar);
    }

    public async Task<ResultadoProveedorJson> ConfirmarAsync(
        long idEmpresa, string usuario, ConfirmarProveedorJson request, CancellationToken ct)
    {
        Comprobante comprobante;
        try
        {
            if (string.IsNullOrEmpty(request.Comprobante) || request.Comprobante.Length > 4096)
                throw Error("comprobante", "Vuelve a previsualizar el archivo.");
            comprobante = JsonSerializer.Deserialize<Comprobante>(comprobantes.Unprotect(request.Comprobante))
                ?? throw Error("comprobante", "Vuelve a previsualizar el archivo.");
        }
        catch (Exception ex) when (ex is CryptographicException or JsonException or FormatException)
        {
            throw Error("comprobante", "La previsualización venció o no es válida. Vuelve a cargar el archivo.");
        }
        if (comprobante.EmpresaId != idEmpresa || comprobante.Usuario != usuario)
            throw Error("comprobante", "Esta previsualización no corresponde a tu cuenta y empresa.");

        var empresa = await EmpresaAsync(idEmpresa, ct);
        var confirmar = ConfirmacionRequerida(empresa, comprobante.Tipo, comprobante.TipoReceptor,
            comprobante.NumeroReceptor, comprobante.NrcReceptor);
        if (confirmar != comprobante.ReceptorNoIdentificable)
            throw Error("receptor", "El resultado del cotejo cambió. Vuelve a previsualizar el archivo.");
        if (confirmar && !request.ConfirmarReceptor)
            throw Error("receptor", "Confirma expresamente el uso del archivo para la empresa indicada.");

        var actual = await proveedores.ResolverDesdeDteAsync(idEmpresa, comprobante.IdentificadorEmisor, comprobante.NrcEmisor, ct);
        if (actual?.Id != comprobante.ProveedorId)
            throw new ConflictException("La ficha del proveedor cambió. Vuelve a previsualizar el archivo.", "PROVEEDOR_JSON_REVISAR");

        var creado = actual is null;
        if (actual is null)
        {
            var ficha = request.Ficha ?? throw Error("ficha", "Completa la ficha del proveedor.");
            var nit = ProveedoresService.IdentificadorFiscal(ficha.Nit);
            var dui = ProveedoresService.IdentificadorFiscal(ficha.Dui, "dui");
            if (comprobante.IdentificadorEmisor != nit && comprobante.IdentificadorEmisor != dui)
                throw Error("nit", "Conserva el identificador fiscal leído en el NIT o el DUI de la ficha.");
            if (ProveedoresService.NormalizarNrc(ficha.Nrc) != comprobante.NrcEmisor)
                throw Error("nrc", "Conserva el NRC leído en el archivo.");
            actual = await proveedores.CrearAsync(idEmpresa, usuario, ficha, ct);
        }
        if (confirmar)
            logger.LogInformation("Proveedor desde JSON con receptor no identificable confirmado por {UsuarioId} en {EmpresaId} a las {FechaUtc}. Ficha creada: {Creado}",
                usuario, idEmpresa, DateTime.UtcNow, creado);
        return new(actual, creado);
    }

    private async Task<Empresa> EmpresaAsync(long id, CancellationToken ct) =>
        await db.Empresas.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct) ?? throw new UnauthorizedAccessException();

    internal static bool ConfirmacionRequerida(Empresa empresa, string tipo, string? tipoDocumento, string? numero, string? nrc,
        string mensajeReceptorAjeno = "El receptor no corresponde a la empresa de tu sesión.")
    {
        if (nrc is not null)
        {
            var nrcLeido = ProveedoresService.NormalizarNrc(nrc, "receptor")
                ?? throw Error("receptor", "El NRC del receptor está malformado.");
            if (empresa.NrcNormalizado is { } esperado && nrcLeido != esperado)
                throw Error("receptor", "El NRC del receptor contradice la ficha fiscal de tu empresa.");
        }
        if (tipo == "01" && tipoDocumento is null && numero is null) return true;

        if (tipoDocumento is not ("13" or "36") || numero is null)
            throw Error("receptor", "La identificación del receptor está incompleta o su tipo no permite cotejarla con la empresa.");
        var valor = ProveedoresService.IdentificadorFiscal(numero, "receptor");
        if (valor is null || tipoDocumento == "13" && valor.Length != 9)
            throw Error("receptor", "El identificador del receptor está malformado.");

        var natural = empresa.TipoPersona == Empresa.Natural;
        var coincide = tipoDocumento == "13"
            ? natural && valor == empresa.DuiNormalizado
            : valor == empresa.NitNormalizado || natural && valor == empresa.DuiNormalizado;
        if (coincide) return false;
        if (empresa.NitNormalizado is null && (!natural || empresa.DuiNormalizado is null))
            throw Error("receptor", "Completa la identificación fiscal de tu empresa para cotejar el receptor.");
        throw Error("receptor", mensajeReceptorAjeno);
    }

    private async Task<AltaProveedorRequest> PrecargarAsync(AltaProveedorRequest ficha, CancellationToken ct)
    {
        var opciones = await catalogos.FichaFiscalAsync(ct);
        var actividad = opciones.Actividades.Any(x => x.Codigo == ficha.Actividad) ? ficha.Actividad : null;
        var departamento = opciones.Departamentos.Any(x => x.Codigo == ficha.Departamento) ? ficha.Departamento : null;
        var municipio = opciones.Municipios.FirstOrDefault(x => x.Departamento == departamento && x.Codigo == ficha.Municipio);
        var distrito = municipio?.Distritos.Contains(ficha.Distrito ?? "") == true &&
            opciones.Distritos.Any(x => x.Departamento == departamento && x.Codigo == ficha.Distrito) ? ficha.Distrito : null;
        return ficha with { Actividad = actividad, Departamento = departamento, Municipio = municipio?.Codigo, Distrito = distrito };
    }

    private static ValidationException Error(string campo, string detalle) => new([new ValidationFailure(campo, detalle)]);
}
