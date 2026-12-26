using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TributoSV.Domain.Entities;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Api.Controllers;

public sealed partial class PresupuestosController
{
    public sealed record AccionVersion(Guid Clave, Guid Revision, string Accion, string? Texto);

    [HttpPost("{id:long}/acciones")]
    public async Task<IActionResult> RegistrarAccion(long id, AccionVersion datos, CancellationToken ct)
    {
        if (await Empresa(ct) is not { } empresa) return Forbid();
        var soloRevision = await SoloRevision(ct);
        if (soloRevision && datos.Accion is not ("aprobar" or "observar" or "rechazar" or "comentar")) return Forbid();
        var actor = usuario.UserId!;
        var texto = Normalizar(datos.Texto).Trim();
        if (datos.Clave == Guid.Empty || texto.EnumerateRunes().Count() > 1000)
            throw Error("texto", "El texto admite hasta 1000 caracteres.");
        if (datos.Accion is not ("enviar" or "aprobar" or "observar" or "rechazar" or "comentar" or "versionar"))
            throw Error("accion", "Selecciona una acción válida.");
        if (texto.Length == 0 && datos.Accion is "observar" or "rechazar" or "comentar")
            throw Error("texto", datos.Accion switch
            {
                "observar" => "Escribe qué cambios solicitas.",
                "rechazar" => "Indica el motivo del rechazo.",
                _ => "Escribe el comentario.",
            });

        await using var tx = await db.IniciarTransaccionAsync(ct);
        var versiones = db.Presupuestos.Where(x => x.EmpresaId == empresa);
        var grupo = await versiones.Where(x => x.Id == id).Select(x => (Guid?)x.GrupoVersion).SingleOrDefaultAsync(ct);
        if (grupo is null) return NotFound();
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"SELECT pg_advisory_xact_lock(hashtextextended({$"presupuesto-version:{empresa}:{grupo}"}, 0))", ct);
        var p = await versiones.Include(x => x.Cliente).SingleAsync(x => x.Id == id, ct);
        if (soloRevision && p.Estado == Presupuesto.Borrador) return NotFound();
        var eventoPrevio = await db.EventosPresupuesto.AsNoTracking()
            .SingleOrDefaultAsync(x => x.EmpresaId == empresa && x.PresupuestoId == id && x.Clave == datos.Clave, ct);
        if (eventoPrevio is not null)
        {
            if (eventoPrevio.ActorId != actor || eventoPrevio.Accion != datos.Accion || (eventoPrevio.Texto ?? "") != texto)
                throw new ConflictException("Esta acción ya se usó. Revisa la versión antes de continuar.");
            return Ok(new { id = eventoPrevio.ResultadoId ?? id });
        }
        var actual = await versiones.Where(x => x.GrupoVersion == grupo).OrderByDescending(x => x.NumeroVersion)
            .Select(x => new { x.Id, x.NumeroVersion }).FirstAsync(ct);
        if (datos.Accion != "comentar" && actual.Id != p.Id)
            throw new ConflictException($"Ya existe la versión {actual.NumeroVersion}. Abre la versión actual.", "version_posterior");
        if (datos.Accion != "comentar" && p.Revision != datos.Revision) throw ConflictoEdicion();

