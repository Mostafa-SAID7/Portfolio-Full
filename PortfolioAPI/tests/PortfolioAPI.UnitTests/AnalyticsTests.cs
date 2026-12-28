using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Moq;
using PortfolioAPI.Application.Interfaces;
using PortfolioAPI.Controllers;
using PortfolioAPI.Infrastructure.Services;
using Xunit;

namespace PortfolioAPI.UnitTests
{
    public class AnalyticsTests
    {
        private static readonly DateOnly Start = new(2026, 1, 8);
        private static readonly DateOnly End = new(2026, 1, 14);

        [Fact]
        public async Task GetReport_SecondCallForTheSameRange_IsServedFromCache()
        {
            var ga4 = new FakeGa4();
            var service = CreateService(ga4);

            await service.GetReportAsync(Start, End);
            var requestsAfterFirstCall = ga4.Requests;
            await service.GetReportAsync(Start, End);

            ga4.Requests.Should().Be(requestsAfterFirstCall);
        }

        [Fact]
        public async Task GetReport_FillsContactConversionsOfThePreviousPeriod()
        {
            var report = await CreateService(new FakeGa4()).GetReportAsync(Start, End);

            report.Overview!.ContactConversions.Should().Be(9);
            report.Overview.Previous!.ContactConversions.Should().Be(4);
        }

        [Theory]
        [InlineData("2026-01-10", "2026-01-01")]
        [InlineData("2026-01-01", "2999-01-01")]
        [InlineData("2025-01-01", "2026-01-01")]
        public async Task GetReport_WithAnInvalidRange_ReturnsBadRequest(string start, string end)
        {
            var analytics = new Mock<IAnalyticsReportingService>();
            analytics.SetupGet(a => a.IsConfigured).Returns(true);

            var response = await new AnalyticsController(analytics.Object)
                .GetReport(start, end, CancellationToken.None);

            response.Result.Should().BeOfType<BadRequestObjectResult>();
        }

        private static AnalyticsReportingService CreateService(FakeGa4 ga4)
        {
            using var rsa = RSA.Create(2048);
            var options = new Mock<IOptionsMonitor<AnalyticsOptions>>();
            options.SetupGet(o => o.CurrentValue).Returns(new AnalyticsOptions
            {
                PropertyId = "1",
                ServiceAccountEmail = "test@example.com",
                PrivateKey = rsa.ExportPkcs8PrivateKeyPem()
            });
            var factory = new Mock<IHttpClientFactory>();
            factory.Setup(f => f.CreateClient("ga4")).Returns(() => new HttpClient(ga4, disposeHandler: false));
            return new AnalyticsReportingService(
                factory.Object, options.Object, NullLogger<AnalyticsReportingService>.Instance);
        }

        /// <summary>Answers like GA4: rows carry only the dimensions the request asked for.</summary>
        private sealed class FakeGa4 : HttpMessageHandler
        {
            private int _requests;
            public int Requests => _requests;

            protected override async Task<HttpResponseMessage> SendAsync(
                HttpRequestMessage request, CancellationToken cancellationToken)
            {
                Interlocked.Increment(ref _requests);
                if (request.RequestUri!.Host == "oauth2.googleapis.com")
                {
                    return Json("""{"access_token":"t","expires_in":3600}""");
                }

                using var body = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(cancellationToken));
                var dimensions = body.RootElement.GetProperty("dimensions").EnumerateArray()
                    .Select(d => d.GetProperty("name").GetString()).ToList();
                if (!dimensions.SequenceEqual(new[] { "eventName" }))
                {
                    return Json("""{"rows":[]}""");
                }

                var isCurrent = body.RootElement.GetProperty("dateRanges")[0]
                    .GetProperty("startDate").GetString() == "2026-01-08";
                return Json($$"""
                    {"rows":[{"dimensionValues":[{"value":"contact_form_submission"}],
                              "metricValues":[{"value":"{{(isCurrent ? 9 : 4)}}"},{"value":"1"}]}]}
                    """);
            }

            private static HttpResponseMessage Json(string json) => new(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json")
            };
        }
    }
}
