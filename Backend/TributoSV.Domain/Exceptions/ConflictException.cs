namespace TributoSV.Domain.Exceptions;

/// <summary>Conflicto con el estado actual del recurso (por ejemplo, una condición ya asignada).</summary>
public class ConflictException : Exception
{
    public ConflictException(string message) : base(message) { }
}
