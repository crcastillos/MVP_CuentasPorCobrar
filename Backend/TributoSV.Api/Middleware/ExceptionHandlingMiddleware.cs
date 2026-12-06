using FluentValidation;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using TributoSV.Domain.Exceptions;

namespace TributoSV.Api.Middleware;

public class ExceptionHandlingMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<ExceptionHandlingMiddleware> _logger;

    public ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception exception)
        {
            await HandleAsync(context, exception);
        }
    }

    private async Task HandleAsync(HttpContext context, Exception exception)
    {
        var (status, title, detail) = exception switch
        {
            ValidationException ve => (StatusCodes.Status400BadRequest, "Solicitud inválida",
                string.Join("; ", ve.Errors.Select(e => e.ErrorMessage))),
            UnauthorizedAccessException ua => (StatusCodes.Status401Unauthorized, "No autorizado", ua.Message),
            NotFoundException nf => (StatusCodes.Status404NotFound, "No encontrado", nf.Message),
            ConflictException conflict => (StatusCodes.Status409Conflict, "Conflicto", conflict.Message),
            DuplicateDteException dup => (StatusCodes.Status409Conflict, "Conflicto", dup.Message),
            _ => (StatusCodes.Status500InternalServerError, "Error interno", "Ocurrió un error inesperado."),
        };

        if (status == StatusCodes.Status500InternalServerError)
        {
            _logger.LogError(exception, "Error no controlado: {Message}", exception.Message);
        }

        context.Response.StatusCode = status;
        context.Response.ContentType = "application/problem+json";
        await context.Response.WriteAsJsonAsync(new
        {
            type = "about:blank", title, status, detail,
            codigo = (exception as ConflictException)?.Codigo,
            campo = (exception as ValidationException)?.Errors.FirstOrDefault()?.PropertyName,
        });
    }
}
