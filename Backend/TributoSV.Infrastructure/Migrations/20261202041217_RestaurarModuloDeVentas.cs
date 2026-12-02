using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RestaurarModuloDeVentas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Las provisiones de la clasificación anterior no son retenciones aplicadas con un cobro.
            // Se conservan los ítems y el historial original para su consulta.
            migrationBuilder.Sql("""
                WITH provisiones_retiradas AS (
                    UPDATE retenciones_documentos AS r
                    SET vigente = FALSE
                    FROM documentos AS d
                    WHERE r.documento_id = d.id AND d.es_compra AND r.vigente
                    RETURNING r.documento_id
                ),
                ventas_restauradas AS (
                    UPDATE documentos
                    SET revision_financiera = revision_financiera + 1
                    WHERE es_compra
                    RETURNING id, revision_financiera
                )
                INSERT INTO auditoria_financiera
                    (documento_id, revision, clave, huella, operacion, usuario_id, fecha_utc,
                     motivo, antes_json, despues_json, resultado_json)
                SELECT d.id, d.revision_financiera, gen_random_uuid(),
                       upper(encode(sha256(convert_to('restaurarModuloDeVentas:' || d.id, 'UTF8')), 'hex')),
                       'restaurarModuloDeVentas', 'sistema', CURRENT_TIMESTAMP,
                       'Se restauró el documento al módulo de ventas.',
                       jsonb_build_object('operacion', 'COMPRA', 'provisionVigente', p.documento_id IS NOT NULL),
                       jsonb_build_object('operacion', 'VENTA', 'retencionAplicada', 0),
                       jsonb_build_object('documentoId', d.id, 'revision', d.revision_financiera)
                FROM ventas_restauradas AS d
                LEFT JOIN provisiones_retiradas AS p ON p.documento_id = d.id;
                """);

            migrationBuilder.DropColumn(
                name: "es_compra",
                table: "documentos");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // El historial conserva la clasificación anterior. El rollback no reactiva provisiones retiradas.
            migrationBuilder.AddColumn<bool>(
                name: "es_compra",
                table: "documentos",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }
    }
}
