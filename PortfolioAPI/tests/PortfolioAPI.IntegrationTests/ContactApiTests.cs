using System.Net;
using Bogus;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using PortfolioAPI.Application.DTOs;
using PortfolioAPI.Core.Entities;
using Xunit;

namespace PortfolioAPI.IntegrationTests
{
    public class ContactApiTests : TestBase
    {
        private readonly Faker<Contact> _contactFaker;

        public ContactApiTests()
        {
            _contactFaker = new Faker<Contact>()
                .RuleFor(c => c.Name, f => f.Name.FullName())
                .RuleFor(c => c.Email, f => f.Internet.Email())
                .RuleFor(c => c.Subject, f => f.Lorem.Sentence(5))
                .RuleFor(c => c.Message, f => f.Lorem.Paragraphs(2))
                .RuleFor(c => c.IsRead, f => false);
        }

        [Theory]
        [InlineData("api/v1/contact")]
        [InlineData("api/v1/contact/unread")]
        public async Task Inbox_IsClosedToAnonymousVisitors(string uri)
        {
            _client.DefaultRequestHeaders.Authorization = null;

            var response = await GetAsync(uri);

            response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        }

        [Fact]
        public async Task GetAllContacts_ReturnsEmptyList_WhenNoContactsExist()
        {
            // Act
            var response = await GetAsync("api/v1/contact");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            var contacts = await DeserializeResponseAsync<IEnumerable<ContactDto>>(response);
            contacts.Should().BeEmpty();
        }

        [Fact]
        public async Task GetAllContacts_ReturnsAllContacts_WhenContactsExist()
        {
            // Arrange
            var testContacts = _contactFaker.Generate(3);
            await _dbContext.Contacts.AddRangeAsync(testContacts);
            await _dbContext.SaveChangesAsync();

            // Act
            var response = await GetAsync("api/v1/contact");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            var contacts = await DeserializeResponseAsync<IEnumerable<ContactDto>>(response);
            contacts.Should().HaveCount(3);
            contacts.Should().AllSatisfy(c =>
            {
                c.Id.Should().BeGreaterThan(0);
                c.Name.Should().NotBeNullOrEmpty();
                c.Email.Should().NotBeNullOrEmpty();
                c.Message.Should().NotBeNullOrEmpty();
                c.IsRead.Should().BeFalse();
                c.CreatedAt.Should().NotBe(default);
                c.UpdatedAt.Should().NotBe(default);
            });
        }

        [Fact]
        public async Task GetContactById_ReturnsContact_WhenContactExists()
        {
            // Arrange
            var testContact = _contactFaker.Generate();
            await _dbContext.Contacts.AddAsync(testContact);
            await _dbContext.SaveChangesAsync();

            // Act
            var response = await GetAsync($"api/v1/contact/{testContact.Id}");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            var contact = await DeserializeResponseAsync<ContactDto>(response);
            contact.Should().NotBeNull();
            contact!.Id.Should().Be(testContact.Id);
            contact.Name.Should().Be(testContact.Name);
            contact.Email.Should().Be(testContact.Email);
            contact.Message.Should().Be(testContact.Message);
        }

        [Fact]
        public async Task GetContactById_ReturnsNotFound_WhenContactDoesNotExist()
        {
            // Act
            var response = await GetAsync("api/v1/contact/999");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        }

        [Fact]
        public async Task GetUnreadContacts_ReturnsOnlyUnreadContacts()
        {
            // Arrange
            var unreadContact = _contactFaker.Generate();
            unreadContact.IsRead = false;

            var readContact = _contactFaker.Generate();
            readContact.IsRead = true;

            await _dbContext.Contacts.AddRangeAsync(unreadContact, readContact);
            await _dbContext.SaveChangesAsync();

            // Act
            var response = await GetAsync("api/v1/contact/unread");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            var contacts = await DeserializeResponseAsync<IEnumerable<ContactDto>>(response);
            contacts.Should().HaveCount(1);
            contacts.First().Id.Should().Be(unreadContact.Id);
            contacts.First().IsRead.Should().BeFalse();
        }

