using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarComprasConfirmadas : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddUniqueConstraint(
                name: "ak_proveedores_empresa_id_id",
                table: "proveedores",
                columns: new[] { "empresa_id", "id" });

            migrationBuilder.CreateTable(
                name: "compras",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    proveedor_id = table.Column<long>(type: "bigint", nullable: false),
                    codigo_generacion = table.Column<Guid>(type: "uuid", nullable: false),
                    tipo = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false),
                    version = table.Column<int>(type: "integer", nullable: false),
                    ambiente = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false),
                    numero_control = table.Column<string>(type: "character varying(31)", maxLength: 31, nullable: false),
                    fecha_emision = table.Column<DateOnly>(type: "date", nullable: false),
                    moneda = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    total = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    identificador_emisor = table.Column<string>(type: "character varying(14)", maxLength: 14, nullable: false),
                    nrc_emisor = table.Column<string>(type: "character varying(8)", maxLength: 8, nullable: false),
                    confirmado_por = table.Column<string>(type: "text", nullable: false),
                    confirmado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    receptor_confirmado_expresamente = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_compras", x => x.id);
                    table.ForeignKey(
                        name: "fk_compras_asp_net_users_confirmado_por",
                        column: x => x.confirmado_por,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_compras_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_compras_proveedores_empresa_id_proveedor_id",
                        columns: x => new { x.empresa_id, x.proveedor_id },
                        principalTable: "proveedores",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_compras_confirmado_por",
                table: "compras",
                column: "confirmado_por");

            migrationBuilder.CreateIndex(
                name: "ix_compras_empresa_id_proveedor_id",
                table: "compras",
                columns: new[] { "empresa_id", "proveedor_id" });

            migrationBuilder.CreateIndex(
                name: "ux_compras_empresa_codigo_generacion",
                table: "compras",
                columns: new[] { "empresa_id", "codigo_generacion" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE compras IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM compras) THEN
                        RAISE EXCEPTION 'La reversión requiere preservar las compras registradas.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropTable(
                name: "compras");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_proveedores_empresa_id_id",
                table: "proveedores");
        }
    }
}
