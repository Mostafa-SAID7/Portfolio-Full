using FluentAssertions;
using FluentValidation;
using Microsoft.EntityFrameworkCore;
using Moq;
using PortfolioAPI.Application.DTOs;
using PortfolioAPI.Application.Interfaces;
using PortfolioAPI.Application.Services;
using PortfolioAPI.Core.Entities;
using PortfolioAPI.Infrastructure.Data;
using PortfolioAPI.Infrastructure.Repositories;
using Xunit;

namespace PortfolioAPI.UnitTests
{
    /// <summary>
    /// PUT /projects/{id}/websites over a real DbContext: the change tracker is
    /// part of the behaviour, so a mocked unit of work cannot cover it.
    /// </summary>
    public class ProjectWebsiteAssignmentTests
    {
        [Fact]
        public async Task UpdateWebsiteAssignments_UpdatesKeepsAndRemovesExistingAssignments()
        {
            var options = new DbContextOptionsBuilder<PortfolioDbContext>()
                .UseInMemoryDatabase(Guid.NewGuid().ToString())
                .Options;
            await using (var seed = new PortfolioDbContext(options))
            {
                seed.Websites.AddRange(
                    new Website { Id = 1, Name = "One", Slug = "one" },
                    new Website { Id = 2, Name = "Two", Slug = "two" },
                    new Website { Id = 3, Name = "Three", Slug = "three" });
                seed.Projects.Add(new Project { Id = 7, TitleEn = "P", Slug = "p" });
                seed.ProjectWebsites.AddRange(
                    new ProjectWebsite { ProjectId = 7, WebsiteId = 1, IsPublished = true, DisplayOrder = 0 },
                    new ProjectWebsite { ProjectId = 7, WebsiteId = 2, IsPublished = true, DisplayOrder = 1 });
                await seed.SaveChangesAsync();
            }

            await using (var context = new PortfolioDbContext(options))
            {
                var service = new ProjectService(
                    new UnitOfWork(context),
                    Mock.Of<IValidator<Project>>(),
                    Mock.Of<ICategoryService>());

                var result = await service.UpdateWebsiteAssignmentsAsync(7, new UpdateProjectWebsitesDto
                {
                    Websites = new()
                    {
                        new() { WebsiteId = 1, IsPublished = false, DisplayOrder = 5 },
                        new() { WebsiteId = 3, IsPublished = true, DisplayOrder = 6 }
                    }
                });

                result.Success.Should().BeTrue();
                result.Data!.Select(w => w.WebsiteSlug).Should().BeEquivalentTo("one", "three");
            }

            await using var verify = new PortfolioDbContext(options);
            var stored = await verify.ProjectWebsites.OrderBy(pw => pw.WebsiteId).ToListAsync();
            stored.Select(pw => (pw.WebsiteId, pw.IsPublished, pw.DisplayOrder))
                .Should().Equal((1, false, 5), (3, true, 6));
        }
    }
}
