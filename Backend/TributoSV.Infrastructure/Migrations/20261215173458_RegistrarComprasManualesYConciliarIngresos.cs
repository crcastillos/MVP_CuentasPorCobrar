using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarComprasManualesYConciliarIngresos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_proveedores_datos",
                table: "proveedores");

            migrationBuilder.DropCheckConstraint(
                name: "ck_proveedores_documentos",
                table: "proveedores");

            migrationBuilder.DropCheckConstraint(
                name: "ck_proveedores_identificacion",
                table: "proveedores");

            migrationBuilder.DropIndex(
                name: "ix_compras_empresa_id_proveedor_id",
                table: "compras");

            migrationBuilder.AlterColumn<string>(
                name: "tipo_persona",
                table: "proveedores",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20);

            migrationBuilder.AlterColumn<string>(
                name: "telefono",
                table: "proveedores",
                type: "character varying(30)",
                maxLength: 30,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30);

            migrationBuilder.AlterColumn<string>(
                name: "nrc",
                table: "proveedores",
                type: "character varying(8)",
                maxLength: 8,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(8)",
                oldMaxLength: 8);

            migrationBuilder.AlterColumn<string>(
                name: "municipio",
                table: "proveedores",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20);

            migrationBuilder.AlterColumn<string>(
                name: "distrito",
                table: "proveedores",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20);

            migrationBuilder.AlterColumn<string>(
                name: "departamento",
                table: "proveedores",
                type: "character varying(10)",
                maxLength: 10,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(10)",
                oldMaxLength: 10);

            migrationBuilder.AlterColumn<string>(
                name: "correo",
                table: "proveedores",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(100)",
                oldMaxLength: 100);

            migrationBuilder.AlterColumn<string>(
                name: "complemento",
                table: "proveedores",
                type: "character varying(200)",
                maxLength: 200,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(200)",
                oldMaxLength: 200);

            migrationBuilder.AlterColumn<string>(
                name: "actividad",
                table: "proveedores",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20);

            migrationBuilder.AddColumn<string>(
                name: "identificacion_extranjera",
                table: "proveedores",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "identificacion_extranjera_normalizada",
                table: "proveedores",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "pais_codigo",
                table: "proveedores",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "unidad",
                table: "lineas_ingreso_inventario",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AlterColumn<int>(
                name: "version",
                table: "compras",
                type: "integer",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.AlterColumn<string>(
                name: "tipo",
                table: "compras",
                type: "character varying(60)",
                maxLength: 60,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(2)",
                oldMaxLength: 2);

            migrationBuilder.AlterColumn<string>(
                name: "numero_control",
                table: "compras",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(31)",
                oldMaxLength: 31);

            migrationBuilder.AlterColumn<string>(
                name: "nrc_emisor",
                table: "compras",
                type: "character varying(8)",
                maxLength: 8,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(8)",
                oldMaxLength: 8);

            migrationBuilder.AlterColumn<string>(
                name: "identificador_emisor",
                table: "compras",
                type: "character varying(14)",
                maxLength: 14,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(14)",
                oldMaxLength: 14);

            migrationBuilder.AlterColumn<Guid>(
                name: "codigo_generacion",
                table: "compras",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AlterColumn<string>(
                name: "ambiente",
                table: "compras",
                type: "character varying(2)",
                maxLength: 2,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(2)",
                oldMaxLength: 2);

            migrationBuilder.AddColumn<decimal>(
                name: "cargos",
                table: "compras",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "clave_revision",
                table: "compras",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "descuentos",
                table: "compras",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "evidencia_distincion",
                table: "compras",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "impuestos",
                table: "compras",
                type: "numeric(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "numero_normalizado",
                table: "compras",
                type: "character varying(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "origen",
                table: "compras",
                type: "character varying(6)",
                maxLength: 6,
                nullable: false,
                defaultValue: "json");

            migrationBuilder.AddColumn<string>(
                name: "serie_normalizada",
                table: "compras",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "serie_periodo",
                table: "compras",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "importe",
                table: "compra_lineas",
                type: "numeric",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "unidad",
                table: "compra_lineas",
                type: "character varying(60)",
                maxLength: 60,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "conciliaciones_ingreso",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    estado = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    actor = table.Column<string>(type: "text", nullable: false),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    tipo_respaldo = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: true),
                    numero_respaldo = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    evidencia = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_conciliaciones_ingreso", x => x.id);
                    table.CheckConstraint("ck_conciliaciones_ingreso_estado", "estado IN ('conciliada', 'descartada', 'corregida', 'retirada')");
                    table.ForeignKey(
                        name: "fk_conciliaciones_ingreso_asp_net_users_actor",
                        column: x => x.actor,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_conciliaciones_ingreso_compras_compra_id",
                        column: x => x.compra_id,
                        principalTable: "compras",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_conciliaciones_ingreso_ingresos_inventario_ingreso_id",
                        column: x => x.ingreso_id,
                        principalTable: "ingresos_inventario",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "asignaciones_conciliacion",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    conciliacion_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    compra_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: false),
                    unidad = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                    activa = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_asignaciones_conciliacion", x => x.id);
                    table.CheckConstraint("ck_asignaciones_conciliacion_cantidad", "cantidad > 0");
                    table.ForeignKey(
                        name: "fk_asignaciones_conciliacion_compra_lineas_compra_linea_id",
                        column: x => x.compra_linea_id,
                        principalTable: "compra_lineas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_asignaciones_conciliacion_conciliaciones_ingreso_conciliaci",
                        column: x => x.conciliacion_id,
                        principalTable: "conciliaciones_ingreso",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_asignaciones_conciliacion_lineas_ingreso_inventario_ingreso",
                        column: x => x.ingreso_linea_id,
                        principalTable: "lineas_ingreso_inventario",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_proveedores_pais_codigo",
                table: "proveedores",
                column: "pais_codigo");

            migrationBuilder.CreateIndex(
                name: "ux_proveedores_empresa_pais_identificacion",
                table: "proveedores",
                columns: new[] { "empresa_id", "pais_codigo", "identificacion_extranjera_normalizada" },
                unique: true,
                filter: "identificacion_extranjera_normalizada IS NOT NULL");

            migrationBuilder.AddCheckConstraint(
                name: "ck_proveedores_datos",
                table: "proveedores",
                sql: "length(btrim(nombre)) > 0 AND (pais_codigo IS NOT NULL OR (actividad IS NOT NULL AND departamento IS NOT NULL AND municipio IS NOT NULL AND distrito IS NOT NULL AND coalesce(length(btrim(complemento)), 0) > 0 AND coalesce(length(btrim(telefono)), 0) >= 8 AND coalesce(length(btrim(correo)), 0) >= 6))");

            migrationBuilder.AddCheckConstraint(
                name: "ck_proveedores_documentos",
                table: "proveedores",
                sql: "(nit IS NULL OR nit ~ '^([0-9]{9}|[0-9]{14})$') AND (dui IS NULL OR dui ~ '^[0-9]{9}$') AND (pais_codigo IS NOT NULL OR (nrc IS NOT NULL AND nrc ~ '^[0-9]{2,8}$'))");

            migrationBuilder.AddCheckConstraint(
                name: "ck_proveedores_identificacion",
                table: "proveedores",
                sql: "(pais_codigo IS NULL AND tipo_persona IS NOT NULL AND ((tipo_persona = '1' AND (nit IS NOT NULL OR dui IS NOT NULL)) OR (tipo_persona = '2' AND nit IS NOT NULL AND dui IS NULL))) OR (pais_codigo IS NOT NULL AND tipo_persona IS NULL AND nit IS NULL AND dui IS NULL AND nrc IS NULL)");

            migrationBuilder.CreateIndex(
                name: "ix_compras_empresa_id_clave_revision",
                table: "compras",
                columns: new[] { "empresa_id", "clave_revision" },
                unique: true,
                filter: "clave_revision IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_compras_empresa_id_proveedor_id_tipo_numero_normalizado_ser",
                table: "compras",
                columns: new[] { "empresa_id", "proveedor_id", "tipo", "numero_normalizado", "serie_normalizada" },
                unique: true,
                filter: "origen = 'manual'");

            migrationBuilder.CreateIndex(
                name: "ix_asignaciones_conciliacion_compra_linea_id",
                table: "asignaciones_conciliacion",
                column: "compra_linea_id");

            migrationBuilder.CreateIndex(
                name: "ix_asignaciones_conciliacion_conciliacion_id",
                table: "asignaciones_conciliacion",
                column: "conciliacion_id");

            migrationBuilder.CreateIndex(
                name: "ix_asignaciones_conciliacion_ingreso_linea_id",
                table: "asignaciones_conciliacion",
                column: "ingreso_linea_id",
                unique: true,
                filter: "activa");

            migrationBuilder.CreateIndex(
                name: "ix_conciliaciones_ingreso_actor",
                table: "conciliaciones_ingreso",
                column: "actor");

            migrationBuilder.CreateIndex(
                name: "ix_conciliaciones_ingreso_compra_id",
                table: "conciliaciones_ingreso",
                column: "compra_id");

            migrationBuilder.CreateIndex(
                name: "ix_conciliaciones_ingreso_empresa_id_clave",
                table: "conciliaciones_ingreso",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_conciliaciones_ingreso_empresa_id_compra_id_ingreso_id_id",
                table: "conciliaciones_ingreso",
                columns: new[] { "empresa_id", "compra_id", "ingreso_id", "id" });

            migrationBuilder.CreateIndex(
                name: "ix_conciliaciones_ingreso_ingreso_id",
                table: "conciliaciones_ingreso",
                column: "ingreso_id");

            migrationBuilder.AddForeignKey(
                name: "fk_proveedores_paises_pais_codigo",
                table: "proveedores",
                column: "pais_codigo",
                principalTable: "CAT020",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "fk_proveedores_paises_pais_codigo",
                table: "proveedores");

            migrationBuilder.DropTable(
                name: "asignaciones_conciliacion");

            migrationBuilder.DropTable(
                name: "conciliaciones_ingreso");

            migrationBuilder.DropIndex(
                name: "ix_proveedores_pais_codigo",
                table: "proveedores");

            migrationBuilder.DropIndex(
                name: "ux_proveedores_empresa_pais_identificacion",
                table: "proveedores");

            migrationBuilder.DropCheckConstraint(
                name: "ck_proveedores_datos",
                table: "proveedores");

            migrationBuilder.DropCheckConstraint(
                name: "ck_proveedores_documentos",
                table: "proveedores");

            migrationBuilder.DropCheckConstraint(
                name: "ck_proveedores_identificacion",
                table: "proveedores");

            migrationBuilder.DropIndex(
                name: "ix_compras_empresa_id_clave_revision",
                table: "compras");

            migrationBuilder.DropIndex(
                name: "ix_compras_empresa_id_proveedor_id_tipo_numero_normalizado_ser",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "identificacion_extranjera",
                table: "proveedores");

            migrationBuilder.DropColumn(
                name: "identificacion_extranjera_normalizada",
                table: "proveedores");

            migrationBuilder.DropColumn(
                name: "pais_codigo",
                table: "proveedores");

            migrationBuilder.DropColumn(
                name: "unidad",
                table: "lineas_ingreso_inventario");

            migrationBuilder.DropColumn(
                name: "cargos",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "clave_revision",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "descuentos",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "evidencia_distincion",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "impuestos",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "numero_normalizado",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "origen",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "serie_normalizada",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "serie_periodo",
                table: "compras");

            migrationBuilder.DropColumn(
                name: "importe",
                table: "compra_lineas");

            migrationBuilder.DropColumn(
                name: "unidad",
                table: "compra_lineas");

            migrationBuilder.AlterColumn<string>(
                name: "tipo_persona",
                table: "proveedores",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "telefono",
                table: "proveedores",
                type: "character varying(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(30)",
                oldMaxLength: 30,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "nrc",
                table: "proveedores",
                type: "character varying(8)",
                maxLength: 8,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(8)",
                oldMaxLength: 8,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "municipio",
                table: "proveedores",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "distrito",
                table: "proveedores",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "departamento",
                table: "proveedores",
                type: "character varying(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(10)",
                oldMaxLength: 10,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "correo",
                table: "proveedores",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(100)",
                oldMaxLength: 100,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "complemento",
                table: "proveedores",
                type: "character varying(200)",
                maxLength: 200,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(200)",
                oldMaxLength: 200,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "actividad",
                table: "proveedores",
                type: "character varying(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(20)",
                oldMaxLength: 20,
                oldNullable: true);

            migrationBuilder.AlterColumn<int>(
                name: "version",
                table: "compras",
                type: "integer",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "tipo",
                table: "compras",
                type: "character varying(2)",
                maxLength: 2,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(60)",
                oldMaxLength: 60);

            migrationBuilder.AlterColumn<string>(
                name: "numero_control",
                table: "compras",
                type: "character varying(31)",
                maxLength: 31,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(100)",
                oldMaxLength: 100);

            migrationBuilder.AlterColumn<string>(
                name: "nrc_emisor",
                table: "compras",
                type: "character varying(8)",
                maxLength: 8,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(8)",
                oldMaxLength: 8,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "identificador_emisor",
                table: "compras",
                type: "character varying(14)",
                maxLength: 14,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(14)",
                oldMaxLength: 14,
                oldNullable: true);

            migrationBuilder.AlterColumn<Guid>(
                name: "codigo_generacion",
                table: "compras",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "ambiente",
                table: "compras",
                type: "character varying(2)",
                maxLength: 2,
                nullable: false,
                defaultValue: "",
                oldClrType: typeof(string),
                oldType: "character varying(2)",
                oldMaxLength: 2,
                oldNullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "ck_proveedores_datos",
                table: "proveedores",
                sql: "length(btrim(nombre)) > 0 AND length(btrim(complemento)) > 0 AND length(btrim(telefono)) >= 8 AND length(btrim(correo)) >= 6");

            migrationBuilder.AddCheckConstraint(
                name: "ck_proveedores_documentos",
                table: "proveedores",
                sql: "(nit IS NULL OR nit ~ '^([0-9]{9}|[0-9]{14})$') AND (dui IS NULL OR dui ~ '^[0-9]{9}$') AND nrc ~ '^[0-9]{2,8}$'");

            migrationBuilder.AddCheckConstraint(
                name: "ck_proveedores_identificacion",
                table: "proveedores",
                sql: "(tipo_persona = '1' AND (nit IS NOT NULL OR dui IS NOT NULL)) OR (tipo_persona = '2' AND nit IS NOT NULL AND dui IS NULL)");

            migrationBuilder.CreateIndex(
                name: "ix_compras_empresa_id_proveedor_id",
                table: "compras",
                columns: new[] { "empresa_id", "proveedor_id" });
        }
    }
}
