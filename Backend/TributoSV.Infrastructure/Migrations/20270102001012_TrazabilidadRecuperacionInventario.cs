using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class TrazabilidadRecuperacionInventario : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_operacion_inventario_lineas_lineas_ingreso_inventario_empre",
                table: "operacion_inventario_lineas");

            migrationBuilder.AddColumn<bool>(
                name: "es_contrapartida_derivada",
                table: "operacion_inventario_lineas",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<long>(
                name: "ingreso_derivado_linea_id",
                table: "operacion_inventario_lineas",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "es_recuperacion",
                table: "lineas_ingreso_inventario",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("DROP INDEX ux_ingreso_series_empresa_producto; CREATE UNIQUE INDEX ux_ingreso_series_empresa_producto ON lineas_ingreso_inventario (empresa_id, producto_id, lower(serie)) WHERE serie IS NOT NULL AND NOT es_devolucion_cliente AND NOT es_reintegro_invalidacion AND NOT es_recuperacion;");

            migrationBuilder.CreateIndex(
                name: "ix_operacion_inventario_lineas_empresa_id_ingreso_derivado_lin",
                table: "operacion_inventario_lineas",
                columns: new[] { "empresa_id", "ingreso_derivado_linea_id" },
                unique: true,
                filter: "ingreso_derivado_linea_id IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_recuperacion",
                table: "lineas_ingreso_inventario",
                sql: "NOT es_recuperacion OR (NOT pendiente_disposicion AND NOT es_devolucion_cliente AND NOT es_reintegro_invalidacion)");

            migrationBuilder.AddForeignKey(
                name: "fk_operacion_inventario_lineas_lineas_ingreso_inventario_empre",
                table: "operacion_inventario_lineas",
                columns: new[] { "empresa_id", "ingreso_derivado_linea_id" },
                principalTable: "lineas_ingreso_inventario",
                principalColumns: new[] { "empresa_id", "id" },
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_operacion_inventario_lineas_lineas_ingreso_inventario_empre1",
                table: "operacion_inventario_lineas",
                columns: new[] { "empresa_id", "ingreso_linea_id" },
                principalTable: "lineas_ingreso_inventario",
                principalColumns: new[] { "empresa_id", "id" },
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DROP INDEX ux_ingreso_series_empresa_producto; CREATE UNIQUE INDEX ux_ingreso_series_empresa_producto ON lineas_ingreso_inventario (empresa_id, producto_id, lower(serie)) WHERE serie IS NOT NULL AND NOT es_devolucion_cliente AND NOT es_reintegro_invalidacion;");
            migrationBuilder.DropForeignKey(
                name: "fk_operacion_inventario_lineas_lineas_ingreso_inventario_empre",
                table: "operacion_inventario_lineas");

            migrationBuilder.DropForeignKey(
                name: "fk_operacion_inventario_lineas_lineas_ingreso_inventario_empre1",
                table: "operacion_inventario_lineas");

            migrationBuilder.DropIndex(
                name: "ix_operacion_inventario_lineas_empresa_id_ingreso_derivado_lin",
                table: "operacion_inventario_lineas");

            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_recuperacion",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropColumn(
                name: "es_contrapartida_derivada",
                table: "operacion_inventario_lineas");

            migrationBuilder.DropColumn(
                name: "ingreso_derivado_linea_id",
                table: "operacion_inventario_lineas");

            migrationBuilder.DropColumn(
                name: "es_recuperacion",
                table: "lineas_ingreso_inventario");

            migrationBuilder.AddForeignKey(
                name: "fk_operacion_inventario_lineas_lineas_ingreso_inventario_empre",
                table: "operacion_inventario_lineas",
                columns: new[] { "empresa_id", "ingreso_linea_id" },
                principalTable: "lineas_ingreso_inventario",
                principalColumns: new[] { "empresa_id", "id" },
                onDelete: ReferentialAction.Restrict);
        }
    }
}
