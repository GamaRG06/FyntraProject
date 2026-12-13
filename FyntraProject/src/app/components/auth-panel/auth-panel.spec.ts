import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { AuthPanel } from './auth-panel';
import { AuthService } from '../../core/auth.service';
describe('AuthPanel', () => {
  let auth: any;
  beforeEach(() => {
    auth = {
      configured: true,
      ready: signal(true),
      recovering: signal(false),
      user: signal(null),
      busy: signal(false),
      error: signal(''),
      message: signal(''),
      submit: vi.fn(async () => true),
      signOut: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [AuthPanel],
      providers: [{ provide: AuthService, useValue: auth }],
    });
  });
  async function fill(fixture: any, id: string, value: string) {
    const input = fixture.nativeElement.querySelector('#' + id) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }
  it('shows login and registration even while configuration is missing', async () => {
    auth.configured = false;
    const fixture = TestBed.createComponent(AuthPanel);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#auth-email')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('button[type=submit]').disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('.notice')).toBeTruthy();
  });
  it('validates email before invoking authentication', async () => {
    const fixture = TestBed.createComponent(AuthPanel);
    await fixture.whenStable();
    await fill(fixture, 'auth-email', 'invalid');
    await fill(fixture, 'auth-password', 'password');
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(auth.submit).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role=alert]')).toBeTruthy();
  });
  it('requires matching passwords during signup', async () => {
    const fixture = TestBed.createComponent(AuthPanel);
    await fixture.whenStable();
    fixture.componentInstance.change('register');
    await fixture.whenStable();
    await fill(fixture, 'auth-name', 'Ana');
    await fill(fixture, 'auth-email', 'ana@example.com');
    await fill(fixture, 'auth-password', 'password-123');
    await fill(fixture, 'auth-confirmation', 'different-123');
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(auth.submit).not.toHaveBeenCalled();
    expect(fixture.componentInstance.validation()).not.toBe('');
  });
  it('registers with the name and returns to login after email confirmation notice', async () => {
    auth.submit.mockImplementation(async () => {
      auth.message.set('Confirma tu correo.');
      return true;
    });
    const fixture = TestBed.createComponent(AuthPanel);
    await fixture.whenStable();
    fixture.componentInstance.change('register');
    await fixture.whenStable();
    await fill(fixture, 'auth-name', 'Ana');
    await fill(fixture, 'auth-email', 'ana@example.com');
    await fill(fixture, 'auth-password', 'password-123');
    await fill(fixture, 'auth-confirmation', 'password-123');
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(auth.submit).toHaveBeenCalledWith('register', 'ana@example.com', 'password-123', 'Ana');
    expect(fixture.componentInstance.mode()).toBe('login');
    expect(fixture.nativeElement.querySelector('.success')).toBeTruthy();
    expect(fixture.componentInstance.password).toBe('');
  });
  it('preserves the password on a failed request', async () => {
    auth.submit.mockResolvedValue(false);
    const fixture = TestBed.createComponent(AuthPanel);
    await fixture.whenStable();
    await fill(fixture, 'auth-email', 'ana@example.com');
    await fill(fixture, 'auth-password', 'wrong-password');
    fixture.nativeElement
      .querySelector('form')
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.password).toBe('wrong-password');
  });
  it('shows recovery fields after a recovery session event', async () => {
    auth.recovering.set(true);
    const fixture = TestBed.createComponent(AuthPanel);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('#auth-email')).toBeNull();
    expect(fixture.nativeElement.querySelector('#auth-confirmation')).toBeTruthy();
  });
});
