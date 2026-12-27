using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using TributoSV.Infrastructure.Persistence;

#nullable disable
namespace TributoSV.Infrastructure.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261227200000_IdentidadFiscalNormalizada")]
public sealed class IdentidadFiscalNormalizada : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        DO $$ BEGIN
          IF EXISTS (SELECT 1 FROM documentos WHERE codigo_generacion IS NOT NULL
            GROUP BY empresa_id, upper(btrim(codigo_generacion)) HAVING count(*) > 1) THEN
            RAISE EXCEPTION 'Existen códigos de generación normalizados duplicados; revisar históricos antes de migrar.';
          END IF;
        END $$;
        CREATE UNIQUE INDEX ux_documentos_codigo_normalizado_empresa
          ON documentos (empresa_id, upper(btrim(codigo_generacion))) WHERE empresa_id IS NOT NULL AND codigo_generacion IS NOT NULL;
        CREATE UNIQUE INDEX ux_documentos_codigo_normalizado_legado
          ON documentos (upper(btrim(codigo_generacion))) WHERE empresa_id IS NULL AND codigo_generacion IS NOT NULL;
        """);

    protected override void Down(MigrationBuilder migrationBuilder) => migrationBuilder.Sql("""
        DROP INDEX ux_documentos_codigo_normalizado_empresa;
        DROP INDEX ux_documentos_codigo_normalizado_legado;
        """);
}
