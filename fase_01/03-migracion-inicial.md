# Fase 01 · 03 — Migración inicial (comandos)

## Requisitos

1. .NET SDK 10 instalado.
2. Herramienta global EF (una sola vez):

```bash
dotnet tool install --global dotnet-ef
```

3. PostgreSQL corriendo y **base de datos creada** (la crea el usuario).

## Pasos

```bash
cd Backend

# 1. Crear la solución (una sola vez; necesaria para `dotnet restore` sin argumentos)
dotnet new sln -n TributoSV
dotnet sln add TributoSV.Domain TributoSV.Application TributoSV.Infrastructure TributoSV.Api

# 2. Restaurar dependencias
dotnet restore

# 3. Generar la migración inicial (no requiere BD)
dotnet ef migrations add InitialCreate \
  --project TributoSV.Infrastructure \
  --startup-project TributoSV.Api

# 4. Aplicar el esquema a PostgreSQL (REQUIERE cadena de conexión real)
#    En PowerShell:
$env:ConnectionStrings__DefaultConnection="Host=localhost;Port=5432;Database=tributo_sv;Username=postgres;Password=TU_PASSWORD"
#    En cmd:
#    set ConnectionStrings__DefaultConnection=Host=localhost;Port=5432;Database=tributo_sv;Username=postgres;Password=TU_PASSWORD

dotnet ef database update \
  --project TributoSV.Infrastructure \
  --startup-project TributoSV.Api
```

## Notas

- `migrations add` **no** se conecta a la BD: usa `DesignTimeDbContextFactory` y una cadena de relleno; por eso puede ejecutarse antes de crear la BD.
- `database update` **sí** se conecta: usar la cadena real vía variable de entorno o `dotnet user-secrets` (ver `04-configuracion-health.md`).
- El esquema resultante usa `snake_case` (tablas `documentos`, `emisores`, `receptores`, `documento_items`, …).

## Verificación

```bash
dotnet ef migrations list --project TributoSV.Infrastructure --startup-project TributoSV.Api
```

Debe mostrar `InitialCreate` aplicada.
