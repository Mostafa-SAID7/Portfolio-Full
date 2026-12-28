import { Component, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AppComponent } from './app.component';
import { AuthService } from './core/services/auth.service';

@Component({ template: 'login form' })
class LoginPage {}

let pagesCreated = 0;
@Component({ template: 'dashboard page' })
class DashboardPage {
  constructor() {
    pagesCreated++;
  }
}

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let http: HttpTestingController;
  /** Delivers the dashboard page, standing in for its lazy download. */
  let deliverPage: () => void;
  const page = () => fixture.nativeElement as HTMLElement;
  const sidebar = () => page().querySelector('#app-sidebar');
  const settle = async () => {
    // Not whenStable(): it waits for the page download these tests hold back.
    await new Promise(resolve => setTimeout(resolve, 20));
  };

  beforeEach(async () => {
    localStorage.clear();
    pagesCreated = 0;
    const download = new Promise<typeof DashboardPage>(resolve => (deliverPage = () => resolve(DashboardPage)));
    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          { path: 'auth/login', component: LoginPage },
          { path: 'dashboard', loadComponent: () => download },
          { path: 'projects', loadComponent: () => download }
        ]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AppComponent);
    await TestBed.inject(Router).navigateByUrl('/auth/login');
    await settle();
  });

  afterEach(() => localStorage.clear());

  async function signIn(returnUrl?: string): Promise<void> {
    TestBed.inject(AuthService).signIn('admin', 'secret', returnUrl).subscribe();
    http.expectOne(request => request.url.endsWith('/auth/login')).flush({
      token: 'token',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      user: { id: 1, name: 'Admin', email: 'admin@example.com' }
    });
    await settle();
  }

  it('shows only the sign-in screen when there is no session', () => {
    expect(page().textContent).toContain('login form');
    expect(sidebar()).toBeNull();
  });

  it('keeps the sign-in screen untouched until the dashboard is ready', async () => {
    await signIn();
    expect(page().textContent).toContain('login form');
    expect(sidebar()).toBeNull();

    deliverPage();
    await settle();
    expect(page().textContent).not.toContain('login form');
    expect(page().textContent).toContain('dashboard page');
    expect(sidebar()).not.toBeNull();
  });

  it('opens the page once and moves focus to it', async () => {
    deliverPage();
    await signIn();

    expect(pagesCreated).toBe(1);
    expect(document.activeElement?.tagName).toBe('MAIN');
  });

  it('loads the unread badge after signing in to any page', async () => {
    deliverPage();
    await signIn('/projects');

    http.expectOne(request => request.url.endsWith('/unread')).flush([{ id: 1 }, { id: 2 }]);
    await settle();
    expect(page().querySelector('.nav-badge')?.textContent).toBe('2');
  });

  it('removes the shell together with the page on sign-out', async () => {
    deliverPage();
    await signIn();

    TestBed.inject(AuthService).logout();
    await settle();
    expect(sidebar()).toBeNull();
    expect(page().textContent).toContain('login form');
  });
});
