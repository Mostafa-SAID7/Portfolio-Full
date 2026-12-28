import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService, safeReturnUrl } from '../services/auth.service';
import { authGuard, guestGuard } from './auth.guard';

@Component({ template: '' })
class PageComponent {}

describe('sign-in guards', () => {
  let signedIn: boolean;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'auth/login', canActivate: [guestGuard], component: PageComponent },
          { path: 'dashboard', canActivate: [authGuard], component: PageComponent },
          { path: 'projects', canActivate: [authGuard], component: PageComponent }
        ]),
        { provide: AuthService, useValue: { isAuthenticated: () => signedIn } }
      ]
    });
  });

  async function open(url: string): Promise<string> {
    await (await RouterTestingHarness.create()).navigateByUrl(url);
    return TestBed.inject(Router).url;
  }

  it('remembers the requested page when sign-in is needed', async () => {
    signedIn = false;
    expect(await open('/projects?page=2')).toBe('/auth/login?returnUrl=%2Fprojects%3Fpage%3D2');
  });

  it('keeps the address short for the default page', async () => {
    signedIn = false;
    expect(await open('/dashboard')).toBe('/auth/login');
  });

  it('sends a signed-in user from the login form to the dashboard', async () => {
    signedIn = true;
    expect(await open('/auth/login')).toBe('/dashboard');
  });
});

describe('safeReturnUrl', () => {
  it('accepts paths inside the dashboard', () => {
    expect(safeReturnUrl('/projects/3/edit')).toBe('/projects/3/edit');
  });

  for (const url of [null, '', 'https://evil.example', '//evil.example', '/\\evil.example', '/auth/login']) {
    it(`falls back to the dashboard for ${url}`, () => {
      expect(safeReturnUrl(url)).toBe('/dashboard');
    });
  }
});
