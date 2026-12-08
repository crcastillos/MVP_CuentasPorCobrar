using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarAdministracionEmpresasInnovasal : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "administracion_empresas_innovasal",
                table: "AspNetUsers",
                type: "boolean",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "empresas",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nit_normalizado = table.Column<string>(type: "character varying(14)", maxLength: 14, nullable: false),
                    razon_social = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    creada_por_id = table.Column<string>(type: "text", nullable: false),
                    administrador_inicial_id = table.Column<string>(type: "text", nullable: false),
                    creada_en_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_empresas", x => x.id);
                    table.CheckConstraint("ck_empresas_nit_normalizado", "nit_normalizado ~ '^([0-9]{9}|[0-9]{14})$'");
                    table.ForeignKey(
                        name: "fk_empresas_asp_net_users_administrador_inicial_id",
                        column: x => x.administrador_inicial_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_empresas_asp_net_users_creada_por_id",
                        column: x => x.creada_por_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "pertenencias_empresa",
                columns: table => new
                {
                    usuario_id = table.Column<string>(type: "text", nullable: false),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_pertenencias_empresa", x => x.usuario_id);
                    table.ForeignKey(
                        name: "fk_pertenencias_empresa_asp_net_users_usuario_id",
                        column: x => x.usuario_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_pertenencias_empresa_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_empresas_administrador_inicial_id",
                table: "empresas",
                column: "administrador_inicial_id");

            migrationBuilder.CreateIndex(
                name: "ix_empresas_creada_por_id",
                table: "empresas",
                column: "creada_por_id");

            migrationBuilder.CreateIndex(
                name: "ux_empresas_nit_normalizado",
                table: "empresas",
                column: "nit_normalizado",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_pertenencias_empresa_empresa_id",
                table: "pertenencias_empresa",
                column: "empresa_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "pertenencias_empresa");

            migrationBuilder.DropTable(
                name: "empresas");

            migrationBuilder.DropColumn(
                name: "administracion_empresas_innovasal",
                table: "AspNetUsers");
        }
    }
}
