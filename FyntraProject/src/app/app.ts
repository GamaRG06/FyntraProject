import { CurrencyPipe } from '@angular/common';
import { ExpenseResolutionForm } from './components/expense-resolution/expense-resolution';
import { AuthService } from './core/auth.service';
import { ExpensesService } from './core/expenses.service';
import { AuthPanel } from './components/auth-panel/auth-panel';
import { Component, computed, signal, inject, effect, untracked } from '@angular/core';
import { Expense, ExpenseResolution, NewExpense } from './models/expense';
import { Sidebar } from './components/sidebar/sidebar';
import { Topbar } from './components/topbar/topbar';
import { PageHeading } from './components/page-heading/page-heading';
import { MonthSelector } from './components/month-selector/month-selector';
import { MonthlySummary } from './components/monthly-summary/monthly-summary';
import { ExpenseList } from './components/expense-list/expense-list';
import { CategoryBreakdown } from './components/category-breakdown/category-breakdown';
import { PlanningNote } from './components/planning-note/planning-note';
import { AppFooter } from './components/app-footer/app-footer';
import { ExpenseForm } from './components/expense-form/expense-form';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CurrencyPipe,
    ExpenseResolutionForm,
    AuthPanel,
    Sidebar,
    Topbar,
    PageHeading,
    MonthSelector,
    MonthlySummary,
    ExpenseList,
    CategoryBreakdown,
    PlanningNote,
    AppFooter,
    ExpenseForm,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly section = signal('Resumen');
  readonly filter = signal('Todos');
  readonly month = signal(
    new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0'),
  );
  readonly showForm = signal(false);
  readonly auth = inject(AuthService);
  readonly store = inject(ExpensesService);
  readonly expenses = this.store.items;
  readonly categories = this.store.categories;
  readonly resolution = signal<{ expense: Expense; action: 'completed' | 'cancelled' } | null>(
    null,
  );
  readonly editing = signal<Expense | null>(null);
  readonly deleting = signal<Expense | null>(null);
  private readonly userId = computed(() => this.auth.user()?.id);
  constructor() {
    effect(() => {
      const userId = this.userId();
      const month = this.month();
      untracked(() => {
        this.showForm.set(false);
        this.editing.set(null);
        this.deleting.set(null);
        this.resolution.set(null);
        if (userId) void this.store.load(month);
        else this.store.reset();
      });
    });
  }
  readonly monthly = computed(() =>
    this.expenses().filter((e) => e.dueDate.startsWith(this.month())),
  );
  readonly total = computed(
    () => this.monthly().reduce((sum, e) => sum + e.plannedAmountCents, 0) / 100,
  );
  readonly completed = computed(() => this.monthly().filter((e) => e.status === 'completed'));
  readonly paid = computed(
    () => this.completed().reduce((sum, e) => sum + (e.actualAmountCents ?? 0), 0) / 100,
  );
  readonly pending = computed(() => this.monthly().filter((e) => e.status === 'pending'));
  readonly pendingAmount = computed(
    () => this.pending().reduce((sum, e) => sum + e.plannedAmountCents, 0) / 100,
  );
  readonly cancelledAmount = computed(
    () =>
      this.monthly()
        .filter((e) => e.status === 'cancelled')
        .reduce((sum, e) => sum + e.plannedAmountCents, 0) / 100,
  );
  readonly monthLabel = computed(() =>
    new Date(this.month() + '-02T12:00:00').toLocaleDateString('es-MX', {
      month: 'long',
      year: 'numeric',
    }),
  );
  async resolveExpense(value: ExpenseResolution) {
    const selected = this.resolution();
    if (selected && (await this.store.resolve(selected.expense.id, value))) {
      this.resolution.set(null);
      await this.store.load(this.month());
    }
  }
  async reopen(expense: Expense) {
    if (await this.store.reopen(expense.id)) await this.store.load(this.month());
  }
  edit(expense: Expense) {
    this.editing.set(expense);
    this.showForm.set(true);
  }
  async remove() {
    const expense = this.deleting();
    if (expense && (await this.store.remove(expense.id))) {
      this.deleting.set(null);
      await this.store.load(this.month());
    }
  }
  shiftMonth(step: number) {
    const d = new Date(this.month() + '-02T12:00:00');
    d.setMonth(d.getMonth() + step);
    this.month.set(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
  }
  openForm() {
    this.editing.set(null);
    this.showForm.set(true);
  }
  async save(expense: NewExpense) {
    if (await this.store.save(expense, this.editing()?.id)) {
      this.showForm.set(false);
      if (this.month() === expense.dueDate.slice(0, 7)) await this.store.load(this.month());
      else this.month.set(expense.dueDate.slice(0, 7));
    }
  }
}
