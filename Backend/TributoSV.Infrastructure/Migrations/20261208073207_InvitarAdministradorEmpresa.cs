using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class InvitarAdministradorEmpresa : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "administrador_inicial_id",
                table: "empresas",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AddColumn<bool>(
                name: "reservada_para_empresa",
                table: "AspNetUsers",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "invitaciones_administrador",
                columns: table => new
                {
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    email_normalizado = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    token_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    vence_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    solicitada_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    solicitada_por_id = table.Column<string>(type: "text", nullable: false),
                    enviada_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    fallo_envio = table.Column<bool>(type: "boolean", nullable: false),
                    aceptada_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_invitaciones_administrador", x => x.empresa_id);
                    table.ForeignKey(
                        name: "fk_invitaciones_administrador_asp_net_users_solicitada_por_id",
                        column: x => x.solicitada_por_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_invitaciones_administrador_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_invitaciones_administrador_email_normalizado",
                table: "invitaciones_administrador",
                column: "email_normalizado",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_invitaciones_administrador_solicitada_por_id",
                table: "invitaciones_administrador",
                column: "solicitada_por_id");

            migrationBuilder.CreateIndex(
                name: "ix_invitaciones_administrador_token_hash",
                table: "invitaciones_administrador",
                column: "token_hash",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM invitaciones_administrador)
                        OR EXISTS (SELECT 1 FROM "AspNetUsers" WHERE reservada_para_empresa)
                        OR EXISTS (SELECT 1 FROM empresas WHERE administrador_inicial_id IS NULL) THEN
                        RAISE EXCEPTION 'La reversión eliminaría invitaciones o el aislamiento de cuentas de empresa.';
                    END IF;
                END $$;
                """);
            migrationBuilder.DropTable(
                name: "invitaciones_administrador");

            migrationBuilder.DropColumn(
                name: "reservada_para_empresa",
                table: "AspNetUsers");

            migrationBuilder.AlterColumn<string>(
                name: "administrador_inicial_id",
                table: "empresas",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);
        }
    }
}
