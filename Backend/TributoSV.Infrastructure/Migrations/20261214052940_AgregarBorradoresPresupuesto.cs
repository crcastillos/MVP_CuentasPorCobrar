using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarBorradoresPresupuesto : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "presupuestos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    cliente_id = table.Column<long>(type: "bigint", nullable: false),
                    tipo = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false),
                    valido_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    comentarios = table.Column<string>(type: "jsonb", nullable: false),
                    subtotal = table.Column<decimal>(type: "numeric", nullable: false),
                    iva = table.Column<decimal>(type: "numeric", nullable: false),
                    clave_creacion = table.Column<Guid>(type: "uuid", nullable: false),
                    huella_creacion = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    revision = table.Column<Guid>(type: "uuid", nullable: false),
                    creado_por = table.Column<string>(type: "text", nullable: false),
                    actualizado_por = table.Column<string>(type: "text", nullable: false),
                    creado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    actualizado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_presupuestos", x => x.id);
                    table.UniqueConstraint("ak_presupuestos_empresa_id_id", x => new { x.empresa_id, x.id });
                    table.CheckConstraint("ck_presupuesto_tipo", "tipo IN ('01','03')");
                    table.ForeignKey(
                        name: "fk_presupuestos_clientes_cliente_id",
                        column: x => x.cliente_id,
                        principalTable: "clientes",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_presupuestos_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "presupuesto_lineas",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    presupuesto_id = table.Column<long>(type: "bigint", nullable: false),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    posicion = table.Column<int>(type: "integer", nullable: false),
                    producto_id = table.Column<long>(type: "bigint", nullable: true),
                    codigo = table.Column<string>(type: "text", nullable: true),
                    nombre = table.Column<string>(type: "text", nullable: true),
                    tipo_item_codigo = table.Column<string>(type: "text", nullable: true),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: true),
                    precio_unitario = table.Column<decimal>(type: "numeric", nullable: true),
                    comentario = table.Column<string>(type: "character varying(550)", maxLength: 550, nullable: false),
                    subtotal = table.Column<decimal>(type: "numeric", nullable: false),
                    iva = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_presupuesto_lineas", x => x.id);
                    table.CheckConstraint("ck_presupuesto_linea", "(producto_id IS NULL AND cantidad IS NULL AND precio_unitario IS NULL AND comentario <> '' AND subtotal = 0 AND iva = 0)\nOR (producto_id IS NOT NULL AND cantidad IS NOT NULL AND cantidad > 0 AND scale(cantidad) <= 8\n    AND precio_unitario IS NOT NULL AND precio_unitario >= 0 AND scale(precio_unitario) <= 8)");
                    table.ForeignKey(
                        name: "fk_presupuesto_lineas_presupuestos_empresa_id_presupuesto_id",
                        columns: x => new { x.empresa_id, x.presupuesto_id },
                        principalTable: "presupuestos",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_presupuesto_lineas_productos_empresa_id_producto_id",
                        columns: x => new { x.empresa_id, x.producto_id },
                        principalTable: "productos",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_presupuesto_lineas_empresa_id_presupuesto_id",
                table: "presupuesto_lineas",
                columns: new[] { "empresa_id", "presupuesto_id" });

            migrationBuilder.CreateIndex(
                name: "ix_presupuesto_lineas_empresa_id_producto_id",
                table: "presupuesto_lineas",
                columns: new[] { "empresa_id", "producto_id" });

            migrationBuilder.CreateIndex(
                name: "ix_presupuesto_lineas_presupuesto_id_posicion",
                table: "presupuesto_lineas",
                columns: new[] { "presupuesto_id", "posicion" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_presupuestos_cliente_id",
                table: "presupuestos",
                column: "cliente_id");

            migrationBuilder.CreateIndex(
                name: "ix_presupuestos_empresa_id_actualizado_en_id",
                table: "presupuestos",
                columns: new[] { "empresa_id", "actualizado_en", "id" });

            migrationBuilder.CreateIndex(
                name: "ix_presupuestos_empresa_id_clave_creacion",
                table: "presupuestos",
                columns: new[] { "empresa_id", "clave_creacion" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "presupuesto_lineas");

            migrationBuilder.DropTable(
                name: "presupuestos");
        }
    }
}
