# Etapa 2 — Diseño y arquitectura del backend y persistencia · Informe final

> Análisis, diseño y documentación. **No se implementó backend, no se creó base de datos, no se modificó la SPA.** Todo el trabajo es de lectura y documentación.

## 1. Estado de la Etapa 1

SPA **Tributo SV DTE** (`tributo-sv-dte`): React 19 + TypeScript + Vite + Tailwind, 100 % cliente, sin backend/BD/auth/persistencia. Lee JSON de DTE de El Salvador, valida estructura, identifica tipo/versión y genera la representación gráfica PDF con `@react-pdf/renderer` + QR. Soporta 4 plantillas: DTE-01 v2, DTE-03 v3, DTE-03 v4, DTE-05 v4. **Completada y funcional**; base de esta etapa.

## 2. Tecnologías identificadas

Frontend: React 19.3, TypeScript 7, Vite 8, Tailwind CSS 4, `@react-pdf/renderer` 4.9, `pdfjs-dist` 6.5, `qrcode` 1.5, oxlint, tsx, fuentes Fontsource. Sin backend ni servicios externos.

## 3. Motor de base de datos recomendado

**PostgreSQL (16+)** frente a MySQL, por: `JSONB` con índices GIN y `jsonpath` (estructura variable de los DTE + JSON original), integridad declarativa y CHECK/índices parciales, y mejor soporte EF Core vía Npgsql. Detalle en `07-DECISIONES-TECNOLOGICAS.md`.

## 4. Entidades propuestas

**7 entidades de negocio** (núcleo normalizado + JSON nativo):
1. `documentos` (identificación + totales + `json_original` + `hash_sha256`)
2. `emisores` (dimensión desduplicada por NIT)
3. `receptores` (dimensión desduplicada)
4. `documento_items` (cuerpoDocumento)
5. `documento_tributos` (resumen.tributos)
6. `documento_pagos` (resumen.pagos)
7. `documento_relacionados` (documentoRelacionado)

Más **2 de seguridad** (`usuarios`, `roles` + unión N:M) y **12 catálogos** maestros. `extension`, `apendice`, `otros_documentos` y `venta_tercero` se conservan en JSONB; el JSON original completo se conserva con huella SHA-256.

## 5. Catálogos identificados

11 existentes en la SPA (`departamentos`, `municipios`, `distritos`, `unidades_medida`, `tipos_item`, `condiciones_operacion`, `tipos_documento`, `tributos`, `tipos_documento_identificacion`, `tipos_establecimiento`, `formas_pago`) + 1 nuevo (`actividades_economicas`, CIUU). Se diseñan como tablas maestras versionadas (fuente, vigencia, activo) con importación por lotes y trazabilidad.

## 6. Arquitectura backend recomendada

ASP.NET Core Web API + Clean Architecture en 4 proyectos (`Domain`, `Application`, `Infrastructure`, `Api`), EF Core + Npgsql, FluentValidation, Identity + JWT, manejo centralizado de excepciones (`ProblemDetails`), DTOs y servicios de aplicación. Sin sobre-ingeniería: sin repositorio genérico redundante sobre EF Core.

## 7. Estrategia de protección de datos

HTTPS/TLS en todo el flujo; conexión a BD solo en backend; CORS restringido; secretos fuera del código; autenticación JWT + roles (Admin/Usuario); aislamiento por `usuario_id`; consultas parametrizadas; sin PII en logs; cifrado en reposo a nivel de infraestructura; cifrado a nivel de campo solo como excepción justificada (no por defecto); política de retención/eliminación y respaldos cifrados.

## 8. Componentes a implementar

Autenticación, gestión de usuarios, ingesta/validación/persistencia de documentos, consulta/listado, recuperación (incluido JSON original), gestión e importación de catálogos, y generación de PDF **que permanece en el cliente**. Prioridades: P0 (fundaciones, auth, documentos, integración SPA) → P1 (catálogos, endurecimiento).

## 9. Principales riesgos y decisiones pendientes

1. **Fuente oficial de catálogos no verificada** (no se inventan URLs ni formatos).
2. **Verificación de firma electrónica** sin algoritmo/llaves del MH confirmados → diferir.
3. **Divergencia de validación** SPA vs. backend → pruebas de paridad.
4. Auto-registro abierto vs. alta por administrador (pendiente).
5. Política de duplicados (409 vs. idempotente) y de retención (pendientes).
6. Estructura territorial (municipio→distrito) pendiente de confirmación.

## 10. Documentación generada

En `Documentation/Stage-2/`:

1. `01-ANALISIS-ACTUAL.md`
2. `02-MODELO-DATOS.md`
3. `03-CATALOGOS.md`
4. `04-ARQUITECTURA-BACKEND.md`
5. `05-SEGURIDAD.md`
6. `06-DISENO-API.md`
7. `07-DECISIONES-TECNOLOGICAS.md`
8. `08-PLAN-IMPLEMENTACION.md`
9. `09-DIAGRAMA-ER.md`
10. `10-ARQUITECTURA-GENERAL.md`

Este informe: `Razonamiento/analisis/analisisEtapa_2_diseño.md`.

**La Etapa 3 (implementación) no se inicia.**
