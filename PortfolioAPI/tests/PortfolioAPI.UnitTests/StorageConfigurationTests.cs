using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using PortfolioAPI.Configuration;
using PortfolioAPI.Core.Interfaces;
using PortfolioAPI.Infrastructure.Services;
using Xunit;

namespace PortfolioAPI.UnitTests
{
    public sealed class StorageConfigurationTests : IDisposable
    {
        private readonly string _root = Directory.CreateTempSubdirectory("storage-").FullName;

        public void Dispose() => Directory.Delete(_root, recursive: true);

        [Fact]
        public void TheDeployedFileTurnsCloudinaryOn()
        {
            WriteFile("cloudinary://123:abc-DEF_4@my-cloud\r\n");

            using var provider = Build();

            var options = provider.GetRequiredService<CloudinaryOptions>();
            options.CloudName.Should().Be("my-cloud");
            options.ApiKey.Should().Be("123");
            options.ApiSecret.Should().Be("abc-DEF_4");
            options.Folder.Should().Be("portfolio");
            UsedStorage(provider).Should().Be(typeof(CloudinaryStorageService));
        }

        [Fact]
        public void TheDeployedFileWinsOverTheServersSettings()
        {
            WriteFile("cloudinary://123:abc@my-cloud");

            using var provider = Build(new()
            {
                ["Cloudinary:CloudName"] = "old",
                ["Cloudinary:ApiKey"] = "old",
                ["Cloudinary:ApiSecret"] = "old",
                ["Cloudinary:Folder"] = "covers"
            });

            var options = provider.GetRequiredService<CloudinaryOptions>();
            (options.CloudName, options.ApiKey, options.ApiSecret).Should().Be(("my-cloud", "123", "abc"));
            options.Folder.Should().Be("covers");
        }

        [Theory]
        [InlineData(null)]
        [InlineData("not a url")]
        public void WithoutAUsableFile_ImagesStayOnTheServer(string? content)
        {
            if (content is not null) WriteFile(content);

            using var provider = Build();

            UsedStorage(provider).Should().Be(typeof(FileStorageService));
        }

        private void WriteFile(string content)
        {
            var folder = Directory.CreateDirectory(Path.Combine(_root, "App_Data", "keys"));
            File.WriteAllText(Path.Combine(folder.FullName, "cloudinary.txt"), content);
        }

        private ServiceProvider Build(Dictionary<string, string?>? settings = null)
        {
            var configuration = new ConfigurationBuilder().AddInMemoryCollection(settings ?? []).Build();
            var environment = new Mock<IWebHostEnvironment>();
            environment.SetupGet(e => e.ContentRootPath).Returns(_root);
            environment.SetupGet(e => e.EnvironmentName).Returns("Production");
            return new ServiceCollection()
                .AddLogging()
                .AddSingleton<IConfiguration>(configuration)
                .AddStorage(configuration, environment.Object)
                .BuildServiceProvider();
        }

        private static Type UsedStorage(ServiceProvider provider)
        {
            using var scope = provider.CreateScope();
            return scope.ServiceProvider.GetRequiredService<IFileStorageService>().GetType();
        }
    }
}
