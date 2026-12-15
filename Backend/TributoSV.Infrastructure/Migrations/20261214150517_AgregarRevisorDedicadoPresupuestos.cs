using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarRevisorDedicadoPresupuestos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "solo_revision_presupuestos",
                table: "pertenencias_empresa",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM pertenencias_empresa WHERE solo_revision_presupuestos) THEN
                        RAISE EXCEPTION 'La reversión eliminaría la restricción de acceso de un revisor dedicado.';
                    END IF;
                END $$;
                """);
            migrationBuilder.DropColumn(
                name: "solo_revision_presupuestos",
                table: "pertenencias_empresa");
        }
    }
}