        [Fact]
        public async Task GetAllContacts_Paginated_ReturnsRequestedPage_WithTotalCountHeader()
        {
            // Arrange — three messages with distinct timestamps; the endpoint
            // must order newest-first in SQL and return only the page (issue #132).
            var oldest = _contactFaker.Generate();
            oldest.CreatedAt = DateTime.UtcNow.AddDays(-2);
            var middle = _contactFaker.Generate();
            middle.CreatedAt = DateTime.UtcNow.AddDays(-1);
            var newest = _contactFaker.Generate();
            newest.CreatedAt = DateTime.UtcNow;

            await _dbContext.Contacts.AddRangeAsync(oldest, middle, newest);
            await _dbContext.SaveChangesAsync();

            // Act
            var response = await GetAsync("api/v1/contact?page=1&pageSize=2");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            response.Headers.Should().ContainKey("X-Total-Count")
                .WhoseValue.First().Should().Be("3");

            var contacts = (await DeserializeResponseAsync<IEnumerable<ContactDto>>(response))!.ToList();
            contacts.Should().HaveCount(2);
            contacts.Select(c => c.Id).Should().ContainInOrder(newest.Id, middle.Id);
        }

        [Fact]
        public async Task GetAllContacts_Paginated_SkipsToSecondPage()
        {
            // Arrange
            var oldest = _contactFaker.Generate();
            oldest.CreatedAt = DateTime.UtcNow.AddDays(-2);
            var middle = _contactFaker.Generate();
            middle.CreatedAt = DateTime.UtcNow.AddDays(-1);
            var newest = _contactFaker.Generate();
            newest.CreatedAt = DateTime.UtcNow;

            await _dbContext.Contacts.AddRangeAsync(oldest, middle, newest);
            await _dbContext.SaveChangesAsync();

            // Act
            var response = await GetAsync("api/v1/contact?page=2&pageSize=2");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            var contacts = (await DeserializeResponseAsync<IEnumerable<ContactDto>>(response))!.ToList();
            contacts.Should().ContainSingle().Which.Id.Should().Be(oldest.Id);
        }

        [Fact]
        public async Task GetAllContacts_Paginated_WithUnreadFilter_CountsOnlyUnread()
        {
            // Arrange — one unread among two rows; X-Total-Count is the
            // filtered count so the dashboard paginator can page it.
            var unread = _contactFaker.Generate();
            unread.IsRead = false;
            var read = _contactFaker.Generate();
            read.IsRead = true;

            await _dbContext.Contacts.AddRangeAsync(unread, read);
            await _dbContext.SaveChangesAsync();

            // Act
            var response = await GetAsync("api/v1/contact?unread=true&page=1&pageSize=25");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            response.Headers.Should().ContainKey("X-Total-Count")
                .WhoseValue.First().Should().Be("1");
            var contacts = await DeserializeResponseAsync<IEnumerable<ContactDto>>(response);
            contacts.Should().ContainSingle().Which.Id.Should().Be(unread.Id);
        }

        [Fact]
        public async Task CreateContact_ReturnsCreatedContact_WhenValidDataProvided()
        {
            // Arrange
            var newContact = _contactFaker.Generate();

            // Act
            var response = await PostAsync("api/v1/contact", newContact);

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.Created);
            var createdContact = await DeserializeResponseAsync<ContactDto>(response);
            createdContact.Should().NotBeNull();
            createdContact!.Name.Should().Be(newContact.Name);
            createdContact.Email.Should().Be(newContact.Email);
            createdContact.Subject.Should().Be(newContact.Subject);
            createdContact.Message.Should().Be(newContact.Message);
            createdContact.IsRead.Should().BeFalse();
            createdContact.Id.Should().BeGreaterThan(0);
            createdContact.CreatedAt.Should().NotBe(default);
            createdContact.UpdatedAt.Should().NotBe(default);

            // Verify in database
            var dbContact = await NewDbContext().Contacts.FindAsync(createdContact.Id);
            dbContact.Should().NotBeNull();
            dbContact!.Name.Should().Be(newContact.Name);
            dbContact.Email.Should().Be(newContact.Email);
        }

