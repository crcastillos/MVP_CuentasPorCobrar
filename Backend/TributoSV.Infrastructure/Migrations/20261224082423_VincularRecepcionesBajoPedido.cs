using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class VincularRecepcionesBajoPedido : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_presupuesto_lineas_empresa_id_presupuesto_id",
                table: "presupuesto_lineas");

            migrationBuilder.DropIndex(
                name: "ix_anticipos_presupuesto_empresa_id_presupuesto_id",
                table: "anticipos_presupuesto");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_lineas_presupuesto_empresa_id_presupuesto_id_id",
                table: "presupuesto_lineas",
                columns: new[] { "empresa_id", "presupuesto_id", "id" });

            migrationBuilder.AddUniqueConstraint(
                name: "ak_conciliacion_ingreso_empresa_id_id",
                table: "conciliaciones_ingreso",
                columns: new[] { "empresa_id", "id" });

            migrationBuilder.AddUniqueConstraint(
                name: "ak_linea_compra_compra_id_id",
                table: "compra_lineas",
                columns: new[] { "compra_id", "id" });

            migrationBuilder.AddUniqueConstraint(
                name: "ak_anticipo_presupuesto_empresa_id_presupuesto_id_id",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "presupuesto_id", "id" });

            migrationBuilder.CreateTable(
                name: "adquisiciones_bajo_pedido",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    presupuesto_id = table.Column<long>(type: "bigint", nullable: false),
                    anticipo_id = table.Column<long>(type: "bigint", nullable: false),
                    actor = table.Column<string>(type: "text", nullable: false),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_adquisiciones_bajo_pedido", x => x.id);
                    table.UniqueConstraint("ak_adquisiciones_bajo_pedido_empresa_id_presupuesto_id_id", x => new { x.empresa_id, x.presupuesto_id, x.id });
                    table.ForeignKey(
                        name: "fk_adquisiciones_bajo_pedido_anticipo_presupuesto_empresa_id_p",
                        columns: x => new { x.empresa_id, x.presupuesto_id, x.anticipo_id },
                        principalTable: "anticipos_presupuesto",
                        principalColumns: new[] { "empresa_id", "presupuesto_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_adquisiciones_bajo_pedido_presupuestos_empresa_id_presupues",
                        columns: x => new { x.empresa_id, x.presupuesto_id },
                        principalTable: "presupuestos",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "asignaciones_bajo_pedido",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    adquisicion_id = table.Column<long>(type: "bigint", nullable: false),
                    presupuesto_id = table.Column<long>(type: "bigint", nullable: false),
                    presupuesto_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    unidad = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_asignaciones_bajo_pedido", x => x.id);
                    table.UniqueConstraint("ak_asignaciones_bajo_pedido_empresa_id_compra_linea_id_id", x => new { x.empresa_id, x.compra_linea_id, x.id });
                    table.UniqueConstraint("ak_asignaciones_bajo_pedido_empresa_id_id", x => new { x.empresa_id, x.id });
                    table.CheckConstraint("ck_asignacion_cantidad", "scale(cantidad) BETWEEN 0 AND 4 AND cantidad >= 0 AND cantidad < 1000000000000");
                    table.ForeignKey(
                        name: "fk_asignaciones_bajo_pedido_adquisiciones_bajo_pedido_empresa_",
                        columns: x => new { x.empresa_id, x.presupuesto_id, x.adquisicion_id },
                        principalTable: "adquisiciones_bajo_pedido",
                        principalColumns: new[] { "empresa_id", "presupuesto_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_asignaciones_bajo_pedido_compras_empresa_id_compra_id",
                        columns: x => new { x.empresa_id, x.compra_id },
                        principalTable: "compras",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_asignaciones_bajo_pedido_linea_compra_compra_id_compra_line",
                        columns: x => new { x.compra_id, x.compra_linea_id },
                        principalTable: "compra_lineas",
                        principalColumns: new[] { "compra_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_asignaciones_bajo_pedido_lineas_presupuesto_empresa_id_pres",
                        columns: x => new { x.empresa_id, x.presupuesto_id, x.presupuesto_linea_id },
                        principalTable: "presupuesto_lineas",
                        principalColumns: new[] { "empresa_id", "presupuesto_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "cambios_asignacion_bajo_pedido",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    asignacion_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    actor = table.Column<string>(type: "text", nullable: false),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    evidencia_unidad = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    anterior = table.Column<decimal>(type: "numeric", nullable: false),
                    nueva = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cambios_asignacion_bajo_pedido", x => x.id);
                    table.ForeignKey(
                        name: "fk_cambios_asignacion_bajo_pedido_asignaciones_bajo_pedido_emp",
                        columns: x => new { x.empresa_id, x.asignacion_id },
                        principalTable: "asignaciones_bajo_pedido",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "distribuciones_bajo_pedido",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    asignacion_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    conciliacion_id = table.Column<long>(type: "bigint", nullable: true),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_distribuciones_bajo_pedido", x => x.id);
                    table.CheckConstraint("ck_distribucion_cantidad", "scale(cantidad) BETWEEN 0 AND 4 AND cantidad > 0 AND cantidad < 1000000000000");
                    table.ForeignKey(
                        name: "fk_distribuciones_bajo_pedido_asignaciones_bajo_pedido_empresa",
                        columns: x => new { x.empresa_id, x.compra_linea_id, x.asignacion_id },
                        principalTable: "asignaciones_bajo_pedido",
                        principalColumns: new[] { "empresa_id", "compra_linea_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_distribuciones_bajo_pedido_conciliacion_ingreso_empresa_id_",
                        columns: x => new { x.empresa_id, x.conciliacion_id },
                        principalTable: "conciliaciones_ingreso",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_distribuciones_bajo_pedido_lineas_ingreso_inventario_empres",
                        columns: x => new { x.empresa_id, x.ingreso_linea_id },
                        principalTable: "lineas_ingreso_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_adquisiciones_bajo_pedido_empresa_id_anticipo_id",
                table: "adquisiciones_bajo_pedido",
                columns: new[] { "empresa_id", "anticipo_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_adquisiciones_bajo_pedido_empresa_id_presupuesto_id_anticip",
                table: "adquisiciones_bajo_pedido",
                columns: new[] { "empresa_id", "presupuesto_id", "anticipo_id" });

            migrationBuilder.CreateIndex(
                name: "ix_asignaciones_bajo_pedido_compra_id_compra_linea_id",
                table: "asignaciones_bajo_pedido",
                columns: new[] { "compra_id", "compra_linea_id" });

            migrationBuilder.CreateIndex(
                name: "ix_asignaciones_bajo_pedido_empresa_id_compra_id",
                table: "asignaciones_bajo_pedido",
                columns: new[] { "empresa_id", "compra_id" });

            migrationBuilder.CreateIndex(
                name: "ix_asignaciones_bajo_pedido_empresa_id_presupuesto_id_adquisic",
                table: "asignaciones_bajo_pedido",
                columns: new[] { "empresa_id", "presupuesto_id", "adquisicion_id" });

            migrationBuilder.CreateIndex(
                name: "ix_asignaciones_bajo_pedido_empresa_id_presupuesto_id_presupue",
                table: "asignaciones_bajo_pedido",
                columns: new[] { "empresa_id", "presupuesto_id", "presupuesto_linea_id" });

            migrationBuilder.CreateIndex(
                name: "ix_asignaciones_bajo_pedido_empresa_id_presupuesto_linea_id_co",
                table: "asignaciones_bajo_pedido",
                columns: new[] { "empresa_id", "presupuesto_linea_id", "compra_linea_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_cambios_asignacion_bajo_pedido_empresa_id_asignacion_id",
                table: "cambios_asignacion_bajo_pedido",
                columns: new[] { "empresa_id", "asignacion_id" });

            migrationBuilder.CreateIndex(
                name: "ix_cambios_asignacion_bajo_pedido_empresa_id_clave",
                table: "cambios_asignacion_bajo_pedido",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_distribuciones_bajo_pedido_empresa_id_asignacion_id_ingreso",
                table: "distribuciones_bajo_pedido",
                columns: new[] { "empresa_id", "asignacion_id", "ingreso_linea_id", "conciliacion_id" },
                unique: true)
                .Annotation("Npgsql:NullsDistinct", false);

            migrationBuilder.CreateIndex(
                name: "ix_distribuciones_bajo_pedido_empresa_id_compra_linea_id_asign",
                table: "distribuciones_bajo_pedido",
                columns: new[] { "empresa_id", "compra_linea_id", "asignacion_id" });

            migrationBuilder.CreateIndex(
                name: "ix_distribuciones_bajo_pedido_empresa_id_conciliacion_id",
                table: "distribuciones_bajo_pedido",
                columns: new[] { "empresa_id", "conciliacion_id" });

            migrationBuilder.CreateIndex(
                name: "ix_distribuciones_bajo_pedido_empresa_id_ingreso_linea_id",
                table: "distribuciones_bajo_pedido",
                columns: new[] { "empresa_id", "ingreso_linea_id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "cambios_asignacion_bajo_pedido");

            migrationBuilder.DropTable(
                name: "distribuciones_bajo_pedido");

            migrationBuilder.DropTable(
                name: "asignaciones_bajo_pedido");

            migrationBuilder.DropTable(
                name: "adquisiciones_bajo_pedido");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_lineas_presupuesto_empresa_id_presupuesto_id_id",
                table: "presupuesto_lineas");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_conciliacion_ingreso_empresa_id_id",
                table: "conciliaciones_ingreso");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_linea_compra_compra_id_id",
                table: "compra_lineas");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_anticipo_presupuesto_empresa_id_presupuesto_id_id",
                table: "anticipos_presupuesto");

            migrationBuilder.CreateIndex(
                name: "ix_presupuesto_lineas_empresa_id_presupuesto_id",
                table: "presupuesto_lineas",
                columns: new[] { "empresa_id", "presupuesto_id" });

            migrationBuilder.CreateIndex(
                name: "ix_anticipos_presupuesto_empresa_id_presupuesto_id",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "presupuesto_id" });
        }
    }
}
