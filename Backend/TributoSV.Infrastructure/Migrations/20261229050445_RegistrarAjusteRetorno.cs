using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarAjusteRetorno : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ajustes_retorno",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    respaldo_id = table.Column<long>(type: "bigint", nullable: false),
                    importe = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    excedente_inicial = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    evidencia = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    actor_id = table.Column<string>(type: "text", nullable: false),
                    registrado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ajustes_retorno", x => x.id);
                    table.CheckConstraint("ck_ajuste_retorno_estado", "estado IN ('aplicado','por_conciliar') AND (estado <> 'aplicado' OR excedente_inicial = 0)");
                    table.CheckConstraint("ck_ajuste_retorno_importe", "importe > 0 AND importe < 10000000000000000 AND scale(importe) <= 2 AND excedente_inicial >= 0 AND excedente_inicial <= importe");
                    table.ForeignKey(
                        name: "fk_ajustes_retorno_asp_net_users_actor_id",
                        column: x => x.actor_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_ajustes_retorno_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_ajustes_retorno_respaldo_fiscal_devolucion_empresa_id_respa",
                        columns: x => new { x.empresa_id, x.respaldo_id },
                        principalTable: "respaldos_fiscales_devolucion",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_ajustes_retorno_actor_id",
                table: "ajustes_retorno",
                column: "actor_id");

            migrationBuilder.CreateIndex(
                name: "ix_ajustes_retorno_documento_id",
                table: "ajustes_retorno",
                column: "documento_id");

            migrationBuilder.CreateIndex(
                name: "ix_ajustes_retorno_empresa_id_respaldo_id_documento_id",
                table: "ajustes_retorno",
                columns: new[] { "empresa_id", "respaldo_id", "documento_id" },
                unique: true);

            migrationBuilder.Sql("ALTER TABLE ajustes_retorno ADD CONSTRAINT fk_ajustes_retorno_documento_empresa FOREIGN KEY (documento_id, empresa_id) REFERENCES documentos (id, empresa_id) ON DELETE RESTRICT");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ajustes_retorno");
        }
    }
}
