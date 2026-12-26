using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarPagosProveedores : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_cxp_estado",
                table: "cuentas_por_pagar");

            migrationBuilder.CreateTable(
                name: "pagos_proveedores",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    proveedor_id = table.Column<long>(type: "bigint", nullable: false),
                    moneda = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    importe = table.Column<decimal>(type: "numeric", nullable: false),
                    fecha_pago = table.Column<DateOnly>(type: "date", nullable: false),
                    fecha_hora_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    zona_horaria = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    forma_pago_id = table.Column<long>(type: "bigint", nullable: false),
                    institucion_bancaria_id = table.Column<long>(type: "bigint", nullable: true),
                    cuenta_origen = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    referencia = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    referencia_normalizada = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    evidencia = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    evidencia_normalizada = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    identificador_movimiento = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    movimiento_normalizado = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    comentario_referencia_compartida = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    otro_medio = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    comentario = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    revision = table.Column<int>(type: "integer", nullable: false),
                    anulado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_pagos_proveedores", x => x.id);
                    table.UniqueConstraint("ak_pagos_proveedores_empresa_id_id", x => new { x.empresa_id, x.id });
                    table.CheckConstraint("ck_pago_proveedor_importe", "scale(importe) BETWEEN 0 AND 2 AND importe > 0 AND importe < 10000000000000000");
                    table.CheckConstraint("ck_pago_proveedor_moneda", "moneda ~ '^[A-Z]{3}$'");
                    table.CheckConstraint("ck_pago_proveedor_referencia_compartida", "comentario_referencia_compartida IS NULL OR (institucion_bancaria_id IS NOT NULL AND movimiento_normalizado IS NOT NULL AND comentario_referencia_compartida ~ '[^[:space:]]')");
                    table.CheckConstraint("ck_pago_proveedor_respaldo", "evidencia ~ '[^[:space:]]' AND revision > 0");
                    table.ForeignKey(
                        name: "fk_pagos_proveedores_formas_pago_forma_pago_id",
                        column: x => x.forma_pago_id,
                        principalTable: "formas_pago",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_pagos_proveedores_instituciones_bancarias_institucion_banca",
                        column: x => x.institucion_bancaria_id,
                        principalTable: "instituciones_bancarias",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_pagos_proveedores_proveedores_empresa_id_proveedor_id",
                        columns: x => new { x.empresa_id, x.proveedor_id },
                        principalTable: "proveedores",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "aplicaciones_pagos_proveedores",
                columns: table => new
                {
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    pago_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_id = table.Column<long>(type: "bigint", nullable: false),
                    importe = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_aplicaciones_pagos_proveedores", x => new { x.empresa_id, x.pago_id, x.compra_id });
                    table.CheckConstraint("ck_aplicacion_pago_proveedor_importe", "scale(importe) BETWEEN 0 AND 2 AND importe > 0 AND importe < 10000000000000000");
                    table.ForeignKey(
                        name: "fk_aplicaciones_pagos_proveedores_cuentas_por_pagar_empresa_id",
                        columns: x => new { x.empresa_id, x.compra_id },
                        principalTable: "cuentas_por_pagar",
                        principalColumns: new[] { "empresa_id", "compra_id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_aplicaciones_pagos_proveedores_pagos_proveedores_empresa_id",
                        columns: x => new { x.empresa_id, x.pago_id },
                        principalTable: "pagos_proveedores",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "eventos_pagos_proveedores",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    pago_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    actor_id = table.Column<string>(type: "text", nullable: false),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    accion = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    motivo = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    antes = table.Column<string>(type: "jsonb", nullable: true),
                    despues = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_eventos_pagos_proveedores", x => x.id);
                    table.ForeignKey(
                        name: "fk_eventos_pagos_proveedores_asp_net_users_actor_id",
                        column: x => x.actor_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_eventos_pagos_proveedores_pagos_proveedores_empresa_id_pago",
                        columns: x => new { x.empresa_id, x.pago_id },
                        principalTable: "pagos_proveedores",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_cxp_estado",
                table: "cuentas_por_pagar",
                sql: "estado IN ('pago_por_comprobar','pendiente_confirmado','por_conciliar','sin_importe','excluida_pruebas')");

            migrationBuilder.CreateIndex(
                name: "ix_aplicaciones_pagos_proveedores_empresa_id_compra_id",
                table: "aplicaciones_pagos_proveedores",
                columns: new[] { "empresa_id", "compra_id" });

            migrationBuilder.CreateIndex(
                name: "ix_eventos_pagos_proveedores_actor_id",
                table: "eventos_pagos_proveedores",
                column: "actor_id");

            migrationBuilder.CreateIndex(
                name: "ix_eventos_pagos_proveedores_empresa_id_clave",
                table: "eventos_pagos_proveedores",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_eventos_pagos_proveedores_empresa_id_pago_id",
                table: "eventos_pagos_proveedores",
                columns: new[] { "empresa_id", "pago_id" });

            migrationBuilder.CreateIndex(
                name: "ix_pagos_proveedores_empresa_id_institucion_bancaria_id_movimi",
                table: "pagos_proveedores",
                columns: new[] { "empresa_id", "institucion_bancaria_id", "movimiento_normalizado" },
                unique: true,
                filter: "institucion_bancaria_id IS NOT NULL AND movimiento_normalizado IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_pagos_proveedores_empresa_id_institucion_bancaria_id_refere",
                table: "pagos_proveedores",
                columns: new[] { "empresa_id", "institucion_bancaria_id", "referencia_normalizada" });

            migrationBuilder.CreateIndex(
                name: "ix_pagos_proveedores_empresa_id_proveedor_id_evidencia_normali",
                table: "pagos_proveedores",
                columns: new[] { "empresa_id", "proveedor_id", "evidencia_normalizada" },
                unique: true,
                filter: "institucion_bancaria_id IS NULL");

            migrationBuilder.CreateIndex(
                name: "ix_pagos_proveedores_forma_pago_id",
                table: "pagos_proveedores",
                column: "forma_pago_id");

            migrationBuilder.CreateIndex(
                name: "ix_pagos_proveedores_institucion_bancaria_id",
                table: "pagos_proveedores",
                column: "institucion_bancaria_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "aplicaciones_pagos_proveedores");

            migrationBuilder.DropTable(
                name: "eventos_pagos_proveedores");

            migrationBuilder.DropTable(
                name: "pagos_proveedores");

            migrationBuilder.DropCheckConstraint(
                name: "ck_cxp_estado",
                table: "cuentas_por_pagar");

            migrationBuilder.AddCheckConstraint(
                name: "ck_cxp_estado",
                table: "cuentas_por_pagar",
                sql: "estado IN ('pago_por_comprobar','pendiente_confirmado','sin_importe','excluida_pruebas')");
        }
    }
}
