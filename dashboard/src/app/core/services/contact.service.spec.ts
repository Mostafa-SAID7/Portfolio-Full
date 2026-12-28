import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_URL } from '../api.config';
import { ContactMessage, ContactReply } from '../models/contact.model';
import { ContactService } from './contact.service';

const message: ContactMessage = {
  id: 3, name: 'Jane', email: 'jane@example.com', subject: 'Project quote',
  message: 'Can you help?', isRead: false, readAt: null, ipAddress: null, userAgent: null,
  createdAt: '2026-01-01T10:00:00Z', updatedAt: null
};
const reply: ContactReply = {
  id: 9, contactId: 3, recipientEmail: 'jane@example.com', subject: 'Re: Project quote',
  body: 'Happy to help.', sentAt: '2026-02-02T08:00:00Z'
};

describe('ContactService reply endpoints', () => {
  let service: ContactService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(ContactService);
    controller = TestBed.inject(HttpTestingController);
    // The inbox is server-paged now (issue #132) — the default page request.
    service.loadMessages({ force: true }).subscribe();
    controller
      .expectOne(`${API_URL}/Contact?page=1&pageSize=25&unread=false`)
      .flush([message], { headers: { 'X-Total-Count': '42' } });
  });

  afterEach(() => controller.verify());

  it('keeps the loaded page and the API total count', () => {
    expect(service.messages()).toEqual([message]);
    expect(service.totalCount()).toBe(42);
  });

  it('requests exactly one page with the active filter', () => {
    service.loadMessages({ force: true, page: 2, pageSize: 8, unread: true }).subscribe();

    const request = controller.expectOne(
      `${API_URL}/Contact?page=2&pageSize=8&unread=true`
    );
    expect(request.request.method).toBe('GET');
    request.flush([], { headers: { 'X-Total-Count': '3' } });

    expect(service.totalCount()).toBe(3);
    expect(service.messages()).toEqual([]);
  });

  it('loads the page that was asked for last, even while another page is in flight', () => {
    service.loadMessages({ page: 2 }).subscribe();
    const slow = controller.expectOne(`${API_URL}/Contact?page=2&pageSize=25&unread=false`);
    service.loadMessages({ page: 3 }).subscribe();
    const latest = controller.expectOne(`${API_URL}/Contact?page=3&pageSize=25&unread=false`);

    latest.flush([{ ...message, id: 30 }], { headers: { 'X-Total-Count': '60' } });
    if (!slow.cancelled) {
      slow.flush([{ ...message, id: 20 }], { headers: { 'X-Total-Count': '60' } });
    }

    expect(service.messages().map(item => item.id)).toEqual([30]);
    expect(service.loading()).toBeFalse();
  });

  it('shares one request between concurrent callers of the same page', () => {
    service.loadMessages({ page: 2 }).subscribe();
    service.loadMessages({ page: 2 }).subscribe();

    controller.expectOne(`${API_URL}/Contact?page=2&pageSize=25&unread=false`).flush([]);
    expect(service.messages()).toEqual([]);
  });

  it('keeps a page served from memory when an abandoned request answers later', () => {
    service.loadMessages({ page: 2 }).subscribe();
    const abandoned = controller.expectOne(`${API_URL}/Contact?page=2&pageSize=25&unread=false`);
    service.loadMessages({ page: 1 }).subscribe();

    abandoned.flush([{ ...message, id: 20 }]);

    expect(service.messages()).toEqual([message]);
    expect(service.loading()).toBeFalse();
  });

  it('falls back to the page length when the total header is missing', () => {
    service.loadMessages({ force: true }).subscribe();
    controller.expectOne(`${API_URL}/Contact?page=1&pageSize=25&unread=false`).flush([message]);

    expect(service.totalCount()).toBe(1);
  });

  it('reads one thread’s history from the replies endpoint', async () => {
    const promise = firstValueFrom(service.getReplies(3));

    controller.expectOne(`${API_URL}/Contact/3/replies`).flush([reply]);

    expect(await promise).toEqual([reply]);
  });

  it('posts the draft and marks the message read with the delivery timestamp', async () => {
    const promise = firstValueFrom(service.replyToMessage(3, 'Happy to help.'));
    const request = controller.expectOne(`${API_URL}/Contact/3/reply`);

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ body: 'Happy to help.' });
    request.flush(reply);

    expect(await promise).toEqual(reply);
    expect(service.messages()[0].isRead).toBeTrue();
    expect(service.messages()[0].readAt).toBe('2026-02-02T08:00:00Z');
  });

  it('leaves the inbox unchanged when the reply was not delivered', async () => {
    const promise = firstValueFrom(service.replyToMessage(3, 'Happy to help.'));

    controller.expectOne(`${API_URL}/Contact/3/reply`)
      .flush({ message: 'The reply could not be sent.' }, { status: 503, statusText: 'Unavailable' });

    await expectAsync(promise).toBeRejected();
    expect(service.messages()[0].isRead).toBeFalse();
    expect(service.messages()[0].readAt).toBeNull();
  });

  it('refreshes the unread badge from the dedicated unread endpoint', async () => {
    const promise = firstValueFrom(service.loadUnreadCount());

    controller.expectOne(`${API_URL}/Contact/unread`).flush([message, { ...message, id: 4 }]);

    expect(await promise).toBe(2);
    expect(service.unreadCount()).toBe(2);
  });

  it('does not decrement the badge below zero when marking the page read', () => {
    // The page already holds the message as unread — marking it read
    // decrements the local badge counter exactly once.
    service.loadUnreadCount().subscribe();
    controller.expectOne(`${API_URL}/Contact/unread`).flush([message]);
    expect(service.unreadCount()).toBe(1);

    service.markAsRead(3).subscribe();
    controller.expectOne(`${API_URL}/Contact/3/read`).flush({});

    expect(service.unreadCount()).toBe(0);
    expect(service.messages()[0].isRead).toBeTrue();
  });
});
