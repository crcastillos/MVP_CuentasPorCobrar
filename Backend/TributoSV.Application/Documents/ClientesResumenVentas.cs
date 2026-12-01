using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Enums;

namespace TributoSV.Application.Documents;

public sealed record ClienteResumenVentasDto(long Id, string Nombre, string? Nit);
public sealed record ClientesResumenVentasDto(IReadOnlyList<ClienteResumenVentasDto> Clientes, bool HayMas);

public sealed partial class CuentasPorCobrarService
{
    private const int ClientesPorPagina = 20;

    private sealed class IdentidadClienteResumen
    {
        public long Id { get; init; }
        public string Nombre { get; init; } = null!;
        public string? Nit { get; init; }
        public string Clave { get; init; } = null!;
    }

    public async Task<ClientesResumenVentasDto> BuscarClientesResumenAsync(string? nombre, string ambiente,
        int pagina, string usuario, CancellationToken ct)
    {
        if (ambiente is not ("00" or "01"))
            throw ErrorReporte("ambiente", "Selecciona un ambiente válido.");
        if (pagina < 1 || pagina > int.MaxValue / ClientesPorPagina)
            throw ErrorReporte("pagina", "Indica una página válida.");

        var consulta = IdentidadesClientesResumen(usuario, ambiente);
        if (NormalizarFiltroReporte(nombre) is { } filtro)
        {
            var texto = filtro.ToLowerInvariant();
            consulta = consulta.Where(c => c.Nombre.ToLower().Contains(texto));
        }

        var clientes = await consulta
            .GroupBy(c => c.Clave)
            .Select(g => new
            {
                Id = g.Min(c => c.Id),
                Nombre = g.Min(c => c.Nombre)!,
                Nit = g.Min(c => c.Nit),
            })
            .OrderBy(c => c.Nombre).ThenBy(c => c.Id)
            .Skip((pagina - 1) * ClientesPorPagina).Take(ClientesPorPagina + 1)
            .Select(c => new ClienteResumenVentasDto(c.Id, c.Nombre, c.Nit)).ToListAsync(ct);
        var hayMas = clientes.Count > ClientesPorPagina;
        if (hayMas) clientes.RemoveAt(ClientesPorPagina);
        return new(clientes, hayMas);
    }

    private IQueryable<IdentidadClienteResumen> IdentidadesClientesResumen(string usuario, string ambiente)
    {
        var receptores = _db.Documentos.AsNoTracking()
            .Where(d => d.UsuarioId == usuario && d.Ambiente == ambiente && d.Estado == EstadoDocumento.Validado &&
                (d.TipoDte == "01" || d.TipoDte == "03" || d.TipoDte == "05"))
            .Select(d => d.Receptor).Distinct();
        return from receptor in receptores
               let nit = (receptor.Nit ?? "").Replace("-", "").Replace(" ", "")
               let documento = (receptor.NumDocumento ?? "").Replace("-", "").Replace(" ", "")
               let tipo = receptor.TipoDocumento ?? ""
               let nitEfectivo = nit != "" ? nit : tipo == "36" ? documento : ""
               select new IdentidadClienteResumen
               {
                   Id = receptor.Id,
                   Nombre = receptor.Nombre,
                   Nit = nitEfectivo == "" ? null : nitEfectivo,
                   Clave = nitEfectivo != "" ? "NIT:" + nitEfectivo
                       : tipo != "" && documento != "" ? "DOC:" + tipo + ":" + documento
                       : "RECEPTOR:" + receptor.Id.ToString(),
               };
    }
}
