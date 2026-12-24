using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AuditarEdicionesAnticipoPresupuesto : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "revision",
                table: "anticipos_presupuesto",
                type: "uuid",
                nullable: false,
                defaultValueSql: "gen_random_uuid()");

            migrationBuilder.AddUniqueConstraint(
                name: "ak_anticipos_presupuesto_empresa_id_id",
                table: "anticipos_presupuesto",
                columns: new[] { "empresa_id", "id" });

            migrationBuilder.CreateTable(
                name: "ediciones_anticipo_presupuesto",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    empresa_id = table.Column<long>(type: "bigint", nullable: false),
                    anticipo_id = table.Column<long>(type: "bigint", nullable: false),
                    clave = table.Column<Guid>(type: "uuid", nullable: false),
                    huella = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    actor_id = table.Column<string>(type: "text", nullable: false),
                    fecha_utc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    motivo = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    antes = table.Column<string>(type: "jsonb", nullable: false),
                    despues = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_ediciones_anticipo_presupuesto", x => x.id);
                    table.CheckConstraint("ck_edicion_anticipo_motivo", "motivo ~ '[^[:space:]]'");
                    table.ForeignKey(
                        name: "fk_ediciones_anticipo_presupuesto_anticipos_presupuesto_empres",
                        columns: x => new { x.empresa_id, x.anticipo_id },
                        principalTable: "anticipos_presupuesto",
                        principalColumns: new[] { "empresa_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_ediciones_anticipo_presupuesto_asp_net_users_actor_id",
                        column: x => x.actor_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "ix_ediciones_anticipo_presupuesto_actor_id",
                table: "ediciones_anticipo_presupuesto",
                column: "actor_id");

            migrationBuilder.CreateIndex(
                name: "ix_ediciones_anticipo_presupuesto_empresa_id_anticipo_id_clave",
                table: "ediciones_anticipo_presupuesto",
                columns: new[] { "empresa_id", "anticipo_id", "clave" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE ediciones_anticipo_presupuesto IN ACCESS EXCLUSIVE MODE;
                DO $$
                BEGIN
                    IF EXISTS (SELECT 1 FROM ediciones_anticipo_presupuesto) THEN
                        RAISE EXCEPTION 'Existen ediciones de anticipos. La reversión eliminaría su historial.';
                    END IF;
                END $$;
                """);

            migrationBuilder.DropTable(
                name: "ediciones_anticipo_presupuesto");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_anticipos_presupuesto_empresa_id_id",
                table: "anticipos_presupuesto");

            migrationBuilder.DropColumn(
                name: "revision",
                table: "anticipos_presupuesto");
        }
    }
}
