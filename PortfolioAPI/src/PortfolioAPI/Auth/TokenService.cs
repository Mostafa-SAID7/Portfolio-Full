using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Serilog;

namespace PortfolioAPI.Auth
{
    public interface ITokenService
    {
        /// <summary>Security key used to sign AND validate tokens (shared with the JWT bearer middleware).</summary>
        SecurityKey SigningKey { get; }

        (string Token, DateTime ExpiresAt) IssueToken(string username, string email);
    }

    /// <summary>
    /// Issues short-lived HMAC-SHA256 JWTs for the admin dashboard.
    /// Signing key resolution (issues #1/#6):
    ///   - Auth:SigningKey configured → used (must be ≥ 32 bytes).
    ///   - missing → a random key generated once and kept in a file next to the
    ///     uploads (App_Data), so an app restart does not sign everyone out.
    ///     The admin password is mixed in: changing it ends every session.
    ///   - the file cannot be written → a random per-process key.
    /// Credentials (Auth:Username/Auth:Password) are validated in AuthController —
    /// empty values make login fail closed with 503 until configured.
    /// </summary>
    public sealed class TokenService : ITokenService
    {
        private const int KeyBytes = 32;

        private readonly string _issuer;
        private readonly string _audience;
        private readonly int _tokenHours;

        public SecurityKey SigningKey { get; }

        /// <param name="configuration">The Auth section.</param>
        /// <param name="keyFile">Where a generated key is kept when Auth:SigningKey is not set.</param>
        public TokenService(IConfiguration configuration, string? keyFile = null)
        {
            _issuer = configuration["Auth:Issuer"] ?? "PortfolioAPI";
            _audience = configuration["Auth:Audience"] ?? "PortfolioDashboard";
            // Default token lifetime tightened 12 h → 2 h (short-lived JWT; override
        // with Auth:TokenHours). The dashboard recovers from expiry cleanly —
        // the interceptor clears the session and prompts a re-login.
        _tokenHours = configuration.GetValue("Auth:TokenHours", 2);

            var configuredKey = configuration["Auth:SigningKey"];
            if (string.IsNullOrWhiteSpace(configuredKey))
            {
                var storedKey = keyFile is null ? null : LoadOrCreateKey(keyFile);
                SigningKey = new SymmetricSecurityKey(storedKey is null
                    ? RandomNumberGenerator.GetBytes(KeyBytes)
                    : HMACSHA256.HashData(storedKey, Encoding.UTF8.GetBytes(configuration["Auth:Password"] ?? string.Empty)));
                return;
            }

            if (Encoding.UTF8.GetByteCount(configuredKey) < 32)
            {
                throw new InvalidOperationException(
                    "Auth:SigningKey must be at least 32 bytes. Generate one, e.g.: " +
                    "dotnet dev-certs (or) Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).");
            }

            SigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuredKey));
        }

        /// <summary>
        /// The key in <paramref name="keyFile"/>, created on first use, or null
        /// when the file cannot be used. Never logged: whoever reads it can sign tokens.
        /// </summary>
        private static byte[]? LoadOrCreateKey(string keyFile)
        {
            try
            {
                if (ReadKey(keyFile) is { } existing) return existing;

                Directory.CreateDirectory(Path.GetDirectoryName(keyFile)!);
                // Written aside and moved into place, so a second process starting
                // at the same moment never reads half a key.
                var draft = $"{keyFile}.{Guid.NewGuid():N}.tmp";
                File.WriteAllText(draft, Convert.ToHexString(RandomNumberGenerator.GetBytes(KeyBytes)));
                try
                {
                    // Only a damaged file is replaced; a valid one written meanwhile wins.
                    File.Move(draft, keyFile, overwrite: File.Exists(keyFile) && ReadKey(keyFile) is null);
                }
                catch (IOException)
                {
                    File.Delete(draft);
                }

                return ReadKey(keyFile);
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                Log.Warning(ex, "The token signing key could not be stored. Every restart will sign the admin out until Auth:SigningKey is set.");
                return null;
            }
        }

        private static byte[]? ReadKey(string keyFile)
        {
            if (!File.Exists(keyFile)) return null;
            try
            {
                var key = Convert.FromHexString(File.ReadAllText(keyFile).Trim());
                return key.Length == KeyBytes ? key : null;
            }
            catch (FormatException)
            {
                return null;
            }
        }

        public (string Token, DateTime ExpiresAt) IssueToken(string username, string email)
        {
            var now = DateTime.UtcNow;
            var expires = now.AddHours(_tokenHours);

            var claims = new List<Claim>
            {
                new(JwtRegisteredClaimNames.Sub, username),
                new("name", username),
                new("email", email ?? string.Empty),
                new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            };

            var token = new JwtSecurityToken(
                issuer: _issuer,
                audience: _audience,
                claims: claims,
                notBefore: now,
                expires: expires,
                signingCredentials: new SigningCredentials(SigningKey, SecurityAlgorithms.HmacSha256));

            return (new JwtSecurityTokenHandler().WriteToken(token), expires);
        }
    }
}
