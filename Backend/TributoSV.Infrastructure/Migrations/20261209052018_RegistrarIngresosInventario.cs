using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarIngresosInventario : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_productos_empresa_id",
                table: "productos");

            migrationBuilder.DropIndex(
                name: "ix_estantes_bodega_id",
                table: "estantes");

            migrationBuilder.DropIndex(
                name: "ix_bodegas_empresa_id",
                table: "bodegas");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_productos_empresa_id_id",
                table: "productos",
                columns: new[] { "empresa_id", "id" });

            migrationBuilder.AddUniqueConstraint(
                name: "ak_estantes_bodega_id_id",
                table: "estantes",
                columns: new[] { "bodega_id", "id" });

            migrationBuilder.AddUniqueConstraint(
                name: "ak_compras_empresa_id_id",
                table: "compras",
                columns: new[] { "empresa_id", "id" });

            migrationBuilder.AddUniqueConstraint(
                name: "ak_bodegas_empresa_id_id",
                table: "bodegas",
                columns: new[] { "empresa_id", "id" });

            migrationBuilder.CreateTable(
                name: "ingresos_inventario",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    fecha_recepcion = table.Column<DateOnly>(type: "date", nullable: false),
                    compra_id = table.Column<long>(type: "bigint", nullable: true),
                    proveedor_id = table.Column<long>(type: "bigint", nullable: true),
                    confirmado_por = table.Column<string>(type: "text", nullable: false),
                    confirmado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    discrepancias_aprobadas = table.Column<string>(type: "jsonb", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ingresos_inventario", x => x.id);
                    table.UniqueConstraint("ak_ingresos_inventario_empresa_id_id", x => new { x.empresa_id, x.id });
                    table.CheckConstraint("ck_ingreso_origen", "compra_id IS NULL OR proveedor_id IS NULL");
                    table.ForeignKey(
                        name: "fk_ingresos_inventario_asp_net_users_confirmado_por",
                        column: x => x.confirmado_por,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_ingresos_inventario_compras_empresa_id_compra_id",
                        columns: x => new { x.empresa_id, x.compra_id },
                        principalTable: "compras",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_ingresos_inventario_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_ingresos_inventario_proveedores_empresa_id_proveedor_id",
                        columns: x => new { x.empresa_id, x.proveedor_id },
                        principalTable: "proveedores",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "lineas_ingreso_inventario",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_id = table.Column<long>(type: "bigint", nullable: false),
                    producto_id = table.Column<long>(type: "bigint", nullable: false),
                    bodega_id = table.Column<long>(type: "bigint", nullable: false),
                    estante_id = table.Column<long>(type: "bigint", nullable: false),
                    control = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: false),
                    costo_unitario = table.Column<decimal>(type: "numeric", nullable: false),
                    lote = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    caducidad = table.Column<DateOnly>(type: "date", nullable: true),
                    serie = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    pais_codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lineas_ingreso_inventario", x => x.id);
                    table.CheckConstraint("ck_ingreso_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4");
                    table.CheckConstraint("ck_ingreso_costo", "costo_unitario > 0 AND costo_unitario < 1000000000000 AND scale(costo_unitario) <= 8");
                    table.CheckConstraint("ck_ingreso_trazabilidad", "(control = 'NINGUNO' AND lote IS NULL AND caducidad IS NULL AND serie IS NULL AND pais_codigo IS NULL)\nOR (control = 'LOTE' AND lote IS NOT NULL AND lote <> '' AND caducidad IS NOT NULL AND serie IS NULL)\nOR (control = 'SERIE' AND serie IS NOT NULL AND serie <> '' AND cantidad = 1 AND lote IS NULL AND caducidad IS NULL)");
                    table.ForeignKey(
                        name: "fk_lineas_ingreso_inventario_bodegas_empresa_id_bodega_id",
                        columns: x => new { x.empresa_id, x.bodega_id },
                        principalTable: "bodegas",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_lineas_ingreso_inventario_estantes_bodega_id_estante_id",
                        columns: x => new { x.bodega_id, x.estante_id },
                        principalTable: "estantes",
                        principalColumns: new[] { "bodega_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_lineas_ingreso_inventario_ingresos_inventario_empresa_id_in",
                        columns: x => new { x.empresa_id, x.ingreso_id },
                        principalTable: "ingresos_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_lineas_ingreso_inventario_paises_pais_codigo",
                        column: x => x.pais_codigo,
                        principalTable: "CAT020",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_lineas_ingreso_inventario_productos_empresa_id_producto_id",
                        columns: x => new { x.empresa_id, x.producto_id },
                        principalTable: "productos",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_ingresos_inventario_confirmado_por",
                table: "ingresos_inventario",
                column: "confirmado_por");

            migrationBuilder.CreateIndex(
                name: "ix_ingresos_inventario_empresa_id_clave",
                table: "ingresos_inventario",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_ingresos_inventario_empresa_id_compra_id",
                table: "ingresos_inventario",
                columns: new[] { "empresa_id", "compra_id" });

            migrationBuilder.CreateIndex(
                name: "ix_ingresos_inventario_empresa_id_proveedor_id",
                table: "ingresos_inventario",
                columns: new[] { "empresa_id", "proveedor_id" });

            migrationBuilder.CreateIndex(
                name: "ix_lineas_ingreso_inventario_bodega_id_estante_id",
                table: "lineas_ingreso_inventario",
                columns: new[] { "bodega_id", "estante_id" });

            migrationBuilder.CreateIndex(
                name: "ix_lineas_ingreso_inventario_empresa_id_bodega_id",
                table: "lineas_ingreso_inventario",
                columns: new[] { "empresa_id", "bodega_id" });

            migrationBuilder.CreateIndex(
                name: "ix_lineas_ingreso_inventario_empresa_id_ingreso_id",
                table: "lineas_ingreso_inventario",
                columns: new[] { "empresa_id", "ingreso_id" });

            migrationBuilder.CreateIndex(
                name: "ix_lineas_ingreso_inventario_empresa_id_producto_id",
                table: "lineas_ingreso_inventario",
                columns: new[] { "empresa_id", "producto_id" });

            migrationBuilder.CreateIndex(
                name: "ix_lineas_ingreso_inventario_pais_codigo",
                table: "lineas_ingreso_inventario",
                column: "pais_codigo");

            migrationBuilder.Sql("""
                CREATE UNIQUE INDEX ux_ingreso_series_empresa_producto
                ON lineas_ingreso_inventario (empresa_id, producto_id, lower(serie))
                WHERE serie IS NOT NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE ingresos_inventario, lineas_ingreso_inventario IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM ingresos_inventario) THEN
                        RAISE EXCEPTION 'La reversión requiere preservar los ingresos registrados.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropTable(
                name: "lineas_ingreso_inventario");

            migrationBuilder.DropTable(
                name: "ingresos_inventario");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_productos_empresa_id_id",
                table: "productos");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_estantes_bodega_id_id",
                table: "estantes");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_compras_empresa_id_id",
                table: "compras");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_bodegas_empresa_id_id",
                table: "bodegas");

            migrationBuilder.CreateIndex(
                name: "ix_productos_empresa_id",
                table: "productos",
                column: "empresa_id");

            migrationBuilder.CreateIndex(
                name: "ix_estantes_bodega_id",
                table: "estantes",
                column: "bodega_id");

            migrationBuilder.CreateIndex(
                name: "ix_bodegas_empresa_id",
                table: "bodegas",
                column: "empresa_id");
        }
    }
}
