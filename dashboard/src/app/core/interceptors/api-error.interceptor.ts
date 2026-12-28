import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, TimeoutError, catchError, defer, finalize, retry, throwError, timeout, timer } from 'rxjs';
import { ApiWaitService } from '../services/api-wait.service';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../../shared/toast.component';

export interface ApiError {
  message: string;
  errors: Record<string, string[]>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function normalizeApiError(error: HttpErrorResponse): ApiError {
  const body: unknown = error.error;
  const errors: Record<string, string[]> = {};
  if (isRecord(body) && isRecord(body['errors'])) {
    for (const [field, messages] of Object.entries(body['errors'])) {
      if (Array.isArray(messages)) {
        errors[field] = messages.filter((message): message is string => typeof message === 'string');
      }
    }
  }
  if (Array.isArray(body)) {
    for (const failure of body) {
      if (!isRecord(failure) || typeof failure['errorMessage'] !== 'string') continue;
      const field = typeof failure['propertyName'] === 'string' ? failure['propertyName'] : '';
      errors[field] = [...(errors[field] ?? []), failure['errorMessage']];
    }
  }
  const details = isRecord(body)
    ? [body['message'], body['detail'], body['title']].find(
        (value): value is string => typeof value === 'string' && value.trim().length > 0
      )
    : undefined;
  const message = error.status === 0 && error.statusText === 'Timeout'
    ? 'The Portfolio API took too long to answer. Try again in a moment.'
    : error.status === 0
    ? 'Cannot reach the Portfolio API. Make sure the API is running and try again.'
    : typeof body === 'string' && body.trim()
      ? body
      : details ?? (Object.values(errors).flat().join(' ') || `Request failed (${error.status} ${error.statusText}).`);
  return { message, errors };
}

/** How long a request may take before the shell says that the server is slow. */
const SLOW_AFTER_MS = 5_000;
const READ_TIMEOUT_MS = 30_000;
/** A write is sent once, so it waits out an API restart instead of being repeated. */
const WRITE_TIMEOUT_MS = 90_000;
const UPLOAD_TIMEOUT_MS = 180_000;
/** How long reads keep trying: an API restart takes about a minute. */
const READ_RETRY_WINDOW_MS = 65_000;

/**
 * Whether the API never handled the request: no connection, no answer in time,
 * or an error page from the host in front of it while the app restarts. An
 * error the API wrote itself carries a JSON message and is final.
 */
function isApiAway(err: unknown): boolean {
  if (err instanceof TimeoutError) return true;
  if (!(err instanceof HttpErrorResponse)) return false;
  if (err.status === 0) return true;
  const answeredByApi = isRecord(err.error) && typeof err.error['message'] === 'string';
  return [502, 503, 504].includes(err.status) && !answeredByApi;
}

export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const toast = inject(ToastService);
  const apiWait = inject(ApiWaitService);

  const startedAt = Date.now();
  const isRead = req.method === 'GET';
  // Uploads and the cover migration move files, so they get longer.
  const limit = /\/(upload|admin\/media)\//.test(req.url) ? UPLOAD_TIMEOUT_MS
    : isRead ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS;

  // The API's host restarts the app now and then, and for about a minute
  // requests hang or fail. Reads wait that out: a request that hangs is dropped
  // after 30 s and sent again. Every request still ends, so nothing spins
  // forever. TimeoutError is normalised into an HttpErrorResponse so downstream
  // services see a uniform shape.
  return trackSlowness(apiWait, next(req).pipe(
    timeout(limit),
    retry({
      delay: (err: unknown, attempt) =>
        isRead && isApiAway(err) && Date.now() - startedAt < READ_RETRY_WINDOW_MS
          ? timer(Math.min(attempt * 2_000, 8_000))
          : throwError(() => err)
    })
  )).pipe(
    catchError((err: unknown) => {
      if (err instanceof TimeoutError) {
        const timeoutError = new HttpErrorResponse({
          url: req.url,
          status: 0,
          statusText: 'Timeout',
          error: null
        });
        err = timeoutError;
      }
      if (!(err instanceof HttpErrorResponse)) return throwError(() => err);
      const error = normalizeApiError(err);
      const isLoginAttempt = req.url.split('?')[0].endsWith('/auth/login');
      if (err.status === 401 && !isLoginAttempt) {
        auth.handleAuthFailure();
        toast.show('Your session has expired — please sign in again.', 'error');
      } else if (err.status === 403) {
        toast.show(error.message, 'error');
      }
      return throwError(() => new HttpErrorResponse({
        url: err.url ?? undefined,
        status: err.status,
        statusText: err.statusText,
        headers: err.headers,
        error
      }));
    })
  );
};

/** Tells the shell while a request has been unanswered for a while. */
function trackSlowness<T>(apiWait: ApiWaitService, request: Observable<T>): Observable<T> {
  return defer(() => {
    let settle: (() => void) | undefined;
    const slow = setTimeout(() => settle = apiWait.start(), SLOW_AFTER_MS);
    return request.pipe(finalize(() => {
      clearTimeout(slow);
      settle?.();
    }));
  });
}
