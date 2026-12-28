using System.Net;
using FluentAssertions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using PortfolioAPI.Configuration;
using Xunit;

namespace PortfolioAPI.UnitTests
{
    /// <summary>
    /// Runs the real rate-limiting and output-cache registrations in a small
    /// in-process host, so the policies are tested over HTTP and not by reading
    /// their options back.
    /// </summary>
    public class HttpPolicyTests
    {
        [Fact]
        public async Task ContactLimit_WhenOneClientIsOverTheLimit_DoesNotBlockAnotherClient()
        {
            await using var app = await StartLimitedAsync(RateLimitingConfiguration.PublicSubmitPolicy);
            using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

            for (var i = 0; i < 10; i++)
            {
                (await SendFromAsync(client, "203.0.113.1")).Should().Be(HttpStatusCode.OK);
            }

            (await SendFromAsync(client, "203.0.113.1")).Should().Be(HttpStatusCode.TooManyRequests);
            (await SendFromAsync(client, "203.0.113.2")).Should().Be(HttpStatusCode.OK);
        }

        // X-Forwarded-For can be forged by calling the API host directly.
        [Theory]
        [InlineData(RateLimitingConfiguration.LoginPolicy, 5)]
        [InlineData(RateLimitingConfiguration.PublicSubmitPolicy, RateLimitingConfiguration.PublicSubmitCeiling)]
        public async Task RateLimit_WhenEveryRequestClaimsAnotherIp_StillApplies(string policy, int permits)
        {
            await using var app = await StartLimitedAsync(policy);
            using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

            for (var i = 0; i < permits; i++)
            {
                (await SendFromAsync(client, $"203.0.113.{i}")).Should().Be(HttpStatusCode.OK);
            }

            (await SendFromAsync(client, "198.51.100.1")).Should().Be(HttpStatusCode.TooManyRequests);
        }

        [Theory]
        [InlineData("category")]
        [InlineData("search")]
        [InlineData("featured")]
        public async Task PublicContentCache_KeepsOneEntryPerFilterValue(string parameter)
        {
            await using var app = await StartAsync(
                builder => builder.Services.AddPublicContentCaching(),
                app =>
                {
                    app.UseOutputCache();
                    app.MapGet("/projects", (HttpRequest request) => request.QueryString.Value)
                        .CacheOutput(ApiDefaultsConfiguration.PublicCachePolicy);
                });
            using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

            var first = await client.GetStringAsync($"/projects?{parameter}=one");
            var second = await client.GetStringAsync($"/projects?{parameter}=two");

            first.Should().Contain("one");
            second.Should().Contain("two");
        }

        [Fact]
        public async Task PublicContentCache_IgnoresUnknownQueryParameters()
        {
            var calls = 0;
            await using var app = await StartAsync(
                builder => builder.Services.AddPublicContentCaching(),
                app =>
                {
                    app.UseOutputCache();
                    app.MapGet("/projects", () => ++calls)
                        .CacheOutput(ApiDefaultsConfiguration.PublicCachePolicy);
                });
            using var client = new HttpClient { BaseAddress = new Uri(app.Urls.Single()) };

            await client.GetStringAsync("/projects?utm_source=a");
            await client.GetStringAsync("/projects?utm_source=b");

            calls.Should().Be(1);
        }

        private static Task<WebApplication> StartLimitedAsync(string policy) =>
            StartAsync(
                builder => builder.Services.AddForwardedClientIp().AddPublicRateLimiting(),
                app =>
                {
                    app.UseForwardedHeaders();
                    app.UseRateLimiter();
                    app.MapGet("/limited", () => "ok").RequireRateLimiting(policy);
                });

        private static async Task<HttpStatusCode> SendFromAsync(HttpClient client, string ip)
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, "/limited");
            request.Headers.Add("X-Forwarded-For", ip);
            using var response = await client.SendAsync(request);
            return response.StatusCode;
        }

        private static async Task<WebApplication> StartAsync(
            Action<WebApplicationBuilder> configureServices,
            Action<WebApplication> configurePipeline)
        {
            var builder = WebApplication.CreateSlimBuilder();
            builder.Logging.ClearProviders();
            builder.WebHost.UseUrls("http://127.0.0.1:0");
            configureServices(builder);

            var app = builder.Build();
            configurePipeline(app);
            await app.StartAsync();
            return app;
        }
    }
}
