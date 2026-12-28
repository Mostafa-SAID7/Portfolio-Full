import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ApiWaitService } from '../services/api-wait.service';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../../shared/toast.component';
import { apiErrorInterceptor, normalizeApiError } from './api-error.interceptor';

describe('API error normalization', () => {
  it('retains domain field validation', () => {
    expect(normalizeApiError(new HttpErrorResponse({ status: 400, error: { message: 'Invalid', errors: { TitleAr: ['Required'] } } })))
      .toEqual({ message: 'Invalid', errors: { TitleAr: ['Required'] } });
  });

  it('understands ProblemDetails and rejects non-string validation entries', () => {
    const result = normalizeApiError(new HttpErrorResponse({ status: 400, error: { title: 'Invalid request', detail: 'Please correct the fields.', errors: { CompanyAr: ['Required', 4] } } }));
    expect(result.message).toBe('Please correct the fields.');
    expect(result.errors).toEqual({ CompanyAr: ['Required'] });
  });

  it('supports legacy FluentValidation failures', () => {
    expect(normalizeApiError(new HttpErrorResponse({ status: 400, error: [{ propertyName: 'NameAr', errorMessage: 'Required' }] })))
      .toEqual({ message: 'Required', errors: { NameAr: ['Required'] } });
  });

  it('provides a network hint without rendering arbitrary objects', () => {
    expect(normalizeApiError(new HttpErrorResponse({ status: 0 })).message).toContain('Cannot reach');
    expect(normalizeApiError(new HttpErrorResponse({ status: 500, error: { message: {} } })).message).toContain('Request failed');
  });
});

describe('apiErrorInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(() => {
    auth = jasmine.createSpyObj('AuthService', ['handleAuthFailure']);
    toast = jasmine.createSpyObj('ToastService', ['show']);
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([apiErrorInterceptor])), provideHttpClientTesting(), { provide: AuthService, useValue: auth }, { provide: ToastService, useValue: toast }] });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });
  afterEach(() => controller.verify());

  it('preserves headers and errors for a rate-limited response', () => {
    let received: HttpErrorResponse | undefined;
    http.get('/api/v1/Projects').subscribe({ error: error => received = error });
    controller.expectOne('/api/v1/Projects').flush({ message: 'Wait', errors: { TitleEn: ['Required'] } }, { status: 429, statusText: 'Too Many Requests', headers: { 'Retry-After': '60' } });
    expect(received?.headers.get('Retry-After')).toBe('60');
    expect(received?.error.errors.TitleEn).toEqual(['Required']);
  });

  it('does not treat rejected login credentials as an expired session', () => {
    http.post('/api/v1/auth/login', {}).subscribe({ error: () => undefined });
    controller.expectOne('/api/v1/auth/login').flush({ message: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });
    expect(auth.handleAuthFailure).not.toHaveBeenCalled();
  });

  it('clears an expired authenticated session and surfaces forbidden actions', () => {
    http.get('/api/v1/Projects').subscribe({ error: () => undefined });
    controller.expectOne('/api/v1/Projects').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(auth.handleAuthFailure).toHaveBeenCalledTimes(1);
    http.get('/api/v1/Skills').subscribe({ error: () => undefined });
    controller.expectOne('/api/v1/Skills').flush({ message: 'Not permitted' }, { status: 403, statusText: 'Forbidden' });
    expect(toast.show).toHaveBeenCalledWith('Not permitted', 'error');
  });

  describe('timeouts', () => {
    beforeEach(() => jasmine.clock().install().mockDate(new Date(2026, 0, 1)));
    afterEach(() => jasmine.clock().uninstall());

    it('loads the data once a restarting API answers again', () => {
      let projects: unknown;
      http.get('/api/v1/Projects').subscribe(value => projects = value);
      controller.expectOne('/api/v1/Projects');
      jasmine.clock().tick(30_000);
      jasmine.clock().tick(2_000);
      controller.expectOne('/api/v1/Projects').flush('<html>Bad gateway</html>', { status: 502, statusText: 'Bad Gateway' });
      jasmine.clock().tick(4_000);
      controller.expectOne('/api/v1/Projects').flush([{ id: 1 }]);
      expect(projects).toEqual([{ id: 1 }]);
    });

    it('stops trying in the end, and says that the API was slow', () => {
      let message = '';
      http.get('/api/v1/Projects').subscribe({ error: error => message = error.error.message });
      jasmine.clock().tick(120_000);
      expect(controller.match('/api/v1/Projects').length).toBeGreaterThan(1);
      expect(message).toContain('too long');
    });

    it('does not repeat an error that the API reported itself', () => {
      let failed = false;
      http.get('/api/v1/Analytics/report').subscribe({ error: () => failed = true });
      controller.expectOne('/api/v1/Analytics/report').flush({ message: 'GA4 is unavailable.' }, { status: 503, statusText: 'Service Unavailable' });
      expect(failed).toBeTrue();
    });

    it('never sends a save twice', () => {
      let failed = false;
      http.post('/api/v1/Projects', {}).subscribe({ error: () => failed = true });
      controller.expectOne('/api/v1/Projects').flush('', { status: 502, statusText: 'Bad Gateway' });
      jasmine.clock().tick(60_000);
      expect(failed).toBeTrue();
    });

    it('reports a long wait until the request settles or its page is left', () => {
      const wait = TestBed.inject(ApiWaitService);
      http.get('/api/v1/Projects').subscribe();
      const leaving = http.get('/api/v1/Skills').subscribe();
      const projects = controller.expectOne('/api/v1/Projects');
      controller.expectOne('/api/v1/Skills');
      jasmine.clock().tick(4_000);
      expect(wait.waiting()).toBeFalse();
      jasmine.clock().tick(2_000);
      expect(wait.waiting()).toBeTrue();
      projects.flush([]);
      expect(wait.waiting()).toBeTrue();
      leaving.unsubscribe();
      expect(wait.waiting()).toBeFalse();
    });

    it('gives a file upload more time than a normal request', () => {
      let failed = false;
      http.post('/api/v1/upload/image', null).subscribe({ error: () => failed = true });
      const upload = controller.expectOne('/api/v1/upload/image');
      jasmine.clock().tick(60_000);
      expect(failed).toBeFalse();
      upload.flush({});
    });
  });
});
