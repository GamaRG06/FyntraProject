import { Injectable, inject, signal, computed, DestroyRef } from '@angular/core';
import { Session } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly backend = inject(SupabaseService);
  readonly configured = !!this.backend.client;
  readonly session = signal<Session | null>(null);
  readonly user = computed(() => this.session()?.user ?? null);
  readonly ready = signal(!this.configured);
  readonly recovering = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly message = signal('');
  constructor() {
    const client = this.backend.client;
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      this.session.set(session);
      if (event === 'PASSWORD_RECOVERY') this.recovering.set(true);
      if (!session) this.recovering.set(false);
      this.ready.set(true);
    });
    inject(DestroyRef).onDestroy(() => data.subscription.unsubscribe());
    void client.auth
      .getSession()
      .then(({ error }) => {
        if (error) {
          this.error.set('No pudimos restaurar tu sesión. Vuelve a iniciar sesión.');
          this.ready.set(true);
        }
      })
      .catch(() => {
        this.error.set('No pudimos conectar con el servicio de sesión.');
        this.ready.set(true);
      });
  }
  async submit(mode: string, email: string, password: string, name = ''): Promise<boolean> {
    const client = this.backend.client;
    if (!client || this.busy()) return false;
    this.busy.set(true);
    this.error.set('');
    this.message.set('');
    try {
      if (mode === 'register') {
        if (!name.trim() || name.trim().length > 120 || password.length < 8) {
          this.error.set('Indica tu nombre y una contraseña de al menos 8 caracteres.');
          return false;
        }
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: location.origin + location.pathname,
            data: { name: name.trim() },
          },
        });
        if (error) throw error;
        if (!data.session)
          this.message.set('Revisa tu correo y confirma tu cuenta antes de iniciar sesión.');
      } else if (mode === 'reset') {
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: location.origin + location.pathname,
        });
        if (error) throw error;
        this.message.set(
          'Si existe una cuenta con ese correo, recibirás un enlace para cambiar tu contraseña.',
        );
      } else if (mode === 'password') {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw error;
        this.recovering.set(false);
        this.message.set('Contraseña actualizada.');
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      return true;
    } catch (error) {
      const code = (error as { code?: string }).code;
      this.error.set(
        code === 'invalid_credentials'
          ? 'Correo o contraseña incorrectos.'
          : code === 'email_not_confirmed'
            ? 'Confirma tu correo para iniciar sesión.'
            : code === 'weak_password'
              ? 'La contraseña no cumple los requisitos de seguridad. Usa una más larga y variada.'
              : code === 'signup_disabled'
                ? 'El registro no está disponible en este momento.'
                : code === 'over_email_send_rate_limit'
                  ? 'Espera unos minutos antes de solicitar otro correo.'
                  : 'No pudimos completar la solicitud. Revisa los datos y tu conexión e inténtalo otra vez.',
      );
      return false;
    } finally {
      this.busy.set(false);
    }
  }
  async signOut() {
    if (!this.backend.client || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { error } = await this.backend.client.auth.signOut({ scope: 'local' });
      if (error) throw error;
      this.session.set(null);
      this.recovering.set(false);
      this.message.set('');
    } catch {
      this.error.set('No pudimos cerrar la sesión. Inténtalo de nuevo.');
    } finally {
      this.busy.set(false);
    }
  }
}
