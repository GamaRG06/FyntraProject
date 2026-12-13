import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { AuthService } from '../../core/auth.service';
type AuthMode = 'login' | 'register' | 'reset' | 'password';
@Component({
  selector: 'app-auth-panel',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './auth-panel.html',
  styleUrl: './auth-panel.css',
})
export class AuthPanel {
  readonly auth = inject(AuthService);
  readonly selected = signal<AuthMode>('login');
  readonly mode = computed<AuthMode>(() => (this.auth.recovering() ? 'password' : this.selected()));
  readonly reveal = signal(false);
  readonly validation = signal('');
  readonly title = computed(
    () =>
      ({
        login: 'Qué bueno verte de nuevo.',
        register: 'Un espacio para tus planes.',
        reset: 'Recupera tu acceso.',
        password: 'Una nueva contraseña.',
      })[this.mode()],
  );
  readonly description = computed(
    () =>
      ({
        login: 'Entra a tu cuenta y continúa donde lo dejaste.',
        register: 'Crea tu cuenta y empieza a organizar lo que viene.',
        reset: 'Te enviaremos un enlace para elegir una nueva contraseña.',
        password: 'Elige una contraseña para volver a tu espacio.',
      })[this.mode()],
  );
  name = '';
  email = '';
  password = '';
  confirmation = '';
  change(mode: AuthMode, form?: NgForm) {
    if (this.auth.busy()) return;
    const email = this.email;
    this.selected.set(mode);
    this.password = '';
    this.confirmation = '';
    this.reveal.set(false);
    this.validation.set('');
    this.auth.error.set('');
    this.auth.message.set('');
    form?.resetForm({ email, name: this.name, password: '', confirmation: '' });
    this.email = email;
  }
  async submit(form: NgForm) {
    if (!this.auth.configured || this.auth.busy()) return;
    this.validation.set('');
    if (form.invalid || (this.mode() === 'register' && !this.name.trim())) {
      form.form.markAllAsTouched();
      this.validation.set('Revisa los campos señalados para continuar.');
      return;
    }
    if (['register', 'password'].includes(this.mode()) && this.password !== this.confirmation) {
      this.validation.set('Las contraseñas no coinciden.');
      return;
    }
    const mode = this.mode();
    const success = await this.auth.submit(
      mode,
      this.email.trim(),
      this.password,
      this.name.trim(),
    );
    if (success) {
      this.password = '';
      this.confirmation = '';
      this.reveal.set(false);
      if (mode === 'register' && !this.auth.user()) this.selected.set('login');
      form.resetForm({ email: this.email, name: this.name, password: '', confirmation: '' });
    }
  }
}
