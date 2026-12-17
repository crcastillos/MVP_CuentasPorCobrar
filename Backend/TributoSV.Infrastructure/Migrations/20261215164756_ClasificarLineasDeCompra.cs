using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ClasificarLineasDeCompra : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "compra_linea_id",
                table: "lineas_ingreso_inventario",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "compra_lineas",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    compra_id = table.Column<long>(type: "bigint", nullable: false),
                    numero = table.Column<int>(type: "integer", nullable: false),
                    descripcion = table.Column<string>(type: "text", nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: false),
                    destino = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_compra_lineas", x => x.id);
                    table.CheckConstraint("ck_compra_lineas_destino", "destino IN ('inventario', 'gasto')");
                    table.ForeignKey(
                        name: "fk_compra_lineas_compras_compra_id",
                        column: x => x.compra_id,
                        principalTable: "compras",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_lineas_ingreso_inventario_compra_linea_id",
                table: "lineas_ingreso_inventario",
                column: "compra_linea_id");

            migrationBuilder.CreateIndex(
                name: "ix_compra_lineas_compra_id_numero",
                table: "compra_lineas",
                columns: new[] { "compra_id", "numero" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "fk_lineas_ingreso_inventario_linea_compra_compra_linea_id",
                table: "lineas_ingreso_inventario",
                column: "compra_linea_id",
                principalTable: "compra_lineas",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_lineas_ingreso_inventario_linea_compra_compra_linea_id",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropTable(
                name: "compra_lineas");

            migrationBuilder.DropIndex(
                name: "ix_lineas_ingreso_inventario_compra_linea_id",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropColumn(
                name: "compra_linea_id",
                table: "lineas_ingreso_inventario");
        }
    }
}
