using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class FixCatalogoIndicesUnicos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_municipios_codigo",
                table: "municipios");

            migrationBuilder.DropIndex(
                name: "ix_distritos_codigo",
                table: "distritos");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "ix_municipios_codigo",
                table: "municipios",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_distritos_codigo",
                table: "distritos",
                column: "codigo",
                unique: true);
        }
    }
}
