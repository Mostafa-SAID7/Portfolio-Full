using System;
using System.Collections.Generic;
using System.IdentityModel.Tokens.Jwt;
using System.IO;
using FluentAssertions;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using PortfolioAPI.Auth;
using Xunit;

namespace PortfolioAPI.UnitTests
{
    public sealed class TokenServiceTests : IDisposable
    {
        private readonly string _directory = Path.Combine(Path.GetTempPath(), $"token-service-{Guid.NewGuid():N}");

        private string KeyFile => Path.Combine(_directory, "keys", "jwt-signing.key");

        public void Dispose()
        {
            if (Directory.Exists(_directory)) Directory.Delete(_directory, recursive: true);
        }

        [Fact]
        public void A_session_survives_an_api_restart()
        {
            var token = Create().IssueToken("admin", "admin@example.com").Token;

            Accepts(Create(), token).Should().BeTrue();
        }

        [Fact]
        public void Changing_the_admin_password_ends_every_session()
        {
            var token = Create(password: "first-password").IssueToken("admin", "admin@example.com").Token;

            Accepts(Create(password: "second-password"), token).Should().BeFalse();
        }

        [Fact]
        public void Two_servers_never_share_a_generated_key()
        {
            var token = Create().IssueToken("admin", "admin@example.com").Token;
            File.Delete(KeyFile);

            Accepts(Create(), token).Should().BeFalse();
        }

        [Fact]
        public void A_damaged_key_file_is_replaced()
        {
            Directory.CreateDirectory(Path.GetDirectoryName(KeyFile)!);
            File.WriteAllText(KeyFile, "short");

            var token = Create().IssueToken("admin", "admin@example.com").Token;

            Accepts(Create(), token).Should().BeTrue();
            File.ReadAllText(KeyFile).Should().NotBe("short");
        }

        [Fact]
        public void The_api_still_starts_when_the_key_cannot_be_stored()
        {
            Directory.CreateDirectory(_directory);
            // A file where the folder should be: nothing can be written there.
            File.WriteAllText(Path.Combine(_directory, "keys"), string.Empty);

            var service = Create();

            Accepts(service, service.IssueToken("admin", "admin@example.com").Token).Should().BeTrue();
        }

        [Fact]
        public void A_configured_key_is_used_and_nothing_is_stored()
        {
            const string key = "configured-signing-key-of-32-bytes-or-more";
            var token = Create(signingKey: key).IssueToken("admin", "admin@example.com").Token;

            Accepts(Create(signingKey: key), token).Should().BeTrue();
            File.Exists(KeyFile).Should().BeFalse();
        }

        private TokenService Create(string? signingKey = null, string password = "test-password") =>
            new(new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Auth:SigningKey"] = signingKey,
                ["Auth:Password"] = password
            }).Build(), KeyFile);

        private static bool Accepts(ITokenService service, string token)
        {
            try
            {
                new JwtSecurityTokenHandler().ValidateToken(token, new TokenValidationParameters
                {
                    ValidIssuer = "PortfolioAPI",
                    ValidAudience = "PortfolioDashboard",
                    IssuerSigningKey = service.SigningKey
                }, out _);
                return true;
            }
            catch (SecurityTokenException)
            {
                return false;
            }
        }
    }
}
