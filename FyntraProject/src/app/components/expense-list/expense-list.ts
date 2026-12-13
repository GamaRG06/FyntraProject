import { Component, input, output, computed } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Account, Category, Expense } from '../../models/expense';
@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [CurrencyPipe],
  templateUrl: './expense-list.html',
  styleUrl: './expense-list.css',
})
export class ExpenseList {
  readonly expenses = input.required<Expense[]>();
  readonly categories = input.required<Category[]>();
  readonly accounts = input.required<Account[]>();
  readonly monthLabel = input.required<string>();
  readonly filter = input.required<string>();
  readonly busy = input(false);
  readonly filterChange = output<string>();
  readonly editExpense = output<Expense>();
  readonly deleteExpense = output<Expense>();
  readonly newExpense = output<void>();
  readonly completeExpense = output<Expense>();
  readonly cancelExpense = output<Expense>();
  readonly reopenExpense = output<Expense>();
  readonly visible = computed(() =>
    this.expenses()
      .filter(
        (e) =>
          this.filter() === 'Todos' ||
          e.status ===
            (
              { Pendientes: 'pending', Realizados: 'completed', Cancelados: 'cancelled' } as Record<
                string,
                string
              >
            )[this.filter()],
      )
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
  );
  categoryName(id: string | null) {
    const category = this.categories().find((c) => c.id === id);
    const parent = this.categories().find((c) => c.id === category?.parentId);
    return category ? (parent ? parent.name + ' / ' : '') + category.name : 'Sin categoría';
  }
  accountName(id: string | null) {
    return this.accounts().find((a) => a.id === id)?.title ?? 'Sin cuenta';
  }
  statusLabel(status: Expense['status']) {
    return { pending: 'Pendiente', completed: 'Realizado', cancelled: 'Cancelado' }[status];
  }
}
