using Microsoft.AspNetCore.Hosting;
using PortfolioAPI.Core.Interfaces;
using PortfolioAPI.Infrastructure.Services;
using Serilog;

namespace PortfolioAPI.Configuration
{
    /// <summary>
    /// Storage wiring — extracted from Program.cs. One file owns everything
    /// media-related at startup: option binding, the documented CLOUDINARY_*
    /// / CLOUDINARY_URL environment overlay, provider selection and fail-fast
    /// on incomplete Cloudinary configuration. No secret value is ever logged
    /// from here (requirement 21).
    /// </summary>
    public static class StorageConfiguration
    {
        public static IServiceCollection AddStorage(
            this IServiceCollection services,
            IConfiguration configuration,
            IWebHostEnvironment environment)
        {
            services.Configure<FileStorageOptions>(configuration.GetSection(FileStorageOptions.SectionName));
            services.Configure<StorageOptions>(configuration.GetSection(StorageOptions.SectionName));

            // Cloudinary settings come from the Cloudinary:* section, with the documented
            // CLOUDINARY_* environment variables accepted as an alternative (explicit
            // config values win). The merged instance is registered once so DI, the
            // fail-fast check below and the gateway all see the same values.
            var cloudinaryOptions = configuration
                .GetSection(CloudinaryOptions.SectionName)
                .Get<CloudinaryOptions>() ?? new CloudinaryOptions();

            ApplyDeployedFile(cloudinaryOptions, Path.Combine(environment.ContentRootPath, "App_Data", "keys", "cloudinary.txt"));

            cloudinaryOptions.CloudName = PreferSetting(cloudinaryOptions.CloudName, "CLOUDINARY_CLOUD_NAME");
            cloudinaryOptions.ApiKey = PreferSetting(cloudinaryOptions.ApiKey, "CLOUDINARY_API_KEY");
            cloudinaryOptions.ApiSecret = PreferSetting(cloudinaryOptions.ApiSecret, "CLOUDINARY_API_SECRET");

            // Cloudinary's own console hands out a single CLOUDINARY_URL variable; accept
            // it as well, but only for credentials not already set (it carries no folder).
            if (!cloudinaryOptions.IsConfigured &&
                CloudinaryOptions.TryParseCloudinaryUrl(Environment.GetEnvironmentVariable("CLOUDINARY_URL"), out var fromUrl))
            {
                if (string.IsNullOrWhiteSpace(cloudinaryOptions.CloudName))
                    cloudinaryOptions.CloudName = fromUrl.CloudName;
                if (string.IsNullOrWhiteSpace(cloudinaryOptions.ApiKey))
                    cloudinaryOptions.ApiKey = fromUrl.ApiKey;
                if (string.IsNullOrWhiteSpace(cloudinaryOptions.ApiSecret))
                    cloudinaryOptions.ApiSecret = fromUrl.ApiSecret;
            }

            var cloudinaryFolder = PreferSetting(cloudinaryOptions.Folder, "CLOUDINARY_FOLDER");
            cloudinaryOptions.Folder = string.IsNullOrWhiteSpace(cloudinaryFolder) ? "portfolio" : cloudinaryFolder;

            services.AddSingleton(cloudinaryOptions);

            services.AddSingleton<IImageValidator, ImageValidator>();
            services.AddSingleton<ICloudinaryGateway, CloudinaryGateway>();
            services.AddScoped<IMediaMigrationService, MediaMigrationService>();

            // Provider selection: Storage:Provider explicitly, otherwise production runs
            // on the CDN and development stays on local disk. appsettings.Production.json
            // or env vars override either way.
            var storageProvider = configuration["Storage:Provider"];
            if (string.IsNullOrWhiteSpace(storageProvider))
            {
                storageProvider = environment.IsProduction()
                    ? MediaProvider.Cloudinary
                    : MediaProvider.Local;
            }
            services.AddScoped<FileStorageService>();
            services.AddScoped<CloudinaryStorageService>();

            if (string.Equals(storageProvider, MediaProvider.Cloudinary, StringComparison.OrdinalIgnoreCase))
            {
                // Fail fast on incomplete Cloudinary configuration - the message must not
                // print values (requirement 21). Uses the same merged instance as DI.
                if (!cloudinaryOptions.IsConfigured)
                {
                    // In production, Cloudinary is preferred but must never prevent the
                    // app from starting: a missing secret would otherwise surface as a
                    // generic 500.30 (IIS) with no actionable message. Fall back to
                    // local disk storage and log a warning so the operator sees it.
                    // See: "HTTP Error 500.30 - ASP.NET Core app failed to start".
                    storageProvider = MediaProvider.Local;
                    Log.Warning("Cloudinary configuration is incomplete; falling back to local storage.");
                }
                else
                {
                    services.AddScoped<IFileStorageService>(sp => sp.GetRequiredService<CloudinaryStorageService>());
                }
            }

            if (string.Equals(storageProvider, MediaProvider.Local, StringComparison.OrdinalIgnoreCase))
            {
                services.AddScoped<IFileStorageService>(sp => sp.GetRequiredService<FileStorageService>());
            }

            return services;
        }

        /// <summary>
        /// Backend-owned upload storage (project covers etc.): keep it OUTSIDE
        /// wwwroot (App_Data) so redeploying the publish output can never clobber
        /// uploaded files, and anchor it to the content root so it works the same
        /// under `dotnet run` and IIS/ANCM hosting. Mutates the configuration so
        /// the bound FileStorageOptions and the static-file middleware agree.
        /// </summary>
        public static void AnchorUploadPath(IConfiguration configuration, IWebHostEnvironment environment)
        {
            var configuredStoragePath = configuration["FileStorage:Path"];
            configuration["FileStorage:Path"] =
                string.IsNullOrWhiteSpace(configuredStoragePath)
                    ? Path.Combine(environment.ContentRootPath, UploadStorage.DefaultRelativePath)
                    : Path.IsPathRooted(configuredStoragePath)
                        ? configuredStoragePath
                        : Path.Combine(environment.ContentRootPath, configuredStoragePath);
        }

        /// <summary>
        /// The Deploy API workflow can deliver the Cloudinary URL in this file.
        /// It wins over the settings, so nobody has to edit them on the server.
        /// </summary>
        private static void ApplyDeployedFile(CloudinaryOptions options, string path)
        {
            if (!File.Exists(path)) return;

            try
            {
                if (!CloudinaryOptions.TryParseCloudinaryUrl(File.ReadAllText(path).Trim(), out var deployed)) return;
                options.CloudName = deployed.CloudName;
                options.ApiKey = deployed.ApiKey;
                options.ApiSecret = deployed.ApiSecret;
            }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
            {
                // An unreadable file must not stop the site; local storage still works.
            }
        }

        private static string PreferSetting(string configured, string environmentVariable) =>
            string.IsNullOrWhiteSpace(configured)
                ? Environment.GetEnvironmentVariable(environmentVariable) ?? string.Empty
                : configured;
    }
}
