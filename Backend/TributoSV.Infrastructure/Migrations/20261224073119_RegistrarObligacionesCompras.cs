using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarObligacionesCompras : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "cuentas_por_pagar",
                columns: table => new
                {
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_id = table.Column<long>(type: "bigint", nullable: false),
                    estado = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    condicion_documentada = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    condicion_operacion_id = table.Column<long>(type: "bigint", nullable: true),
                    vencimiento = table.Column<DateOnly>(type: "date", nullable: true),
                    revision = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cuentas_por_pagar", x => new { x.empresa_id, x.compra_id });
                    table.CheckConstraint("ck_cxp_estado", "estado IN ('pago_por_comprobar','pendiente_confirmado','sin_importe','excluida_pruebas')");
                    table.CheckConstraint("ck_cxp_revision", "revision >= 0");
                    table.ForeignKey(
                        name: "fk_cuentas_por_pagar_compras_empresa_id_compra_id",
                        columns: x => new { x.empresa_id, x.compra_id },
                        principalTable: "compras",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_cuentas_por_pagar_condiciones_operacion_condicion_operacion",
                        column: x => x.condicion_operacion_id,
                        principalTable: "condiciones_operacion",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "revisiones_cuenta_por_pagar",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    actor_id = table.Column<string>(type: "text", nullable: false),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    motivo = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    evidencia = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    antes = table.Column<string>(type: "jsonb", nullable: false),
                    despues = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_revisiones_cuenta_por_pagar", x => x.id);
                    table.CheckConstraint("ck_revision_cxp_motivo", "motivo ~ '[^[:space:]]'");
                    table.ForeignKey(
                        name: "fk_revisiones_cuenta_por_pagar_asp_net_users_actor_id",
                        column: x => x.actor_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_revisiones_cuenta_por_pagar_cuentas_por_pagar_empresa_id_co",
                        columns: x => new { x.empresa_id, x.compra_id },
                        principalTable: "cuentas_por_pagar",
                        principalColumns: new[] { "empresa_id", "compra_id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_compra_total_finito",
                table: "compras",
                sql: "scale(total) IS NOT NULL AND total >= 0");

            migrationBuilder.CreateIndex(
                name: "ix_cuentas_por_pagar_condicion_operacion_id",
                table: "cuentas_por_pagar",
                column: "condicion_operacion_id");

            migrationBuilder.CreateIndex(
                name: "ix_cuentas_por_pagar_empresa_id_estado_vencimiento",
                table: "cuentas_por_pagar",
                columns: new[] { "empresa_id", "estado", "vencimiento" });

            migrationBuilder.CreateIndex(
                name: "ix_revisiones_cuenta_por_pagar_actor_id",
                table: "revisiones_cuenta_por_pagar",
                column: "actor_id");

            migrationBuilder.CreateIndex(
                name: "ix_revisiones_cuenta_por_pagar_empresa_id_compra_id_clave",
                table: "revisiones_cuenta_por_pagar",
                columns: new[] { "empresa_id", "compra_id", "clave" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE cuentas_por_pagar, revisiones_cuenta_por_pagar IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM cuentas_por_pagar) THEN
                        RAISE EXCEPTION 'Existen fichas de Cuentas por Pagar. La reversión eliminaría su evidencia.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropTable(
                name: "revisiones_cuenta_por_pagar");

            migrationBuilder.DropTable(
                name: "cuentas_por_pagar");

            migrationBuilder.DropCheckConstraint(
                name: "ck_compra_total_finito",
                table: "compras");
        }
    }
}
