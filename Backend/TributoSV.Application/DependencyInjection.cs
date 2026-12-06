using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using TributoSV.Application.Catalogos;
using TributoSV.Application.Documents;

namespace TributoSV.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssembly(typeof(DependencyInjection).Assembly);
        services.AddScoped<IDocumentService, DocumentService>();
        services.AddScoped<ICatalogoService, CatalogoService>();
        services.AddScoped<CatalogosCobrosService>();
        services.AddScoped<CatalogosMaestrosService>();
        services.AddScoped<TributoSV.Application.Clientes.ClientesService>();
        services.AddScoped<CuentasPorCobrarService>();
        return services;
    }
}
