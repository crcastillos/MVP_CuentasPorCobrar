using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarFacturacionPresupuesto : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "numero_control",
                table: "documentos",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(50)",
                oldMaxLength: 50);

            migrationBuilder.AlterColumn<string>(
                name: "json_original",
                table: "documentos",
                type: "jsonb",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "jsonb");

            migrationBuilder.AlterColumn<string>(
                name: "hash_sha256",
                table: "documentos",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64);

            migrationBuilder.AlterColumn<string>(
                name: "codigo_generacion",
                table: "documentos",
                type: "character varying(50)",
                maxLength: 50,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(50)",
                oldMaxLength: 50);

            migrationBuilder.AddUniqueConstraint(
                name: "ak_presupuestos_empresa_id_grupo_version_id",
                table: "presupuestos",
                columns: new[] { "empresa_id", "grupo_version", "id" });

            migrationBuilder.AddUniqueConstraint(
                name: "ak_presupuesto_lineas_empresa_id_id",
                table: "presupuesto_lineas",
                columns: new[] { "empresa_id", "id" });

            migrationBuilder.CreateTable(
                name: "ventas_presupuesto",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    presupuesto_id = table.Column<long>(type: "bigint", nullable: false),
                    grupo_version = table.Column<Guid>(type: "uuid", nullable: false),
                    fecha_descargo = table.Column<DateOnly>(type: "date", nullable: false),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    contenido_pendiente = table.Column<string>(type: "jsonb", nullable: true),
                    clave_fiscal = table.Column<Guid>(type: "uuid", nullable: true),
                    huella_fiscal = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    registrado_fiscal_por = table.Column<string>(type: "text", nullable: true),
                    registrado_fiscal_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ventas_presupuesto", x => x.id);
                    table.UniqueConstraint("ak_ventas_presupuesto_empresa_id_id", x => new { x.empresa_id, x.id });
                    table.CheckConstraint("ck_venta_presupuesto_fiscal", "(contenido_pendiente IS NOT NULL AND registrado_fiscal_por IS NULL AND registrado_fiscal_en_utc IS NULL\n    AND clave_fiscal IS NULL AND huella_fiscal IS NULL)\nOR (contenido_pendiente IS NULL AND registrado_fiscal_por IS NOT NULL AND registrado_fiscal_en_utc IS NOT NULL\n    AND clave_fiscal IS NOT NULL AND huella_fiscal IS NOT NULL)");
                    table.ForeignKey(
                        name: "fk_ventas_presupuesto_asp_net_users_registrado_fiscal_por",
                        column: x => x.registrado_fiscal_por,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_ventas_presupuesto_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_ventas_presupuesto_presupuestos_empresa_id_grupo_version_pr",
                        columns: x => new { x.empresa_id, x.grupo_version, x.presupuesto_id },
                        principalTable: "presupuestos",
                        principalColumns: new[] { "empresa_id", "grupo_version", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "descargos_venta",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    venta_id = table.Column<long>(type: "bigint", nullable: false),
                    presupuesto_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_descargos_venta", x => x.id);
                    table.CheckConstraint("ck_descargo_venta_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4");
                    table.ForeignKey(
                        name: "fk_descargos_venta_lineas_ingreso_inventario_empresa_id_ingres",
                        columns: x => new { x.empresa_id, x.ingreso_linea_id },
                        principalTable: "lineas_ingreso_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_descargos_venta_presupuesto_lineas_empresa_id_presupuesto_l",
                        columns: x => new { x.empresa_id, x.presupuesto_linea_id },
                        principalTable: "presupuesto_lineas",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_descargos_venta_ventas_presupuesto_empresa_id_venta_id",
                        columns: x => new { x.empresa_id, x.venta_id },
                        principalTable: "ventas_presupuesto",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.AddCheckConstraint(
                name: "ck_documento_datos_fiscales",
                table: "documentos",
                sql: "(estado = 'PendienteFiscal' AND empresa_id IS NOT NULL AND numero_control IS NULL\n    AND codigo_generacion IS NULL AND json_original IS NULL AND hash_sha256 IS NULL AND sello_recibido IS NULL)\nOR (estado <> 'PendienteFiscal' AND numero_control IS NOT NULL AND codigo_generacion IS NOT NULL\n    AND json_original IS NOT NULL AND hash_sha256 IS NOT NULL)");

            migrationBuilder.CreateIndex(
                name: "ix_descargos_venta_empresa_id_ingreso_linea_id",
                table: "descargos_venta",
                columns: new[] { "empresa_id", "ingreso_linea_id" });

            migrationBuilder.CreateIndex(
                name: "ix_descargos_venta_empresa_id_presupuesto_linea_id",
                table: "descargos_venta",
                columns: new[] { "empresa_id", "presupuesto_linea_id" });

            migrationBuilder.CreateIndex(
                name: "ix_descargos_venta_empresa_id_venta_id",
                table: "descargos_venta",
                columns: new[] { "empresa_id", "venta_id" });

            migrationBuilder.CreateIndex(
                name: "ix_descargos_venta_venta_id_presupuesto_linea_id_ingreso_linea",
                table: "descargos_venta",
                columns: new[] { "venta_id", "presupuesto_linea_id", "ingreso_linea_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_ventas_presupuesto_documento_id",
                table: "ventas_presupuesto",
                column: "documento_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_ventas_presupuesto_empresa_id_clave",
                table: "ventas_presupuesto",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_ventas_presupuesto_empresa_id_grupo_version",
                table: "ventas_presupuesto",
                columns: new[] { "empresa_id", "grupo_version" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_ventas_presupuesto_empresa_id_grupo_version_presupuesto_id",
                table: "ventas_presupuesto",
                columns: new[] { "empresa_id", "grupo_version", "presupuesto_id" });

            migrationBuilder.CreateIndex(
                name: "ix_ventas_presupuesto_registrado_fiscal_por",
                table: "ventas_presupuesto",
                column: "registrado_fiscal_por");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE ventas_presupuesto, documentos IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM ventas_presupuesto)
                        OR EXISTS (SELECT 1 FROM documentos WHERE estado = 'PendienteFiscal') THEN
                        RAISE EXCEPTION 'La facturación tiene ventas registradas. El retroceso requiere conservar sus descargos y trazabilidad.';
                    END IF;
                END
                $$;
                """);

            migrationBuilder.DropTable(
                name: "descargos_venta");

            migrationBuilder.DropTable(
                name: "ventas_presupuesto");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_presupuestos_empresa_id_grupo_version_id",
                table: "presupuestos");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_presupuesto_lineas_empresa_id_id",
                table: "presupuesto_lineas");

            migrationBuilder.DropCheckConstraint(
                name: "ck_documento_datos_fiscales",
                table: "documentos");

            migrationBuilder.AlterColumn<string>(
                name: "numero_control",
                table: "documentos",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(50)",
                oldMaxLength: 50,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "json_original",
                table: "documentos",
                type: "jsonb",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "jsonb",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "hash_sha256",
                table: "documentos",
                type: "character varying(64)",
                maxLength: 64,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "codigo_generacion",
                table: "documentos",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(50)",
                oldMaxLength: 50,
                oldNullable: true);
        }
    }
}
