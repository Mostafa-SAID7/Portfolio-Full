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
    }
}
