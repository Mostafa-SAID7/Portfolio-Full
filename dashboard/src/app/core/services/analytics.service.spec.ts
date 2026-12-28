import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService.iso', () => {
  it('uses the local calendar day at both ends of the day', () => {
    // toISOString() is UTC, so one of these is a day off anywhere but UTC.
    expect(AnalyticsService.iso(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
    expect(AnalyticsService.iso(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

describe('AnalyticsService.loadReport', () => {
  it('never asks for a day that has not started for the API', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const controller = TestBed.inject(HttpTestingController);
    const today = new Date().toISOString().slice(0, 10);

    TestBed.inject(AnalyticsService).loadReport('2026-01-01', '2999-01-01').subscribe();

    const { params } = controller.expectOne(request => request.url.endsWith('/Analytics/report')).request;
    expect(params.get('start')).toBe('2026-01-01');
    expect(params.get('end')).toBe(today);
  });
});
