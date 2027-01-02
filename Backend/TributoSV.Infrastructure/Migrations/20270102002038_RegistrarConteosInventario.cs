using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarConteosInventario : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "captura_json",
                table: "operaciones_inventario",
                type: "jsonb",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "estante_id",
                table: "operaciones_inventario",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "revision_inventario",
                table: "operaciones_inventario",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "conteo_inventario_resultados",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    operacion_id = table.Column<long>(type: "bigint", nullable: false),
                    producto_id = table.Column<long>(type: "bigint", nullable: false),
                    unidad = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    fisico_referencia = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: false),
                    contado = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: true),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_conteo_inventario_resultados", x => x.id);
                    table.CheckConstraint("ck_conteo_inventario_cantidades", "fisico_referencia >= 0 AND (contado IS NULL OR contado >= 0)");
                    table.CheckConstraint("ck_conteo_inventario_estado", "estado IN ('sin_contar','sin_diferencia','por_conciliar','ajustado')");
                    table.ForeignKey(
                        name: "fk_conteo_inventario_resultados_operaciones_inventario_empresa",
                        columns: x => new { x.empresa_id, x.operacion_id },
                        principalTable: "operaciones_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_conteo_inventario_resultados_productos_empresa_id_producto_",
                        columns: x => new { x.empresa_id, x.producto_id },
                        principalTable: "productos",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_operaciones_inventario_estante_id",
                table: "operaciones_inventario",
                column: "estante_id");

            migrationBuilder.CreateIndex(
                name: "ix_conteo_inventario_resultados_empresa_id_operacion_id",
                table: "conteo_inventario_resultados",
                columns: new[] { "empresa_id", "operacion_id" });

            migrationBuilder.CreateIndex(
                name: "ix_conteo_inventario_resultados_empresa_id_producto_id",
                table: "conteo_inventario_resultados",
                columns: new[] { "empresa_id", "producto_id" });

            migrationBuilder.AddForeignKey(
                name: "fk_operaciones_inventario_estantes_estante_id",
                table: "operaciones_inventario",
                column: "estante_id",
                principalTable: "estantes",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_operaciones_inventario_estantes_estante_id",
                table: "operaciones_inventario");

            migrationBuilder.DropTable(
                name: "conteo_inventario_resultados");

            migrationBuilder.DropIndex(
                name: "ix_operaciones_inventario_estante_id",
                table: "operaciones_inventario");

            migrationBuilder.DropColumn(
                name: "captura_json",
                table: "operaciones_inventario");

            migrationBuilder.DropColumn(
                name: "estante_id",
                table: "operaciones_inventario");

            migrationBuilder.DropColumn(
                name: "revision_inventario",
                table: "operaciones_inventario");
        }
    }
}
