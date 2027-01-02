using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class OperacionesInventario : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "operaciones_inventario",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    tipo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    responsable = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    evidencia = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    actor_id = table.Column<string>(type: "text", nullable: false),
                    fecha = table.Column<DateOnly>(type: "date", nullable: false),
                    confirmado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    inversa_de_id = table.Column<long>(type: "bigint", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_operaciones_inventario", x => x.id);
                    table.UniqueConstraint("ak_operaciones_inventario_empresa_id_id", x => new { x.empresa_id, x.id });
                    table.CheckConstraint("ck_operacion_inventario_tipo", "tipo IN ('conteo','baja','recuperacion','inverso')");
                    table.ForeignKey(
                        name: "fk_operaciones_inventario_asp_net_users_actor_id",
                        column: x => x.actor_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_operaciones_inventario_operaciones_inventario_empresa_id_in",
                        columns: x => new { x.empresa_id, x.inversa_de_id },
                        principalTable: "operaciones_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "operacion_inventario_lineas",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    operacion_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: false),
                    fisico_referencia = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: true),
                    contado = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_operacion_inventario_lineas", x => x.id);
                    table.CheckConstraint("ck_operacion_inventario_cantidad", "cantidad >= 0 AND cantidad < 100000000000000 AND (fisico_referencia IS NULL OR fisico_referencia >= 0) AND (contado IS NULL OR contado >= 0)");
                    table.ForeignKey(
                        name: "fk_operacion_inventario_lineas_lineas_ingreso_inventario_empre",
                        columns: x => new { x.empresa_id, x.ingreso_linea_id },
                        principalTable: "lineas_ingreso_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_operacion_inventario_lineas_operaciones_inventario_empresa_",
                        columns: x => new { x.empresa_id, x.operacion_id },
                        principalTable: "operaciones_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_operacion_inventario_lineas_empresa_id_ingreso_linea_id",
                table: "operacion_inventario_lineas",
                columns: new[] { "empresa_id", "ingreso_linea_id" });

            migrationBuilder.CreateIndex(
                name: "ix_operacion_inventario_lineas_empresa_id_operacion_id",
                table: "operacion_inventario_lineas",
                columns: new[] { "empresa_id", "operacion_id" });

            migrationBuilder.CreateIndex(
                name: "ix_operacion_inventario_lineas_operacion_id_ingreso_linea_id",
                table: "operacion_inventario_lineas",
                columns: new[] { "operacion_id", "ingreso_linea_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_operaciones_inventario_actor_id",
                table: "operaciones_inventario",
                column: "actor_id");

            migrationBuilder.CreateIndex(
                name: "ix_operaciones_inventario_empresa_id_clave",
                table: "operaciones_inventario",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_operaciones_inventario_empresa_id_inversa_de_id",
                table: "operaciones_inventario",
                columns: new[] { "empresa_id", "inversa_de_id" },
                unique: true,
                filter: "inversa_de_id IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "operacion_inventario_lineas");

            migrationBuilder.DropTable(
                name: "operaciones_inventario");
        }
    }
}
