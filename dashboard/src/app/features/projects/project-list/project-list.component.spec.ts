import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from '../../../core/api.config';
import { Project } from '../../../core/models/project.model';
import { ConfirmDialogService } from '../../../shared/confirm-dialog.component';
import { ToastService } from '../../../shared/toast.component';
import { ProjectListComponent } from './project-list.component';

const MIGRATE_URL = `${API_URL}/admin/media/migrate`;
const CDN_COVER = 'https://res.cloudinary.com/demo/image/upload/v1/portfolio/projects/shop/cover/shop.webp';

const project = (id: number, imageUrl: string | null) =>
  ({ id, titleEn: `Project ${id}`, imageUrl, badgesEn: [], technologies: [], createdAt: '2026-01-01T00:00:00Z' }) as unknown as Project;

describe('ProjectListComponent cover migration', () => {
  let fixture: ComponentFixture<ProjectListComponent>;
  let controller: HttpTestingController;
  let toast: jasmine.SpyObj<ToastService>;
  let confirm: jasmine.Spy;

  const button = () => fixture.nativeElement.querySelector('[data-testid="migrate-covers"]') as HTMLButtonElement | null;
  const flushProjects = (projects: Project[]) => {
    controller.expectOne(`${API_URL}/Projects`).flush(projects);
    fixture.detectChanges();
  };
  const click = async () => {
    button()!.click();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => {
    toast = jasmine.createSpyObj('ToastService', ['show']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ToastService, useValue: toast }
      ]
    });
    controller = TestBed.inject(HttpTestingController);
    confirm = spyOn(TestBed.inject(ConfirmDialogService), 'confirm').and.resolveTo(true);
    fixture = TestBed.createComponent(ProjectListComponent);
    fixture.detectChanges();
    controller.expectOne(`${API_URL}/Websites`).flush([]);
  });

  afterEach(() => controller.verify());

  it('offers the move only while covers are stored on the API server', () => {
    flushProjects([project(1, '/api/files/shop-1280.webp'), project(2, CDN_COVER), project(3, null)]);
    expect(button()?.textContent).toContain('Move 1 cover to Cloudinary');

    fixture.componentInstance.load();
    flushProjects([project(1, CDN_COVER), project(2, CDN_COVER), project(3, null)]);
    expect(button()).toBeNull();
  });

  it('moves the covers once confirmed and reloads the list', async () => {
    flushProjects([project(1, '/api/files/shop-1280.webp')]);
    await click();

    expect(button()!.disabled).toBeTrue();
    const request = controller.expectOne(MIGRATE_URL);
    expect(request.request.method).toBe('POST');
    request.flush({ migrated: 1, failed: 0, failures: [] });
    flushProjects([project(1, CDN_COVER)]);

    expect(toast.show).toHaveBeenCalledOnceWith('1 cover moved to Cloudinary.');
    expect(button()).toBeNull();
  });

  it('changes nothing when the dialog is cancelled', async () => {
    confirm.and.resolveTo(false);
    flushProjects([project(1, '/api/files/shop-1280.webp')]);
    await click();

    controller.expectNone(MIGRATE_URL);
    expect(button()!.disabled).toBeFalse();
  });

  it('reports covers the API could not move', async () => {
    flushProjects([project(1, '/api/files/shop-1280.webp'), project(2, '/api/files/lost-1280.webp')]);
    await click();

    controller.expectOne(MIGRATE_URL).flush({
      migrated: 1, failed: 1, failures: ["Project 2 (lost): local file 'lost-1280.webp' is missing."]
    });
    flushProjects([project(1, CDN_COVER), project(2, '/api/files/lost-1280.webp')]);

    expect(toast.show).toHaveBeenCalledOnceWith(
      "1 cover moved, 1 failed. Project 2 (lost): local file 'lost-1280.webp' is missing.", 'error');
  });

  it('reloads after a failed request, because covers are saved one by one', async () => {
    flushProjects([project(1, '/api/files/shop-1280.webp')]);
    await click();

    controller.expectOne(MIGRATE_URL).flush({ message: 'The media migration failed.' }, { status: 500, statusText: 'Server Error' });
    flushProjects([project(1, '/api/files/shop-1280.webp')]);

    expect(toast.show).toHaveBeenCalledOnceWith('The media migration failed.', 'error');
    expect(button()!.disabled).toBeFalse();
  });
});
