import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from './auth.service';

@Component({ template: '' })
class PageComponent {}

describe('AuthService session flow', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(['auth/login', 'dashboard', 'content'].map(path => ({ path, component: PageComponent })))
      ]
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });
  afterEach(() => localStorage.clear());

  async function signIn(returnUrl?: string): Promise<void> {
    auth.signIn('admin', 'secret', returnUrl).subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne(request => request.url.endsWith('/auth/login'))
      .flush({ token: 'token', expiresAt: new Date(Date.now() + 3_600_000).toISOString(), user: { name: 'Admin', email: '' } });
    await new Promise(resolve => setTimeout(resolve));
  }

  it('returns to the page that asked for sign-in', async () => {
    await signIn('/content');
    expect(router.url).toBe('/content');
  });

  it('stays pending until the page is open', async () => {
    let done = false;
    auth.signIn('admin', 'secret').subscribe({ complete: () => (done = router.url === '/dashboard') });
    TestBed.inject(HttpTestingController)
      .expectOne(request => request.url.endsWith('/auth/login'))
      .flush({ token: 'token', expiresAt: '', user: { name: 'Admin', email: '' } });
    await new Promise(resolve => setTimeout(resolve));
    expect(done).toBeTrue();
  });

  it('explains when the sign-in worked but the page did not load', async () => {
    let message = '';
    spyOn(router, 'navigateByUrl').and.rejectWith(new Error('Failed to fetch dynamically imported module'));
    auth.signIn('admin', 'secret').subscribe({ error: err => (message = err.error.message) });
    TestBed.inject(HttpTestingController)
      .expectOne(request => request.url.endsWith('/auth/login'))
      .flush({ token: 'token', expiresAt: '', user: { name: 'Admin', email: '' } });
    await new Promise(resolve => setTimeout(resolve));
    expect(message).toContain('signed in');
  });

  it('remembers the open page when the session expires', async () => {
    await signIn('/content');
    auth.handleAuthFailure();
    await new Promise(resolve => setTimeout(resolve));
    expect(router.url).toBe('/auth/login?returnUrl=%2Fcontent');
    expect(auth.isAuthenticated()).toBeFalse();
  });

  it('remembers the page that was still opening when the session expired', async () => {
    await signIn();
    const opening = router.navigateByUrl('/content');
    await Promise.resolve();
    auth.handleAuthFailure();
    await opening;
    await new Promise(resolve => setTimeout(resolve));
    expect(router.url).toBe('/auth/login?returnUrl=%2Fcontent');
  });
});
