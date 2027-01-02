using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ReforzarIntegridadConteos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("CREATE UNIQUE INDEX ux_conteo_operacion_producto_unidad ON conteo_inventario_resultados (operacion_id, producto_id, coalesce(unidad, ''))");
            migrationBuilder.DropCheckConstraint(
                name: "ck_operacion_inventario_cantidad",
                table: "operacion_inventario_lineas");

            migrationBuilder.AddCheckConstraint(
                name: "ck_operacion_inventario_cantidad",
                table: "operacion_inventario_lineas",
                sql: "cantidad > 0 AND cantidad < 100000000000000 AND (fisico_referencia IS NULL OR fisico_referencia >= 0) AND (contado IS NULL OR contado >= 0)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_conteo_inventario_estado_contado",
                table: "conteo_inventario_resultados",
                sql: "(estado = 'sin_contar' AND contado IS NULL) OR (estado <> 'sin_contar' AND contado IS NOT NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_conteo_inventario_unidad",
                table: "conteo_inventario_resultados",
                sql: "unidad IS NULL OR btrim(unidad) <> ''");

            migrationBuilder.AddForeignKey(
                name: "fk_operaciones_inventario_empresas_empresa_id",
                table: "operaciones_inventario",
                column: "empresa_id",
                principalTable: "empresas",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP INDEX ux_conteo_operacion_producto_unidad");
            migrationBuilder.DropForeignKey(
                name: "fk_operaciones_inventario_empresas_empresa_id",
                table: "operaciones_inventario");

            migrationBuilder.DropCheckConstraint(
                name: "ck_operacion_inventario_cantidad",
                table: "operacion_inventario_lineas");

            migrationBuilder.DropCheckConstraint(
                name: "ck_conteo_inventario_estado_contado",
                table: "conteo_inventario_resultados");

            migrationBuilder.DropCheckConstraint(
                name: "ck_conteo_inventario_unidad",
                table: "conteo_inventario_resultados");

            migrationBuilder.AddCheckConstraint(
                name: "ck_operacion_inventario_cantidad",
                table: "operacion_inventario_lineas",
                sql: "cantidad >= 0 AND cantidad < 100000000000000 AND (fisico_referencia IS NULL OR fisico_referencia >= 0) AND (contado IS NULL OR contado >= 0)");
        }
    }
}
