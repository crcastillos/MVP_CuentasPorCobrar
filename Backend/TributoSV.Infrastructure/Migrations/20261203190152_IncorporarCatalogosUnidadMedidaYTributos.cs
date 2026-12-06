using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class IncorporarCatalogosUnidadMedidaYTributos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "pk_unidades_medida",
                table: "unidades_medida");

            migrationBuilder.DropPrimaryKey(
                name: "pk_tributos",
                table: "tributos");

            migrationBuilder.RenameTable(
                name: "unidades_medida",
                newName: "CAT014");

            migrationBuilder.RenameTable(
                name: "tributos",
                newName: "CAT015");

            migrationBuilder.RenameIndex(
                name: "ix_unidades_medida_codigo",
                table: "CAT014",
                newName: "ix_cat014_codigo");

            migrationBuilder.RenameIndex(
                name: "ix_tributos_codigo",
                table: "CAT015",
                newName: "ix_cat015_codigo");

            migrationBuilder.AddPrimaryKey(
                name: "pk_cat014",
                table: "CAT014",
                column: "id");

            migrationBuilder.AddPrimaryKey(
                name: "pk_cat015",
                table: "CAT015",
                column: "id");

            migrationBuilder.InsertData(
                table: "catalogos_maestros",
                columns: new[] { "codigo", "descripcion", "titulo" },
                values: new object[,]
                {
                    { "CAT014", "Unidad de medida", "CAT-014_Unidad_de_Medida.md" },
                    { "CAT015", "Tributos", "CAT-015_Tributos.md" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropPrimaryKey(
                name: "pk_cat015",
                table: "CAT015");

            migrationBuilder.DropPrimaryKey(
                name: "pk_cat014",
                table: "CAT014");

            migrationBuilder.DeleteData(
                table: "catalogos_maestros",
                keyColumn: "codigo",
                keyValue: "CAT014");

            migrationBuilder.DeleteData(
                table: "catalogos_maestros",
                keyColumn: "codigo",
                keyValue: "CAT015");

            migrationBuilder.RenameTable(
                name: "CAT015",
                newName: "tributos");

            migrationBuilder.RenameTable(
                name: "CAT014",
                newName: "unidades_medida");

            migrationBuilder.RenameIndex(
                name: "ix_cat015_codigo",
                table: "tributos",
                newName: "ix_tributos_codigo");

            migrationBuilder.RenameIndex(
                name: "ix_cat014_codigo",
                table: "unidades_medida",
                newName: "ix_unidades_medida_codigo");

            migrationBuilder.AddPrimaryKey(
                name: "pk_tributos",
                table: "tributos",
                column: "id");

            migrationBuilder.AddPrimaryKey(
                name: "pk_unidades_medida",
                table: "unidades_medida",
                column: "id");
        }
    }
}
