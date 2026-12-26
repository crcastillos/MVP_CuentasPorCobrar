using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AjustarRestriccionesRespaldoFiscal : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_cobertura_fiscal_cantidad",
                table: "coberturas_fiscales_devolucion");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cobertura_fiscal_cantidad",
                table: "coberturas_fiscales_devolucion",
                sql: "(linea_devolucion_id IS NULL AND documento_item_original_id IS NULL AND numero_item_fiscal IS NULL AND cantidad IS NULL)\nOR (linea_devolucion_id IS NOT NULL AND documento_item_original_id IS NOT NULL\n    AND numero_item_fiscal IS NOT NULL AND numero_item_fiscal > 0\n    AND cantidad IS NOT NULL AND cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_cobertura_fiscal_cantidad",
                table: "coberturas_fiscales_devolucion");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cobertura_fiscal_cantidad",
                table: "coberturas_fiscales_devolucion",
                sql: "(linea_devolucion_id IS NULL AND documento_item_original_id IS NULL AND numero_item_fiscal IS NULL AND cantidad IS NULL)\nOR (linea_devolucion_id IS NOT NULL AND documento_item_original_id IS NOT NULL AND numero_item_fiscal IS NOT NULL AND numero_item_fiscal > 0\n    AND cantidad IS NOT NULL AND cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4)");
        }
    }
}
