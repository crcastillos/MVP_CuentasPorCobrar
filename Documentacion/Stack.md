# Stack y arquitectura · ERP INNOVASAL

Consúltalo al planificar, desarrollar o evaluar cualquier funcionalidad. Describe lo que el repositorio ya usa (fuentes: `package.json`, `components.json`, los `.csproj` y [Backend.md](Backend.md)). Si algo necesario no está aquí, no lo añadas sin un caso aprobado ([R-SPEC-04](Reglas-ERP-INNOVASAL.md)).

## Frontend (`src/`)

- React 19, TypeScript, Vite 8, Tailwind CSS 4. Lint con `oxlint`; compilación con `npm run build`.
- **Componentes:** primero shadcn/ui (`src/presentation/shadcn`, configurado en `components.json`, estilo `new-york`, sobre Radix) y los compartidos de `src/presentation/ui`; solo después un componente nuevo. No dupliques lo existente ni añadas dependencias sin necesidad comprobada. Detalle visual: [skill de diseño](../.agents/skills/skill-frontend-design-innovasal/SKILL.md).
- Ya presentes: Tiptap (texto enriquecido), `@react-pdf/renderer` y `pdfjs-dist` (documentos PDF en el frontend), `cmdk` (selectores), `sonner` (avisos), `react-day-picker`, `lucide-react`.
- Capas en `src/`: `domain`, `application`, `infrastructure`, `presentation` (por módulo), `shared`, `app`.

## Backend (`Backend/`)

- .NET 10, ASP.NET Core, EF Core y PostgreSQL; FluentValidation; pruebas con xUnit y scripts `.mjs` en `TributoSV.Tests`.
- Capas y dependencias (según los `.csproj`): `Domain` no depende de nada → `Application` depende de Domain → `Infrastructure` depende de Application y Domain → `Api` depende de Application e Infrastructure. Mantén reglas de dominio, casos de uso, persistencia y presentación en su capa ([R-SPEC-03](Reglas-ERP-INNOVASAL.md)).
- La lógica nueva va en un servicio de Application, no en el controlador con `DbContext` directo. Un ajuste puntual en un controlador existente no obliga a migrarlo (ver desvíos).
- Secretos con `dotnet user-secrets`, nunca en el repositorio ([R-DATOS-02](Reglas-ERP-INNOVASAL.md)).

## Desvíos detectados (no corregidos)

- 7 de 19 controladores reciben `AppDbContext` directamente: Bodegas, Compras, Documentos (solo al registrar), Inventario, Presupuestos, Productos y RespaldosDevolucion. No se cambió código. Migrar lo existente requiere un caso aprobado en su SPEC.
- El frontend tiene `src/domain` solo para `documents` y `payments`, y `src/application` para esos dos y `session`; los demás módulos viven en `src/presentation`.
