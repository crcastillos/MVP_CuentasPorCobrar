using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarDevolucionesCliente : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_despacho_venta_lineas_empresa_id_venta_id_despacho_id",
                table: "despacho_venta_lineas");

            migrationBuilder.AddColumn<bool>(
                name: "es_devolucion_cliente",
                table: "lineas_ingreso_inventario",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateOnly>(
                name: "fecha_ingreso_original",
                table: "lineas_ingreso_inventario",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "pendiente_disposicion",
                table: "lineas_ingreso_inventario",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("""
                DROP INDEX ux_ingreso_series_empresa_producto;
                CREATE UNIQUE INDEX ux_ingreso_series_empresa_producto
                ON lineas_ingreso_inventario (empresa_id, producto_id, lower(serie))
                WHERE serie IS NOT NULL AND NOT es_devolucion_cliente;
                """);

            migrationBuilder.AddUniqueConstraint(
                name: "ak_despacho_venta_lineas_empresa_id_venta_id_despacho_id_desca",
                table: "despacho_venta_lineas",
                columns: new[] { "empresa_id", "venta_id", "despacho_id", "descargo_id" });

            migrationBuilder.CreateTable(
                name: "devoluciones_cliente",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    venta_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    referencia_propiedad = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    confirmado_por = table.Column<string>(type: "text", nullable: false),
                    fecha = table.Column<DateOnly>(type: "date", nullable: false),
                    confirmado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_devoluciones_cliente", x => x.id);
                    table.UniqueConstraint("ak_devoluciones_cliente_empresa_id_venta_id_id", x => new { x.empresa_id, x.venta_id, x.id });
                    table.ForeignKey(
                        name: "fk_devoluciones_cliente_asp_net_users_confirmado_por",
                        column: x => x.confirmado_por,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_devoluciones_cliente_venta_presupuesto_empresa_id_venta_id",
                        columns: x => new { x.empresa_id, x.venta_id },
                        principalTable: "ventas_presupuesto",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "devolucion_cliente_lineas",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    venta_id = table.Column<long>(type: "bigint", nullable: false),
                    devolucion_id = table.Column<long>(type: "bigint", nullable: false),
                    despacho_id = table.Column<long>(type: "bigint", nullable: false),
                    descargo_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: false),
                    condicion = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_devolucion_cliente_lineas", x => x.id);
                    table.CheckConstraint("ck_devolucion_cliente_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4");
                    table.CheckConstraint("ck_devolucion_cliente_condicion", "condicion IN ('apta','danada','vencida')");
                    table.ForeignKey(
                        name: "fk_devolucion_cliente_lineas_despacho_venta_lineas_empresa_id_",
                        columns: x => new { x.empresa_id, x.venta_id, x.despacho_id, x.descargo_id },
                        principalTable: "despacho_venta_lineas",
                        principalColumns: new[] { "empresa_id", "venta_id", "despacho_id", "descargo_id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_devolucion_cliente_lineas_devoluciones_cliente_empresa_id_v",
                        columns: x => new { x.empresa_id, x.venta_id, x.devolucion_id },
                        principalTable: "devoluciones_cliente",
                        principalColumns: new[] { "empresa_id", "venta_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_devolucion_cliente_lineas_lineas_ingreso_inventario_empresa",
                        columns: x => new { x.empresa_id, x.ingreso_linea_id },
                        principalTable: "lineas_ingreso_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario",
                sql: "es_devolucion_cliente = (fecha_ingreso_original IS NOT NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_disposicion",
                table: "lineas_ingreso_inventario",
                sql: "NOT pendiente_disposicion OR es_devolucion_cliente");

            migrationBuilder.CreateIndex(
                name: "ix_devolucion_cliente_lineas_devolucion_id_despacho_id_descarg",
                table: "devolucion_cliente_lineas",
                columns: new[] { "devolucion_id", "despacho_id", "descargo_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_devolucion_cliente_lineas_empresa_id_ingreso_linea_id",
                table: "devolucion_cliente_lineas",
                columns: new[] { "empresa_id", "ingreso_linea_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_devolucion_cliente_lineas_empresa_id_venta_id_despacho_id_d",
                table: "devolucion_cliente_lineas",
                columns: new[] { "empresa_id", "venta_id", "despacho_id", "descargo_id" });

            migrationBuilder.CreateIndex(
                name: "ix_devolucion_cliente_lineas_empresa_id_venta_id_devolucion_id",
                table: "devolucion_cliente_lineas",
                columns: new[] { "empresa_id", "venta_id", "devolucion_id" });

            migrationBuilder.CreateIndex(
                name: "ix_devolucion_cliente_lineas_ingreso_linea_id",
                table: "devolucion_cliente_lineas",
                column: "ingreso_linea_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_devoluciones_cliente_confirmado_por",
                table: "devoluciones_cliente",
                column: "confirmado_por");

            migrationBuilder.CreateIndex(
                name: "ix_devoluciones_cliente_empresa_id_clave",
                table: "devoluciones_cliente",
                columns: new[] { "empresa_id", "clave" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$ BEGIN
                  IF EXISTS (SELECT 1 FROM devoluciones_cliente) THEN
                    RAISE EXCEPTION 'No se puede retirar la migración con devoluciones registradas.';
                  END IF;
                END $$;
                DROP INDEX ux_ingreso_series_empresa_producto;
                CREATE UNIQUE INDEX ux_ingreso_series_empresa_producto
                ON lineas_ingreso_inventario (empresa_id, producto_id, lower(serie))
                WHERE serie IS NOT NULL;
                """);
            migrationBuilder.DropTable(
                name: "devolucion_cliente_lineas");

            migrationBuilder.DropTable(
                name: "devoluciones_cliente");

            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_disposicion",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_despacho_venta_lineas_empresa_id_venta_id_despacho_id_desca",
                table: "despacho_venta_lineas");

            migrationBuilder.DropColumn(
                name: "es_devolucion_cliente",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropColumn(
                name: "fecha_ingreso_original",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropColumn(
                name: "pendiente_disposicion",
                table: "lineas_ingreso_inventario");

            migrationBuilder.CreateIndex(
                name: "ix_despacho_venta_lineas_empresa_id_venta_id_despacho_id",
                table: "despacho_venta_lineas",
                columns: new[] { "empresa_id", "venta_id", "despacho_id" });
        }
    }
}
