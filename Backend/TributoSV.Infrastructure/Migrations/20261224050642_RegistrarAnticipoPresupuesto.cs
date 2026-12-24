using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarAnticipoPresupuesto : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "anticipos_presupuesto",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    grupo_version = table.Column<Guid>(type: "uuid", nullable: false),
                    presupuesto_id = table.Column<long>(type: "bigint", nullable: false),
                    cliente_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    importe = table.Column<decimal>(type: "numeric", nullable: false),
                    moneda = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: false),
                    fecha_pago = table.Column<DateOnly>(type: "date", nullable: false),
                    forma_pago_id = table.Column<long>(type: "bigint", nullable: false),
                    institucion_bancaria_id = table.Column<long>(type: "bigint", nullable: true),
                    cuenta_origen = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    otro_medio = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: true),
                    referencia = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    referencia_normalizada = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    ambito_referencia = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    confirmado_por = table.Column<string>(type: "text", nullable: false),
                    confirmado_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_anticipos_presupuesto", x => x.id);
                    table.CheckConstraint("ck_anticipo_importe", "importe > 0 AND scale(importe) <= 2 AND moneda = 'USD'");
                    table.ForeignKey(
                        name: "fk_anticipos_presupuesto_asp_net_users_confirmado_por",
                        column: x => x.confirmado_por,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_anticipos_presupuesto_clientes_cliente_id",
                        column: x => x.cliente_id,
                        principalTable: "clientes",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_anticipos_presupuesto_formas_pago_forma_pago_id",
                        column: x => x.forma_pago_id,
                        principalTable: "formas_pago",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_anticipos_presupuesto_instituciones_bancarias_institucion_b",
                        column: x => x.institucion_bancaria_id,
                        principalTable: "instituciones_bancarias",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_anticipos_presupuesto_presupuestos_empresa_id_presupuesto_id",
                        columns: x => new { x.empresa_id, x.presupuesto_id },
                        principalTable: "presupuestos",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_anticipos_presupuesto_cliente_id",
                table: "anticipos_presupuesto",
                column: "cliente_id");

            migrationBuilder.CreateIndex(
                name: "ix_anticipos_presupuesto_confirmado_por",
                table: "anticipos_presupuesto",
                column: "confirmado_por");

            migrationBuilder.CreateIndex(
                name: "ix_anticipos_presupuesto_empresa_id_clave",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "clave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_anticipos_presupuesto_empresa_id_grupo_version",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "grupo_version" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_anticipos_presupuesto_empresa_id_presupuesto_id",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "presupuesto_id" });

            migrationBuilder.CreateIndex(
                name: "ix_anticipos_presupuesto_forma_pago_id",
                table: "anticipos_presupuesto",
                column: "forma_pago_id");

            migrationBuilder.CreateIndex(
                name: "ix_anticipos_presupuesto_institucion_bancaria_id",
                table: "anticipos_presupuesto",
                column: "institucion_bancaria_id");

            migrationBuilder.CreateIndex(
                name: "ux_anticipos_empresa_ambito_referencia",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "ambito_referencia", "referencia_normalizada" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "anticipos_presupuesto");
        }
    }
}
