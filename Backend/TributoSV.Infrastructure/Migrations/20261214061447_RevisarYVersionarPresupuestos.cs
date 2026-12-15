using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RevisarYVersionarPresupuestos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "estado",
                table: "presupuestos",
                type: "character varying(12)",
                maxLength: 12,
                nullable: false,
                defaultValue: "borrador");

            migrationBuilder.AddColumn<Guid>(
                name: "grupo_version",
                table: "presupuestos",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.Sql("""
                UPDATE presupuestos SET grupo_version = clave_creacion;
                ALTER TABLE presupuestos ALTER COLUMN grupo_version DROP DEFAULT;
                """);

            migrationBuilder.AddColumn<string>(
                name: "nombre_cliente_revisado",
                table: "presupuestos",
                type: "character varying(250)",
                maxLength: 250,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "numero_version",
                table: "presupuestos",
                type: "integer",
                nullable: false,
                defaultValue: 1);

            migrationBuilder.AddColumn<bool>(
                name: "puede_decidir_presupuestos",
                table: "pertenencias_empresa",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "presupuesto_eventos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    presupuesto_id = table.Column<long>(type: "bigint", nullable: false),
                    resultado_id = table.Column<long>(type: "bigint", nullable: true),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    accion = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    actor_id = table.Column<string>(type: "text", nullable: false),
                    fecha = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    texto = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_presupuesto_eventos", x => x.id);
                    table.ForeignKey(
                        name: "fk_presupuesto_eventos_asp_net_users_actor_id",
                        column: x => x.actor_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_presupuesto_eventos_presupuestos_empresa_id_presupuesto_id",
                        columns: x => new { x.empresa_id, x.presupuesto_id },
                        principalTable: "presupuestos",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_presupuesto_eventos_presupuestos_empresa_id_resultado_id",
                        columns: x => new { x.empresa_id, x.resultado_id },
                        principalTable: "presupuestos",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_presupuestos_empresa_id_grupo_version",
                table: "presupuestos",
                columns: new[] { "empresa_id", "grupo_version" },
                unique: true,
                filter: "estado IN ('borrador','enRevision')");

            migrationBuilder.CreateIndex(
                name: "ix_presupuestos_empresa_id_grupo_version_numero_version",
                table: "presupuestos",
                columns: new[] { "empresa_id", "grupo_version", "numero_version" },
                unique: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_presupuesto_estado",
                table: "presupuestos",
                sql: "numero_version > 0 AND estado IN ('borrador','enRevision','observado','aprobado','rechazado')");

            migrationBuilder.CreateIndex(
                name: "ix_presupuesto_eventos_actor_id",
                table: "presupuesto_eventos",
                column: "actor_id");

            migrationBuilder.CreateIndex(
                name: "ix_presupuesto_eventos_empresa_id_presupuesto_id_clave",
                table: "presupuesto_eventos",
                columns: new[] { "empresa_id", "presupuesto_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_presupuesto_eventos_empresa_id_resultado_id",
                table: "presupuesto_eventos",
                columns: new[] { "empresa_id", "resultado_id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM presupuesto_eventos) OR EXISTS (SELECT 1 FROM presupuestos WHERE numero_version > 1) THEN
                        RAISE EXCEPTION 'La reversión eliminaría historial de revisión de presupuestos.';
                    END IF;
                END $$;
                """);
            migrationBuilder.DropTable(
                name: "presupuesto_eventos");

            migrationBuilder.DropIndex(
                name: "ix_presupuestos_empresa_id_grupo_version",
                table: "presupuestos");

            migrationBuilder.DropIndex(
                name: "ix_presupuestos_empresa_id_grupo_version_numero_version",
                table: "presupuestos");

            migrationBuilder.DropCheckConstraint(
                name: "ck_presupuesto_estado",
                table: "presupuestos");

            migrationBuilder.DropColumn(
                name: "estado",
                table: "presupuestos");

            migrationBuilder.DropColumn(
                name: "grupo_version",
                table: "presupuestos");

            migrationBuilder.DropColumn(
                name: "nombre_cliente_revisado",
                table: "presupuestos");

            migrationBuilder.DropColumn(
                name: "numero_version",
                table: "presupuestos");

            migrationBuilder.DropColumn(
                name: "puede_decidir_presupuestos",
                table: "pertenencias_empresa");
        }
    }
}
