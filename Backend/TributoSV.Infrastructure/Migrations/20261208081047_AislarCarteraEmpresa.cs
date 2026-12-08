using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AislarCarteraEmpresa : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_receptores_nit",
                table: "receptores");

            migrationBuilder.DropIndex(
                name: "ix_receptores_tipo_documento_num_documento",
                table: "receptores");

            migrationBuilder.DropIndex(
                name: "ix_emisores_nit",
                table: "emisores");

            migrationBuilder.DropIndex(
                name: "ix_documentos_codigo_generacion",
                table: "documentos");

            migrationBuilder.DropIndex(
                name: "ix_clientes_nrc_normalizado",
                table: "clientes");

            migrationBuilder.DropIndex(
                name: "ix_clientes_tipo_documento_identificacion_normalizada",
                table: "clientes");

            migrationBuilder.AddColumn<long>(
                name: "empresa_id",
                table: "receptores",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "cartera_habilitada",
                table: "empresas",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<long>(
                name: "empresa_id",
                table: "emisores",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "empresa_id",
                table: "documentos",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "empresa_id",
                table: "clientes",
                type: "bigint",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "cortes_cartera_empresa",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    entrante_id = table.Column<string>(type: "text", nullable: false),
                    saliente_id = table.Column<string>(type: "text", nullable: false),
                    operador_id = table.Column<string>(type: "text", nullable: false),
                    ejecutado_por_db = table.Column<string>(type: "text", nullable: false),
                    version_filas = table.Column<string>(type: "text", nullable: false),
                    saliente_reservada = table.Column<bool>(type: "boolean", nullable: false),
                    documentos = table.Column<long[]>(type: "bigint[]", nullable: false),
                    clientes = table.Column<long[]>(type: "bigint[]", nullable: false),
                    emisores = table.Column<long[]>(type: "bigint[]", nullable: false),
                    receptores = table.Column<long[]>(type: "bigint[]", nullable: false),
                    aplicado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    revertido_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    revertido_por_id = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cortes_cartera_empresa", x => x.id);
                    table.ForeignKey(
                        name: "fk_cortes_cartera_empresa_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_receptores_empresa_id_nit",
                table: "receptores",
                columns: new[] { "empresa_id", "nit" },
                unique: true,
                filter: "empresa_id IS NOT NULL AND nit IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_receptores_empresa_id_tipo_documento_num_documento",
                table: "receptores",
                columns: new[] { "empresa_id", "tipo_documento", "num_documento" },
                unique: true,
                filter: "empresa_id IS NOT NULL AND tipo_documento IS NOT NULL AND num_documento IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_receptores_nit",
                table: "receptores",
                column: "nit",
                unique: true,
                filter: "empresa_id IS NULL AND nit IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_receptores_tipo_documento_num_documento",
                table: "receptores",
                columns: new[] { "tipo_documento", "num_documento" },
                unique: true,
                filter: "empresa_id IS NULL AND tipo_documento IS NOT NULL AND num_documento IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_emisores_empresa_id_nit",
                table: "emisores",
                columns: new[] { "empresa_id", "nit" },
                unique: true,
                filter: "empresa_id IS NOT NULL AND nit IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_emisores_nit",
                table: "emisores",
                column: "nit",
                unique: true,
                filter: "empresa_id IS NULL AND nit IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_codigo_generacion",
                table: "documentos",
                column: "codigo_generacion",
                unique: true,
                filter: "empresa_id IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_empresa_id_codigo_generacion",
                table: "documentos",
                columns: new[] { "empresa_id", "codigo_generacion" },
                unique: true,
                filter: "empresa_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_empresa_id_fecha_emision",
                table: "documentos",
                columns: new[] { "empresa_id", "fecha_emision" });

            migrationBuilder.CreateIndex(
                name: "ix_clientes_empresa_id_nrc_normalizado",
                table: "clientes",
                columns: new[] { "empresa_id", "nrc_normalizado" },
                unique: true,
                filter: "empresa_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_clientes_empresa_id_tipo_documento_identificacion_normaliza",
                table: "clientes",
                columns: new[] { "empresa_id", "tipo_documento", "identificacion_normalizada" },
                unique: true,
                filter: "empresa_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_clientes_nrc_normalizado",
                table: "clientes",
                column: "nrc_normalizado",
                unique: true,
                filter: "empresa_id IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_clientes_tipo_documento_identificacion_normalizada",
                table: "clientes",
                columns: new[] { "tipo_documento", "identificacion_normalizada" },
                unique: true,
                filter: "empresa_id IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_cortes_cartera_empresa_empresa_id",
                table: "cortes_cartera_empresa",
                column: "empresa_id",
                unique: true,
                filter: "revertido_en_utc IS NULL");

            migrationBuilder.AddForeignKey(
                name: "fk_clientes_empresas_empresa_id",
                table: "clientes",
                column: "empresa_id",
                principalTable: "empresas",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_documentos_empresas_empresa_id",
                table: "documentos",
                column: "empresa_id",
                principalTable: "empresas",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_emisores_empresas_empresa_id",
                table: "emisores",
                column: "empresa_id",
                principalTable: "empresas",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_receptores_empresas_empresa_id",
                table: "receptores",
                column: "empresa_id",
                principalTable: "empresas",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM cortes_cartera_empresa)
                       OR EXISTS (SELECT 1 FROM empresas WHERE cartera_habilitada)
                       OR EXISTS (SELECT 1 FROM documentos WHERE empresa_id IS NOT NULL)
                       OR EXISTS (SELECT 1 FROM clientes WHERE empresa_id IS NOT NULL)
                       OR EXISTS (SELECT 1 FROM emisores WHERE empresa_id IS NOT NULL)
                       OR EXISTS (SELECT 1 FROM receptores WHERE empresa_id IS NOT NULL) THEN
                        RAISE EXCEPTION 'No se puede eliminar el ámbito de las carteras ni su evidencia.';
                    END IF;
                END $$;
                """);
            migrationBuilder.DropForeignKey(
                name: "fk_clientes_empresas_empresa_id",
                table: "clientes");

            migrationBuilder.DropForeignKey(
                name: "fk_documentos_empresas_empresa_id",
                table: "documentos");

            migrationBuilder.DropForeignKey(
                name: "fk_emisores_empresas_empresa_id",
                table: "emisores");

            migrationBuilder.DropForeignKey(
                name: "fk_receptores_empresas_empresa_id",
                table: "receptores");

            migrationBuilder.DropTable(
                name: "cortes_cartera_empresa");

            migrationBuilder.DropIndex(
                name: "ix_receptores_empresa_id_nit",
                table: "receptores");

            migrationBuilder.DropIndex(
                name: "ix_receptores_empresa_id_tipo_documento_num_documento",
                table: "receptores");

            migrationBuilder.DropIndex(
                name: "ix_receptores_nit",
                table: "receptores");

            migrationBuilder.DropIndex(
                name: "ix_receptores_tipo_documento_num_documento",
                table: "receptores");

            migrationBuilder.DropIndex(
                name: "ix_emisores_empresa_id_nit",
                table: "emisores");

            migrationBuilder.DropIndex(
                name: "ix_emisores_nit",
                table: "emisores");

            migrationBuilder.DropIndex(
                name: "ix_documentos_codigo_generacion",
                table: "documentos");

            migrationBuilder.DropIndex(
                name: "ix_documentos_empresa_id_codigo_generacion",
                table: "documentos");

            migrationBuilder.DropIndex(
                name: "ix_documentos_empresa_id_fecha_emision",
                table: "documentos");

            migrationBuilder.DropIndex(
                name: "ix_clientes_empresa_id_nrc_normalizado",
                table: "clientes");

            migrationBuilder.DropIndex(
                name: "ix_clientes_empresa_id_tipo_documento_identificacion_normaliza",
                table: "clientes");

            migrationBuilder.DropIndex(
                name: "ix_clientes_nrc_normalizado",
                table: "clientes");

            migrationBuilder.DropIndex(
                name: "ix_clientes_tipo_documento_identificacion_normalizada",
                table: "clientes");

            migrationBuilder.DropColumn(
                name: "empresa_id",
                table: "receptores");

            migrationBuilder.DropColumn(
                name: "cartera_habilitada",
                table: "empresas");

            migrationBuilder.DropColumn(
                name: "empresa_id",
                table: "emisores");

            migrationBuilder.DropColumn(
                name: "empresa_id",
                table: "documentos");

            migrationBuilder.DropColumn(
                name: "empresa_id",
                table: "clientes");

            migrationBuilder.CreateIndex(
                name: "ix_receptores_nit",
                table: "receptores",
                column: "nit",
                unique: true,
                filter: "nit IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_receptores_tipo_documento_num_documento",
                table: "receptores",
                columns: new[] { "tipo_documento", "num_documento" },
                unique: true,
                filter: "tipo_documento IS NOT NULL AND num_documento IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_emisores_nit",
                table: "emisores",
                column: "nit",
                unique: true,
                filter: "nit IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_codigo_generacion",
                table: "documentos",
                column: "codigo_generacion",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_clientes_nrc_normalizado",
                table: "clientes",
                column: "nrc_normalizado",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_clientes_tipo_documento_identificacion_normalizada",
                table: "clientes",
                columns: new[] { "tipo_documento", "identificacion_normalizada" },
                unique: true);
        }
    }
}
