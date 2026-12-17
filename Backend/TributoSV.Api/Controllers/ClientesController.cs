using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TributoSV.Application.Clientes;
using TributoSV.Application.Common.Interfaces;
using TributoSV.Infrastructure.Identity;
using TributoSV.Application.Documents;

namespace TributoSV.Api.Controllers;

[ApiController]
[Authorize(Policy = RequisitoAccesoCuenta.Cartera)]
[Route("api/clientes")]
public sealed class ClientesController(ClientesService servicio, ICurrentUserService usuario) : ControllerBase
{
    private string Usuario => usuario.UserId ?? throw new UnauthorizedAccessException("No autenticado.");

    [HttpGet]
    public Task<PagedResult<ClienteDto>> Listar(string? buscar, bool? activo, CancellationToken ct, int page = 1, int pageSize = 20)
        => servicio.ListarAsync(buscar, activo, page, pageSize, ct);

    [HttpGet("{id:long}/cartera")]
    public Task<CarteraClienteDto> Cartera(long id, CancellationToken ct) => servicio.CarteraAsync(id, Usuario, ct);

    [HttpGet("ventas/{id:long}")]
    public Task<ClienteVentaDto> Venta(long id, CancellationToken ct) => servicio.VentaAsync(id, Usuario, ct);

    [HttpPost("ventas/sin-cliente")]
    public Task<IReadOnlyList<long>> VentasSinCliente(ConsultarClientesVentasRequest request, CancellationToken ct)
        => servicio.VentasSinClienteAsync(request.Ids, Usuario, ct);

    [HttpPost("ventas/{id:long}/coincidencias")]
    public Task<ClienteVentaDto> RevisarVenta(long id, DatosCliente datos, CancellationToken ct)
        => servicio.RevisarVentaAsync(id, Usuario, datos, ct);

    [HttpGet("distritos/{departamento}/{municipio}")]
    public IReadOnlyList<string> Distritos(string departamento, string municipio)
        => TerritorioClientes.Distritos(departamento, municipio);

    [HttpPost]
    public Task<ClienteDto> Crear(GuardarClienteRequest request, CancellationToken ct)
        => servicio.GuardarAsync(null, request, Usuario, ct);

    [HttpPut("{id:long}")]
    public Task<ClienteDto> Editar(long id, GuardarClienteRequest request, CancellationToken ct)
        => servicio.GuardarAsync(id, request, Usuario, ct);

    [HttpPut("{id:long}/estado")]
    [Authorize(Policy = RequisitoAccesoCuenta.AdministrarCartera)]
    public Task<ClienteDto> CambiarEstado(long id, EstadoClienteRequest request, CancellationToken ct)
        => servicio.EstadoAsync(id, request.Activo, Usuario, ct);
}
