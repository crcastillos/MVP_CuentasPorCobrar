using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TributoSV.Infrastructure.Identity;

namespace TributoSV.Infrastructure.Persistence.Configurations;

public class OneTimeCodeConfiguration : IEntityTypeConfiguration<OneTimeCode>
{
    public void Configure(EntityTypeBuilder<OneTimeCode> builder)
    {
        builder.ToTable("one_time_codes");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.UserId).HasMaxLength(450).IsRequired();
        builder.Property(x => x.CodeHash).HasMaxLength(128).IsRequired();
        builder.Property(x => x.Purpose).HasConversion<string>().HasMaxLength(32).IsRequired();
        builder.HasIndex(x => new { x.UserId, x.Purpose });
    }
}

public class SmtpSettingsConfiguration : IEntityTypeConfiguration<SmtpSettings>
{
    public void Configure(EntityTypeBuilder<SmtpSettings> builder)
    {
        builder.ToTable("smtp_settings");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Host).HasMaxLength(255);
        builder.Property(x => x.Username).HasMaxLength(255);
        builder.Property(x => x.PasswordEncrypted).HasMaxLength(2048);
        builder.Property(x => x.FromName).HasMaxLength(255);
        builder.Property(x => x.FromEmail).HasMaxLength(255);
    }
}
