using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AmpliarFichaFiscalEmpresa : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "nit_normalizado",
                table: "empresas",
                type: "character varying(14)",
                maxLength: 14,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(14)",
                oldMaxLength: 14);

            migrationBuilder.AddColumn<string>(
                name: "actividad",
                table: "empresas",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "cod_estable",
                table: "empresas",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "cod_punto_venta",
                table: "empresas",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "complemento",
                table: "empresas",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "correo_fiscal",
                table: "empresas",
                type: "character varying(250)",
                maxLength: 250,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "departamento",
                table: "empresas",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "distrito",
                table: "empresas",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "dui_normalizado",
                table: "empresas",
                type: "character varying(9)",
                maxLength: 9,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "identificador_fiscal",
                table: "empresas",
                type: "character varying(3)",
                maxLength: 3,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "municipio",
                table: "empresas",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "nombre_comercial",
                table: "empresas",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "nrc_normalizado",
                table: "empresas",
                type: "character varying(8)",
                maxLength: 8,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "telefono",
                table: "empresas",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "tipo_persona",
                table: "empresas",
                type: "character varying(1)",
                maxLength: 1,
                nullable: true);

            migrationBuilder.Sql("""
                INSERT INTO "CAT029" (codigo, nombre, activo, fuente, created_at, updated_at)
                VALUES ('1', 'Natural', TRUE, 'CAT-029_Tipo_de_persona.md', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
                       ('2', 'Jurídica', TRUE, 'CAT-029_Tipo_de_persona.md', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.CreateIndex(
                name: "ux_empresas_dui_normalizado",
                table: "empresas",
                column: "dui_normalizado",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ux_empresas_nrc_juridico",
                table: "empresas",
                column: "nrc_normalizado",
                unique: true,
                filter: "tipo_persona = '2' AND nrc_normalizado IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM empresas WHERE tipo_persona IS NOT NULL OR nit_normalizado IS NULL) THEN
                        RAISE EXCEPTION 'La reversión eliminaría fichas fiscales registradas.';
                    END IF;
                END $$;
                """);
            migrationBuilder.DropIndex(
                name: "ux_empresas_dui_normalizado",
                table: "empresas");

            migrationBuilder.DropIndex(
                name: "ux_empresas_nrc_juridico",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "actividad",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "cod_estable",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "cod_punto_venta",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "complemento",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "correo_fiscal",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "departamento",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "distrito",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "dui_normalizado",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "identificador_fiscal",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "municipio",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "nombre_comercial",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "nrc_normalizado",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "telefono",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "tipo_persona",
                table: "empresas");

            migrationBuilder.AlterColumn<string>(
                name: "nit_normalizado",
                table: "empresas",
                type: "character varying(14)",
                maxLength: 14,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(14)",
                oldMaxLength: 14,
                oldNullable: true);
        }
    }
}
