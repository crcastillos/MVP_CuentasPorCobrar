# Fase 05 · 03 — Endurecimiento del backend

## CORS

`Program.cs` registra una política por defecto con orígenes de `Cors:Origins` (separados por coma). Por defecto `http://localhost:5173`.

```csharp
builder.Services.AddCors(...);
app.UseCors();
```

## Rate limiting

`AddRateLimiter` con política `auth` (ventana fija 10 req/min). Se aplica con `[EnableRateLimiting("auth")]` en `POST /api/auth/login`.

## Sin PII en logs

- El middleware solo registra `exception.Message` (sin cuerpo de la petición ni datos del DTE).
- `IdentityService`/`DocumentService` no registran NIT/DUI/NRC ni `numeroControl`/`codigoGeneracion` completos.
- Recomendación adicional (opcional): añadir redacción centralizada si se activa logging de request body.

## Comunicación

- HTTPS/TLS (HSTS vía `UseHttpsRedirection`).
- Consultas parametrizadas (EF Core/LINQ).
- Errores uniformes `ProblemDetails`, sin stack traces al cliente.

## Pendiente

- Verificación criptográfica de `firmaElectronica` (algoritmo/llaves MH no verificados).
- Política de retención/eliminación y plazos normativos.
