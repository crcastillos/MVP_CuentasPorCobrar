using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarProveedoresManuales : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "proveedores",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    tipo_persona = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    nombre_comercial = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    nit = table.Column<string>(type: "character varying(14)", maxLength: 14, nullable: true),
                    dui = table.Column<string>(type: "character varying(9)", maxLength: 9, nullable: true),
                    nrc = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    actividad = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    departamento = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    municipio = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    distrito = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    complemento = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    telefono = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: false),
                    correo = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    creado_por = table.Column<string>(type: "text", nullable: false),
                    creado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_proveedores", x => x.id);
                    table.CheckConstraint("ck_proveedores_datos", "length(btrim(nombre)) > 0 AND length(btrim(complemento)) > 0 AND length(btrim(telefono)) >= 8 AND length(btrim(correo)) >= 6");
                    table.CheckConstraint("ck_proveedores_documentos", "(nit IS NULL OR nit ~ '^([0-9]{9}|[0-9]{14})$') AND (dui IS NULL OR dui ~ '^[0-9]{9}$') AND nrc ~ '^[0-9]{2,8}$'");
                    table.CheckConstraint("ck_proveedores_identificacion", "(tipo_persona = '1' AND (nit IS NOT NULL OR dui IS NOT NULL)) OR (tipo_persona = '2' AND nit IS NOT NULL AND dui IS NULL)");
                    table.ForeignKey(
                        name: "fk_proveedores_actividades_economicas_actividad",
                        column: x => x.actividad,
                        principalTable: "CAT019",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_proveedores_departamentos_departamento",
                        column: x => x.departamento,
                        principalTable: "CAT012",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_proveedores_distritos_departamento_distrito",
                        columns: x => new { x.departamento, x.distrito },
                        principalTable: "CAT008",
                        principalColumns: new[] { "departamento", "codigo" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_proveedores_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_proveedores_municipios_departamento_municipio",
                        columns: x => new { x.departamento, x.municipio },
                        principalTable: "CAT013",
                        principalColumns: new[] { "departamento", "codigo" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_proveedores_tipos_persona_tipo_persona",
                        column: x => x.tipo_persona,
                        principalTable: "CAT029",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_proveedores_actividad",
                table: "proveedores",
                column: "actividad");

            migrationBuilder.CreateIndex(
                name: "ix_proveedores_departamento_distrito",
                table: "proveedores",
                columns: new[] { "departamento", "distrito" });

            migrationBuilder.CreateIndex(
                name: "ix_proveedores_departamento_municipio",
                table: "proveedores",
                columns: new[] { "departamento", "municipio" });

            migrationBuilder.CreateIndex(
                name: "ix_proveedores_empresa_id_nombre_id",
                table: "proveedores",
                columns: new[] { "empresa_id", "nombre", "id" });

            migrationBuilder.CreateIndex(
                name: "ix_proveedores_tipo_persona",
                table: "proveedores",
                column: "tipo_persona");

            migrationBuilder.CreateIndex(
                name: "ux_proveedores_empresa_dui",
                table: "proveedores",
                columns: new[] { "empresa_id", "dui" },
                unique: true,
                filter: "dui IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ux_proveedores_empresa_nit",
                table: "proveedores",
                columns: new[] { "empresa_id", "nit" },
                unique: true,
                filter: "nit IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ux_proveedores_empresa_nrc",
                table: "proveedores",
                columns: new[] { "empresa_id", "nrc" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "proveedores");
        }
    }
}
