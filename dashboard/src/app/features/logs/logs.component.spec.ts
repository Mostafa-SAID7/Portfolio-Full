import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LogsComponent } from './logs.component';

const info = { files: [{ name: 'portfolio-20260101.log', sizeFormatted: '1 KB', isCurrent: true }] };
const entries = { entries: [], totalEntries: 0, filteredEntries: 0 };

describe('LogsComponent', () => {
  let fixture: ComponentFixture<LogsComponent>;
  let component: LogsComponent;
  let controller: HttpTestingController;

  const flushEntries = (body: object) =>
    controller.expectOne(request => request.url === '/api/v1/logs/entries').flush(body);

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [LogsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    fixture = TestBed.createComponent(LogsComponent);
    component = fixture.componentInstance;
    controller = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    controller.expectOne('/api/v1/logs/info').flush(info);
    flushEntries(entries);
  });

  afterEach(() => controller.verify());

  it('downloads through HttpClient, so the interceptor can attach the admin token', () => {
    const open = spyOn(window, 'open');
    const click = spyOn(HTMLAnchorElement.prototype, 'click');

    component.downloadLog();

    const request = controller.expectOne(r => r.url === '/api/v1/logs/download');
    expect(request.request.params.get('fileName')).toBe('portfolio-20260101.log');
    request.flush(new Blob(['log']));
    expect(open).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('reports a failed download', () => {
    component.downloadLog();

    controller.expectOne(r => r.url === '/api/v1/logs/download')
      .flush(new Blob(), { status: 404, statusText: 'Not Found' });

    expect(component.error()).toBeTruthy();
  });

  it('clears an old error once entries load again', () => {
    component.fetchEntries();
    controller.expectOne(r => r.url === '/api/v1/logs/entries')
      .flush({}, { status: 500, statusText: 'Error' });
    expect(component.error()).toBeTruthy();

    component.fetchEntries();
    flushEntries(entries);

    expect(component.error()).toBeNull();
  });

  it('ignores a slow answer for a filter that has since changed', () => {
    component.setLevel('ERROR');
    const slow = controller.expectOne(r => r.params.get('level') === 'ERROR');
    component.setLevel('WARN');
    const latest = controller.expectOne(r => r.params.get('level') === 'WARN');

    latest.flush({ entries: [{ message: 'warn' }], totalEntries: 1, filteredEntries: 1 });
    if (!slow.cancelled) {
      slow.flush({ entries: [{ message: 'error' }], totalEntries: 1, filteredEntries: 1 });
    }

    expect(component.entries().map(entry => entry.message)).toEqual(['warn']);
  });
});
