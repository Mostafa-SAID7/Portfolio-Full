using FluentAssertions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using PortfolioAPI.Configuration;
using PortfolioAPI.Infrastructure.Services;
using Xunit;

namespace PortfolioAPI.UnitTests
{
    public sealed class AnalyticsConfigurationTests : IDisposable
    {
        private readonly string _root = Directory.CreateTempSubdirectory("ga4-").FullName;

        public void Dispose() => Directory.Delete(_root, recursive: true);

        [Fact]
        public void TheDeployedFileWinsOverTheServersSettings()
        {
            WriteFile("""{"property_id":"111","client_email":"a@example.com","private_key":"line1\nline2"}""");

            var options = Resolve();

            options.PropertyId.Should().Be("111");
            options.ServiceAccountEmail.Should().Be("a@example.com");
            options.PrivateKey.Should().Be("line1\nline2");
        }

        [Theory]
        [InlineData(null)]
        [InlineData("not json")]
        [InlineData("{}")]
        public void WithoutAUsableFile_TheServersSettingsAreKept(string? content)
        {
            if (content is not null) WriteFile(content);

            Resolve().PropertyId.Should().Be("999");
        }

        private void WriteFile(string content)
        {
            var folder = Directory.CreateDirectory(Path.Combine(_root, "App_Data", "keys"));
            File.WriteAllText(Path.Combine(folder.FullName, "ga4.json"), content);
        }

        private AnalyticsOptions Resolve()
        {
            var configuration = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?> { ["Analytics:PropertyId"] = "999" })
                .Build();
            return new ServiceCollection()
                .AddAnalytics(configuration, new Environment(_root))
                .BuildServiceProvider()
                .GetRequiredService<IOptions<AnalyticsOptions>>().Value;
        }

        private sealed class Environment(string root) : IHostEnvironment
        {
            public string EnvironmentName { get; set; } = "Production";
            public string ApplicationName { get; set; } = "Tests";
            public string ContentRootPath { get; set; } = root;
            public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        }
    }
}
