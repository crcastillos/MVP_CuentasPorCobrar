using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RestringirBorradoCatalogosMaestros : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT008', 'Distrito', 'CAT-008_Distrito.md'
                WHERE EXISTS (SELECT 1 FROM "CAT008")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT011', 'Tipo de ítem', 'CAT-011_Tipo_de_item.md'
                WHERE EXISTS (SELECT 1 FROM "CAT011")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT012', 'Departamento', 'CAT-012_Departamento.md'
                WHERE EXISTS (SELECT 1 FROM "CAT012")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT013', 'Municipio', 'CAT-013_Municipio.md'
                WHERE EXISTS (SELECT 1 FROM "CAT013")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT014', 'Unidad de medida', 'CAT-014_Unidad_de_Medida.md'
                WHERE EXISTS (SELECT 1 FROM "CAT014")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT015', 'Tributos', 'CAT-015_Tributos.md'
                WHERE EXISTS (SELECT 1 FROM "CAT015")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT019', 'Código de Actividad Económica', 'CAT-019_Actividad_Economica.md'
                WHERE EXISTS (SELECT 1 FROM "CAT019")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT020', 'País', 'CAT-020_Pais.md'
                WHERE EXISTS (SELECT 1 FROM "CAT020")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT022', 'Tipo de documento de identificación', 'CAT-022_Tipo_de_documento_de_identificacion.md'
                WHERE EXISTS (SELECT 1 FROM "CAT022")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT029', 'Tipo de persona', 'CAT-029_Tipo_de_persona.md'
                WHERE EXISTS (SELECT 1 FROM "CAT029")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.Sql("""
                INSERT INTO catalogos_maestros (codigo, descripcion, titulo)
                SELECT 'CAT032', 'Domicilio Fiscal', 'CAT-032_Domicilio_Fiscal.md'
                WHERE EXISTS (SELECT 1 FROM "CAT032")
                ON CONFLICT (codigo) DO NOTHING;
                """);

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT032",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT032");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT029",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT029");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT022",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT022");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT020",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT020");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT019",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT019");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT015",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT015");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT014",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT014");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT013",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT013");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT012",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT012");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT011",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT011");

            migrationBuilder.AddColumn<string>(
                name: "catalogo_codigo",
                table: "CAT008",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "CAT008");

            migrationBuilder.CreateIndex(
                name: "ix_cat032_catalogo_codigo",
                table: "CAT032",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat032_catalogo_codigo",
                table: "CAT032",
                sql: "catalogo_codigo = 'CAT032'");

            migrationBuilder.CreateIndex(
                name: "ix_cat029_catalogo_codigo",
                table: "CAT029",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat029_catalogo_codigo",
                table: "CAT029",
                sql: "catalogo_codigo = 'CAT029'");

            migrationBuilder.CreateIndex(
                name: "ix_cat022_catalogo_codigo",
                table: "CAT022",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat022_catalogo_codigo",
                table: "CAT022",
                sql: "catalogo_codigo = 'CAT022'");

            migrationBuilder.CreateIndex(
                name: "ix_cat020_catalogo_codigo",
                table: "CAT020",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat020_catalogo_codigo",
                table: "CAT020",
                sql: "catalogo_codigo = 'CAT020'");

            migrationBuilder.CreateIndex(
                name: "ix_cat019_catalogo_codigo",
                table: "CAT019",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat019_catalogo_codigo",
                table: "CAT019",
                sql: "catalogo_codigo = 'CAT019'");

            migrationBuilder.CreateIndex(
                name: "ix_cat015_catalogo_codigo",
                table: "CAT015",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat015_catalogo_codigo",
                table: "CAT015",
                sql: "catalogo_codigo = 'CAT015'");

            migrationBuilder.CreateIndex(
                name: "ix_cat014_catalogo_codigo",
                table: "CAT014",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat014_catalogo_codigo",
                table: "CAT014",
                sql: "catalogo_codigo = 'CAT014'");

            migrationBuilder.CreateIndex(
                name: "ix_cat013_catalogo_codigo",
                table: "CAT013",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat013_catalogo_codigo",
                table: "CAT013",
                sql: "catalogo_codigo = 'CAT013'");

            migrationBuilder.CreateIndex(
                name: "ix_cat012_catalogo_codigo",
                table: "CAT012",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat012_catalogo_codigo",
                table: "CAT012",
                sql: "catalogo_codigo = 'CAT012'");

            migrationBuilder.CreateIndex(
                name: "ix_cat011_catalogo_codigo",
                table: "CAT011",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat011_catalogo_codigo",
                table: "CAT011",
                sql: "catalogo_codigo = 'CAT011'");

            migrationBuilder.CreateIndex(
                name: "ix_cat008_catalogo_codigo",
                table: "CAT008",
                column: "catalogo_codigo");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cat008_catalogo_codigo",
                table: "CAT008",
                sql: "catalogo_codigo = 'CAT008'");

            migrationBuilder.AddForeignKey(
                name: "fk_cat008_catalogos_maestros_catalogo_codigo",
                table: "CAT008",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat011_catalogos_maestros_catalogo_codigo",
                table: "CAT011",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat012_catalogos_maestros_catalogo_codigo",
                table: "CAT012",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat013_catalogos_maestros_catalogo_codigo",
                table: "CAT013",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat014_catalogos_maestros_catalogo_codigo",
                table: "CAT014",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat015_catalogos_maestros_catalogo_codigo",
                table: "CAT015",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat019_catalogos_maestros_catalogo_codigo",
                table: "CAT019",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat020_catalogos_maestros_catalogo_codigo",
                table: "CAT020",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat022_catalogos_maestros_catalogo_codigo",
                table: "CAT022",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat029_catalogos_maestros_catalogo_codigo",
                table: "CAT029",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_cat032_catalogos_maestros_catalogo_codigo",
                table: "CAT032",
                column: "catalogo_codigo",
                principalTable: "catalogos_maestros",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_cat008_catalogos_maestros_catalogo_codigo",
                table: "CAT008");

            migrationBuilder.DropForeignKey(
                name: "fk_cat011_catalogos_maestros_catalogo_codigo",
                table: "CAT011");

            migrationBuilder.DropForeignKey(
                name: "fk_cat012_catalogos_maestros_catalogo_codigo",
                table: "CAT012");

            migrationBuilder.DropForeignKey(
                name: "fk_cat013_catalogos_maestros_catalogo_codigo",
                table: "CAT013");

            migrationBuilder.DropForeignKey(
                name: "fk_cat014_catalogos_maestros_catalogo_codigo",
                table: "CAT014");

            migrationBuilder.DropForeignKey(
                name: "fk_cat015_catalogos_maestros_catalogo_codigo",
                table: "CAT015");

            migrationBuilder.DropForeignKey(
                name: "fk_cat019_catalogos_maestros_catalogo_codigo",
                table: "CAT019");

            migrationBuilder.DropForeignKey(
                name: "fk_cat020_catalogos_maestros_catalogo_codigo",
                table: "CAT020");

            migrationBuilder.DropForeignKey(
                name: "fk_cat022_catalogos_maestros_catalogo_codigo",
                table: "CAT022");

            migrationBuilder.DropForeignKey(
                name: "fk_cat029_catalogos_maestros_catalogo_codigo",
                table: "CAT029");

            migrationBuilder.DropForeignKey(
                name: "fk_cat032_catalogos_maestros_catalogo_codigo",
                table: "CAT032");

            migrationBuilder.DropIndex(
                name: "ix_cat032_catalogo_codigo",
                table: "CAT032");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat032_catalogo_codigo",
                table: "CAT032");

            migrationBuilder.DropIndex(
                name: "ix_cat029_catalogo_codigo",
                table: "CAT029");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat029_catalogo_codigo",
                table: "CAT029");

            migrationBuilder.DropIndex(
                name: "ix_cat022_catalogo_codigo",
                table: "CAT022");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat022_catalogo_codigo",
                table: "CAT022");

            migrationBuilder.DropIndex(
                name: "ix_cat020_catalogo_codigo",
                table: "CAT020");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat020_catalogo_codigo",
                table: "CAT020");

            migrationBuilder.DropIndex(
                name: "ix_cat019_catalogo_codigo",
                table: "CAT019");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat019_catalogo_codigo",
                table: "CAT019");

            migrationBuilder.DropIndex(
                name: "ix_cat015_catalogo_codigo",
                table: "CAT015");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat015_catalogo_codigo",
                table: "CAT015");

            migrationBuilder.DropIndex(
                name: "ix_cat014_catalogo_codigo",
                table: "CAT014");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat014_catalogo_codigo",
                table: "CAT014");

            migrationBuilder.DropIndex(
                name: "ix_cat013_catalogo_codigo",
                table: "CAT013");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat013_catalogo_codigo",
                table: "CAT013");

            migrationBuilder.DropIndex(
                name: "ix_cat012_catalogo_codigo",
                table: "CAT012");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat012_catalogo_codigo",
                table: "CAT012");

            migrationBuilder.DropIndex(
                name: "ix_cat011_catalogo_codigo",
                table: "CAT011");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat011_catalogo_codigo",
                table: "CAT011");

            migrationBuilder.DropIndex(
                name: "ix_cat008_catalogo_codigo",
                table: "CAT008");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cat008_catalogo_codigo",
                table: "CAT008");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT032");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT029");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT022");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT020");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT019");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT015");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT014");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT013");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT012");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT011");

            migrationBuilder.DropColumn(
                name: "catalogo_codigo",
                table: "CAT008");
        }
    }
}
