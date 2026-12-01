using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarCuentasPorCobrar : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "revision_financiera",
                table: "documentos",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddUniqueConstraint(
                name: "ak_documento_items_id_documento_id",
                table: "documento_items",
                columns: new[] { "id", "documento_id" });

            migrationBuilder.CreateTable(
                name: "aplicaciones_notas_credito",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nota_id = table.Column<long>(type: "bigint", nullable: false),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    importe = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    moneda = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    aplicada_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    aplicada_por = table.Column<string>(type: "text", nullable: false),
                    retirada_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    retirada_por = table.Column<string>(type: "text", nullable: true),
                    motivo_retiro = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_aplicaciones_notas_credito", x => x.id);
                    table.CheckConstraint("ck_aplicacion_nota_importe", "importe > 0 AND nota_id <> documento_id");
                    table.ForeignKey(
                        name: "fk_aplicaciones_notas_credito_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_aplicaciones_notas_credito_documentos_nota_id",
                        column: x => x.nota_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "instituciones_bancarias",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nombre = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    nombre_normalizado = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    creado_por = table.Column<string>(type: "text", nullable: false),
                    actualizado_por = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_instituciones_bancarias", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "retenciones_documentos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    vigente = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_retenciones_documentos", x => x.id);
                    table.UniqueConstraint("ak_retenciones_documentos_id_documento_id", x => new { x.id, x.documento_id });
                    table.ForeignKey(
                        name: "fk_retenciones_documentos_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "cobros_documentos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    forma_pago_id = table.Column<long>(type: "bigint", nullable: false),
                    institucion_bancaria_id = table.Column<long>(type: "bigint", nullable: true),
                    importe = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    desfase_minutos = table.Column<short>(type: "smallint", nullable: false),
                    zona_horaria = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    referencia = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    otro_medio = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    comentario = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    creado_por = table.Column<string>(type: "text", nullable: false),
                    actualizado_por = table.Column<string>(type: "text", nullable: false),
                    anulado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    anulado_por = table.Column<string>(type: "text", nullable: true),
                    motivo_anulacion = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_cobros_documentos", x => x.id);
                    table.CheckConstraint("ck_cobros_desfase", "desfase_minutos BETWEEN -840 AND 840");
                    table.CheckConstraint("ck_cobros_importe", "importe > 0");
                    table.ForeignKey(
                        name: "fk_cobros_documentos_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_cobros_documentos_formas_pago_forma_pago_id",
                        column: x => x.forma_pago_id,
                        principalTable: "formas_pago",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_cobros_documentos_instituciones_bancarias_institucion_banca",
                        column: x => x.institucion_bancaria_id,
                        principalTable: "instituciones_bancarias",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "retencion_documento_items",
                columns: table => new
                {
                    retencion_documento_id = table.Column<long>(type: "bigint", nullable: false),
                    documento_item_id = table.Column<long>(type: "bigint", nullable: false),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    @base = table.Column<decimal>(name: "base", type: "numeric(19,8)", precision: 19, scale: 8, nullable: false),
                    tasa = table.Column<decimal>(type: "numeric(5,4)", precision: 5, scale: 4, nullable: false),
                    importe = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_retencion_documento_items", x => new { x.retencion_documento_id, x.documento_item_id });
                    table.CheckConstraint("ck_retencion_items_importes", "\"base\" > 0 AND tasa = 0.10 AND importe >= 0");
                    table.ForeignKey(
                        name: "fk_retencion_documento_items_documento_items_documento_item_id",
                        columns: x => new { x.documento_item_id, x.documento_id },
                        principalTable: "documento_items",
                        principalColumns: new[] { "id", "documento_id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_retencion_documento_items_retenciones_documentos_retencion_",
                        columns: x => new { x.retencion_documento_id, x.documento_id },
                        principalTable: "retenciones_documentos",
                        principalColumns: new[] { "id", "documento_id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "auditoria_financiera",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    nota_id = table.Column<long>(type: "bigint", nullable: true),
                    cobro_id = table.Column<long>(type: "bigint", nullable: true),
                    revision = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    operacion = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    usuario_id = table.Column<string>(type: "text", nullable: false),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    antes_json = table.Column<string>(type: "jsonb", nullable: true),
                    despues_json = table.Column<string>(type: "jsonb", nullable: true),
                    resultado_json = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_auditoria_financiera", x => x.id);
                    table.ForeignKey(
                        name: "fk_auditoria_financiera_cobros_documentos_cobro_id",
                        column: x => x.cobro_id,
                        principalTable: "cobros_documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_auditoria_financiera_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_auditoria_financiera_documentos_nota_id",
                        column: x => x.nota_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_aplicaciones_notas_credito_documento_id_retirada_en",
                table: "aplicaciones_notas_credito",
                columns: new[] { "documento_id", "retirada_en" });

            migrationBuilder.CreateIndex(
                name: "ix_aplicaciones_notas_credito_nota_id",
                table: "aplicaciones_notas_credito",
                column: "nota_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_auditoria_financiera_cobro_id",
                table: "auditoria_financiera",
                column: "cobro_id");

            migrationBuilder.CreateIndex(
                name: "ix_auditoria_financiera_documento_id_clave",
                table: "auditoria_financiera",
                columns: new[] { "documento_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_auditoria_financiera_documento_id_revision",
                table: "auditoria_financiera",
                columns: new[] { "documento_id", "revision" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_auditoria_financiera_nota_id",
                table: "auditoria_financiera",
                column: "nota_id");

            migrationBuilder.CreateIndex(
                name: "ix_cobros_documentos_documento_id_fecha_utc_id",
                table: "cobros_documentos",
                columns: new[] { "documento_id", "fecha_utc", "id" },
                descending: new[] { false, true, true });

            migrationBuilder.CreateIndex(
                name: "ix_cobros_documentos_forma_pago_id",
                table: "cobros_documentos",
                column: "forma_pago_id");

            migrationBuilder.CreateIndex(
                name: "ix_cobros_documentos_institucion_bancaria_id",
                table: "cobros_documentos",
                column: "institucion_bancaria_id");

            migrationBuilder.CreateIndex(
                name: "ix_instituciones_bancarias_nombre_normalizado",
                table: "instituciones_bancarias",
                column: "nombre_normalizado",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_retencion_documento_items_documento_item_id_documento_id",
                table: "retencion_documento_items",
                columns: new[] { "documento_item_id", "documento_id" });

            migrationBuilder.CreateIndex(
                name: "ix_retencion_documento_items_retencion_documento_id_documento_",
                table: "retencion_documento_items",
                columns: new[] { "retencion_documento_id", "documento_id" });

            migrationBuilder.CreateIndex(
                name: "ix_retenciones_documentos_documento_id",
                table: "retenciones_documentos",
                column: "documento_id",
                unique: true);

            migrationBuilder.Sql("""
                INSERT INTO formas_pago (codigo, nombre, activo, fuente, created_at, updated_at)
                VALUES
                    ('01', 'Billetes y monedas', TRUE, 'CAT-017', now(), now()),
                    ('02', 'Tarjeta Débito', TRUE, 'CAT-017', now(), now()),
                    ('03', 'Tarjeta Crédito', TRUE, 'CAT-017', now(), now()),
                    ('04', 'Cheque', TRUE, 'CAT-017', now(), now()),
                    ('05', 'Transferencia-Depósito Bancario', TRUE, 'CAT-017', now(), now()),
                    ('08', 'Dinero electrónico', TRUE, 'CAT-017', now(), now()),
                    ('09', 'Monedero electrónico', TRUE, 'CAT-017', now(), now()),
                    ('11', 'Bitcoin', TRUE, 'CAT-017', now(), now()),
                    ('12', 'Otras Criptomonedas', TRUE, 'CAT-017', now(), now()),
                    ('13', 'Cuentas por pagar del receptor', TRUE, 'CAT-017', now(), now()),
                    ('14', 'Giro bancario', TRUE, 'CAT-017', now(), now()),
                    ('99', 'Otros (se debe indicar el medio de pago)', TRUE, 'CAT-017', now(), now())
                ON CONFLICT (codigo) DO UPDATE
                    SET nombre = EXCLUDED.nombre, fuente = EXCLUDED.fuente, updated_at = EXCLUDED.updated_at
                    WHERE formas_pago.nombre IS DISTINCT FROM EXCLUDED.nombre;

                CREATE INDEX ix_documentos_cobros_codigo_electronico
                    ON documentos (usuario_id, tipo_dte, upper(codigo_generacion));
                CREATE INDEX ix_documento_relacionados_busqueda_ccf
                    ON documento_relacionados (tipo_documento, tipo_generacion, upper(numero_documento));
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP INDEX ix_documento_relacionados_busqueda_ccf;
                DROP INDEX ix_documentos_cobros_codigo_electronico;
                """);
            migrationBuilder.DropTable(
                name: "aplicaciones_notas_credito");

            migrationBuilder.DropTable(
                name: "auditoria_financiera");

            migrationBuilder.DropTable(
                name: "retencion_documento_items");

            migrationBuilder.DropTable(
                name: "cobros_documentos");

            migrationBuilder.DropTable(
                name: "retenciones_documentos");

            migrationBuilder.DropTable(
                name: "instituciones_bancarias");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_documento_items_id_documento_id",
                table: "documento_items");

            migrationBuilder.DropColumn(
                name: "revision_financiera",
                table: "documentos");
        }
    }
}
