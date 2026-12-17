using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarCodigoPropioProductos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE productos IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM productos) THEN
                        RAISE EXCEPTION 'La migración requiere una tabla de Productos vacía. Se encontraron fichas existentes.';
                    END IF;
                END $$;
                """);

            migrationBuilder.AddColumn<string>(
                name: "codigo",
                table: "productos",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false);

            migrationBuilder.AddCheckConstraint(
                name: "ck_productos_codigo",
                table: "productos",
                sql: "codigo <> '' AND codigo !~ '(^[[:space:]]|[[:space:]]$)'");

            // EF no modela índices de expresión. La consulta exacta usa este mismo lower(codigo).
            migrationBuilder.Sql("CREATE UNIQUE INDEX ux_productos_empresa_codigo ON productos (empresa_id, lower(codigo));");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE productos IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM productos) THEN
                        RAISE EXCEPTION 'La reversión requiere preservar los códigos ya registrados.';
                    END IF;
                END $$;
                DROP INDEX ux_productos_empresa_codigo;
                """);

            migrationBuilder.DropCheckConstraint(
                name: "ck_productos_codigo",
                table: "productos");

            migrationBuilder.DropColumn(
                name: "codigo",
                table: "productos");
        }
    }
}
