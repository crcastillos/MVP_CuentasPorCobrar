using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class InitialCreate : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "actividades_economicas",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_actividades_economicas", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "AspNetRoles",
                columns: table => new
                {
                    id = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    normalized_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    concurrency_stamp = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_asp_net_roles", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUsers",
                columns: table => new
                {
                    id = table.Column<string>(type: "text", nullable: false),
                    nombre_completo = table.Column<string>(type: "text", nullable: true),
                    user_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    normalized_user_name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    normalized_email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    email_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                    password_hash = table.Column<string>(type: "text", nullable: true),
                    security_stamp = table.Column<string>(type: "text", nullable: true),
                    concurrency_stamp = table.Column<string>(type: "text", nullable: true),
                    phone_number = table.Column<string>(type: "text", nullable: true),
                    phone_number_confirmed = table.Column<bool>(type: "boolean", nullable: false),
                    two_factor_enabled = table.Column<bool>(type: "boolean", nullable: false),
                    lockout_end = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    lockout_enabled = table.Column<bool>(type: "boolean", nullable: false),
                    access_failed_count = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_asp_net_users", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "catalogo_importaciones",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    catalogo = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    filas_nuevas = table.Column<int>(type: "integer", nullable: false),
                    filas_modificadas = table.Column<int>(type: "integer", nullable: false),
                    filas_inactivas = table.Column<int>(type: "integer", nullable: false),
                    ejecutado_por = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    ejecutado_en = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_catalogo_importaciones", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "condiciones_operacion",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_condiciones_operacion", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "departamentos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_departamentos", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "distritos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    departamento = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_distritos", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "emisores",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    nit = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    nrc = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    nombre = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    cod_actividad = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    desc_actividad = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    nombre_comercial = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    tipo_establecimiento = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    telefono = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    correo = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    cod_estable = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    cod_punto_venta = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    cod_estable_mh = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    cod_punto_venta_mh = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    direccion_departamento = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    direccion_municipio = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    direccion_distrito = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    direccion_complemento = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_emisores", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "formas_pago",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_formas_pago", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "municipios",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    departamento = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_municipios", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "receptores",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    tipo_documento = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    num_documento = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    nit = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    nrc = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    nombre = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    cod_actividad = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    desc_actividad = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    nombre_comercial = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    telefono = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    correo = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    direccion_departamento = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    direccion_municipio = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    direccion_distrito = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    direccion_complemento = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_receptores", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "refresh_tokens",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    user_id = table.Column<string>(type: "character varying(450)", maxLength: 450, nullable: false),
                    token_hash = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    expires_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    revoked_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_refresh_tokens", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "tipos_documento",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tipos_documento", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "tipos_documento_identificacion",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tipos_documento_identificacion", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "tipos_establecimiento",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tipos_establecimiento", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "tipos_item",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tipos_item", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "tributos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_tributos", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "unidades_medida",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    nombre = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: false),
                    activo = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    fuente = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    version_fuente = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    vigencia_desde = table.Column<DateOnly>(type: "date", nullable: true),
                    vigencia_hasta = table.Column<DateOnly>(type: "date", nullable: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_unidades_medida", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "AspNetRoleClaims",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    role_id = table.Column<string>(type: "text", nullable: false),
                    claim_type = table.Column<string>(type: "text", nullable: true),
                    claim_value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_asp_net_role_claims", x => x.id);
                    table.ForeignKey(
                        name: "fk_asp_net_role_claims_asp_net_roles_role_id",
                        column: x => x.role_id,
                        principalTable: "AspNetRoles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUserClaims",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    user_id = table.Column<string>(type: "text", nullable: false),
                    claim_type = table.Column<string>(type: "text", nullable: true),
                    claim_value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_asp_net_user_claims", x => x.id);
                    table.ForeignKey(
                        name: "fk_asp_net_user_claims_asp_net_users_user_id",
                        column: x => x.user_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUserLogins",
                columns: table => new
                {
                    login_provider = table.Column<string>(type: "text", nullable: false),
                    provider_key = table.Column<string>(type: "text", nullable: false),
                    provider_display_name = table.Column<string>(type: "text", nullable: true),
                    user_id = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_asp_net_user_logins", x => new { x.login_provider, x.provider_key });
                    table.ForeignKey(
                        name: "fk_asp_net_user_logins_asp_net_users_user_id",
                        column: x => x.user_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUserRoles",
                columns: table => new
                {
                    user_id = table.Column<string>(type: "text", nullable: false),
                    role_id = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_asp_net_user_roles", x => new { x.user_id, x.role_id });
                    table.ForeignKey(
                        name: "fk_asp_net_user_roles_asp_net_roles_role_id",
                        column: x => x.role_id,
                        principalTable: "AspNetRoles",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "fk_asp_net_user_roles_asp_net_users_user_id",
                        column: x => x.user_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AspNetUserTokens",
                columns: table => new
                {
                    user_id = table.Column<string>(type: "text", nullable: false),
                    login_provider = table.Column<string>(type: "text", nullable: false),
                    name = table.Column<string>(type: "text", nullable: false),
                    value = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_asp_net_user_tokens", x => new { x.user_id, x.login_provider, x.name });
                    table.ForeignKey(
                        name: "fk_asp_net_user_tokens_asp_net_users_user_id",
                        column: x => x.user_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "documentos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    usuario_id = table.Column<string>(type: "text", nullable: false),
                    tipo_dte = table.Column<string>(type: "character varying(2)", maxLength: 2, nullable: false),
                    version = table.Column<int>(type: "integer", nullable: false),
                    ambiente = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    numero_control = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    codigo_generacion = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    tipo_modelo = table.Column<int>(type: "integer", nullable: true),
                    tipo_operacion = table.Column<int>(type: "integer", nullable: true),
                    tipo_contingencia = table.Column<int>(type: "integer", nullable: true),
                    motivo_contin = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    fecha_emision = table.Column<DateOnly>(type: "date", nullable: false),
                    hora_emision = table.Column<TimeOnly>(type: "time without time zone", nullable: true),
                    tipo_moneda = table.Column<string>(type: "character varying(3)", maxLength: 3, nullable: true),
                    emisor_id = table.Column<long>(type: "bigint", nullable: false),
                    receptor_id = table.Column<long>(type: "bigint", nullable: false),
                    total_no_suj = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    total_exenta = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    total_gravada = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    sub_total_ventas = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    descu_no_suj = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    descu_exenta = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    descu_gravada = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    porcentaje_descuento = table.Column<decimal>(type: "numeric(9,4)", precision: 9, scale: 4, nullable: true),
                    total_descu = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    sub_total = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    iva_perci = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    iva_rete = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    iva_perci1 = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    iva_rete1 = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    rete_renta = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    total_iva = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    monto_total_operacion = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    total_no_gravado = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    total_pagar = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    saldo_favor = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    total_letras = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    condicion_operacion = table.Column<int>(type: "integer", nullable: true),
                    num_pago_electronico = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    codigo_retencion_mh = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    observaciones = table.Column<string>(type: "text", nullable: true),
                    sello_recibido = table.Column<string>(type: "text", nullable: true),
                    extension_json = table.Column<string>(type: "jsonb", nullable: true),
                    apendice_json = table.Column<string>(type: "jsonb", nullable: true),
                    otros_documentos_json = table.Column<string>(type: "jsonb", nullable: true),
                    venta_tercero_json = table.Column<string>(type: "jsonb", nullable: true),
                    json_original = table.Column<string>(type: "jsonb", nullable: false),
                    hash_sha256 = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    estado = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_documentos", x => x.id);
                    table.ForeignKey(
                        name: "fk_documentos_asp_net_users_usuario_id",
                        column: x => x.usuario_id,
                        principalTable: "AspNetUsers",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_documentos_emisores_emisor_id",
                        column: x => x.emisor_id,
                        principalTable: "emisores",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "fk_documentos_receptores_receptor_id",
                        column: x => x.receptor_id,
                        principalTable: "receptores",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "documento_items",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    orden = table.Column<int>(type: "integer", nullable: false),
                    num_item = table.Column<int>(type: "integer", nullable: true),
                    tipo_item = table.Column<int>(type: "integer", nullable: true),
                    numero_documento = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    codigo = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    cod_tributo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    descripcion = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    cantidad = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: false),
                    uni_medida = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: true),
                    precio_uni = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: false),
                    monto_descu = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    venta_no_suj = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    venta_exenta = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    venta_gravada = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    psv = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: true),
                    no_gravado = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    iva_item = table.Column<decimal>(type: "numeric(18,4)", precision: 18, scale: 4, nullable: true),
                    iva_perci = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    iva_rete = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    total_iva = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: true),
                    tributos_json = table.Column<string>(type: "jsonb", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_documento_items", x => x.id);
                    table.ForeignKey(
                        name: "fk_documento_items_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "documento_pagos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    orden = table.Column<int>(type: "integer", nullable: false),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    monto_pago = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false),
                    plazo = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: true),
                    referencia = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    periodo = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_documento_pagos", x => x.id);
                    table.ForeignKey(
                        name: "fk_documento_pagos_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "documento_relacionados",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    orden = table.Column<int>(type: "integer", nullable: false),
                    tipo_documento = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                    tipo_generacion = table.Column<int>(type: "integer", nullable: true),
                    numero_documento = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    fecha_emision = table.Column<DateOnly>(type: "date", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_documento_relacionados", x => x.id);
                    table.ForeignKey(
                        name: "fk_documento_relacionados_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "documento_tributos",
                columns: table => new
                {
                    id = table.Column<long>(type: "bigint", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    documento_id = table.Column<long>(type: "bigint", nullable: false),
                    orden = table.Column<int>(type: "integer", nullable: false),
                    codigo = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    descripcion = table.Column<string>(type: "character varying(250)", maxLength: 250, nullable: true),
                    valor = table.Column<decimal>(type: "numeric(18,2)", precision: 18, scale: 2, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_documento_tributos", x => x.id);
                    table.ForeignKey(
                        name: "fk_documento_tributos_documentos_documento_id",
                        column: x => x.documento_id,
                        principalTable: "documentos",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_actividades_economicas_codigo",
                table: "actividades_economicas",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_asp_net_role_claims_role_id",
                table: "AspNetRoleClaims",
                column: "role_id");

            migrationBuilder.CreateIndex(
                name: "RoleNameIndex",
                table: "AspNetRoles",
                column: "normalized_name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_asp_net_user_claims_user_id",
                table: "AspNetUserClaims",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_asp_net_user_logins_user_id",
                table: "AspNetUserLogins",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_asp_net_user_roles_role_id",
                table: "AspNetUserRoles",
                column: "role_id");

            migrationBuilder.CreateIndex(
                name: "EmailIndex",
                table: "AspNetUsers",
                column: "normalized_email");

            migrationBuilder.CreateIndex(
                name: "UserNameIndex",
                table: "AspNetUsers",
                column: "normalized_user_name",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_condiciones_operacion_codigo",
                table: "condiciones_operacion",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_departamentos_codigo",
                table: "departamentos",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_distritos_codigo",
                table: "distritos",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_distritos_departamento_codigo",
                table: "distritos",
                columns: new[] { "departamento", "codigo" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_documento_items_documento_id",
                table: "documento_items",
                column: "documento_id");

            migrationBuilder.CreateIndex(
                name: "ix_documento_items_documento_id_orden",
                table: "documento_items",
                columns: new[] { "documento_id", "orden" });

            migrationBuilder.CreateIndex(
                name: "ix_documento_pagos_documento_id",
                table: "documento_pagos",
                column: "documento_id");

            migrationBuilder.CreateIndex(
                name: "ix_documento_relacionados_documento_id",
                table: "documento_relacionados",
                column: "documento_id");

            migrationBuilder.CreateIndex(
                name: "ix_documento_tributos_documento_id",
                table: "documento_tributos",
                column: "documento_id");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_codigo_generacion",
                table: "documentos",
                column: "codigo_generacion",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_documentos_emisor_id",
                table: "documentos",
                column: "emisor_id");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_hash_sha256",
                table: "documentos",
                column: "hash_sha256");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_numero_control",
                table: "documentos",
                column: "numero_control");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_receptor_id",
                table: "documentos",
                column: "receptor_id");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_tipo_dte_version",
                table: "documentos",
                columns: new[] { "tipo_dte", "version" });

            migrationBuilder.CreateIndex(
                name: "ix_documentos_usuario_id",
                table: "documentos",
                column: "usuario_id");

            migrationBuilder.CreateIndex(
                name: "ix_documentos_usuario_id_fecha_emision",
                table: "documentos",
                columns: new[] { "usuario_id", "fecha_emision" });

            migrationBuilder.CreateIndex(
                name: "ix_emisores_nit",
                table: "emisores",
                column: "nit",
                unique: true,
                filter: "nit IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_formas_pago_codigo",
                table: "formas_pago",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_municipios_codigo",
                table: "municipios",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_municipios_departamento_codigo",
                table: "municipios",
                columns: new[] { "departamento", "codigo" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_receptores_nit",
                table: "receptores",
                column: "nit",
                unique: true,
                filter: "nit IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_receptores_tipo_documento_num_documento",
                table: "receptores",
                columns: new[] { "tipo_documento", "num_documento" },
                unique: true,
                filter: "tipo_documento IS NOT NULL AND num_documento IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "ix_refresh_tokens_token_hash",
                table: "refresh_tokens",
                column: "token_hash");

            migrationBuilder.CreateIndex(
                name: "ix_refresh_tokens_user_id",
                table: "refresh_tokens",
                column: "user_id");

            migrationBuilder.CreateIndex(
                name: "ix_tipos_documento_codigo",
                table: "tipos_documento",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_tipos_documento_identificacion_codigo",
                table: "tipos_documento_identificacion",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_tipos_establecimiento_codigo",
                table: "tipos_establecimiento",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_tipos_item_codigo",
                table: "tipos_item",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_tributos_codigo",
                table: "tributos",
                column: "codigo",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "ix_unidades_medida_codigo",
                table: "unidades_medida",
                column: "codigo",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "actividades_economicas");

            migrationBuilder.DropTable(
                name: "AspNetRoleClaims");

            migrationBuilder.DropTable(
                name: "AspNetUserClaims");

            migrationBuilder.DropTable(
                name: "AspNetUserLogins");

            migrationBuilder.DropTable(
                name: "AspNetUserRoles");

            migrationBuilder.DropTable(
                name: "AspNetUserTokens");

            migrationBuilder.DropTable(
                name: "catalogo_importaciones");

            migrationBuilder.DropTable(
                name: "condiciones_operacion");

            migrationBuilder.DropTable(
                name: "departamentos");

            migrationBuilder.DropTable(
                name: "distritos");

            migrationBuilder.DropTable(
                name: "documento_items");

            migrationBuilder.DropTable(
                name: "documento_pagos");

            migrationBuilder.DropTable(
                name: "documento_relacionados");

            migrationBuilder.DropTable(
                name: "documento_tributos");

            migrationBuilder.DropTable(
                name: "formas_pago");

            migrationBuilder.DropTable(
                name: "municipios");

            migrationBuilder.DropTable(
                name: "refresh_tokens");

            migrationBuilder.DropTable(
                name: "tipos_documento");

            migrationBuilder.DropTable(
                name: "tipos_documento_identificacion");

            migrationBuilder.DropTable(
                name: "tipos_establecimiento");

            migrationBuilder.DropTable(
                name: "tipos_item");

            migrationBuilder.DropTable(
                name: "tributos");

            migrationBuilder.DropTable(
                name: "unidades_medida");

            migrationBuilder.DropTable(
                name: "AspNetRoles");

            migrationBuilder.DropTable(
                name: "documentos");

            migrationBuilder.DropTable(
                name: "AspNetUsers");

            migrationBuilder.DropTable(
                name: "emisores");

            migrationBuilder.DropTable(
                name: "receptores");
        }
    }
}
