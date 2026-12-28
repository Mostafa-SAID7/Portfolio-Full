using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace PortfolioAPI.Configuration
{
    /// <summary>
    /// Rate limiting — extracted from Program.cs.
    /// </summary>
    public static class RateLimitingConfiguration
    {
        /// <summary>Rate limiter name used by the public contact form.</summary>
        public const string PublicSubmitPolicy = "public-submit";

        /// <summary>Rate limiter name used by admin login.</summary>
        public const string LoginPolicy = "login";

        /// <summary>Contact messages per minute accepted from all clients together.</summary>
        public const int PublicSubmitCeiling = 60;

        public static IServiceCollection AddPublicRateLimiting(this IServiceCollection services)
        {
            // --- Rate limiting (issue #10) ---------------------------------------
            // ForwardedHeaders (see ProxyConfiguration) restores the client IP
            // behind the Vercel proxy, but a caller that reaches this host directly
            // can forge it. So the IP may only make things fairer, never be the
            // only limit:
            //  - contact form: a window per client, under a ceiling for everyone;
            //  - admin login: one window for everyone, so a forged header never
            //    buys more password attempts.
            services.AddRateLimiter(options =>
            {
                options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
                options.OnRejected = async (context, cancellationToken) =>
                {
                    context.HttpContext.Response.ContentType = "application/json";
                    await context.HttpContext.Response.WriteAsJsonAsync(
                        new { message = "Too many requests — please wait a moment and try again." },
                        cancellationToken);
                };

                options.AddPolicy(PublicSubmitPolicy, context => PerClientWindow(context, permitLimit: 10));
                options.AddPolicy(LoginPolicy, _ => Window("login", permitLimit: 5));

                options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
                    context.GetEndpoint()?.Metadata.GetMetadata<EnableRateLimitingAttribute>()?.PolicyName == PublicSubmitPolicy
                        ? Window(PublicSubmitPolicy, PublicSubmitCeiling)
                        : RateLimitPartition.GetNoLimiter("unlimited"));
            });

            return services;
        }

        // AddFixedWindowLimiter would create ONE window for every caller; the
        // partition key is what gives each client IP its own.
        private static RateLimitPartition<string> PerClientWindow(HttpContext context, int permitLimit) =>
            Window(context.Connection.RemoteIpAddress?.ToString() ?? "unknown", permitLimit);

        private static RateLimitPartition<string> Window(string key, int permitLimit) =>
            RateLimitPartition.GetFixedWindowLimiter(
                key,
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = permitLimit,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0
                });
    }
}
