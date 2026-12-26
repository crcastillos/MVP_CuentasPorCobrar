using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarDespachosFisicosVenta : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "seguimiento_despacho",
                table: "ventas_presupuesto",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddUniqueConstraint(
                name: "ak_descargo_venta_empresa_id_venta_id_id",
                table: "descargos_venta",
                columns: new[] { "empresa_id", "venta_id", "id" });

            migrationBuilder.CreateTable(
                name: "despachos_venta",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    venta_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    fecha = table.Column<DateOnly>(type: "date", nullable: false),
                    confirmado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    actor_id = table.Column<string>(type: "text", nullable: false),
                    confirmado_por = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_despachos_venta", x => x.id);
                    table.UniqueConstraint("ak_despachos_venta_empresa_id_venta_id_id", x => new { x.empresa_id, x.venta_id, x.id });
                    table.ForeignKey(
                        name: "fk_despachos_venta_asp_net_users_actor_id",
                        column: x => x.actor_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_despachos_venta_venta_presupuesto_empresa_id_venta_id",
                        columns: x => new { x.empresa_id, x.venta_id },
                        principalTable: "ventas_presupuesto",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "despacho_venta_lineas",
                columns: table => new
                {
                    despacho_id = table.Column<long>(type: "bigint", nullable: false),
                    descargo_id = table.Column<long>(type: "bigint", nullable: false),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    venta_id = table.Column<long>(type: "bigint", nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_despacho_venta_lineas", x => new { x.despacho_id, x.descargo_id });
                    table.CheckConstraint("ck_despacho_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4");
                    table.ForeignKey(
                        name: "fk_despacho_venta_lineas_descargo_venta_empresa_id_venta_id_de",
                        columns: x => new { x.empresa_id, x.venta_id, x.descargo_id },
                        principalTable: "descargos_venta",
                        principalColumns: new[] { "empresa_id", "venta_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_despacho_venta_lineas_despachos_venta_empresa_id_venta_id_d",
                        columns: x => new { x.empresa_id, x.venta_id, x.despacho_id },
                        principalTable: "despachos_venta",
                        principalColumns: new[] { "empresa_id", "venta_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_despacho_venta_lineas_empresa_id_venta_id_descargo_id",
                table: "despacho_venta_lineas",
                columns: new[] { "empresa_id", "venta_id", "descargo_id" });

            migrationBuilder.CreateIndex(
                name: "ix_despacho_venta_lineas_empresa_id_venta_id_despacho_id",
                table: "despacho_venta_lineas",
                columns: new[] { "empresa_id", "venta_id", "despacho_id" });

            migrationBuilder.CreateIndex(
                name: "ix_despachos_venta_actor_id",
                table: "despachos_venta",
                column: "actor_id");

            migrationBuilder.CreateIndex(
                name: "ix_despachos_venta_empresa_id_clave",
                table: "despachos_venta",
                columns: new[] { "empresa_id", "clave" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "despacho_venta_lineas");

            migrationBuilder.DropTable(
                name: "despachos_venta");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_descargo_venta_empresa_id_venta_id_id",
                table: "descargos_venta");

            migrationBuilder.DropColumn(
                name: "seguimiento_despacho",
                table: "ventas_presupuesto");

        }
    }
}
