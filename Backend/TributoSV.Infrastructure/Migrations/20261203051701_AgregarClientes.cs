using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarClientes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddUniqueConstraint(
                name: "ak_domicilios_fiscales_codigo",
                table: "CAT032",
                column: "codigo");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_tipos_persona_codigo",
                table: "CAT029",
                column: "codigo");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_tipos_documento_identificacion_codigo",
                table: "CAT022",
                column: "codigo");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_paises_codigo",
                table: "CAT020",
                column: "codigo");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_actividades_economicas_codigo",
                table: "CAT019",
                column: "codigo");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_municipios_departamento_codigo",
                table: "CAT013",
                columns: new[] { "departamento", "codigo" });

            migrationBuilder.AddUniqueConstraint(
                name: "ak_departamentos_codigo",
                table: "CAT012",
                column: "codigo");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_distritos_departamento_codigo",
                table: "CAT008",
                columns: new[] { "departamento", "codigo" });

            migrationBuilder.CreateTable(
                name: "clientes",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    nombre_comercial = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    tipo_documento = table.Column<string>(type: "character varying(20)", nullable: false),
                    numero_documento = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    identificacion_normalizada = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nrc = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: true),
                    nrc_normalizado = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: true),
                    actividad = table.Column<string>(type: "character varying(20)", nullable: true),
                    pais = table.Column<string>(type: "character varying(20)", nullable: true),
                    tipo_persona = table.Column<string>(type: "character varying(20)", nullable: true),
                    domicilio_fiscal = table.Column<string>(type: "character varying(20)", nullable: true),
                    departamento = table.Column<string>(type: "character varying(20)", nullable: true),
                    municipio = table.Column<string>(type: "character varying(20)", nullable: true),
                    distrito = table.Column<string>(type: "character varying(20)", nullable: true),
                    complemento = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: true),
                    telefono = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    correo = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    activo = table.Column<bool>(type: "boolean", nullable: false),
                    creado_por = table.Column<string>(type: "text", nullable: false),
                    actualizado_por = table.Column<string>(type: "text", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_clientes", x => x.id);
                    table.ForeignKey(
                        name: "fk_clientes_actividades_economicas_actividad",
                        column: x => x.actividad,
                        principalTable: "CAT019",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_clientes_departamentos_departamento",
                        column: x => x.departamento,
                        principalTable: "CAT012",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_clientes_distritos_departamento_distrito",
                        columns: x => new { x.departamento, x.distrito },
                        principalTable: "CAT008",
                        principalColumns: new[] { "departamento", "codigo" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_clientes_domicilios_fiscales_domicilio_fiscal",
                        column: x => x.domicilio_fiscal,
                        principalTable: "CAT032",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_clientes_municipios_departamento_municipio",
                        columns: x => new { x.departamento, x.municipio },
                        principalTable: "CAT013",
                        principalColumns: new[] { "departamento", "codigo" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_clientes_paises_pais",
                        column: x => x.pais,
                        principalTable: "CAT020",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_clientes_tipos_documento_identificacion_tipo_documento",
                        column: x => x.tipo_documento,
                        principalTable: "CAT022",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_clientes_tipos_persona_tipo_persona",
                        column: x => x.tipo_persona,
                        principalTable: "CAT029",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "clientes_estado_auditoria",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    cliente_id = table.Column<long>(type: "bigint", nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false),
                    usuario_id = table.Column<string>(type: "text", nullable: false),
                    fecha = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_clientes_estado_auditoria", x => x.id);
                    table.ForeignKey(
                        name: "fk_clientes_estado_auditoria_clientes_cliente_id",
                        column: x => x.cliente_id,
                        principalTable: "clientes",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_clientes_actividad",
                table: "clientes",
                column: "actividad");

            migrationBuilder.CreateIndex(
                name: "ix_clientes_departamento_distrito",
                table: "clientes",
                columns: new[] { "departamento", "distrito" });

            migrationBuilder.CreateIndex(
                name: "ix_clientes_departamento_municipio",
                table: "clientes",
                columns: new[] { "departamento", "municipio" });

            migrationBuilder.CreateIndex(
                name: "ix_clientes_domicilio_fiscal",
                table: "clientes",
                column: "domicilio_fiscal");

            migrationBuilder.CreateIndex(
                name: "ix_clientes_nombre",
                table: "clientes",
                column: "nombre");

            migrationBuilder.CreateIndex(
                name: "ix_clientes_nrc_normalizado",
                table: "clientes",
                column: "nrc_normalizado",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_clientes_pais",
                table: "clientes",
                column: "pais");

            migrationBuilder.CreateIndex(
                name: "ix_clientes_tipo_documento_identificacion_normalizada",
                table: "clientes",
                columns: new[] { "tipo_documento", "identificacion_normalizada" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_clientes_tipo_persona",
                table: "clientes",
                column: "tipo_persona");

            migrationBuilder.CreateIndex(
                name: "ix_clientes_estado_auditoria_cliente_id_fecha",
                table: "clientes_estado_auditoria",
                columns: new[] { "cliente_id", "fecha" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "clientes_estado_auditoria");

            migrationBuilder.DropTable(
                name: "clientes");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_domicilios_fiscales_codigo",
                table: "CAT032");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_tipos_persona_codigo",
                table: "CAT029");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_tipos_documento_identificacion_codigo",
                table: "CAT022");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_paises_codigo",
                table: "CAT020");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_actividades_economicas_codigo",
                table: "CAT019");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_municipios_departamento_codigo",
                table: "CAT013");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_departamentos_codigo",
                table: "CAT012");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_distritos_departamento_codigo",
                table: "CAT008");
        }
    }
}
