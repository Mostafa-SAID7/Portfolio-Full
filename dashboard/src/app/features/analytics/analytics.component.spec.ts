import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AnalyticsComponent } from './analytics.component';

function report(startDate: string, endDate: string, activeUsers: number) {
  const overview = {
    range: { startDate, endDate, days: 2 }, activeUsers, newUsers: 1, totalUsers: 1, sessions: 2, pageViews: 30,
    engagedSessions: 1, engagementRate: 50, averageEngagementSeconds: 30, contactConversions: 0, previous: null
  };
  return {
    overview, countries: [], sources: [], pages: [], devices: [], events: [], notConfigured: false,
    generatedAt: '2026-01-14T10:00:00Z',
    trend: [{ date: startDate, users: 1, sessions: 1, pageViews: 0 }, { date: endDate, users: 2, sessions: 2, pageViews: 30 }]
  };
}

describe('AnalyticsComponent', () => {
  let fixture: ComponentFixture<AnalyticsComponent>;
  let http: HttpTestingController;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const pending = () => http.match(request => request.url.endsWith('/Analytics/report'));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalyticsComponent],
      providers: [provideZonelessChangeDetection(), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AnalyticsComponent);
    await fixture.whenStable();
  });

  it('shows every section with the period it belongs to', async () => {
    pending()[0].flush(report('2026-01-13', '2026-01-14', 111));
    await fixture.whenStable();

    expect(text()).toContain('Showing Jan 13, 2026 – Jan 14, 2026');
    expect(text()).toContain('111');
    expect(text()).toContain('Top pages');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('svg[role="img"] rect').length).toBe(2);
  });

  it('drops the earlier request when another period is chosen', async () => {
    const first = pending()[0];
    fixture.componentInstance.applyPreset(7);
    const second = pending()[0];

    expect(first.cancelled).toBeTrue();
    second.flush(report('2026-01-08', '2026-01-14', 222));
    await fixture.whenStable();
    expect(text()).toContain('222');
    expect(fixture.componentInstance.loading()).toBeFalse();
  });

  it('keeps the earlier report, named by its dates, when the new period fails', async () => {
    pending()[0].flush(report('2026-01-13', '2026-01-14', 111));
    fixture.componentInstance.applyPreset(90);
    pending()[0].flush({ message: 'GA4 returned 403.' }, { status: 503, statusText: 'Service Unavailable' });
    await fixture.whenStable();

    expect(text()).toContain('Could not load the new period');
    expect(text()).toContain('GA4 returned 403.');
    expect(text()).toContain('Showing Jan 13, 2026 – Jan 14, 2026');
  });

  it('does not ask for a period that ends before it starts', () => {
    pending();
    fixture.componentInstance.startInput.set('2026-01-14');
    fixture.componentInstance.endInput.set('2026-01-10');
    fixture.componentInstance.applyCustom();
    expect(pending().length).toBe(0);
  });

  it('explains the setup when the server has no Google account', async () => {
    pending()[0].flush({ ...report('', '', 0), overview: { range: { startDate: '', endDate: '', days: 0 } }, trend: [], notConfigured: true });
    await fixture.whenStable();
    expect(text()).toContain('Analytics not configured');
    expect(text()).not.toContain('Traffic trend');
  });

  it('says there are no page views instead of drawing an empty chart', () => {
    const quiet = report('2026-12-01', '2026-12-28', 0);
    pending()[0].flush({ ...quiet, trend: quiet.trend.map(point => ({ ...point, pageViews: 0 })) });
    fixture.detectChanges();

    expect(text()).toContain('No page views in this period yet.');
    expect(fixture.nativeElement.querySelector('svg[aria-label="Traffic trend chart"]')).toBeNull();
  });
});
