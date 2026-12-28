import { HttpErrorResponse } from '@angular/common/http';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, NEVER, Subject } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let auth: jasmine.SpyObj<AuthService>;
  const page = () => fixture.nativeElement as HTMLElement;
  const submitButton = () => page().querySelector<HTMLButtonElement>('button[type="submit"]')!;

  async function submit(username: string, password: string): Promise<void> {
    fixture.componentInstance.signInForm.setValue({ username, password });
    page().querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['signIn']);
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideZonelessChangeDetection(), provideRouter([]), { provide: AuthService, useValue: auth }]
    }).compileComponents();
    fixture = TestBed.createComponent(LoginComponent);
    await fixture.whenStable();
  });

  // whenStable() renders only what notified Angular, like the zoneless app
  // does: fixture.detectChanges() would hide a state change nobody announced.
  it('shows the error and allows another attempt after a wrong password', async () => {
    const response = new Subject<never>();
    auth.signIn.and.returnValue(response);

    await submit('admin', 'wrong');
    expect(submitButton().disabled).toBeTrue();

    response.error(new HttpErrorResponse({ status: 401, error: { message: 'Invalid username or password.' } }));
    await fixture.whenStable();

    expect(page().querySelector('[role="alert"]')?.textContent).toContain('Invalid username or password.');
    expect(submitButton().disabled).toBeFalse();
  });

  it('asks for the missing fields instead of sending the request', async () => {
    await submit('  ', '');

    expect(auth.signIn).not.toHaveBeenCalled();
    expect(submitButton().disabled).toBeFalse();
  });

  it('sends one request while the first is pending', async () => {
    auth.signIn.and.returnValue(NEVER);

    await submit('admin', 'secret');
    fixture.componentInstance.onSubmit();

    expect(auth.signIn).toHaveBeenCalledTimes(1);
  });

  it('trims the username and passes no return address by default', async () => {
    auth.signIn.and.returnValue(EMPTY);

    await submit(' admin ', 'secret');

    expect(auth.signIn).toHaveBeenCalledOnceWith('admin', 'secret', null);
  });
});
