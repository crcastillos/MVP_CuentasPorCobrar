# 09 — Diagrama entidad-relación (Mermaid)

> Basado en `02-MODELO-DATOS.md`. Los catálogos simples se resumen; se muestran los atributos relevantes de las entidades de negocio.

```mermaid
erDiagram
    USUARIOS ||--o{ DOCUMENTOS : posee
    USUARIOS ||--o{ USUARIOS_ROLES : tiene
    ROLES ||--o{ USUARIOS_ROLES : asigna

    EMISORES ||--o{ DOCUMENTOS : emite
    RECEPTORES ||--o{ DOCUMENTOS : recibe

    DOCUMENTOS ||--o{ DOCUMENTO_ITEMS : contiene
    DOCUMENTOS ||--o{ DOCUMENTO_TRIBUTOS : declara
    DOCUMENTOS ||--o{ DOCUMENTO_PAGOS : registra
    DOCUMENTOS ||--o{ DOCUMENTO_RELACIONADOS : referencia

    DEPARTAMENTOS ||--o{ MUNICIPIOS : contiene
    DEPARTAMENTOS ||--o{ DISTRITOS : contiene

    USUARIOS {
        bigint id PK
        varchar email UK
        varchar password_hash
        timestamp created_at
    }
    ROLES {
        bigint id PK
        varchar nombre UK
    }
    USUARIOS_ROLES {
        bigint usuario_id FK
        bigint rol_id FK
    }
    DOCUMENTOS {
        bigint id PK
        bigint usuario_id FK
        bigint emisor_id FK
        bigint receptor_id FK
        char tipo_dte
        int version
        varchar ambiente
        varchar numero_control
        varchar codigo_generacion UK
        date fecha_emision
        time hora_emision
        decimal total_pagar
        decimal monto_total_operacion
        varchar total_letras
        varchar estado
        text sello_recibido
        jsonb extension
        jsonb apendice
        jsonb otros_documentos
        jsonb venta_tercero
        jsonb json_original
        char hash_sha256
        timestamp created_at
    }
    EMISORES {
        bigint id PK
        varchar nit "UK (filtrado)"
        varchar nrc
        varchar nombre
        varchar cod_actividad
        varchar tipo_establecimiento
        varchar direccion_departamento FK
        varchar direccion_municipio FK
        varchar direccion_distrito FK
    }
    RECEPTORES {
        bigint id PK
        varchar tipo_documento FK
        varchar num_documento
        varchar nit
        varchar nombre
        varchar direccion_departamento FK
        varchar direccion_municipio FK
        varchar direccion_distrito FK
    }
    DOCUMENTO_ITEMS {
        bigint id PK
        bigint documento_id FK
        int orden
        int num_item
        varchar descripcion
        decimal cantidad
        varchar uni_medida FK
        decimal precio_uni
        decimal monto_descu
        decimal venta_gravada
        decimal venta_exenta
        decimal venta_no_suj
        decimal iva_item
        jsonb tributos
    }
    DOCUMENTO_TRIBUTOS {
        bigint id PK
        bigint documento_id FK
        int orden
        varchar codigo FK
        varchar descripcion
        decimal valor
    }
    DOCUMENTO_PAGOS {
        bigint id PK
        bigint documento_id FK
        int orden
        varchar codigo FK
        decimal monto_pago
        varchar plazo
        varchar referencia
        int periodo
    }
    DOCUMENTO_RELACIONADOS {
        bigint id PK
        bigint documento_id FK
        int orden
        varchar tipo_documento FK
        int tipo_generacion
        varchar numero_documento
        date fecha_emision
    }
    DEPARTAMENTOS {
        bigint id PK
        varchar codigo UK
        varchar nombre
    }
    MUNICIPIOS {
        bigint id PK
        varchar codigo
        varchar nombre
        varchar departamento FK
    }
    DISTRITOS {
        bigint id PK
        varchar codigo
        varchar nombre
        varchar departamento FK
    }
```

## Catálogos simples (sin dibujar por brevedad)

`UNIDADES_MEDIDA`, `TIPOS_ITEM`, `CONDICIONES_OPERACION`, `TIPOS_DOCUMENTO`, `TRIBUTOS`, `TIPOS_DOCUMENTO_IDENTIFICACION`, `TIPOS_ESTABLECIMIENTO`, `FORMAS_PAGO`, `ACTIVIDADES_ECONOMICAS` — todos con `id PK`, `codigo UK`, `nombre`, `activo`, `fuente`, `version_fuente`, `vigencia_desde/hasta`, `created_at/updated_at`.

## Notas de cardinalidad

- `DOCUMENTOS` 1:N con cada tabla de detalle (items, tributos, pagos, relacionados).
- `EMISORES`/`RECEPTORES` N:1 con `DOCUMENTOS` (una parte aparece en muchos documentos).
- `USUARIOS` 1:N con `DOCUMENTOS`; `USUARIOS` N:M con `ROLES` vía `USUARIOS_ROLES`.
- `DEPARTAMENTOS` 1:N con `MUNICIPIOS` y con `DISTRITOS` (clave compuesta `(departamento, codigo)`).

*`UK` = única; `FK` = clave foránea; "UK (filtrado)" = índice único sobre valores no nulos.*
