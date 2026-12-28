import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ToastService } from '../../../shared/toast.component';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink],
  templateUrl: "./login.component.html"
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  readonly year = new Date().getFullYear();

  // Signals, because the app is zoneless: plain fields set after the request
  // would never reach the screen.
  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  /** Whether the password is currently revealed (eye toggle). */
  readonly showPassword = signal(false);

  togglePasswordVisibility(): void {
    this.showPassword.update(shown => !shown);
  }

  readonly signInForm = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]]
  });

  onSubmit(): void {
    if (this.submitting()) return;
    if (!this.signInForm.controls.username.value.trim()) this.signInForm.controls.username.setErrors({ required: true });
    if (this.signInForm.invalid) {
      this.signInForm.markAllAsTouched();
      return;
    }

    const { username, password } = this.signInForm.getRawValue();
    this.toast.clear();
    this.submitting.set(true);
    this.submitError.set(null);

    this.authService.signIn(username.trim(), password, this.route.snapshot.queryParamMap.get('returnUrl')).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.submitting.set(false))
    ).subscribe({
      error: err => {
        this.submitError.set(err?.error?.message ?? 'Sign-in failed. Check your credentials and try again.');
      }
    });
  }
}
