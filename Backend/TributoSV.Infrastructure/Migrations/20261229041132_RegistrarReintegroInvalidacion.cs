using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarReintegroInvalidacion : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_disposicion",
                table: "lineas_ingreso_inventario");

            migrationBuilder.AddColumn<bool>(
                name: "es_reintegro_invalidacion",
                table: "lineas_ingreso_inventario",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("""
                DROP INDEX ux_ingreso_series_empresa_producto;
                CREATE UNIQUE INDEX ux_ingreso_series_empresa_producto
                  ON lineas_ingreso_inventario (empresa_id, producto_id, lower(serie))
                  WHERE serie IS NOT NULL AND NOT es_devolucion_cliente AND NOT es_reintegro_invalidacion;
                """);

            migrationBuilder.CreateTable(
                name: "reintegros_invalidacion",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    venta_id = table.Column<long>(type: "bigint", nullable: false),
                    respaldo_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    referencia_verificacion = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    actor_id = table.Column<string>(type: "text", nullable: false),
                    confirmado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_reintegros_invalidacion", x => x.id);
                    table.UniqueConstraint("ak_reintegros_invalidacion_empresa_id_venta_id_id", x => new { x.empresa_id, x.venta_id, x.id });
                    table.ForeignKey(
                        name: "fk_reintegros_invalidacion_asp_net_users_actor_id",
                        column: x => x.actor_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_reintegros_invalidacion_respaldo_fiscal_devolucion_empresa_",
                        columns: x => new { x.empresa_id, x.respaldo_id },
                        principalTable: "respaldos_fiscales_devolucion",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_reintegros_invalidacion_venta_presupuesto_empresa_id_venta_",
                        columns: x => new { x.empresa_id, x.venta_id },
                        principalTable: "ventas_presupuesto",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "reintegro_invalidacion_lineas",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    venta_id = table.Column<long>(type: "bigint", nullable: false),
                    reintegro_id = table.Column<long>(type: "bigint", nullable: false),
                    descargo_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: false),
                    condicion = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_reintegro_invalidacion_lineas", x => x.id);
                    table.CheckConstraint("ck_reintegro_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4");
                    table.CheckConstraint("ck_reintegro_condicion", "condicion IN ('apta','danada','vencida')");
                    table.ForeignKey(
                        name: "fk_reintegro_invalidacion_lineas_descargo_venta_empresa_id_ven",
                        columns: x => new { x.empresa_id, x.venta_id, x.descargo_id },
                        principalTable: "descargos_venta",
                        principalColumns: new[] { "empresa_id", "venta_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_reintegro_invalidacion_lineas_lineas_ingreso_inventario_emp",
                        columns: x => new { x.empresa_id, x.ingreso_linea_id },
                        principalTable: "lineas_ingreso_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_reintegro_invalidacion_lineas_reintegros_invalidacion_empre",
                        columns: x => new { x.empresa_id, x.venta_id, x.reintegro_id },
                        principalTable: "reintegros_invalidacion",
                        principalColumns: new[] { "empresa_id", "venta_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario",
                sql: "(es_devolucion_cliente OR es_reintegro_invalidacion) = (fecha_ingreso_original IS NOT NULL) AND NOT (es_devolucion_cliente AND es_reintegro_invalidacion)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_disposicion",
                table: "lineas_ingreso_inventario",
                sql: "NOT pendiente_disposicion OR es_devolucion_cliente OR es_reintegro_invalidacion");

            migrationBuilder.CreateIndex(
                name: "ix_reintegro_invalidacion_lineas_empresa_id_ingreso_linea_id",
                table: "reintegro_invalidacion_lineas",
                columns: new[] { "empresa_id", "ingreso_linea_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_reintegro_invalidacion_lineas_empresa_id_venta_id_descargo_",
                table: "reintegro_invalidacion_lineas",
                columns: new[] { "empresa_id", "venta_id", "descargo_id" });

            migrationBuilder.CreateIndex(
                name: "ix_reintegro_invalidacion_lineas_empresa_id_venta_id_reintegro",
                table: "reintegro_invalidacion_lineas",
                columns: new[] { "empresa_id", "venta_id", "reintegro_id" });

            migrationBuilder.CreateIndex(
                name: "ix_reintegro_invalidacion_lineas_ingreso_linea_id",
                table: "reintegro_invalidacion_lineas",
                column: "ingreso_linea_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_reintegro_invalidacion_lineas_reintegro_id_descargo_id",
                table: "reintegro_invalidacion_lineas",
                columns: new[] { "reintegro_id", "descargo_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_reintegros_invalidacion_actor_id",
                table: "reintegros_invalidacion",
                column: "actor_id");

            migrationBuilder.CreateIndex(
                name: "ix_reintegros_invalidacion_empresa_id_clave",
                table: "reintegros_invalidacion",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_reintegros_invalidacion_empresa_id_respaldo_id",
                table: "reintegros_invalidacion",
                columns: new[] { "empresa_id", "respaldo_id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$ BEGIN
                  IF EXISTS (SELECT 1 FROM lineas_ingreso_inventario WHERE es_reintegro_invalidacion) THEN
                    RAISE EXCEPTION 'No se puede retirar la migración con reintegros registrados.';
                  END IF;
                END $$;
                DROP INDEX ux_ingreso_series_empresa_producto;
                CREATE UNIQUE INDEX ux_ingreso_series_empresa_producto
                  ON lineas_ingreso_inventario (empresa_id, producto_id, lower(serie))
                  WHERE serie IS NOT NULL AND NOT es_devolucion_cliente;
                """);
            migrationBuilder.DropTable(
                name: "reintegro_invalidacion_lineas");

            migrationBuilder.DropTable(
                name: "reintegros_invalidacion");

            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_disposicion",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropColumn(
                name: "es_reintegro_invalidacion",
                table: "lineas_ingreso_inventario");

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario",
                sql: "es_devolucion_cliente = (fecha_ingreso_original IS NOT NULL)");

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_disposicion",
                table: "lineas_ingreso_inventario",
                sql: "NOT pendiente_disposicion OR es_devolucion_cliente");
        }
    }
}
