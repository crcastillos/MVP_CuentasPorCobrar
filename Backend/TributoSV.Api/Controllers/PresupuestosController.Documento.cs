using System.Globalization;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;

namespace TributoSV.Api.Controllers;

public sealed partial class PresupuestosController
{
    [HttpGet("{id:long}/documento")]
    public async Task<IActionResult> Documento(long id, CancellationToken ct)
    {
        if (await acceso.ConsultarAsync(ct) is not { Empresa: { } empresa, CarteraEmpresa: true })
            return Forbid();

        var versiones = db.Presupuestos.AsNoTracking().Where(p => p.EmpresaId == empresa.Id);
        var p = await versiones.Where(p => p.Id == id && p.Cliente.EmpresaId == empresa.Id)
            .Select(p => new
            {
                p.Id, p.NumeroVersion, p.Estado, p.Tipo, p.ValidoHasta, p.Comentarios, p.Subtotal, p.Iva,
                NombreCliente = p.NombreClienteRevisado ?? p.Cliente.Nombre,
                p.Cliente.Complemento, p.Cliente.Correo, p.Cliente.Telefono,
                Distrito = db.Distritos.Where(d => d.Departamento == p.Cliente.Departamento && d.Codigo == p.Cliente.Distrito)
                    .Select(d => d.Nombre).FirstOrDefault(),
                Municipio = db.Municipios.Where(m => m.Departamento == p.Cliente.Departamento && m.Codigo == p.Cliente.Municipio)
                    .Select(m => m.Nombre).FirstOrDefault(),
                Departamento = db.Departamentos.Where(d => d.Codigo == p.Cliente.Departamento)
                    .Select(d => d.Nombre).FirstOrDefault(),
                Pais = db.Paises.Where(c => c.Codigo == p.Cliente.Pais).Select(c => c.Nombre).FirstOrDefault(),
                Origen = versiones.Where(v => v.GrupoVersion == p.GrupoVersion)
                    .OrderBy(v => v.NumeroVersion).Select(v => new { Referencia = v.NumeroComercial ?? v.Id, v.CreadoEn }).First(),
                UltimaAprobada = versiones.Where(v => v.GrupoVersion == p.GrupoVersion && v.Estado == Presupuesto.Aprobado)
                    .OrderByDescending(v => v.NumeroVersion).Select(v => (long?)v.Id).FirstOrDefault(),
                Lineas = p.Lineas.OrderBy(l => l.Posicion).Select(l => new
                {
                    l.Codigo, l.Nombre, l.UnidadCodigo, unidadNombre = l.Unidad == null ? null : l.Unidad.Nombre, l.Cantidad, l.PrecioUnitario, l.Comentario, l.Subtotal, l.Iva
                }).ToList(),
            }).AsSingleQuery().SingleOrDefaultAsync(ct);
        if (p is null) return NotFound();

        var vencido = Vencido(p.ValidoHasta);
        var conIva = p.Tipo == "01";
        var uso = p.Estado != Presupuesto.Aprobado ? "interno"
            : p.UltimaAprobada != p.Id ? "sustituido"
            : vencido ? "vencido" : "comercial";
        var domicilio = string.Join(", ", new[] { p.Complemento, p.Distrito, p.Municipio, p.Departamento, p.Pais }
            .Select(DatoContacto).OfType<string>().Distinct(StringComparer.OrdinalIgnoreCase));
        return Ok(new
        {
            p.Id, referencia = p.Origen.Referencia, fechaCreacion = DateOnly.FromDateTime(p.Origen.CreadoEn.AddHours(-6)),
            p.NumeroVersion, p.Estado, p.Tipo, p.ValidoHasta, vencido, uso,
            cliente = new
            {
                nombre = p.NombreCliente,
                domicilio = DatoContacto(domicilio),
                correo = DatoContacto(p.Correo),
                telefono = DatoContacto(p.Telefono),
            },
            comentarios = JsonSerializer.Deserialize<Bloque[]>(p.Comentarios, Json),
            subtotal = Dinero(p.Subtotal + (conIva ? p.Iva : 0m)),
            iva = conIva ? null : Dinero(p.Iva),
            total = Dinero(p.Subtotal + p.Iva),
            notaRedondeo = conIva && p.Lineas.Any(l => l.Cantidad is { } cantidad && l.PrecioUnitario is { } precio
                && Redondear(cantidad * (precio * 1.13m)) != l.Subtotal + l.Iva),
            lineas = p.Lineas.Select(l => new
            {
                l.Codigo, l.Nombre, l.Comentario, l.UnidadCodigo, l.unidadNombre,
                cantidad = l.Cantidad?.ToString("0.########", CultureInfo.InvariantCulture),
                precioUnitario = (l.PrecioUnitario * (conIva ? 1.13m : 1m))?.ToString("0.00########", CultureInfo.InvariantCulture),
                importe = Dinero(l.Subtotal + (conIva ? l.Iva : 0m)),
            }),
        });
    }

    private static string? DatoContacto(string? valor) => string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();
}
