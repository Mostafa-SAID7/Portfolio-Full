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
using PortfolioAPI.Core.Exceptions;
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

        [Fact]
        public async Task GetReport_TrendHasEveryDayInOrder()
        {
            var report = await CreateService(new FakeGa4()).GetReportAsync(Start, End);

            report.Trend.Select(p => p.Date).Should().Equal(
                "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11", "2026-01-12", "2026-01-13", "2026-01-14");
            report.Trend.Select(p => p.PageViews).Should().Equal(0, 5, 0, 0, 30, 0, 0);
        }

        [Fact]
        public async Task GetReport_EngagementTimeIsPerActiveUser()
        {
            var report = await CreateService(new FakeGa4()).GetReportAsync(Start, End);

            report.Overview.AverageEngagementSeconds.Should().Be(30);
        }

        [Theory]
        [InlineData("42", "42")]
        [InlineData("", null)]
        public async Task GetReport_CoversOnlyTheChosenStream(string streamId, string? expected)
        {
            var ga4 = new FakeGa4();
            await CreateService(ga4, streamId: streamId).GetReportAsync(Start, End);

            ga4.Streams.Should().HaveCount(9).And.OnlyContain(stream => stream == expected);
        }

        [Fact]
        public async Task GetReport_TwoReportsNeverRunAtTheSameTime()
        {
            var ga4 = new FakeGa4();
            var service = CreateService(ga4);

            await Task.WhenAll(service.GetReportAsync(Start, End), service.GetReportAsync(Start, End));

            // One sign-in and nine reports.
            ga4.Requests.Should().Be(10);
        }

        [Theory]
        [InlineData("not a key")]
        [InlineData("-----BEGIN PRIVATE KEY-----\\nbm90IGEga2V5\\n-----END PRIVATE KEY-----")]
        public async Task GetReport_WithAnUnreadableKey_SaysSoWithoutTheKey(string key)
        {
            var act = () => CreateService(new FakeGa4(), key).GetReportAsync(Start, End);

            var error = (await act.Should().ThrowAsync<AnalyticsUnavailableException>()).Which;
            error.Message.Should().Contain("private key cannot be read").And.NotContain(key);
            error.InnerException.Should().BeNull();
        }

        [Fact]
        public async Task GetReport_WhenGoogleCannotBeReached_IsUnavailableNotACrash()
        {
            var service = CreateService(new FakeGa4 { Failure = new HttpRequestException("no route") });

            await service.Invoking(s => s.GetReportAsync(Start, End)).Should().ThrowAsync<AnalyticsUnavailableException>();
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

        private static AnalyticsReportingService CreateService(FakeGa4 ga4, string? privateKey = null, string streamId = "")
        {
            using var rsa = RSA.Create(2048);
            var options = new Mock<IOptionsMonitor<AnalyticsOptions>>();
            options.SetupGet(o => o.CurrentValue).Returns(new AnalyticsOptions
            {
                PropertyId = "1",
                StreamId = streamId,
                ServiceAccountEmail = "test@example.com",
                PrivateKey = privateKey ?? rsa.ExportPkcs8PrivateKeyPem()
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
            public Exception? Failure { get; init; }
            public System.Collections.Concurrent.ConcurrentBag<string?> Streams { get; } = new();

            protected override async Task<HttpResponseMessage> SendAsync(
                HttpRequestMessage request, CancellationToken cancellationToken)
            {
                Interlocked.Increment(ref _requests);
                if (Failure is not null) throw Failure;
                if (request.RequestUri!.Host == "oauth2.googleapis.com")
                {
                    return Json("""{"access_token":"t","expires_in":3600}""");
                }

                using var body = JsonDocument.Parse(await request.Content!.ReadAsStringAsync(cancellationToken));
                Streams.Add(body.RootElement.TryGetProperty("dimensionFilter", out var filter)
                    ? filter.GetProperty("filter").GetProperty("stringFilter").GetProperty("value").GetString()
                    : null);
                var dimensions = body.RootElement.GetProperty("dimensions").EnumerateArray()
                    .Select(d => d.GetProperty("name").GetString()).ToList();
                if (dimensions.Count == 0)
                {
                    return Json("""{"rows":[{"metricValues":[{"value":"4"},{"value":"1"},{"value":"4"},{"value":"6"},{"value":"35"},{"value":"3"},{"value":"120"}]}]}""");
                }
                if (dimensions.SequenceEqual(new[] { "date" }))
                {
                    // Busiest day first and quiet days left out, as GA4 may answer.
                    return Json("""
                        {"rows":[{"dimensionValues":[{"value":"20260112"}],"metricValues":[{"value":"3"},{"value":"5"},{"value":"30"}]},
                                 {"dimensionValues":[{"value":"20260109"}],"metricValues":[{"value":"1"},{"value":"1"},{"value":"5"}]}]}
                        """);
                }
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
