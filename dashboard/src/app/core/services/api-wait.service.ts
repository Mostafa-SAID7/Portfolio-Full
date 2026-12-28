import { Injectable, computed, signal } from '@angular/core';

/**
 * Counts the requests that have been waiting unusually long. The API's host
 * restarts the app now and then, and it takes about a minute to answer again:
 * the shell says so instead of leaving the pages loading without a reason.
 */
@Injectable({ providedIn: 'root' })
export class ApiWaitService {
  private readonly slowRequests = signal(0);

  readonly waiting = computed(() => this.slowRequests() > 0);

  /** Registers a slow request; call the returned function once it settles. */
  start(): () => void {
    this.slowRequests.update(count => count + 1);
    let open = true;
    return () => {
      if (!open) return;
      open = false;
      this.slowRequests.update(count => count - 1);
    };
  }
}
