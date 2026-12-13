import { Component, output, input, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Account, Category, Expense, ExpenseDraft, NewExpense } from '../../models/expense';
import { toCents } from '../../core/money';
@Component({
  selector: 'app-expense-form',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './expense-form.html',
  styleUrl: './expense-form.css',
})
export class ExpenseForm {
  readonly categories = input.required<Category[]>();
  readonly accounts = input.required<Account[]>();
  readonly month = input.required<string>();
  readonly expense = input<Expense | null>(null);
  readonly busy = input(false);
  readonly error = input('');
  readonly close = output<void>();
  readonly saveExpense = output<NewExpense>();
  readonly availableCategories = computed(() =>
    this.categories().filter((c) => !c.archived || c.id === this.expense()?.categoryId),
  );
  readonly availableAccounts = computed(() =>
    this.accounts().filter((a) => !a.archived || a.id === this.expense()?.accountId),
  );
  draft: ExpenseDraft = {
    title: '',
    description: '',
    amount: null,
    dueDate: '',
    categoryId: null,
    accountId: null,
  };
  validation = '';
  ngOnInit() {
    const e = this.expense();
    this.draft = e
      ? {
          title: e.title,
          description: e.description ?? '',
          amount: e.plannedAmountCents / 100,
          dueDate: e.dueDate,
          categoryId: e.categoryId,
          accountId: e.accountId,
        }
      : { ...this.draft, dueDate: this.month() + '-25' };
  }
  categoryLabel(category: Category) {
    const parent = this.categories().find((c) => c.id === category.parentId);
    return (
      (parent ? parent.name + ' / ' : '') +
      category.name +
      (category.archived ? ' (archivada)' : '')
    );
  }
  save() {
    if (this.busy()) return;
    const cents = toCents(this.draft.amount);
    if (!cents || !this.draft.title.trim() || !this.draft.dueDate) {
      this.validation = 'Completa el título, la fecha y un monto positivo con hasta dos decimales.';
      return;
    }
    this.validation = '';
    this.saveExpense.emit({
      title: this.draft.title.trim(),
      description: this.draft.description?.trim() || null,
      plannedAmountCents: cents,
      dueDate: this.draft.dueDate,
      categoryId: this.draft.categoryId,
      accountId: this.draft.accountId,
    });
  }
}
