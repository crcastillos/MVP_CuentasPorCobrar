using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarBodegasYEstantes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "bodegas",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    codigo = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    nombre = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_bodegas", x => x.id);
                    table.CheckConstraint("ck_bodegas_codigo", "codigo <> '' AND codigo !~ '(^[[:space:]]|[[:space:]]$)'");
                    table.ForeignKey(
                        name: "fk_bodegas_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "estantes",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    bodega_id = table.Column<long>(type: "bigint", nullable: false),
                    codigo = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    nombre = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_estantes", x => x.id);
                    table.CheckConstraint("ck_estantes_codigo", "codigo <> '' AND codigo !~ '(^[[:space:]]|[[:space:]]$)'");
                    table.ForeignKey(
                        name: "fk_estantes_bodegas_bodega_id",
                        column: x => x.bodega_id,
                        principalTable: "bodegas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_bodegas_empresa_id",
                table: "bodegas",
                column: "empresa_id");

            migrationBuilder.CreateIndex(
                name: "ix_estantes_bodega_id",
                table: "estantes",
                column: "bodega_id");

            migrationBuilder.Sql("CREATE UNIQUE INDEX ux_bodegas_empresa_codigo ON bodegas (empresa_id, lower(codigo));");
            migrationBuilder.Sql("CREATE UNIQUE INDEX ux_estantes_bodega_codigo ON estantes (bodega_id, lower(codigo));");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE bodegas, estantes IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM bodegas) THEN
                        RAISE EXCEPTION 'La reversión requiere preservar las bodegas y los estantes registrados.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropTable(
                name: "estantes");

            migrationBuilder.DropTable(
                name: "bodegas");
        }
    }
}
