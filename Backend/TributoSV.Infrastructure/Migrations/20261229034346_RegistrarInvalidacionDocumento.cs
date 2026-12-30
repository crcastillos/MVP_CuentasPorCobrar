using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class RegistrarInvalidacionDocumento : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "invalidaciones_documentos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    respaldo_id = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_invalidaciones_documentos", x => x.id);
                    table.ForeignKey(
                        name: "fk_invalidaciones_documentos_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_invalidaciones_documentos_respaldos_fiscales_devolucion_emp",
                        columns: x => new { x.empresa_id, x.respaldo_id },
                        principalTable: "respaldos_fiscales_devolucion",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_invalidaciones_documentos_documento_id",
                table: "invalidaciones_documentos",
                column: "documento_id");

            migrationBuilder.CreateIndex(
                name: "ix_invalidaciones_documentos_empresa_id_documento_id",
                table: "invalidaciones_documentos",
                columns: new[] { "empresa_id", "documento_id" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_invalidaciones_documentos_empresa_id_respaldo_id",
                table: "invalidaciones_documentos",
                columns: new[] { "empresa_id", "respaldo_id" },
                unique: true);

            migrationBuilder.Sql("""
                ALTER TABLE documentos ADD CONSTRAINT ak_documentos_id_empresa UNIQUE (id, empresa_id);
                ALTER TABLE invalidaciones_documentos ADD CONSTRAINT fk_invalidacion_documento_empresa
                  FOREIGN KEY (documento_id, empresa_id) REFERENCES documentos (id, empresa_id) ON DELETE RESTRICT;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "invalidaciones_documentos");
            migrationBuilder.Sql("ALTER TABLE documentos DROP CONSTRAINT ak_documentos_id_empresa;");
        }
    }
}
