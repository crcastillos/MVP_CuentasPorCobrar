using Npgsql;

namespace TributoSV.Infrastructure.Persistence;

public static class ConexionPostgres
{
    public static bool EsValida(string? valor)
    {
        if (string.IsNullOrWhiteSpace(valor)) return false;
        try
        {
            var conexion = new NpgsqlConnectionStringBuilder(valor);
            return !string.IsNullOrWhiteSpace(conexion.Host) && !string.IsNullOrWhiteSpace(conexion.Database);
        }
        catch (ArgumentException)
        {
            return false;
        }
    }
}
