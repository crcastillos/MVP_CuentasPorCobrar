using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using TributoSV.Infrastructure.Identity;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Api.Middleware;

public sealed class CorteCarteraMiddleware(RequestDelegate next)
{
    internal const long Llave = 570167193860411;

    public async Task InvokeAsync(HttpContext context, AppDbContext db)
    {
        var usaCartera = context.GetEndpoint()?.Metadata.GetOrderedMetadata<IAuthorizeData>()
            .Any(x => x.Policy is RequisitoAccesoCuenta.Cartera or RequisitoAccesoCuenta.Presupuestos) == true;
        if (!usaCartera || context.User.Identity?.IsAuthenticated != true)
        {
            await next(context);
            return;
        }

        // El corte toma el mismo bloqueo en modo exclusivo. Las solicitudes en curso terminan
        // antes de cambiar pertenencias, y las siguientes autorizan contra el dueño nuevo.
        await db.Database.OpenConnectionAsync(context.RequestAborted);
        try
        {
            await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_lock_shared({Llave})", context.RequestAborted);
            await next(context);
        }
        finally
        {
            try
            {
                await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_unlock_shared({Llave})", CancellationToken.None);
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }
        }
    }
}
