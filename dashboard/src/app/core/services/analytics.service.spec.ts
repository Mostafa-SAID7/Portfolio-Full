import { AnalyticsService } from './analytics.service';

describe('AnalyticsService.iso', () => {
  it('uses the local calendar day at both ends of the day', () => {
    // toISOString() is UTC, so one of these is a day off anywhere but UTC.
    expect(AnalyticsService.iso(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
    expect(AnalyticsService.iso(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});
