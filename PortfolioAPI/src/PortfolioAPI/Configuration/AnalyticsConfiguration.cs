using System.Text.Json;
using PortfolioAPI.Application.Interfaces;
using PortfolioAPI.Infrastructure.Services;

namespace PortfolioAPI.Configuration
{
    /// <summary>
    /// Analytics wiring — the GA4 Data API client used by the private
    /// analytics dashboard.
    ///
    /// The service account credentials are read from the "Analytics" section
    /// or from the GA4_PROPERTY_ID / GA4_SERVICE_ACCOUNT_EMAIL /
    /// GA4_PRIVATE_KEY environment variables (the deployment-friendly form).
    /// The Deploy API workflow can also deliver them in App_Data/keys/ga4.json,
    /// which then wins, so nobody has to edit the settings on the server.
    /// Nothing is logged here: a secret value must never reach the logs.
    /// </summary>
    public static class AnalyticsConfiguration
    {
        public static IServiceCollection AddAnalytics(
            this IServiceCollection services,
            IConfiguration configuration,
            IHostEnvironment environment)
        {
            services.Configure<AnalyticsOptions>(configuration.GetSection("Analytics"));

            var deployedFile = Path.Combine(environment.ContentRootPath, "App_Data", "keys", "ga4.json");

            // Environment overlay – the same values the dashboard's own
            // deployment uses. An explicit configuration value always wins.
            services.PostConfigure<AnalyticsOptions>(options =>
            {
                ApplyDeployedFile(options, deployedFile);
                options.PropertyId = Prefer(options.PropertyId, "GA4_PROPERTY_ID");
                options.ServiceAccountEmail = Prefer(options.ServiceAccountEmail, "GA4_SERVICE_ACCOUNT_EMAIL");
                options.PrivateKey = Prefer(options.PrivateKey, "GA4_PRIVATE_KEY");
            });

            services.AddHttpClient("ga4", client =>
            {
                client.Timeout = TimeSpan.FromSeconds(30);
                client.DefaultRequestHeaders.UserAgent.ParseAdd("PortfolioAPI/1.0");
            });

            services.AddSingleton<IAnalyticsReportingService, AnalyticsReportingService>();

            return services;
        }

        private static void ApplyDeployedFile(AnalyticsOptions options, string path)
        {
            if (!File.Exists(path)) return;

            try
            {
                using var file = JsonDocument.Parse(File.ReadAllText(path));
                options.PropertyId = file.RootElement.GetProperty("property_id").GetString() ?? string.Empty;
                options.ServiceAccountEmail = file.RootElement.GetProperty("client_email").GetString() ?? string.Empty;
                options.PrivateKey = file.RootElement.GetProperty("private_key").GetString() ?? string.Empty;
            }
            catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException or IOException or UnauthorizedAccessException)
            {
                // Analytics is optional: a damaged file must not stop the site.
            }
        }

        private static string Prefer(string configured, string environmentVariable) =>
            string.IsNullOrWhiteSpace(configured)
                ? Environment.GetEnvironmentVariable(environmentVariable) ?? string.Empty
                : configured;
    }
}
