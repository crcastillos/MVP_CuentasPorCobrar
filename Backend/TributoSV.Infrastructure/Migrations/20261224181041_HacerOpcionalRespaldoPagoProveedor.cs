using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class HacerOpcionalRespaldoPagoProveedor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_pago_proveedor_respaldo",
                table: "pagos_proveedores");

            migrationBuilder.AlterColumn<string>(
                name: "evidencia_normalizada",
                table: "pagos_proveedores",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(150)",
                oldMaxLength: 150);

            migrationBuilder.AlterColumn<string>(
                name: "evidencia",
                table: "pagos_proveedores",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(150)",
                oldMaxLength: 150);

            migrationBuilder.AddCheckConstraint(
                name: "ck_pago_proveedor_respaldo",
                table: "pagos_proveedores",
                sql: "(evidencia IS NULL OR evidencia ~ '[^[:space:]]') AND revision > 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_pago_proveedor_respaldo",
                table: "pagos_proveedores");

            migrationBuilder.AlterColumn<string>(
                name: "evidencia_normalizada",
                table: "pagos_proveedores",
                type: "character varying(150)",
                maxLength: 150,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(150)",
                oldMaxLength: 150,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "evidencia",
                table: "pagos_proveedores",
                type: "character varying(150)",
                maxLength: 150,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(150)",
                oldMaxLength: 150,
                oldNullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_pago_proveedor_respaldo",
                table: "pagos_proveedores",
                sql: "evidencia ~ '[^[:space:]]' AND revision > 0");
        }
    }
}
