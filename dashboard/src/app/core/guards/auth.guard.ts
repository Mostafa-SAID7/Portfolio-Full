import { inject } from '@angular/core';
import { Router, CanActivateFn } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  // Remember where the user was going, so sign-in can bring them back there.
  return authService.isAuthenticated() ? true : router.createUrlTree(['/auth/login'], {
    queryParams: state.url === '/dashboard' ? {} : { returnUrl: state.url }
  });
};

/** Keeps a signed-in user off the login form. */
export const guestGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService).isAuthenticated() ? router.createUrlTree(['/dashboard']) : true;
};
