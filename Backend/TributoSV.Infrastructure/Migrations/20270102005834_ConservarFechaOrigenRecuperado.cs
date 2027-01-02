using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ConservarFechaOrigenRecuperado : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario");

            migrationBuilder.Sql("""
                DO $$ BEGIN
                  IF EXISTS (SELECT 1 FROM lineas_ingreso_inventario d WHERE d.es_recuperacion AND d.fecha_ingreso_original IS NULL
                    AND (SELECT count(*) FROM operacion_inventario_lineas l JOIN operaciones_inventario o
                         ON o.empresa_id = l.empresa_id AND o.id = l.operacion_id
                         WHERE l.empresa_id = d.empresa_id AND l.ingreso_derivado_linea_id = d.id AND o.tipo = 'recuperacion') <> 1)
                  THEN RAISE EXCEPTION 'Una recuperación carece de origen verificable; revisar antes de migrar.'; END IF;
                END $$;
                UPDATE lineas_ingreso_inventario d SET fecha_ingreso_original = coalesce(origen.fecha_ingreso_original, ingreso.fecha_recepcion)
                FROM operacion_inventario_lineas l
                JOIN operaciones_inventario o ON o.empresa_id = l.empresa_id AND o.id = l.operacion_id AND o.tipo = 'recuperacion'
                JOIN lineas_ingreso_inventario origen ON origen.empresa_id = l.empresa_id AND origen.id = l.ingreso_linea_id
                JOIN ingresos_inventario ingreso ON ingreso.empresa_id = origen.empresa_id AND ingreso.id = origen.ingreso_id
                WHERE d.es_recuperacion AND d.fecha_ingreso_original IS NULL AND d.empresa_id = l.empresa_id AND d.id = l.ingreso_derivado_linea_id;
                """);

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario",
                sql: "(es_devolucion_cliente OR es_reintegro_invalidacion OR es_recuperacion) = (fecha_ingreso_original IS NOT NULL) AND NOT (es_devolucion_cliente AND es_reintegro_invalidacion)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("DO $$ BEGIN IF EXISTS (SELECT 1 FROM lineas_ingreso_inventario WHERE es_recuperacion) THEN RAISE EXCEPTION 'No se puede retirar la fecha de origen de recuperaciones existentes.'; END IF; END $$;");
            migrationBuilder.DropCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario");

            migrationBuilder.AddCheckConstraint(
                name: "ck_ingreso_devolucion_origen",
                table: "lineas_ingreso_inventario",
                sql: "(es_devolucion_cliente OR es_reintegro_invalidacion) = (fecha_ingreso_original IS NOT NULL) AND NOT (es_devolucion_cliente AND es_reintegro_invalidacion)");
        }
    }
}
