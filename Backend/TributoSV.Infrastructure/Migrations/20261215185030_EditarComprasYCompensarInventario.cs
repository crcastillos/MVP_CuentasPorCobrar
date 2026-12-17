using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class EditarComprasYCompensarInventario : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "observacion_interna",
                table: "compras",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "revision_edicion",
                table: "compras",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "ediciones_compra",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    revision_resultante = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    actor = table.Column<string>(type: "text", nullable: false),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    antes = table.Column<string>(type: "jsonb", nullable: false),
                    despues = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ediciones_compra", x => x.id);
                    table.ForeignKey(
                        name: "fk_ediciones_compra_asp_net_users_actor",
                        column: x => x.actor,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_ediciones_compra_compras_empresa_id_compra_id",
                        columns: x => new { x.empresa_id, x.compra_id },
                        principalTable: "compras",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "compensaciones_compra",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    edicion_compra_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    fecha_movimiento = table.Column<DateOnly>(type: "date", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_compensaciones_compra", x => x.id);
                    table.ForeignKey(
                        name: "fk_compensaciones_compra_compra_lineas_compra_linea_id",
                        column: x => x.compra_linea_id,
                        principalTable: "compra_lineas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_compensaciones_compra_ediciones_compra_edicion_compra_id",
                        column: x => x.edicion_compra_id,
                        principalTable: "ediciones_compra",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_compensaciones_compra_lineas_ingreso_inventario_ingreso_lin",
                        column: x => x.ingreso_linea_id,
                        principalTable: "lineas_ingreso_inventario",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_compensaciones_compra_compra_linea_id",
                table: "compensaciones_compra",
                column: "compra_linea_id");

            migrationBuilder.CreateIndex(
                name: "ix_compensaciones_compra_edicion_compra_id",
                table: "compensaciones_compra",
                column: "edicion_compra_id");

            migrationBuilder.CreateIndex(
                name: "ix_compensaciones_compra_ingreso_linea_id",
                table: "compensaciones_compra",
                column: "ingreso_linea_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_ediciones_compra_actor",
                table: "ediciones_compra",
                column: "actor");

            migrationBuilder.CreateIndex(
                name: "ix_ediciones_compra_empresa_id_clave",
                table: "ediciones_compra",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_ediciones_compra_empresa_id_compra_id",
                table: "ediciones_compra",
                columns: new[] { "empresa_id", "compra_id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE ediciones_compra IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM ediciones_compra) THEN
                        RAISE EXCEPTION 'No se puede retirar la auditoría de compras con ediciones registradas.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropTable(
                name: "compensaciones_compra");

            migrationBuilder.DropTable(
                name: "ediciones_compra");

            migrationBuilder.DropColumn(
                name: "observacion_interna",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "revision_edicion",
                table: "compras");
        }
    }
}
