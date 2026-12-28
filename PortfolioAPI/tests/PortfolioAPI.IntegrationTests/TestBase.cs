using System.Net.Http.Headers;
using Testcontainers.MsSql;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using PortfolioAPI.Auth;
using PortfolioAPI.Core.Entities;
using PortfolioAPI.Core.Interfaces;
using PortfolioAPI.Application.Interfaces;
using PortfolioAPI.Infrastructure.Data;
using PortfolioAPI.Infrastructure.Repositories;
using PortfolioAPI.Infrastructure.Services;
using Xunit;

namespace PortfolioAPI.IntegrationTests
{
    /// <summary>
    /// One SQL Server container for the whole run. Starting one takes far longer
    /// than any test, so tests share it and each gets a database of its own. That
    /// also lets the test classes run in parallel. Testcontainers removes it
    /// when the run ends.
    /// </summary>
    public static class SqlServer
    {
        private static readonly Lazy<Task<string>> Server = new(async () =>
        {
            var container = new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest").Build();
            await container.StartAsync();
            return container.GetConnectionString();
        });

        public static async Task<string> NewDatabaseAsync() =>
            new SqlConnectionStringBuilder(await Server.Value)
            {
                InitialCatalog = $"test_{Guid.NewGuid():N}"
            }.ConnectionString;
    }

    public class TestBase : IAsyncLifetime
    {
        protected WebApplicationFactory<Program> _factory = null!;
        protected HttpClient _client = null!;
        protected IServiceScope _scope = null!;
        protected PortfolioDbContext _dbContext = null!;
        protected readonly TestEmailService _emails = new();

        public async Task InitializeAsync()
        {
            var connectionString = await SqlServer.NewDatabaseAsync();

            // Configure web application factory with test container
            _factory = new WebApplicationFactory<Program>()
                .WithWebHostBuilder(builder =>
                {
                    builder.ConfigureTestServices(services =>
                    {
                        // Remove the existing DbContext registration
                        var descriptor = services.SingleOrDefault(
                            d => d.ServiceType == typeof(DbContextOptions<PortfolioDbContext>));
                        if (descriptor != null)
                        {
                            services.Remove(descriptor);
                        }

                        // Add test database context
                        services.AddDbContext<PortfolioDbContext>(options =>
                        {
                            options.UseSqlServer(connectionString);
                        });

                        // Replace services with test implementations if needed
                        services.Replace(ServiceDescriptor.Singleton<IEmailService>(_emails));
                        services.Replace(ServiceDescriptor.Scoped<IFileStorageService, TestFileStorageService>());
                    });

                    builder.UseConfiguration(new ConfigurationBuilder()
                        .AddInMemoryCollection(new Dictionary<string, string?>
                        {
                            ["ConnectionStrings:DefaultConnection"] = connectionString,
                            ["EmailSettings:SmtpServer"] = "localhost",
                            ["EmailSettings:SmtpPort"] = "1025",
                            ["EmailSettings:Username"] = "test@example.com",
                            ["EmailSettings:Password"] = "password",
                            ["EmailSettings:FromEmail"] = "test@example.com",
                            ["EmailSettings:FromName"] = "Test Portfolio API",
                            ["FileStorage:BasePath"] = Path.Combine(Path.GetTempPath(), "portfolio-tests", Guid.NewGuid().ToString()),
                            ["FileStorage:MaxFileSize"] = "10485760",
                            ["FileStorage:AllowedExtensions:0"] = ".jpg",
                            ["FileStorage:AllowedExtensions:1"] = ".png",
                            ["FileStorage:AllowedExtensions:2"] = ".pdf"
                        })
                        .Build());
                });

            // Admin endpoints need a token, so requests are signed in by default.
            _client = await StartAsync();
            _client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Bearer",
                _factory.Services.GetRequiredService<ITokenService>().IssueToken("admin", "admin@example.com").Token);
            _scope = _factory.Services.CreateScope();
            _dbContext = _scope.ServiceProvider.GetRequiredService<PortfolioDbContext>();

            // Startup has created and migrated the database.
            await ClearSeedDataAsync();
        }

        // The database goes away with the container, so dropping it is wasted time.
        public Task DisposeAsync()
        {
            _scope.Dispose();
            _factory.Dispose();
            return Task.CompletedTask;
        }

