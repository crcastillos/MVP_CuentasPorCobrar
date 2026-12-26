using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TributoSV.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class FijarUnidadesDeProducto : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "unidad_bloqueada",
                table: "productos",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "unidad_codigo",
                table: "productos",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "unidad_codigo",
                table: "presupuesto_lineas",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddUniqueConstraint(
                name: "ak_unidades_medida_codigo",
                table: "CAT014",
                column: "codigo");

            migrationBuilder.CreateIndex(
                name: "ix_productos_unidad_codigo",
                table: "productos",
                column: "unidad_codigo");

            migrationBuilder.CreateIndex(
                name: "ix_presupuesto_lineas_unidad_codigo",
                table: "presupuesto_lineas",
                column: "unidad_codigo");

            migrationBuilder.AddForeignKey(
                name: "fk_presupuesto_lineas_unidades_medida_unidad_codigo",
                table: "presupuesto_lineas",
                column: "unidad_codigo",
                principalTable: "CAT014",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "fk_productos_unidades_medida_unidad_codigo",
                table: "productos",
                column: "unidad_codigo",
                principalTable: "CAT014",
                principalColumn: "codigo",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.Sql("""
                CREATE TEMP TABLE unidades_venta_legada ON COMMIT DROP AS
                WITH renglones AS (
                    SELECT l.id, l.empresa_id, l.producto_id, l.codigo, l.tipo_item_codigo,
                           row_number() OVER (PARTITION BY l.presupuesto_id ORDER BY l.posicion) AS numero,
                           COALESCE(d.json_original, v.contenido_pendiente) AS contenido
                    FROM presupuesto_lineas l
                    JOIN ventas_presupuesto v ON v.presupuesto_id = l.presupuesto_id AND v.empresa_id = l.empresa_id
                    JOIN documentos d ON d.id = v.documento_id AND d.empresa_id = l.empresa_id
                    WHERE l.producto_id IS NOT NULL
                )
                SELECT l.id, l.producto_id, l.empresa_id,
                       CASE WHEN item->>'numItem' = l.numero::text AND item->>'codigo' = l.codigo
                                 AND item->>'tipoItem' = l.tipo_item_codigo THEN item->>'uniMedida' END AS unidad,
                       CASE WHEN item->>'numItem' = l.numero::text AND item->>'codigo' = l.codigo
                                 AND item->>'tipoItem' = l.tipo_item_codigo AND item->>'uniMedida' IS NOT NULL
                            THEN false ELSE true END AS incierta
                FROM renglones l
                CROSS JOIN LATERAL (SELECT (l.contenido->'cuerpoDocumento')->((l.numero-1)::integer) AS item) j;

                CREATE TEMP TABLE unidades_evidencia_legada ON COMMIT DROP AS
                SELECT empresa_id, producto_id, unidad, incierta FROM unidades_venta_legada
                UNION ALL SELECT empresa_id, producto_id, unidad, false FROM lineas_ingreso_inventario
                UNION ALL SELECT i.empresa_id, i.producto_id, c.unidad, false
                    FROM lineas_ingreso_inventario i JOIN compra_lineas c ON c.id=i.compra_linea_id
                UNION ALL SELECT i.empresa_id, i.producto_id, a.unidad, false
                    FROM asignaciones_conciliacion a JOIN lineas_ingreso_inventario i ON i.id=a.ingreso_linea_id
                UNION ALL SELECT a.empresa_id, l.producto_id, a.unidad, false
                    FROM asignaciones_bajo_pedido a JOIN presupuesto_lineas l ON l.id=a.presupuesto_linea_id
                UNION ALL SELECT l.empresa_id, l.producto_id, NULL, false
                    FROM presupuesto_lineas l WHERE l.producto_id IS NOT NULL
                UNION ALL
                SELECT p.empresa_id, p.id,
                    COALESCE((d.json_original->'cuerpoDocumento'->(i.orden-1))->>'uniMedida', i.uni_medida), false
                FROM documento_items i
                JOIN documentos d ON d.id=i.documento_id
                JOIN empresas e ON e.id=d.empresa_id
                JOIN emisores em ON em.id=d.emisor_id
                JOIN productos p ON p.empresa_id=d.empresa_id AND lower(p.codigo)=lower(btrim(i.codigo))
                WHERE d.tipo_dte IN ('01','03','05')
                    AND replace(em.nit,'-','') IN (e.nit_normalizado,e.dui_normalizado)
                    AND NOT EXISTS (SELECT 1 FROM ventas_presupuesto v WHERE v.documento_id=d.id);

                WITH datos AS (
                    SELECT ev.empresa_id, ev.producto_id,
                           count(DISTINCT u.codigo) AS distintos, min(u.codigo) AS codigo,
                           bool_or(ev.incierta OR (nullif(btrim(ev.unidad),'') IS NOT NULL AND u.codigo IS NULL)) AS incompatible
                    FROM unidades_evidencia_legada ev
                    LEFT JOIN "CAT014" u ON u.codigo=btrim(ev.unidad)
                       AND CASE WHEN u.codigo ~ '^[0-9]{1,20}$' THEN u.codigo::numeric BETWEEN 1 AND 99 ELSE false END
                    GROUP BY ev.empresa_id, ev.producto_id
                )
                UPDATE productos p
                SET unidad_codigo = CASE WHEN d.incompatible OR d.distintos>1 THEN NULL
                                           ELSE COALESCE(d.codigo,(SELECT codigo FROM "CAT014" WHERE codigo='59')) END,
                    unidad_bloqueada = d.producto_id IS NOT NULL OR NOT EXISTS (SELECT 1 FROM "CAT014" WHERE codigo='59')
                FROM productos base
                LEFT JOIN datos d ON d.producto_id=base.id AND d.empresa_id=base.empresa_id
                WHERE p.id=base.id;

                UPDATE presupuesto_lineas l SET unidad_codigo=p.unidad_codigo
                FROM productos p WHERE p.id=l.producto_id AND p.empresa_id=l.empresa_id
                  AND NOT EXISTS (SELECT 1 FROM unidades_venta_legada v WHERE v.id=l.id);
                UPDATE presupuesto_lineas l SET unidad_codigo=u.codigo
                FROM unidades_venta_legada v JOIN "CAT014" u ON u.codigo=v.unidad
                WHERE l.id=v.id AND NOT v.incierta
                    AND CASE WHEN u.codigo ~ '^[0-9]{1,20}$' THEN u.codigo::numeric BETWEEN 1 AND 99 ELSE false END;

                CREATE FUNCTION proteger_unidad_producto() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                    IF TG_OP = 'DELETE' THEN
                        IF OLD.unidad_bloqueada THEN
                            RAISE EXCEPTION 'El producto conserva su unidad e historial.' USING ERRCODE='23514', CONSTRAINT='ck_producto_unidad_fija';
                        END IF;
                        RETURN OLD;
                    END IF;
                    IF TG_OP = 'UPDATE' THEN
                        IF OLD.unidad_bloqueada AND
                            (NEW.unidad_codigo IS DISTINCT FROM OLD.unidad_codigo OR NOT NEW.unidad_bloqueada) THEN
                            RAISE EXCEPTION 'La unidad está fija porque el producto ya se usó.' USING ERRCODE='23514', CONSTRAINT='ck_producto_unidad_fija';
                        END IF;
                        IF NEW.unidad_codigo IS NOT DISTINCT FROM OLD.unidad_codigo THEN RETURN NEW; END IF;
                    END IF;
                    IF (CASE WHEN NEW.unidad_codigo ~ '^[0-9]{1,20}$'
                          THEN NEW.unidad_codigo::numeric NOT BETWEEN 1 AND 99 ELSE true END) THEN
                        RAISE EXCEPTION 'Selecciona una unidad de medida del catálogo.' USING ERRCODE='23514', CONSTRAINT='ck_producto_unidad_fiscal';
                    END IF;
                    RETURN NEW;
                END; $$;
                CREATE TRIGGER proteger_unidad_producto BEFORE INSERT OR UPDATE OF unidad_codigo, unidad_bloqueada OR DELETE ON productos
                    FOR EACH ROW EXECUTE FUNCTION proteger_unidad_producto();

                CREATE FUNCTION fijar_unidad_uso_producto() RETURNS trigger LANGUAGE plpgsql AS $$
                DECLARE codigo text; capturada text; fija boolean;
                BEGIN
                    IF TG_TABLE_NAME = 'presupuesto_lineas' THEN
                        capturada := NEW.unidad_codigo;
                    ELSE
                        capturada := NEW.unidad;
                    END IF;
                    IF NEW.producto_id IS NULL AND capturada IS NULL THEN RETURN NEW; END IF;
                    SELECT p.unidad_codigo, p.unidad_bloqueada INTO codigo, fija FROM productos p
                        WHERE p.id=NEW.producto_id AND p.empresa_id=NEW.empresa_id FOR UPDATE;
                    IF codigo IS NULL OR capturada IS DISTINCT FROM codigo THEN
                        RAISE EXCEPTION 'La unidad debe coincidir con la ficha del producto.' USING ERRCODE='23514', CONSTRAINT='ck_uso_unidad_producto';
                    END IF;
                    IF NOT fija THEN
                        UPDATE productos SET unidad_bloqueada=true WHERE id=NEW.producto_id AND empresa_id=NEW.empresa_id;
                    END IF;
                    RETURN NEW;
                END; $$;
                CREATE TRIGGER fijar_unidad_presupuesto BEFORE INSERT OR UPDATE OF producto_id, empresa_id, unidad_codigo ON presupuesto_lineas
                    FOR EACH ROW EXECUTE FUNCTION fijar_unidad_uso_producto();
                CREATE TRIGGER fijar_unidad_ingreso BEFORE INSERT OR UPDATE OF producto_id, empresa_id, unidad ON lineas_ingreso_inventario
                    FOR EACH ROW EXECUTE FUNCTION fijar_unidad_uso_producto();

                CREATE FUNCTION fijar_unidad_documentada() RETURNS trigger LANGUAGE plpgsql AS $$
                BEGIN
                    UPDATE productos p SET unidad_bloqueada=true
                    FROM documentos d JOIN empresas e ON e.id=d.empresa_id JOIN emisores em ON em.id=d.emisor_id
                    WHERE d.id=NEW.documento_id AND d.tipo_dte IN ('01','03','05') AND p.empresa_id=d.empresa_id
                        AND replace(em.nit,'-','') IN (e.nit_normalizado,e.dui_normalizado)
                        AND lower(p.codigo)=lower(btrim(NEW.codigo)) AND NOT p.unidad_bloqueada;
                    RETURN NEW;
                END; $$;
                CREATE TRIGGER fijar_unidad_documentada AFTER INSERT ON documento_items
                    FOR EACH ROW EXECUTE FUNCTION fijar_unidad_documentada();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                LOCK TABLE productos IN ACCESS EXCLUSIVE MODE;
                DO $$ BEGIN
                    IF EXISTS (SELECT 1 FROM productos WHERE unidad_bloqueada) THEN
                        RAISE EXCEPTION 'Hay unidades fijadas por uso. Conserva su trazabilidad antes de revertir.';
                    END IF;
                END; $$;
                DROP TRIGGER fijar_unidad_documentada ON documento_items;
                DROP TRIGGER fijar_unidad_presupuesto ON presupuesto_lineas;
                DROP TRIGGER fijar_unidad_ingreso ON lineas_ingreso_inventario;
                DROP TRIGGER proteger_unidad_producto ON productos;
                DROP FUNCTION fijar_unidad_documentada();
                DROP FUNCTION fijar_unidad_uso_producto();
                DROP FUNCTION proteger_unidad_producto();
                """);

            migrationBuilder.DropForeignKey(
                name: "fk_presupuesto_lineas_unidades_medida_unidad_codigo",
                table: "presupuesto_lineas");

            migrationBuilder.DropForeignKey(
                name: "fk_productos_unidades_medida_unidad_codigo",
                table: "productos");

            migrationBuilder.DropIndex(
                name: "ix_productos_unidad_codigo",
                table: "productos");

            migrationBuilder.DropIndex(
                name: "ix_presupuesto_lineas_unidad_codigo",
                table: "presupuesto_lineas");

            migrationBuilder.DropUniqueConstraint(
                name: "ak_unidades_medida_codigo",
                table: "CAT014");

            migrationBuilder.DropColumn(
                name: "unidad_bloqueada",
                table: "productos");

            migrationBuilder.DropColumn(
                name: "unidad_codigo",
                table: "productos");

            migrationBuilder.DropColumn(
                name: "unidad_codigo",
                table: "presupuesto_lineas");
        }
    }
}