        [Fact]
        public async Task CreateContact_SendsEmailNotification_WhenContactIsCreated()
        {
            // Arrange
            var newContact = _contactFaker.Generate();

            // Act
            var response = await PostAsync("api/v1/contact", newContact);

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.Created);

            // Verify email was sent
            _emails.SentEmails.Should().HaveCount(1);
            var sentEmail = _emails.SentEmails.First();
            sentEmail.Subject.Should().Contain("Contact");
            sentEmail.Body.Should().Contain(newContact.Name);
            sentEmail.Body.Should().Contain(newContact.Email);
            sentEmail.Body.Should().Contain(newContact.Message);
        }

        [Fact]
        public async Task CreateContact_ReturnsBadRequest_WhenNameIsEmpty()
        {
            // Arrange
            var invalidContact = _contactFaker.Generate();
            invalidContact.Name = string.Empty;

            // Act
            var response = await PostAsync("api/v1/contact", invalidContact);

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }

        [Fact]
        public async Task CreateContact_ReturnsBadRequest_WhenNameExceedsMaxLength()
        {
            // Arrange
            var invalidContact = _contactFaker.Generate();
            invalidContact.Name = new string('A', 101); // Max length is 100

            // Act
            var response = await PostAsync("api/v1/contact", invalidContact);

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }

        [Fact]
        public async Task CreateContact_ReturnsBadRequest_WhenEmailIsEmpty()
        {
            // Arrange
            var invalidContact = _contactFaker.Generate();
            invalidContact.Email = string.Empty;

            // Act
            var response = await PostAsync("api/v1/contact", invalidContact);

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }

        [Fact]
        public async Task CreateContact_ReturnsBadRequest_WhenEmailIsInvalid()
        {
            // Arrange
            var invalidContact = _contactFaker.Generate();
            invalidContact.Email = "invalid-email";

            // Act
            var response = await PostAsync("api/v1/contact", invalidContact);

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }


        [Fact]
        public async Task CreateContact_ReturnsBadRequest_WhenSubjectExceedsMaxLength()
        {
            // Arrange
            var invalidContact = _contactFaker.Generate();
            invalidContact.Subject = new string('A', 201); // Max length is 200

            // Act
            var response = await PostAsync("api/v1/contact", invalidContact);

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }

        [Fact]
        public async Task CreateContact_ReturnsBadRequest_WhenMessageIsEmpty()
        {
            // Arrange
            var invalidContact = _contactFaker.Generate();
            invalidContact.Message = string.Empty;

            // Act
            var response = await PostAsync("api/v1/contact", invalidContact);

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }

        [Fact]
        public async Task CreateContact_ReturnsBadRequest_WhenMessageExceedsMaxLength()
        {
            // Arrange
            var invalidContact = _contactFaker.Generate();
            invalidContact.Message = new string('A', 1001); // Max length is 1000

            // Act
            var response = await PostAsync("api/v1/contact", invalidContact);

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        }

        [Fact]
        public async Task MarkAsRead_ReturnsNoContent_WhenContactExists()
        {
            // Arrange
            var existingContact = _contactFaker.Generate();
            existingContact.IsRead = false;
            await _dbContext.Contacts.AddAsync(existingContact);
            await _dbContext.SaveChangesAsync();

            // Act
            var response = await PutAsync($"api/v1/contact/{existingContact.Id}/read", new { });

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.NoContent);

            // Verify in database
            var dbContact = await NewDbContext().Contacts.FindAsync(existingContact.Id);
            dbContact.Should().NotBeNull();
            dbContact!.IsRead.Should().BeTrue();
            dbContact.ReadAt.Should().NotBeNull();
        }

        [Fact]
        public async Task MarkAsRead_ReturnsNotFound_WhenContactDoesNotExist()
        {
            // Act
            var response = await PutAsync("api/v1/contact/999/read", new { });

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        }

        [Fact]
        public async Task Reply_ReturnsOk_AndStoresTheDeliveredReply()
        {
            // Arrange — an unread visitor message; the test mail adapter accepts
            // every delivery, so a successful reply must also be stored.
            var existingContact = _contactFaker.Generate();
            existingContact.IsRead = false;
            await _dbContext.Contacts.AddAsync(existingContact);
            await _dbContext.SaveChangesAsync();

            // Act
            var response = await PostAsync($"api/v1/contact/{existingContact.Id}/reply",
                new ReplyToContactDto { Body = "  Happy to help — here is my availability.  " });

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            var reply = await DeserializeResponseAsync<ContactReplyDto>(response);
            reply.Should().NotBeNull();
            reply!.ContactId.Should().Be(existingContact.Id);
            reply.RecipientEmail.Should().Be(existingContact.Email);
            reply.Subject.Should().Be($"Re: {existingContact.Subject.Trim()}");
            reply.Body.Should().Be("Happy to help — here is my availability.");

            // The mail adapter accepted the delivery, so the reply is stored…
            var stored = await NewDbContext().ContactReplies.FindAsync(reply.Id);
            stored.Should().NotBeNull();

            // …and answering clears the unread flag in the same commit.
            var dbContact = await NewDbContext().Contacts.FindAsync(existingContact.Id);
            dbContact!.IsRead.Should().BeTrue();
        }

        [Fact]
        public async Task Reply_ReturnsBadRequest_WhenBodyIsEmpty()
        {
            var existingContact = _contactFaker.Generate();
            await _dbContext.Contacts.AddAsync(existingContact);
            await _dbContext.SaveChangesAsync();

            var response = await PostAsync($"api/v1/contact/{existingContact.Id}/reply",
                new ReplyToContactDto { Body = "   " });

            response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
            (await _dbContext.ContactReplies.AnyAsync(r => r.ContactId == existingContact.Id)).Should().BeFalse();
        }

        [Fact]
        public async Task Reply_ReturnsNotFound_WhenContactDoesNotExist()
        {
            var response = await PostAsync("api/v1/contact/999/reply", new ReplyToContactDto { Body = "Hello" });

            response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        }

        [Fact]
        public async Task GetReplies_ReturnsOnlyThatThreadsReplies_NewestFirst()
        {
            var contact = _contactFaker.Generate();
            var otherContact = _contactFaker.Generate();
            await _dbContext.Contacts.AddRangeAsync(contact, otherContact);
            await _dbContext.SaveChangesAsync();

            await _dbContext.ContactReplies.AddRangeAsync(
                new ContactReply
                {
                    ContactId = contact.Id,
                    RecipientEmail = contact.Email,
                    Subject = "Re: first",
                    Body = "older reply",
                    SentAt = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc)
                },
                new ContactReply
                {
                    ContactId = contact.Id,
                    RecipientEmail = contact.Email,
                    Subject = "Re: first",
                    Body = "newest reply",
                    SentAt = new DateTime(2026, 2, 1, 0, 0, 0, DateTimeKind.Utc)
                },
                new ContactReply
                {
                    ContactId = otherContact.Id,
                    RecipientEmail = otherContact.Email,
                    Subject = "Re: other",
                    Body = "unrelated",
                    SentAt = new DateTime(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc)
                });
            await _dbContext.SaveChangesAsync();

            var response = await GetAsync($"api/v1/contact/{contact.Id}/replies");

            response.StatusCode.Should().Be(HttpStatusCode.OK);
            var replies = await DeserializeResponseAsync<IEnumerable<ContactReplyDto>>(response);
            replies.Should().HaveCount(2);
            replies!.First().Body.Should().Be("newest reply");
            replies.Should().OnlyContain(r => r.ContactId == contact.Id);
        }

        [Fact]
        public async Task DeleteContact_ReturnsNoContent_WhenContactExists()
        {
            // Arrange
            var existingContact = _contactFaker.Generate();
            await _dbContext.Contacts.AddAsync(existingContact);
            await _dbContext.SaveChangesAsync();

            // Act
            var response = await DeleteAsync($"api/v1/contact/{existingContact.Id}");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.NoContent);

            // Verify in database
            var dbContact = await NewDbContext().Contacts.FindAsync(existingContact.Id);
            dbContact.Should().BeNull();
        }

        [Fact]
        public async Task DeleteContact_ReturnsNotFound_WhenContactDoesNotExist()
        {
            // Act
            var response = await DeleteAsync("api/v1/contact/999");

            // Assert
            response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        }

        [Fact]
        public async Task EndToEndContactWorkflow_IncludingEmailNotification()
        {
            // Arrange

            // Create a contact
            var newContact = _contactFaker.Generate();
            var createResponse = await PostAsync("api/v1/contact", newContact);
            createResponse.StatusCode.Should().Be(HttpStatusCode.Created);
            var createdContact = await DeserializeResponseAsync<ContactDto>(createResponse);

            // Verify email was sent
            _emails.SentEmails.Should().HaveCount(1);

            // Get the contact
            var getResponse = await GetAsync($"api/v1/contact/{createdContact!.Id}");
            getResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            var retrievedContact = await DeserializeResponseAsync<ContactDto>(getResponse);
            retrievedContact.Should().BeEquivalentTo(createdContact);

            // Mark as read
            var markReadResponse = await PutAsync($"api/v1/contact/{createdContact.Id}/read", new { });
            markReadResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);

            // Verify marked as read
            var verifyReadResponse = await GetAsync($"api/v1/contact/{createdContact.Id}");
            verifyReadResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            var verifiedContact = await DeserializeResponseAsync<ContactDto>(verifyReadResponse);
            verifiedContact!.IsRead.Should().BeTrue();
            verifiedContact.ReadAt.Should().NotBeNull();

            // Delete the contact
            var deleteResponse = await DeleteAsync($"api/v1/contact/{createdContact.Id}");
            deleteResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);

            // Verify deletion
            var finalResponse = await GetAsync($"api/v1/contact/{createdContact.Id}");
            finalResponse.StatusCode.Should().Be(HttpStatusCode.NotFound);
        }

        [Fact]
        public async Task ContactFormSubmission_HandlesHighVolumeCorrectly()
        {
            // Arrange
            var contacts = _contactFaker.Generate(10);

            // Act - Submit multiple contacts
            foreach (var contact in contacts)
            {
                var response = await PostAsync("api/v1/contact", contact);
                response.StatusCode.Should().Be(HttpStatusCode.Created);
            }

            // Assert - Verify all contacts were created and emails sent
            var getAllResponse = await GetAsync("api/v1/contact");
            getAllResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            var allContacts = await DeserializeResponseAsync<IEnumerable<ContactDto>>(getAllResponse);
            allContacts.Should().HaveCount(10);

            // Verify emails were sent for each contact
            _emails.SentEmails.Should().HaveCount(10);
            _emails.SentEmails.Should().AllSatisfy(email =>
            {
                email.Subject.Should().Contain("Contact");
            });
        }

        [Fact]
        public async Task ContactReadStatus_UpdatesCorrectly()
        {
            // Arrange - Create multiple contacts
            var contacts = _contactFaker.Generate(5);
            foreach (var contact in contacts)
            {
                await _dbContext.Contacts.AddAsync(contact);
            }
            await _dbContext.SaveChangesAsync();

            // Act - Mark first 3 as read
            for (int i = 0; i < 3; i++)
            {
                var response = await PutAsync($"api/v1/contact/{contacts[i].Id}/read", new { });
                response.StatusCode.Should().Be(HttpStatusCode.NoContent);
            }

            // Assert - Verify unread count
            var unreadResponse = await GetAsync("api/v1/contact/unread");
            unreadResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            var unreadContacts = await DeserializeResponseAsync<IEnumerable<ContactDto>>(unreadResponse);
            unreadContacts.Should().HaveCount(2);

            // Assert - Verify all contacts status
            var allResponse = await GetAsync("api/v1/contact");
            allResponse.StatusCode.Should().Be(HttpStatusCode.OK);
            var allContacts = await DeserializeResponseAsync<IEnumerable<ContactDto>>(allResponse);
            allContacts.Should().HaveCount(5);

            var readContacts = allContacts!.Where(c => c.IsRead).ToList();
            var unreadContactsList = allContacts.Where(c => !c.IsRead).ToList();

            readContacts.Should().HaveCount(3);
            unreadContactsList.Should().HaveCount(2);

            readContacts.Should().AllSatisfy(c => c.ReadAt.Should().NotBeNull());
            unreadContactsList.Should().AllSatisfy(c => c.ReadAt.Should().BeNull());
        }
    }
}