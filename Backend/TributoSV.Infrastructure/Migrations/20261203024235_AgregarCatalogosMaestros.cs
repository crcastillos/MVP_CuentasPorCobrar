using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarCatalogosMaestros : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            RenombrarCatalogo(migrationBuilder, "tipos_documento_identificacion", "CAT022", "codigo");

            RenombrarCatalogo(migrationBuilder, "municipios", "CAT013", "departamento_codigo");

            RenombrarCatalogo(migrationBuilder, "distritos", "CAT008", "departamento_codigo");

            RenombrarCatalogo(migrationBuilder, "departamentos", "CAT012", "codigo");

            RenombrarCatalogo(migrationBuilder, "actividades_economicas", "CAT019", "codigo");

            migrationBuilder.CreateTable(
                name: "CAT020",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cat020", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "CAT029",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cat029", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "CAT032",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cat032", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "catalogos_maestros",
                columns: table => new
                {
                    codigo = table.Column<string>(type: "character varying(6)", maxLength: 6, nullable: false),
                    titulo = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    descripcion = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_catalogos_maestros", x => x.codigo);
                });

            migrationBuilder.InsertData(
                table: "catalogos_maestros",
                columns: new[] { "codigo", "descripcion", "titulo" },
                values: new object[,]
                {
                    { "CAT008", "Distrito", "CAT-008_Distrito.md" },
                    { "CAT012", "Departamento", "CAT-012_Departamento.md" },
                    { "CAT013", "Municipio", "CAT-013_Municipio.md" },
                    { "CAT019", "Código de Actividad Económica", "CAT-019_Actividad_Economica.md" },
                    { "CAT020", "País", "CAT-020_Pais.md" },
                    { "CAT022", "Tipo de documento de identificación", "CAT-022_Tipo_de_documento_de_identificacion.md" },
                    { "CAT029", "Tipo de persona", "CAT-029_Tipo_de_persona.md" },
                    { "CAT032", "Domicilio Fiscal", "CAT-032_Domicilio_Fiscal.md" }
                });

            migrationBuilder.CreateIndex(
                name: "ix_cat020_codigo",
                table: "CAT020",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_cat029_codigo",
                table: "CAT029",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_cat032_codigo",
                table: "CAT032",
                column: "codigo",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CAT020");

            migrationBuilder.DropTable(
                name: "CAT029");

            migrationBuilder.DropTable(
                name: "CAT032");

            migrationBuilder.DropTable(
                name: "catalogos_maestros");

            RenombrarCatalogo(migrationBuilder, "CAT022", "tipos_documento_identificacion", "codigo");

            RenombrarCatalogo(migrationBuilder, "CAT019", "actividades_economicas", "codigo");

            RenombrarCatalogo(migrationBuilder, "CAT013", "municipios", "departamento_codigo");

            RenombrarCatalogo(migrationBuilder, "CAT012", "departamentos", "codigo");

            RenombrarCatalogo(migrationBuilder, "CAT008", "distritos", "departamento_codigo");
        }

        private static void RenombrarCatalogo(MigrationBuilder migrationBuilder, string anterior, string nuevo, string sufijoIndice)
        {
            migrationBuilder.RenameTable(name: anterior, newName: nuevo);
            var nombresAnteriores = anterior.ToLowerInvariant();
            var nombresNuevos = nuevo.ToLowerInvariant();
            migrationBuilder.Sql($"ALTER TABLE \"{nuevo}\" RENAME CONSTRAINT pk_{nombresAnteriores} TO pk_{nombresNuevos};");
            migrationBuilder.RenameIndex(
                name: $"ix_{nombresAnteriores}_{sufijoIndice}",
                table: nuevo,
                newName: $"ix_{nombresNuevos}_{sufijoIndice}");
        }
    }
}
