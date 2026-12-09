using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AgregarProductosClasificacionFiscal : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddUniqueConstraint(
                name: "ak_tipos_item_codigo",
                table: "CAT011",
                column: "codigo");

            migrationBuilder.CreateTable(
                name: "productos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    tipo_item_codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    tipo_control_inventario = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_productos", x => x.id);
                    table.CheckConstraint("ck_productos_tipo_item", "tipo_item_codigo IN ('1', '2')");
                    table.ForeignKey(
                        name: "fk_productos_empresas_empresa_id",
                        column: x => x.empresa_id,
                        principalTable: "empresas",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_productos_tipos_item_tipo_item_codigo",
                        column: x => x.tipo_item_codigo,
                        principalTable: "CAT011",
                        principalColumn: "codigo",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_productos_empresa_id",
                table: "productos",
                column: "empresa_id");

            migrationBuilder.CreateIndex(
                name: "ix_productos_tipo_item_codigo",
                table: "productos",
                column: "tipo_item_codigo");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE productos IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM productos) THEN
                        RAISE EXCEPTION 'La reversión requiere preservar las fichas de productos.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropTable(
                name: "productos");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_tipos_item_codigo",
                table: "CAT011");
        }
    }
}
