using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RespaldosFiscalesDevolucion : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_devolucion_cliente_lineas_empresa_id_venta_id_devolucion_id",
                table: "devolucion_cliente_lineas");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_documento_items_documento_id_id",
                table: "documento_items",
                columns: new[] { "documento_id", "id" });

            migrationBuilder.AddUniqueConstraint(
                name: "ak_devolucion_cliente_lineas_empresa_id_venta_id_devolucion_id",
                table: "devolucion_cliente_lineas",
                columns: new[] { "empresa_id", "venta_id", "devolucion_id", "id" });

            migrationBuilder.CreateTable(
                name: "respaldos_fiscales_devolucion",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    ambiente = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false),
                    codigo_generacion = table.Column<Guid>(type: "uuid", nullable: false),
                    tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    version = table.Column<int>(type: "integer", nullable: false),
                    numero_control = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    fecha = table.Column<DateOnly>(type: "date", nullable: false),
                    documento_id = table.Column<long>(type: "bigint", nullable: true),
                    contenido = table.Column<string>(type: "jsonb", nullable: false),
                    sello_recibido = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    tipo_verificacion = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    referencia_verificacion = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    fecha_verificacion = table.Column<DateOnly>(type: "date", nullable: false),
                    confirmado_por = table.Column<string>(type: "text", nullable: false),
                    confirmado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_respaldos_fiscales_devolucion", x => x.id);
                    table.UniqueConstraint("ak_respaldos_fiscales_devolucion_empresa_id_id", x => new { x.empresa_id, x.id });
                    table.CheckConstraint("ck_respaldo_fiscal_tipo", "tipo IN ('nota_credito', 'retorno', 'invalidacion')");
                    table.CheckConstraint("ck_respaldo_fiscal_verificacion", "tipo_verificacion IN ('constancia', 'consulta_manual') AND length(btrim(referencia_verificacion)) > 0 AND length(btrim(sello_recibido)) > 0");
                    table.ForeignKey(
                        name: "fk_respaldos_fiscales_devolucion_asp_net_users_confirmado_por",
                        column: x => x.confirmado_por,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_respaldos_fiscales_devolucion_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_respaldos_fiscales_devolucion_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "coberturas_fiscales_devolucion",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    respaldo_id = table.Column<long>(type: "bigint", nullable: false),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    venta_id = table.Column<long>(type: "bigint", nullable: false),
                    devolucion_id = table.Column<long>(type: "bigint", nullable: false),
                    linea_devolucion_id = table.Column<long>(type: "bigint", nullable: true),
                    documento_original_id = table.Column<long>(type: "bigint", nullable: false),
                    documento_item_original_id = table.Column<long>(type: "bigint", nullable: true),
                    numero_item_fiscal = table.Column<int>(type: "integer", nullable: true),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: true),
                    activa = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_coberturas_fiscales_devolucion", x => x.id);
                    table.CheckConstraint("ck_cobertura_fiscal_cantidad", "(linea_devolucion_id IS NULL AND documento_item_original_id IS NULL AND numero_item_fiscal IS NULL AND cantidad IS NULL)\nOR (linea_devolucion_id IS NOT NULL AND documento_item_original_id IS NOT NULL AND numero_item_fiscal IS NOT NULL AND numero_item_fiscal > 0\n    AND cantidad IS NOT NULL AND cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4)");
                    table.ForeignKey(
                        name: "fk_coberturas_fiscales_devolucion_devolucion_cliente_lineas_em",
                        columns: x => new { x.empresa_id, x.venta_id, x.devolucion_id, x.linea_devolucion_id },
                        principalTable: "devolucion_cliente_lineas",
                        principalColumns: new[] { "empresa_id", "venta_id", "devolucion_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_coberturas_fiscales_devolucion_devoluciones_cliente_empresa",
                        columns: x => new { x.empresa_id, x.venta_id, x.devolucion_id },
                        principalTable: "devoluciones_cliente",
                        principalColumns: new[] { "empresa_id", "venta_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_coberturas_fiscales_devolucion_documento_items_documento_or",
                        columns: x => new { x.documento_original_id, x.documento_item_original_id },
                        principalTable: "documento_items",
                        principalColumns: new[] { "documento_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_coberturas_fiscales_devolucion_documentos_documento_origina",
                        column: x => x.documento_original_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_coberturas_fiscales_devolucion_respaldos_fiscales_devolucio",
                        columns: x => new { x.empresa_id, x.respaldo_id },
                        principalTable: "respaldos_fiscales_devolucion",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "eventos_respaldo_fiscal_devolucion",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    respaldo_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    accion = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    actor_id = table.Column<string>(type: "text", nullable: false),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    antes = table.Column<string>(type: "jsonb", nullable: false),
                    despues = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_eventos_respaldo_fiscal_devolucion", x => x.id);
                    table.CheckConstraint("ck_evento_respaldo_fiscal_accion", "accion IN ('confirmar', 'corregir') AND (accion <> 'corregir' OR (motivo IS NOT NULL AND length(btrim(motivo)) > 0))");
                    table.ForeignKey(
                        name: "fk_eventos_respaldo_fiscal_devolucion_asp_net_users_actor_id",
                        column: x => x.actor_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_eventos_respaldo_fiscal_devolucion_respaldos_fiscales_devol",
                        columns: x => new { x.empresa_id, x.respaldo_id },
                        principalTable: "respaldos_fiscales_devolucion",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_coberturas_fiscales_devolucion_documento_original_id_docume",
                table: "coberturas_fiscales_devolucion",
                columns: new[] { "documento_original_id", "documento_item_original_id" });

            migrationBuilder.CreateIndex(
                name: "ix_coberturas_fiscales_devolucion_empresa_id_respaldo_id",
                table: "coberturas_fiscales_devolucion",
                columns: new[] { "empresa_id", "respaldo_id" });

            migrationBuilder.CreateIndex(
                name: "ix_coberturas_fiscales_devolucion_empresa_id_venta_id_devoluci",
                table: "coberturas_fiscales_devolucion",
                columns: new[] { "empresa_id", "venta_id", "devolucion_id", "linea_devolucion_id" });

            migrationBuilder.CreateIndex(
                name: "ix_coberturas_fiscales_devolucion_respaldo_id_devolucion_id",
                table: "coberturas_fiscales_devolucion",
                columns: new[] { "respaldo_id", "devolucion_id" },
                unique: true,
                filter: "activa AND linea_devolucion_id IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_coberturas_fiscales_devolucion_respaldo_id_devolucion_id_li",
                table: "coberturas_fiscales_devolucion",
                columns: new[] { "respaldo_id", "devolucion_id", "linea_devolucion_id", "numero_item_fiscal" },
                unique: true,
                filter: "activa AND linea_devolucion_id IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_eventos_respaldo_fiscal_devolucion_actor_id",
                table: "eventos_respaldo_fiscal_devolucion",
                column: "actor_id");

            migrationBuilder.CreateIndex(
                name: "ix_eventos_respaldo_fiscal_devolucion_empresa_id_clave",
                table: "eventos_respaldo_fiscal_devolucion",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_eventos_respaldo_fiscal_devolucion_empresa_id_respaldo_id",
                table: "eventos_respaldo_fiscal_devolucion",
                columns: new[] { "empresa_id", "respaldo_id" });

            migrationBuilder.CreateIndex(
                name: "ix_respaldos_fiscales_devolucion_confirmado_por",
                table: "respaldos_fiscales_devolucion",
                column: "confirmado_por");

            migrationBuilder.CreateIndex(
                name: "ix_respaldos_fiscales_devolucion_documento_id",
                table: "respaldos_fiscales_devolucion",
                column: "documento_id");

            migrationBuilder.CreateIndex(
                name: "ix_respaldos_fiscales_devolucion_empresa_id_ambiente_codigo_ge",
                table: "respaldos_fiscales_devolucion",
                columns: new[] { "empresa_id", "ambiente", "codigo_generacion" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "coberturas_fiscales_devolucion");

            migrationBuilder.DropTable(
                name: "eventos_respaldo_fiscal_devolucion");

            migrationBuilder.DropTable(
                name: "respaldos_fiscales_devolucion");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_documento_items_documento_id_id",
                table: "documento_items");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_devolucion_cliente_lineas_empresa_id_venta_id_devolucion_id",
                table: "devolucion_cliente_lineas");

            migrationBuilder.CreateIndex(
                name: "ix_devolucion_cliente_lineas_empresa_id_venta_id_devolucion_id",
                table: "devolucion_cliente_lineas",
                columns: new[] { "empresa_id", "venta_id", "devolucion_id" });
        }
    }
}
