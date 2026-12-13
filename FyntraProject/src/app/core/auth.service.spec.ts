import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';
describe('AuthService', () => {
  let callback: (event: string, session: any) => void;
  let api: any;
  let service: AuthService;
  beforeEach(() => {
    api = {
      onAuthStateChange: vi.fn((fn) => {
        callback = fn;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      getSession: vi.fn(async () => ({ error: null })),
      signUp: vi.fn(async () => ({ data: { session: null }, error: null })),
      signInWithPassword: vi.fn(async () => ({ error: { code: 'invalid_credentials' } })),
      resetPasswordForEmail: vi.fn(async () => ({ error: null })),
      updateUser: vi.fn(async () => ({ error: null })),
      signOut: vi.fn(async () => ({ error: null })),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: { auth: api } } }],
    });
    service = TestBed.inject(AuthService);
  });
  it('restores a session and recognizes password recovery', async () => {
    callback('INITIAL_SESSION', { user: { id: 'a' } });
    expect(service.ready()).toBe(true);
    expect(service.user()?.id).toBe('a');
    callback('PASSWORD_RECOVERY', { user: { id: 'a' } });
    expect(service.recovering()).toBe(true);
    await service.submit('password', '', 'strong-password');
    expect(api.updateUser).toHaveBeenCalledWith({ password: 'strong-password' });
    expect(service.recovering()).toBe(false);
  });
  it('shows a confirmation message instead of assuming signup signed in', async () => {
    await service.submit('register', 'user@example.com', 'strong-password', 'Ana');
    expect(api.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ options: expect.objectContaining({ data: { name: 'Ana' } }) }),
    );
    expect(service.message()).not.toBe('');
    expect(service.user()).toBeNull();
  });
  it('handles invalid credentials and releases busy state', async () => {
    await service.submit('login', 'user@example.com', 'bad-password');
    expect(service.error()).not.toBe('');
    expect(service.busy()).toBe(false);
  });
  it('clears the session on signout', async () => {
    callback('SIGNED_IN', { user: { id: 'a' } });
    await service.signOut();
    expect(service.user()).toBeNull();
  });
  it('returns false for failed login so the form can retain its input', async () => {
    expect(await service.submit('login', 'a@example.com', 'incorrect')).toBe(false);
  });
  it('rejects a blank signup name without contacting Auth', async () => {
    expect(await service.submit('register', 'a@example.com', 'strong-password', ' ')).toBe(false);
    expect(api.signUp).not.toHaveBeenCalled();
  });
});
