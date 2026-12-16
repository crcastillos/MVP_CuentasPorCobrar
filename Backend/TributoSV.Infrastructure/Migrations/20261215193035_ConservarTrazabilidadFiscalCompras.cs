using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261215193035_ConservarTrazabilidadFiscalCompras")]
public sealed class ConservarTrazabilidadFiscalCompras : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            LOCK TABLE public.documentos IN SHARE ROW EXCLUSIVE MODE;

            CREATE TABLE public.cobertura_fiscal_compras (
                unica boolean PRIMARY KEY CHECK (unica),
                desde_utc timestamp with time zone NOT NULL
            );

            INSERT INTO public.cobertura_fiscal_compras (unica, desde_utc)
                VALUES (true, clock_timestamp());

            CREATE TABLE public.huellas_fiscales_compras (
                empresa_id bigint PRIMARY KEY,
                ultima_emision date NOT NULL,
                ultimo_registro_utc timestamp with time zone NOT NULL
            );

            CREATE FUNCTION public.conservar_huella_fiscal_compras() RETURNS trigger
                LANGUAGE plpgsql
                SECURITY DEFINER
                SET search_path = pg_catalog
            AS $$
            BEGIN
                IF OLD.empresa_id IS NOT NULL THEN
                    INSERT INTO public.huellas_fiscales_compras AS huella
                        (empresa_id, ultima_emision, ultimo_registro_utc)
                    VALUES (OLD.empresa_id, OLD.fecha_emision, OLD.created_at)
                    ON CONFLICT (empresa_id) DO UPDATE SET
                        ultima_emision = greatest(huella.ultima_emision, EXCLUDED.ultima_emision),
                        ultimo_registro_utc = greatest(huella.ultimo_registro_utc, EXCLUDED.ultimo_registro_utc);
                END IF;
                RETURN OLD;
            END;
            $$;

            CREATE TRIGGER conservar_huella_fiscal_compras
                AFTER DELETE ON public.documentos FOR EACH ROW
                EXECUTE FUNCTION public.conservar_huella_fiscal_compras();
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            LOCK TABLE public.documentos IN ACCESS EXCLUSIVE MODE;
            LOCK TABLE public.huellas_fiscales_compras IN ACCESS EXCLUSIVE MODE;
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM public.huellas_fiscales_compras) THEN
                    RAISE EXCEPTION 'No se puede retirar la trazabilidad fiscal de Compras con evidencia registrada.';
                END IF;
            END;
            $$;

            DROP TRIGGER conservar_huella_fiscal_compras ON public.documentos;
            DROP FUNCTION public.conservar_huella_fiscal_compras();
            DROP TABLE public.huellas_fiscales_compras;
            DROP TABLE public.cobertura_fiscal_compras;
            """);
    }
}
