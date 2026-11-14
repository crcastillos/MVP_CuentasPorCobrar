using TributoSV.Domain.Entities;

namespace TributoSV.Infrastructure.Identity;

public static class OtpEmailTemplate
{
    public static (string Subject, string Html) Build(string code, OtpPurpose purpose, int minutes)
    {
        var (subject, intro) = purpose switch
        {
            OtpPurpose.Login => ("Tu código de acceso", "Usa este código para iniciar sesión en Tributo SV DTE."),
            OtpPurpose.ResetPassword => ("Recuperación de contraseña", "Usa este código para restablecer tu contraseña."),
            _ => ("Cambio de contraseña", "Usa este código para cambiar tu contraseña."),
        };

        var html = $@"<div style=""font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:auto;padding:24px"">
  <h2 style=""color:#0f2f63;margin:0 0 8px"">Tributo SV DTE</h2>
  <p style=""color:#475569"">{intro}</p>
  <div style=""margin:20px 0;padding:18px;border:1px solid #e2eaf4;border-radius:12px;text-align:center;background:#f8fbff"">
    <p style=""margin:0;font-size:12px;color:#64748b"">Tu código</p>
    <p style=""margin:6px 0 0;font-size:34px;font-weight:700;letter-spacing:8px;color:#0f2f63"">{code}</p>
  </div>
  <p style=""color:#64748b;font-size:13px"">El código vence en {minutes} minutos y es de un solo uso.</p>
  <p style=""color:#94a3b8;font-size:12px"">Si no solicitaste este código, ignora este mensaje.</p>
</div>";

        return (subject, html);
    }
}
