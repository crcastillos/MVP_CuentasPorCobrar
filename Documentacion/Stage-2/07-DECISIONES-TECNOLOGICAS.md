# 07 — Decisiones tecnológicas

> Comparación de motores y recomendación de stack (Etapa 2). No se crea la base de datos ni se ejecutan migraciones.

## 1. Comparación MySQL vs PostgreSQL

| Criterio | MySQL (8.x) | PostgreSQL (16+) |
|---|---|---|
| Integridad relacional | Correcta con InnoDB; FKs y CHECK (solo con restricciones habilitadas) | Excelente; CHECK, FKs, restricciones de exclusión, transacciones DDL |
| Soporte JSON nativo | `JSON` (8.0); funciones JSON; índice multivalor (8.0.17+) | `JSONB`; superior: operadores, `jsonpath`, índices GIN/BTREE, expresiones |
| Consultas sobre JSON | Funciones `JSON_EXTRACT`/`->>`; requiere columnas generadas para indexar bien | `->`, `->>`, `@>`, `jsonpath`; GIN indexa directamente |
| Relaciones y restricciones | Buenas | Mejores (integridad declarativa más rica) |
| Índices | B-tree, fulltext, espaciales, multivalor; sin índices parciales nativos amplios (se emulan con columnas generadas) | B-tree, GIN, GiST, BRIN, parciales, de expresión; muy adecuado para JSONB |
| Entity Framework Core | Proveedor Pomelo (maduro); mapeo JSON menos ergonómico | Proveedor Npgsql (muy maduro); mapeo nativo de `jsonb` y `JsonDocument` |
| Seguridad | ACL por usuario, TLS, cifrado en reposo (según edición) | Roles/privilegios granulares, `pgcrypto`, TLS, cifrado en reposo (extensible) |
| Mantenimiento | Sencillo, muy extendido en hosting compartido | Sencillo; herramienta madura; algo menos común en hosting barato |
| Escalabilidad | Réplicas, particionado; buena lectura | Réplicas, particionado, extensiones; excelente en lecturas analíticas y JSON |

## 2. Recomendación: **PostgreSQL**

**Justificación argumentada (no por popularidad):**

1. **Estructura variable de los DTE:** el modelo es híbrido (núcleo relacional + `json_original`/`extension`/`apendice`/`otros_documentos`/`venta_tercero`). `JSONB` con índices GIN y `jsonpath` permite conservar y consultar esas secciones heterogéneas con mejor rendimiento y ergonomía que `JSON` de MySQL.
2. **Necesidad de consultar propiedades del JSON:** búsquedas de duplicados, extracción de campos puntuales y auditoría del original son más naturales en PostgreSQL.
3. **Compatibilidad con .NET y EF Core:** el proveedor Npgsql es de primer nivel y mapea `jsonb` directamente (`HasColumnType("jsonb")`, `JsonDocument`), lo que reduce fricción frente a Pomelo/MySQL.
4. **Integridad y restricciones:** CHECK, índices parciales (p. ej., únicos filtrados sobre `emisores.nit`/`receptores` no nulos) y transacciones DDL encajan con el modelo propuesto.
5. **Seguridad y extensibilidad:** roles granulares, `pgcrypto` y extensiones facilitan el cifrado y auditoría si se requieren.

MySQL sigue siendo válido si la prioridad absoluta es un hosting económico compartido; pero para este dominio (JSON + relacional + .NET) PostgreSQL es la opción técnicamente más sólida.

## 3. Stack tecnológico completo recomendado (Etapa 2)

| Capa | Tecnología |
|---|---|
| Frontend | SPA existente: React 19 + TypeScript + Vite 8 + Tailwind 4 (sin cambios) |
| Backend | ASP.NET Core Web API (.NET LTS vigente), Clean Architecture |
| ORM | Entity Framework Core + Npgsql |
| Base de datos | PostgreSQL 16+ (JSONB) |
| Validación | FluentValidation |
| Autenticación | ASP.NET Core Identity + JWT Bearer |
| Documentación | OpenAPI (Swashbuckle) |
| Secretos | User Secrets (dev) / gestor de secretos (prod) |

## 4. Decisiones tecnológicas resumidas

| Decisión | Elección | Motivo |
|---|---|---|
| Motor de BD | PostgreSQL | JSONB + integridad + EF Core (Npgsql) |
| Modelo de datos | Híbrido: relacional + JSONB | Equilibrio integridad/consultas/flexibilidad |
| Backend | ASP.NET Core + Clean Architecture | Coherente con .NET/EF Core y buenas prácticas |
| PDF | Sigue en cliente (`@react-pdf/renderer`) | No reescribir la SPA; backend es fuente de datos |
| Autenticación | JWT + roles + propiedad por usuario | Aislamiento de documentos entre usuarios |
