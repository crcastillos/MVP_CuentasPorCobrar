using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class IncorporarCatalogoTipoItem : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameTable(
                name: "tipos_item",
                newName: "CAT011");

            migrationBuilder.Sql("""ALTER TABLE "CAT011" RENAME CONSTRAINT pk_tipos_item TO pk_cat011;""");

            migrationBuilder.RenameIndex(
                name: "ix_tipos_item_codigo",
                table: "CAT011",
                newName: "ix_cat011_codigo");

            migrationBuilder.InsertData(
                table: "catalogos_maestros",
                columns: new[] { "codigo", "descripcion", "titulo" },
                values: new object[] { "CAT011", "Tipo de ítem", "CAT-011_Tipo_de_item.md" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "catalogos_maestros",
                keyColumn: "codigo",
                keyValue: "CAT011");

            migrationBuilder.RenameTable(
                name: "CAT011",
                newName: "tipos_item");

            migrationBuilder.Sql("ALTER TABLE tipos_item RENAME CONSTRAINT pk_cat011 TO pk_tipos_item;");

            migrationBuilder.RenameIndex(
                name: "ix_cat011_codigo",
                table: "tipos_item",
                newName: "ix_tipos_item_codigo");
        }
    }
}
