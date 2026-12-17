using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ConfigurarTiposControlProducto : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddCheckConstraint(
                name: "ck_productos_control_inventario",
                table: "productos",
                sql: "tipo_control_inventario IS NULL OR (tipo_item_codigo = '1' AND tipo_control_inventario IN ('NINGUNO', 'SERIE', 'LOTE', 'KIT')) OR (tipo_item_codigo = '2' AND tipo_control_inventario = 'SERVICIO')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_productos_control_inventario",
                table: "productos");
        }
    }
}
