using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using TributoSV.Infrastructure.Persistence;

namespace TributoSV.Infrastructure.Migrations;

[DbContext(typeof(AppDbContext))]
[Migration("20261215203018_ConservarHuellasDeCortesRevertidos")]
public sealed class ConservarHuellasDeCortesRevertidos : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            SELECT pg_advisory_xact_lock(570167193860411);
            LOCK TABLE public.documentos IN SHARE ROW EXCLUSIVE MODE;

            ALTER TABLE public.huellas_fiscales_compras
                ALTER COLUMN ultima_emision DROP NOT NULL,
                ALTER COLUMN ultimo_registro_utc DROP NOT NULL,
                ADD COLUMN historial_incompleto_hasta_utc timestamp with time zone;

            CREATE TRIGGER conservar_huella_fiscal_compras_desvinculacion
                AFTER UPDATE OF empresa_id ON public.documentos
                FOR EACH ROW
                WHEN (OLD.empresa_id IS NOT NULL AND OLD.empresa_id IS DISTINCT FROM NEW.empresa_id)
                EXECUTE FUNCTION public.conservar_huella_fiscal_compras();

            -- El manifiesto conserva los IDs aun después de revertir el corte. Los DTE
            -- que ya no existen dejan un intervalo incierto, sin atribuirles fechas.
            INSERT INTO public.huellas_fiscales_compras AS huella
                (empresa_id, ultima_emision, ultimo_registro_utc, historial_incompleto_hasta_utc)
            SELECT corte.empresa_id, max(dte.fecha_emision), max(dte.created_at),
                   max(corte.revertido_en_utc) FILTER (WHERE dte.id IS NULL)
              FROM public.cortes_cartera_empresa corte
             CROSS JOIN LATERAL unnest(corte.documentos) AS manifiesto(documento_id)
              LEFT JOIN public.documentos dte ON dte.id = manifiesto.documento_id
             WHERE corte.revertido_en_utc IS NOT NULL
             GROUP BY corte.empresa_id
            ON CONFLICT (empresa_id) DO UPDATE SET
                ultima_emision = greatest(huella.ultima_emision, EXCLUDED.ultima_emision),
                ultimo_registro_utc = greatest(huella.ultimo_registro_utc, EXCLUDED.ultimo_registro_utc),
                historial_incompleto_hasta_utc = greatest(huella.historial_incompleto_hasta_utc,
                                                         EXCLUDED.historial_incompleto_hasta_utc);
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("""
            SELECT pg_advisory_xact_lock(570167193860411);
            LOCK TABLE public.documentos IN ACCESS EXCLUSIVE MODE;
            LOCK TABLE public.huellas_fiscales_compras IN ACCESS EXCLUSIVE MODE;
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM public.huellas_fiscales_compras) THEN
                    RAISE EXCEPTION 'No se puede retirar la cobertura de desvinculaciones con evidencia fiscal registrada.';
                END IF;
            END;
            $$;

            DROP TRIGGER conservar_huella_fiscal_compras_desvinculacion ON public.documentos;
            ALTER TABLE public.huellas_fiscales_compras
                DROP COLUMN historial_incompleto_hasta_utc,
                ALTER COLUMN ultima_emision SET NOT NULL,
                ALTER COLUMN ultimo_registro_utc SET NOT NULL;
            """);
    }
}
