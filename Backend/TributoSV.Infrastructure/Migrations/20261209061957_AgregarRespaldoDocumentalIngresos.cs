using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarRespaldoDocumentalIngresos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "numero_documento_respaldo",
                table: "ingresos_inventario",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "observacion",
                table: "ingresos_inventario",
                type: "character varying(250)",
                maxLength: 250,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "tipo_documento_respaldo",
                table: "ingresos_inventario",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_respaldo_manual",
                table: "ingresos_inventario",
                sql: "(tipo_documento_respaldo IS NULL AND numero_documento_respaldo IS NULL)\nOR (compra_id IS NULL\n    AND tipo_documento_respaldo IS NOT NULL AND btrim(tipo_documento_respaldo) <> ''\n    AND numero_documento_respaldo IS NOT NULL AND btrim(numero_documento_respaldo) <> '')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_respaldo_manual",
                table: "ingresos_inventario");

            migrationBuilder.DropColumn(
                name: "numero_documento_respaldo",
                table: "ingresos_inventario");

            migrationBuilder.DropColumn(
                name: "observacion",
                table: "ingresos_inventario");

            migrationBuilder.DropColumn(
                name: "tipo_documento_respaldo",
                table: "ingresos_inventario");
        }
    }
}
