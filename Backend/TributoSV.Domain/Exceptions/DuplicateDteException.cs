namespace TributoSV.Domain.Exceptions;

public class DuplicateDteException : Exception
{
    public DuplicateDteException(string message) : base(message) { }
}
