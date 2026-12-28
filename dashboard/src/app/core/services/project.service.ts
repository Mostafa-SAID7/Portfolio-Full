import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, defer, finalize, tap, throwError } from 'rxjs';
import { Project, ProjectPayload } from '../models/project.model';
import { UploadedImage } from '../portfolio-origin';
import { API_URL } from '../api.config';

const ENDPOINT = `${API_URL}/Projects`;

/** The part of the POST admin/media/migrate report the dashboard shows. */
export interface CoverMigrationReport {
  migrated: number;
  failed: number;
  failures: string[];
}

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);

  private readonly projectsSignal = signal<Project[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly projects = this.projectsSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly error = this.errorSignal.asReadonly();

  readonly featured = computed(() => this.projectsSignal().filter(project => project.featured));

  loadProjects(): Observable<Project[]> {
    return defer(() => {
      this.loadingSignal.set(true);
      this.errorSignal.set(null);
      return this.http.get<Project[]>(ENDPOINT).pipe(
        tap(projects => this.projectsSignal.set(projects ?? [])),
        catchError((err: unknown) => {
          this.errorSignal.set(this.message(err, 'Failed to load projects.'));
          return throwError(() => err);
        }),
        finalize(() => this.loadingSignal.set(false))
      );
    });
  }

  getProject(id: number): Observable<Project> {
    return this.http.get<Project>(`${ENDPOINT}/${id}`).pipe(
      catchError(err => throwError(() => err))
    );
  }

  createProject(payload: ProjectPayload): Observable<Project> {
    return this.http.post<Project>(ENDPOINT, payload).pipe(
      tap(project => this.projectsSignal.update(list => [project, ...list])),
      catchError(err => throwError(() => err))
    );
  }

  /** Backend update endpoint is PUT and expects the full entity. */
  updateProject(id: number, payload: ProjectPayload): Observable<void> {
    return this.http.put<void>(`${ENDPOINT}/${id}`, { ...payload, id }).pipe(
      tap(() => this.patchLocal(id, payload)),
      catchError(err => throwError(() => err))
    );
  }

  deleteProject(id: number): Observable<void> {
    return this.http.delete<void>(`${ENDPOINT}/${id}`).pipe(
      tap(() => this.projectsSignal.update(list => list.filter(project => project.id !== id))),
      catchError(err => throwError(() => err))
    );
  }

  /**
   * Upload a cover image to the active storage provider (Cloudinary in
   * production, App_Data/uploads locally). The response carries both the
   * delivery `url` to store on the project and the storage metadata
   * (`provider`/`publicId`) that must be persisted with it, so a later
   * replace/delete can name the exact asset instead of parsing URLs.
   */
  uploadCover(file: File, projectTitle: string, slug?: string | null): Observable<UploadedImage> {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('projectTitle', projectTitle);
    if (slug) form.append('slug', slug);
    return this.http.post<UploadedImage>(`${API_URL}/upload/image`, form).pipe(
      catchError(err => throwError(() => err))
    );
  }

  /**
   * Copies every cover still stored on the API server to Cloudinary and
   * re-points its project. Safe to repeat: moved covers are skipped and the
   * original files are kept.
   */
  migrateCovers(): Observable<CoverMigrationReport> {
    return this.http.post<CoverMigrationReport>(`${API_URL}/admin/media/migrate`, null);
  }

  /** Refresh a single entry after a PUT (the API returns 204 No Content). */
  refreshProject(id: number): void {
    this.getProject(id).subscribe({
      next: updated => this.patchLocal(id, updated),
      error: () => undefined
    });
  }

  private patchLocal(id: number, changes: Partial<Project>): void {
    this.projectsSignal.update(list =>
      list.map(project => (project.id === id ? { ...project, ...changes, id } : project))
    );
  }

  private message(err: unknown, fallback: string): string {
    if (!(err instanceof HttpErrorResponse)) return fallback;
    const body: unknown = err.error;
    if (typeof body === 'string' && body.trim()) return body;
    if (typeof body === 'object' && body !== null && 'message' in body && typeof body.message === 'string') return body.message;
    return err.message || fallback;
  }
}