        /// <summary>A context with nothing tracked, to read what is really in the database.</summary>
        protected PortfolioDbContext NewDbContext() =>
            _factory.Services.CreateScope().ServiceProvider.GetRequiredService<PortfolioDbContext>();

        // Program.cs sets the static bootstrap logger, which each host freezes as
        // it starts, so two hosts must not start at the same time.
        private static readonly SemaphoreSlim Startup = new(1, 1);

        private async Task<HttpClient> StartAsync()
        {
            await Startup.WaitAsync();
            try
            {
                return _factory.CreateClient();
            }
            finally
            {
                Startup.Release();
            }
        }

        /// <summary>Tests start with nothing in these tables; startup fills them with demo data.</summary>
        protected virtual async Task ClearSeedDataAsync()
        {
            await _dbContext.Projects.ExecuteDeleteAsync();
            await _dbContext.Skills.ExecuteDeleteAsync();
            await _dbContext.Contacts.ExecuteDeleteAsync();
        }

        protected async Task<HttpResponseMessage> GetAsync(string uri, string? token = null)
        {
            var request = new HttpRequestMessage(HttpMethod.Get, uri);
            if (!string.IsNullOrEmpty(token))
            {
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            }
            return await _client.SendAsync(request);
        }

        protected async Task<HttpResponseMessage> PostAsync<T>(string uri, T content, string? token = null)
        {
            var request = new HttpRequestMessage(HttpMethod.Post, uri)
            {
                Content = new StringContent(
                    System.Text.Json.JsonSerializer.Serialize(content),
                    System.Text.Encoding.UTF8,
                    "application/json")
            };
            if (!string.IsNullOrEmpty(token))
            {
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            }
            return await _client.SendAsync(request);
        }

        protected async Task<HttpResponseMessage> PutAsync<T>(string uri, T content, string? token = null)
        {
            var request = new HttpRequestMessage(HttpMethod.Put, uri)
            {
                Content = new StringContent(
                    System.Text.Json.JsonSerializer.Serialize(content),
                    System.Text.Encoding.UTF8,
                    "application/json")
            };
            if (!string.IsNullOrEmpty(token))
            {
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            }
            return await _client.SendAsync(request);
        }

        protected async Task<HttpResponseMessage> DeleteAsync(string uri, string? token = null)
        {
            var request = new HttpRequestMessage(HttpMethod.Delete, uri);
            if (!string.IsNullOrEmpty(token))
            {
                request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            }
            return await _client.SendAsync(request);
        }

