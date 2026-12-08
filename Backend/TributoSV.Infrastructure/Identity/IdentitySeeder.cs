using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure.Identity;

/// <summary>Siembra roles y, opcionalmente, un administrador inicial desde configuración.</summary>
public static class IdentitySeeder
{
    public static async Task SeedAsync(IServiceProvider services)
    {
        using var scope = services.CreateScope();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<ApplicationRole>>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();

        foreach (var role in new[] { "Admin", "Usuario" })
        {
            if (!await roleManager.RoleExistsAsync(role))
            {
                await roleManager.CreateAsync(new ApplicationRole { Name = role });
            }
        }

        var email = config["Admin:Email"];
        var password = config["Admin:Password"];
        if (!string.IsNullOrWhiteSpace(email) && !string.IsNullOrWhiteSpace(password))
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await using var transaction = await db.Database.BeginTransactionAsync();
            var normalizado = userManager.NormalizeEmail(email)!;
            await db.BloquearCorreoCuentaAsync(normalizado, CancellationToken.None);
            if (await userManager.FindByEmailAsync(email) is null &&
                !await db.InvitacionesAdministrador.AnyAsync(x => x.EmailNormalizado == normalizado))
            {
                var admin = new ApplicationUser
                {
                    UserName = email,
                    Email = email,
                    EmailConfirmed = true,
                };
                if ((await userManager.CreateAsync(admin, password)).Succeeded)
                    await userManager.AddToRoleAsync(admin, "Admin");
            }
            await transaction.CommitAsync();
        }
    }
}
