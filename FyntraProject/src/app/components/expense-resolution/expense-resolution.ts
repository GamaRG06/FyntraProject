import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CurrencyPipe } from '@angular/common';
import { Expense, ExpenseResolution } from '../../models/expense';
import { toCents } from '../../core/money';
@Component({
  selector: 'app-expense-resolution',
  standalone: true,
  imports: [FormsModule, CurrencyPipe],
  templateUrl: './expense-resolution.html',
  styleUrl: './expense-resolution.css',
})
export class ExpenseResolutionForm {
  readonly expense = input.required<Expense>();
  readonly action = input.required<'completed' | 'cancelled'>();
  readonly busy = input(false);
  readonly error = input('');
  readonly close = output<void>();
  readonly confirm = output<ExpenseResolution>();
  amount: number | null = null;
  occurredAt = '';
  reason = '';
  validation = '';
  ngOnInit() {
    this.amount = this.expense().plannedAmountCents / 100;
    this.occurredAt = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }
  save() {
    if (this.busy()) return;
    const amount = toCents(this.amount);
    const date = new Date(this.occurredAt);
    if (!Number.isFinite(date.getTime()) || (this.action() === 'completed' && !amount)) {
      this.validation = 'Indica una fecha válida y un monto positivo con hasta dos decimales.';
      return;
    }
    this.confirm.emit({
      status: this.action(),
      actualAmountCents: this.action() === 'completed' ? amount : null,
      occurredAt: date.toISOString(),
      reason: this.action() === 'cancelled' ? this.reason.trim() || null : null,
    });
  }
}
