import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { AnalyticsService } from '../../core/services/analytics.service';
import { EmptyStateComponent } from '../../shared/empty-state.component';
import { ErrorStateComponent } from '../../shared/error-state.component';
import { DatePickerComponent } from '../../shared/date-picker.component';

type RangePreset = 7 | 28 | 90;

@Component({
  selector: 'app-analytics',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, EmptyStateComponent, ErrorStateComponent, DatePickerComponent],
  templateUrl: './analytics.component.html'
})
export class AnalyticsComponent {
  private readonly analytics = inject(AnalyticsService);
  private readonly destroyRef = inject(DestroyRef);

  readonly report = this.analytics.report;
  readonly loading = this.analytics.loading;
  readonly error = this.analytics.error;
  readonly notConfigured = this.analytics.notConfigured;

  readonly preset = signal<RangePreset | null>(28);
  readonly startInput = signal<string>('');
  readonly endInput = signal<string>('');

  readonly overview = computed(() => this.report()?.overview ?? null);
  readonly trend = computed(() => this.report()?.trend ?? []);
  readonly countries = computed(() => this.report()?.countries ?? []);
  readonly sources = computed(() => this.report()?.sources ?? []);
  readonly pages = computed(() => this.report()?.pages ?? []);
  readonly devices = computed(() => this.report()?.devices ?? []);
  readonly events = computed(() => this.report()?.events ?? []);
  /** The busiest day, which fills the height of the trend chart. */
  readonly peakViews = computed(() => Math.max(0, ...this.trend().map(point => point.pageViews)));
  /** The days the numbers on screen belong to, which may still be the earlier choice. */
  readonly shownRange = computed(() => {
    const range = this.overview()?.range;
    return range?.startDate ? `${this.day(range.startDate)} – ${this.day(range.endDate)}` : '';
  });
  readonly today = AnalyticsService.iso(new Date());
  readonly rangeValid = computed(() =>
    !!this.startInput() && !!this.endInput() && this.startInput() <= this.endInput());
  private request?: Subscription;
  readonly generatedAt = computed(() => {
    const r = this.report();
    if (!r) return '';
    const date = new Date(r.generatedAt);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleString();
  });

  constructor() {
    const range = AnalyticsService.defaultRange();
    this.startInput.set(range.start);
    this.endInput.set(range.end);
    this.reload(range.start, range.end);
  }

  applyPreset(days: RangePreset): void {
    this.preset.set(days);
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - (days - 1));
    const s = AnalyticsService.iso(start);
    const e = AnalyticsService.iso(end);
    this.startInput.set(s);
    this.endInput.set(e);
    this.reload(s, e);
  }

  applyCustom(): void {
    if (!this.rangeValid()) return;
    this.preset.set(null);
    this.reload(this.startInput(), this.endInput());
  }

  reload(start: string, end: string): void {
    // Only the latest choice counts: a slower earlier answer must not replace it.
    this.request?.unsubscribe();
    this.request = this.analytics.loadReport(start, end).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ error: () => undefined });
  }

  /** "2026-01-05" → "Jan 5, 2026", without shifting the day by the time zone. */
  day(iso: string): string {
    const date = new Date(`${iso}T00:00:00`);
    return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  /** Percentage change vs. the previous period, rounded to one decimal. */
  change(current: number, previous: number): string {
    if (previous === 0) return current === 0 ? '—' : 'New';
    const delta = ((current - previous) / previous) * 100;
    if (Math.abs(delta) < 0.05) return 'No change';
    return `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}%`;
  }

  /** Format seconds as "m:ss". */
  formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
    const whole = Math.round(seconds);
    const m = Math.floor(whole / 60);
    const s = whole % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  /** The KPI cards shown at the top of the dashboard. */
  readonly kpis = computed(() => {
    const o = this.overview();
    if (!o) return [];
    const p = o.previous;
    return [
      { label: 'Active users', value: o.activeUsers.toLocaleString(), change: this.change(o.activeUsers, p?.activeUsers ?? 0) },
      { label: 'New users', value: o.newUsers.toLocaleString(), change: this.change(o.newUsers, p?.newUsers ?? 0) },
      { label: 'Sessions', value: o.sessions.toLocaleString(), change: this.change(o.sessions, p?.sessions ?? 0) },
      { label: 'Page views', value: o.pageViews.toLocaleString(), change: this.change(o.pageViews, p?.pageViews ?? 0) },
      { label: 'Engagement rate', value: `${o.engagementRate.toFixed(1)}%`, change: this.change(o.engagementRate, p?.engagementRate ?? 0) },
      { label: 'Avg. engagement time', value: this.formatDuration(o.averageEngagementSeconds), change: this.change(o.averageEngagementSeconds, p?.averageEngagementSeconds ?? 0) },
      { label: 'Contact conversions', value: o.contactConversions.toLocaleString(), change: this.change(o.contactConversions, p?.contactConversions ?? 0) }
    ];
  });
}
