using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class PermitirReferenciaBancariaCompartidaEnAnticipos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ux_anticipos_empresa_ambito_referencia",
                table: "anticipos_presupuesto");

            migrationBuilder.AddColumn<string>(
                name: "comentario_referencia_compartida",
                table: "anticipos_presupuesto",
                type: "character varying(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "ix_anticipos_empresa_ambito_referencia",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "ambito_referencia", "referencia_normalizada" });

            migrationBuilder.CreateIndex(
                name: "ux_anticipos_empresa_ambito_referencia",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "ambito_referencia", "referencia_normalizada" },
                unique: true,
                filter: "comentario_referencia_compartida IS NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_anticipo_referencia_compartida",
                table: "anticipos_presupuesto",
                sql: "comentario_referencia_compartida IS NULL OR (institucion_bancaria_id IS NOT NULL AND comentario_referencia_compartida ~ '[^[:space:]]')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE anticipos_presupuesto IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM anticipos_presupuesto WHERE comentario_referencia_compartida IS NOT NULL) THEN
                        RAISE EXCEPTION 'Existen anticipos con referencia compartida. La reversión eliminaría evidencia de auditoría.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropIndex(
                name: "ix_anticipos_empresa_ambito_referencia",
                table: "anticipos_presupuesto");

            migrationBuilder.DropIndex(
                name: "ux_anticipos_empresa_ambito_referencia",
                table: "anticipos_presupuesto");

            migrationBuilder.DropCheckConstraint(
                name: "ck_anticipo_referencia_compartida",
                table: "anticipos_presupuesto");

            migrationBuilder.DropColumn(
                name: "comentario_referencia_compartida",
                table: "anticipos_presupuesto");

            migrationBuilder.CreateIndex(
                name: "ux_anticipos_empresa_ambito_referencia",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "ambito_referencia", "referencia_normalizada" },
                unique: true);
        }
    }
}
