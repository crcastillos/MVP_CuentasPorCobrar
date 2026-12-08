using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure.Identity;

/// <summary>
/// Purga periódicamente los refresh tokens vencidos o revocados hace tiempo,
/// evitando el crecimiento indefinido de la tabla de sesiones.
/// </summary>
public sealed class RefreshTokenCleanupService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<RefreshTokenCleanupService> _logger;

    public RefreshTokenCleanupService(IServiceScopeFactory scopeFactory, ILogger<RefreshTokenCleanupService> logger)
    {
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    await CleanAsync(stoppingToken);
                }
                catch (Exception exception) when (!stoppingToken.IsCancellationRequested)
                {
                    _logger.LogWarning(exception, "Error al purgar los refresh tokens.");
                }

                await Task.Delay(TimeSpan.FromHours(6), stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // El host está cerrando y canceló la consulta o la espera.
        }
    }

    private async Task CleanAsync(CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var now = DateTime.UtcNow;
        var expiredCut = now.AddDays(-1);
        var revokedCut = now.AddDays(-7);

        var deleted = await db.RefreshTokens
            .Where(t => t.ExpiresAt < expiredCut || (t.RevokedAt != null && t.RevokedAt < revokedCut))
            .ExecuteDeleteAsync(cancellationToken);

        if (deleted > 0)
        {
            _logger.LogInformation("Se purgaron {Count} refresh tokens obsoletos.", deleted);
        }
    }
}
