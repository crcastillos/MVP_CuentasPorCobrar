using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarCondicionesPago : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "documento_condiciones_pago",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    condicion = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    fecha_vencimiento = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_documento_condiciones_pago", x => x.id);
                    table.CheckConstraint("ck_documento_condiciones_pago_fechas", "(condicion = 'CONTADO' AND fecha_vencimiento IS NULL) OR (condicion = 'CREDITO' AND fecha_vencimiento IS NOT NULL)");
                    table.ForeignKey(
                        name: "fk_documento_condiciones_pago_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_documento_condiciones_pago_condicion",
                table: "documento_condiciones_pago",
                column: "condicion");

            migrationBuilder.CreateIndex(
                name: "ix_documento_condiciones_pago_documento_id",
                table: "documento_condiciones_pago",
                column: "documento_id",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_documento_condiciones_pago_fecha_vencimiento",
                table: "documento_condiciones_pago",
                column: "fecha_vencimiento");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "documento_condiciones_pago");
        }
    }
}
