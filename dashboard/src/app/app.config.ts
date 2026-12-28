import {
  ApplicationConfig,
  ErrorHandler,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection
} from '@angular/core';
import { PreloadAllModules, TitleStrategy, provideRouter, withPreloading, withViewTransitions } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

import { routes } from './app.routes';
import { apiErrorInterceptor } from './core/interceptors/api-error.interceptor';
import { authInterceptor } from './core/interceptors/auth.interceptor';
import { PageTitleStrategy } from './core/page-title.strategy';
import { AppErrorHandler } from './core/app-error-handler';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Catch-all boundary for unexpected framework/renderer crashes.
    { provide: ErrorHandler, useClass: AppErrorHandler },
    provideZonelessChangeDetection(),
    // Pages download in the background after the first screen, so signing in
    // and moving between pages does not wait for them.
    provideRouter(routes, withPreloading(PreloadAllModules), withViewTransitions()),
    { provide: TitleStrategy, useExisting: PageTitleStrategy },
    // authInterceptor attaches the JWT first; apiErrorInterceptor then
    // normalizes failures and handles 401/403 globally (issues #12/#20).
    provideHttpClient(withInterceptors([authInterceptor, apiErrorInterceptor])),
    provideAnimationsAsync()
  ]
};
