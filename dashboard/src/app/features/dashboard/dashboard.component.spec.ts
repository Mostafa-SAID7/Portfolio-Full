import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DashboardComponent } from './dashboard.component';

describe('DashboardComponent loading', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let http: HttpTestingController;
  const page = () => fixture.nativeElement as HTMLElement;
  const stats = () => page().querySelector('[aria-label="Portfolio statistics"]')!;
  const project = { id: 1, titleEn: 'Camli', isActive: true, featured: true, technologies: [], createdAt: '2026-01-01' };
  const answer = (path: string, body: unknown[]) =>
    http.match(request => request.url.endsWith(path)).forEach(request => request.flush(body));

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [provideZonelessChangeDetection(), provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DashboardComponent);
    await fixture.whenStable();
  });

  async function answerAll(): Promise<void> {
    answer('/Projects', [project]);
    answer('/Skills', [{ id: 1, nameEn: 'Angular', categoryEn: 'Frontend', isActive: true }]);
    answer('/Experience', []);
    answer('/Contact', [{ id: 1, name: 'Sara', subject: 'Hi', message: 'Hi', isRead: true, createdAt: '2026-01-01' }]);
    answer('/unread', []);
    await fixture.whenStable();
  }

  it('shows placeholders, not an "unavailable" message, while the data loads', async () => {
    expect(stats().querySelectorAll('.skeleton').length).toBeGreaterThan(0);
    expect(page().textContent).not.toContain('unavailable');

    await answerAll();
    expect(stats().querySelectorAll('.skeleton').length).toBe(0);
    expect(page().textContent).toContain('75%');
  });

  it('keeps the numbers on screen while they refresh', async () => {
    await answerAll();
    fixture.componentInstance.reload();
    await fixture.whenStable();

    expect(stats().querySelectorAll('.skeleton').length).toBe(0);
    expect(stats().textContent).toContain('1 featured');
  });

  it('keeps the numbers when a refresh fails, and offers to try again', async () => {
    await answerAll();
    fixture.componentInstance.reload();
    http.match(request => request.url.endsWith('/Projects'))
      .forEach(request => request.flush({ message: 'Down' }, { status: 503, statusText: 'Service Unavailable' }));
    answer('/Experience', []);
    await fixture.whenStable();

    expect(stats().textContent).toContain('1 featured');
    expect(page().textContent).toContain('75%');
    expect(page().querySelector('[role="alert"]')?.textContent).toContain('Could not refresh projects');
  });
});
