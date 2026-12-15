using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarNumeracionComercialPresupuestos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "numero_comercial",
                table: "presupuestos",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "presupuesto_series",
                columns: table => new
                {
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    siguiente_numero = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_presupuesto_series", x => x.empresa_id);
                    table.CheckConstraint("ck_presupuesto_serie_siguiente", "siguiente_numero > 0");
                    table.ForeignKey(
                        name: "fk_presupuesto_series_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_presupuesto_numero_comercial",
                table: "presupuestos",
                sql: "numero_comercial IS NULL OR (numero_version = 1 AND numero_comercial > 0)");

            migrationBuilder.Sql("""
                CREATE UNIQUE INDEX ux_presupuestos_empresa_referencia
                ON presupuestos (empresa_id, COALESCE(numero_comercial, id))
                WHERE numero_version = 1;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM presupuesto_series)
                        OR EXISTS (SELECT 1 FROM presupuestos WHERE numero_comercial IS NOT NULL) THEN
                        RAISE EXCEPTION 'La reversión eliminaría números comerciales de presupuestos';
                    END IF;
                END $$;
                DROP INDEX ux_presupuestos_empresa_referencia;
                """);

            migrationBuilder.DropTable(
                name: "presupuesto_series");

            migrationBuilder.DropCheckConstraint(
                name: "ck_presupuesto_numero_comercial",
                table: "presupuestos");

            migrationBuilder.DropColumn(
                name: "numero_comercial",
                table: "presupuestos");
        }
    }
}
