using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace PortfolioAPI.IntegrationTests
{
    public class StartupTests : TestBase
    {
        // Keep what the app itself put there.
        protected override Task ClearSeedDataAsync() => Task.CompletedTask;

        [Fact]
        public async Task FirstRun_CreatesTheDatabase_AndSeedsIt()
        {
            (await _dbContext.Database.GetPendingMigrationsAsync()).Should().BeEmpty();
            (await _dbContext.Skills.AnyAsync()).Should().BeTrue();
            (await _dbContext.Projects.AnyAsync()).Should().BeTrue();
            (await _dbContext.Categories.AnyAsync()).Should().BeTrue();
        }

        [Theory]
        [InlineData("/swagger/v1/swagger.json", "/api/v1/projects")]
        [InlineData("/swagger/index.html", "Portfolio API")]
        public async Task Swagger_DescribesTheApi(string url, string expected)
        {
            var response = await _client.GetAsync(url);

            response.IsSuccessStatusCode.Should().BeTrue();
            (await response.Content.ReadAsStringAsync()).Should().ContainEquivalentOf(expected);
        }
    }
}