        var evento = new EventoPresupuesto { PresupuestoId = id, EmpresaId = empresa, Clave = datos.Clave,
            Accion = datos.Accion, ActorId = actor, Fecha = DateTime.UtcNow, Texto = texto.Length == 0 ? null : texto };
        switch (datos.Accion)
        {
            case "enviar":
                if (p.Estado != Presupuesto.Borrador) throw ConflictoEdicion();
                if (Vencido(p.ValidoHasta)) throw Error("validoHasta", "Actualiza la vigencia antes de enviar a revisión.");
                p.NombreClienteRevisado = p.Cliente.Nombre;
                p.Estado = Presupuesto.EnRevision;
                break;
            case "aprobar":
            case "observar":
            case "rechazar":
                if (p.Estado != Presupuesto.EnRevision) throw ConflictoEdicion();
                if (!await PuedeDecidir(p, ct)) return Forbid();
                if (datos.Accion == "aprobar" && Vencido(p.ValidoHasta))
                    throw Error("validoHasta", "La versión está vencida. Solicita cambios para actualizar la vigencia.");
                p.Estado = datos.Accion switch { "aprobar" => Presupuesto.Aprobado, "observar" => Presupuesto.Observado, _ => Presupuesto.Rechazado };
                break;
            case "versionar":
                if (p.Estado is Presupuesto.Borrador or Presupuesto.EnRevision) throw ConflictoEdicion();
                evento.ResultadoId = await CopiarVersion(p, actor, evento.Fecha, ct);
                break;
        }
        if (datos.Accion is "enviar" or "aprobar" or "observar" or "rechazar")
        {
            p.Revision = Guid.NewGuid();
            p.ActualizadoEn = evento.Fecha;
        }
        db.EventosPresupuesto.Add(evento);
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { throw ConflictoEdicion(); }
        await tx.CommitAsync(ct);
        return Ok(new { id = evento.ResultadoId ?? id });
    }

    private async Task<long> CopiarVersion(Presupuesto origen, string actor, DateTime fecha, CancellationToken ct)
    {
        var lineas = await db.LineasPresupuesto.AsNoTracking().Where(x => x.EmpresaId == origen.EmpresaId && x.PresupuestoId == origen.Id)
            .OrderBy(x => x.Posicion).ToListAsync(ct);
        foreach (var productoId in lineas.Select(l => l.ProductoId).OfType<long>().Distinct().Order())
        {
            var producto = await db.BloquearProductoInventarioAsync(origen.EmpresaId, productoId, ct);
            if (producto?.UnidadCodigo is null || lineas.Any(l => l.ProductoId == productoId && l.UnidadCodigo != producto.UnidadCodigo))
                throw new ConflictException("Hay unidades por verificar. Revisa el presupuesto antes de crear una versión.");
        }
        var copia = new Presupuesto
        {
            EmpresaId = origen.EmpresaId, GrupoVersion = origen.GrupoVersion, NumeroVersion = origen.NumeroVersion + 1,
            ClienteId = origen.ClienteId, Tipo = origen.Tipo, ValidoHasta = origen.ValidoHasta, Comentarios = origen.Comentarios,
            Subtotal = origen.Subtotal, Iva = origen.Iva, CreadoPor = actor, ActualizadoPor = actor, CreadoEn = fecha, ActualizadoEn = fecha,
            ClaveCreacion = Guid.NewGuid(), HuellaCreacion = origen.HuellaCreacion, Revision = Guid.NewGuid(),
            Lineas = lineas.Select(l => new LineaPresupuesto { EmpresaId = l.EmpresaId, Posicion = l.Posicion,
                ProductoId = l.ProductoId, Codigo = l.Codigo, Nombre = l.Nombre, TipoItemCodigo = l.TipoItemCodigo, UnidadCodigo = l.UnidadCodigo,
                Cantidad = l.Cantidad, PrecioUnitario = l.PrecioUnitario, Comentario = l.Comentario, Subtotal = l.Subtotal, Iva = l.Iva }).ToList()
        };
        db.Presupuestos.Add(copia);
        await db.SaveChangesAsync(ct);
        return copia.Id;
    }

    private async Task<object> Flujo(Presupuesto p, CancellationToken ct)
    {
        var soloRevision = await SoloRevision(ct);
        var grupo = db.Presupuestos.AsNoTracking().Where(x => x.EmpresaId == p.EmpresaId && x.GrupoVersion == p.GrupoVersion);
        var referencia = await grupo.Where(x => x.NumeroVersion == 1).Select(x => x.NumeroComercial ?? x.Id).SingleAsync(ct);
        var visibles = await Visibles(grupo, ct);
        var versiones = await visibles
            .OrderBy(x => x.NumeroVersion).Select(x => new { x.Id, x.NumeroVersion, x.Estado, x.ValidoHasta }).ToListAsync(ct);
        var historial = await (from evento in db.EventosPresupuesto.AsNoTracking()
            join autor in db.Users on evento.ActorId equals autor.Id
            where evento.EmpresaId == p.EmpresaId && evento.Presupuesto.GrupoVersion == p.GrupoVersion
                && (!soloRevision || (evento.Presupuesto.Estado != Presupuesto.Borrador && evento.Accion != "versionar"))
            orderby evento.Fecha descending, evento.Id descending
            select new { evento.Id, evento.Accion, evento.Fecha, evento.Texto, actor = autor.NombreCompleto ?? autor.Email,
                evento.Presupuesto.NumeroVersion, evento.ResultadoId }).ToListAsync(ct);
        var aprobada = versiones.LastOrDefault(x => x.Estado == Presupuesto.Aprobado);
        return new { p.Estado, p.NumeroVersion, referencia, actualId = versiones[^1].Id, versiones, historial, soloRevision,
            aprobadaVigente = aprobada is not null && !Vencido(aprobada.ValidoHasta) ? aprobada : null,
            vencido = Vencido(p.ValidoHasta),
            puedeDecidir = versiones[^1].Id == p.Id && p.Estado == Presupuesto.EnRevision && await PuedeDecidir(p, ct) };
    }

    private async Task<bool> PuedeDecidir(Presupuesto p, CancellationToken ct)
    {
        var actor = usuario.UserId!;
        return p.CreadoPor != actor && p.ActualizadoPor != actor
            && await db.PertenenciasEmpresa.AnyAsync(x => x.UsuarioId == actor && x.EmpresaId == p.EmpresaId && x.PuedeDecidirPresupuestos, ct)
            && !await db.EventosPresupuesto.AnyAsync(x => x.EmpresaId == p.EmpresaId && x.PresupuestoId == p.Id
                && x.ActorId == actor && (x.Accion == "enviar" || x.Accion == "editar"), ct);
    }

    private static bool Vencido(DateOnly? vigencia) =>
        vigencia is { } fecha && fecha < DateOnly.FromDateTime(DateTime.UtcNow.AddHours(-6));
}
