using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarSalidasInternas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddUniqueConstraint(
                name: "ak_lineas_ingreso_inventario_empresa_id_id",
                table: "lineas_ingreso_inventario",
                columns: new[] { "empresa_id", "id" });

            migrationBuilder.CreateTable(
                name: "vales_salida_interna",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    equipo = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    orden_trabajo = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    motivo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    responsable = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    confirmado_por = table.Column<string>(type: "text", nullable: false),
                    confirmado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    fecha = table.Column<DateOnly>(type: "date", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_vales_salida_interna", x => x.id);
                    table.UniqueConstraint("ak_vales_salida_interna_empresa_id_id", x => new { x.empresa_id, x.id });
                    table.ForeignKey(
                        name: "fk_vales_salida_interna_asp_net_users_confirmado_por",
                        column: x => x.confirmado_por,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_vales_salida_interna_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "lineas_salida_interna",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    vale_id = table.Column<long>(type: "bigint", nullable: false),
                    ingreso_linea_id = table.Column<long>(type: "bigint", nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_lineas_salida_interna", x => x.id);
                    table.CheckConstraint("ck_salida_interna_cantidad", "cantidad > 0 AND cantidad < 100000000000000 AND scale(cantidad) <= 4");
                    table.ForeignKey(
                        name: "fk_lineas_salida_interna_lineas_ingreso_inventario_empresa_id_",
                        columns: x => new { x.empresa_id, x.ingreso_linea_id },
                        principalTable: "lineas_ingreso_inventario",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_lineas_salida_interna_vales_salida_interna_empresa_id_vale_",
                        columns: x => new { x.empresa_id, x.vale_id },
                        principalTable: "vales_salida_interna",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_lineas_salida_interna_empresa_id_ingreso_linea_id",
                table: "lineas_salida_interna",
                columns: new[] { "empresa_id", "ingreso_linea_id" });

            migrationBuilder.CreateIndex(
                name: "ix_lineas_salida_interna_empresa_id_vale_id",
                table: "lineas_salida_interna",
                columns: new[] { "empresa_id", "vale_id" });

            migrationBuilder.CreateIndex(
                name: "ix_lineas_salida_interna_vale_id_ingreso_linea_id",
                table: "lineas_salida_interna",
                columns: new[] { "vale_id", "ingreso_linea_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_vales_salida_interna_confirmado_por",
                table: "vales_salida_interna",
                column: "confirmado_por");

            migrationBuilder.CreateIndex(
                name: "ix_vales_salida_interna_empresa_id_clave",
                table: "vales_salida_interna",
                columns: new[] { "empresa_id", "clave" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "lineas_salida_interna");

            migrationBuilder.DropTable(
                name: "vales_salida_interna");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_lineas_ingreso_inventario_empresa_id_id",
                table: "lineas_ingreso_inventario");
        }
    }
}
