namespace TributoSV.Application.Common.Interfaces;

public sealed record CaptchaChallenge(string ChallengeId, string Image);

/// <summary>CAPTCHA autocontenido (imagen con caracteres alfanuméricos) para proteger la generación de OTP.</summary>
public interface ICaptchaService
{
    CaptchaChallenge Create();
    bool Validate(string challengeId, string answer);
}