        protected async Task<T?> DeserializeResponseAsync<T>(HttpResponseMessage response)
        {
            var content = await response.Content.ReadAsStringAsync();
            return System.Text.Json.JsonSerializer.Deserialize<T>(content, new System.Text.Json.JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });
        }
    }

    // Test implementations of external services
    public class TestEmailService : IEmailService
    {
        public List<EmailMessage> SentEmails { get; } = new();

        public Task SendEmailAsync(string to, string subject, string body, bool isHtml = false)
        {
            SentEmails.Add(new EmailMessage
            {
                To = to,
                Subject = subject,
                Body = body,
                IsHtml = isHtml,
                SentAt = DateTime.UtcNow
            });
            return Task.CompletedTask;
        }

        public Task SendContactFormEmailAsync(string fromName, string fromEmail, string subject, string message)
        {
            return SendEmailAsync("admin@test.com", $"Contact: {subject}", $"From: {fromName} ({fromEmail})\n\n{message}");
        }

        public Task SendWelcomeEmailAsync(string toEmail, string userName)
        {
            return SendEmailAsync(toEmail, "Welcome!", $"Welcome {userName}!");
        }

        public Task SendContactReplyAsync(string toEmail, string subject, string body)
        {
            return SendEmailAsync(toEmail, subject, body);
        }

        public Task SendNotificationEmailAsync(string toEmail, string title, string content)
        {
            return SendEmailAsync(toEmail, title, content);
        }
    }

    public class EmailMessage
    {
        public string To { get; set; } = string.Empty;
        public string Subject { get; set; } = string.Empty;
        public string Body { get; set; } = string.Empty;
        public bool IsHtml { get; set; }
        public DateTime SentAt { get; set; }
    }

    public class TestFileStorageService : IFileStorageService
    {
        private readonly Dictionary<string, (Stream Stream, string ContentType)> _storedFiles = new();
        private readonly string _testDirectory;

        public TestFileStorageService()
        {
            _testDirectory = Path.Combine(Path.GetTempPath(), "portfolio-test-files", Guid.NewGuid().ToString());
            Directory.CreateDirectory(_testDirectory);
        }

        public string Provider => MediaProvider.Local;

        public Task<StoredImage> UploadImageAsync(ImageUploadRequest request, CancellationToken cancellationToken = default)
        {
            var fileName = $"test-{Guid.NewGuid():N}.webp";
            var filePath = Path.Combine(_testDirectory, fileName);

            using (var fileStreamToWrite = File.Create(filePath))
            {
                request.Content.CopyTo(fileStreamToWrite);
            }

            var url = $"/api/files/{fileName}";
            _storedFiles[fileName] = (File.OpenRead(filePath), "image/webp");

            return Task.FromResult(new StoredImage(
                MediaProvider.Local,
                null,
                url,
                url,
                url,
                fileName,
                new FileInfo(filePath).Length,
                1280,
                640));
        }

        public async Task<StoredImage> ReplaceImageAsync(
            ImageUploadRequest request,
            MediaReference previous,
            CancellationToken cancellationToken = default)
        {
            var stored = await UploadImageAsync(request, cancellationToken);

            if (!previous.IsEmpty && !string.IsNullOrWhiteSpace(previous.Url))
            {
                await DeleteImageAsync(previous, cancellationToken);
            }

            return stored;
        }

        public Task<bool> DeleteImageAsync(MediaReference reference, CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(reference.Url))
            {
                return Task.FromResult(false);
            }

            var fileId = Path.GetFileName(reference.Url);
            if (_storedFiles.Remove(fileId))
            {
                return Task.FromResult(true);
            }

            return Task.FromResult(false);
        }

        public string GetImageUrl(MediaReference reference) => reference.Url ?? string.Empty;

        public Task<string> SaveFileAsync(Stream fileStream, string fileName, string contentType)
        {
            var fileId = Guid.NewGuid().ToString();
            var filePath = Path.Combine(_testDirectory, fileId);

            using (var fileStreamToWrite = File.Create(filePath))
            {
                fileStream.CopyTo(fileStreamToWrite);
            }

            _storedFiles[fileId] = (File.OpenRead(filePath), contentType);
            return Task.FromResult($"/test-files/{fileId}");
        }

        public Task<Stream> GetFileAsync(string fileUrl)
        {
            var fileId = Path.GetFileName(fileUrl);
            if (_storedFiles.TryGetValue(fileId, out var fileData))
            {
                return Task.FromResult(fileData.Stream);
            }
            throw new FileNotFoundException();
        }

        public Task DeleteFileAsync(string fileUrl)
        {
            var fileId = Path.GetFileName(fileUrl);
            _storedFiles.Remove(fileId);
            return Task.CompletedTask;
        }

        public Task<bool> FileExistsAsync(string fileUrl)
        {
            var fileId = Path.GetFileName(fileUrl);
            return Task.FromResult(_storedFiles.ContainsKey(fileId));
        }

        public Task<long> GetFileSizeAsync(string fileUrl)
        {
            var fileId = Path.GetFileName(fileUrl);
            if (_storedFiles.TryGetValue(fileId, out var fileData))
            {
                return Task.FromResult(fileData.Stream.Length);
            }
            throw new FileNotFoundException();
        }

        public Task<string> SaveImageAsync(Stream imageStream, string fileName, string? projectTitle = null)
        {
            return SaveFileAsync(imageStream, fileName, "image/jpeg");
        }

        public Task<(string Url640, string Url1280)> SaveOptimizedResponsiveImageAsync(Stream imageStream, string? projectSlug = null, string? oldImageUrl = null)
        {
            var slug = string.IsNullOrWhiteSpace(projectSlug) ? "project" : projectSlug;
            var url640 = SaveFileAsync(imageStream, $"{slug}-640.webp", "image/webp").Result;
            var url1280 = SaveFileAsync(imageStream, $"{slug}-1280.webp", "image/webp").Result;
            return Task.FromResult((url640, url1280));
        }

        public Task<string> SaveDocumentAsync(Stream documentStream, string fileName)
        {
            return SaveFileAsync(documentStream, fileName, "application/pdf");
        }
    }
}
