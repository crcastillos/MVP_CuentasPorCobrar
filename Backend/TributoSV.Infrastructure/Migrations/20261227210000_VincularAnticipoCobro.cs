using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class VincularAnticipoCobro : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "anticipo_id",
                table: "cobros_documentos",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_cobros_documentos_anticipo_id",
                table: "cobros_documentos",
                column: "anticipo_id",
                unique: true,
                filter: "anticipo_id IS NOT NULL");

            migrationBuilder.AddForeignKey(
                name: "fk_cobros_documentos_anticipos_presupuesto_anticipo_id",
                table: "cobros_documentos",
                column: "anticipo_id",
                principalTable: "anticipos_presupuesto",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_cobros_documentos_anticipos_presupuesto_anticipo_id",
                table: "cobros_documentos");

            migrationBuilder.DropIndex(
                name: "ix_cobros_documentos_anticipo_id",
                table: "cobros_documentos");

            migrationBuilder.DropColumn(
                name: "anticipo_id",
                table: "cobros_documentos");
        }
    }
}
