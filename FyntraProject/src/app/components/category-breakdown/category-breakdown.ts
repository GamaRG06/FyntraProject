import { Component, input, computed } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Category, Expense } from '../../models/expense';
@Component({
  selector: 'app-category-breakdown',
  standalone: true,
  imports: [CurrencyPipe],
  templateUrl: './category-breakdown.html',
  styleUrl: './category-breakdown.css',
})
export class CategoryBreakdown {
  readonly categories = input.required<Category[]>();
  readonly expenses = input.required<Expense[]>();
  readonly groups = computed(() => {
    const groups = new Map<string, { id: string; name: string; color: string; cents: number }>();
    for (const expense of this.expenses()) {
      if (expense.status === 'cancelled') continue;
      const selected = this.categories().find((c) => c.id === expense.categoryId);
      const category = this.categories().find((c) => c.id === selected?.parentId) ?? selected;
      const id = category?.id ?? 'uncategorized';
      const group = groups.get(id) ?? {
        id,
        name: category?.name ?? 'Sin categoría',
        color: category?.color ?? '#b6c2aa',
        cents: 0,
      };
      group.cents += expense.plannedAmountCents;
      groups.set(id, group);
    }
    return [...groups.values()];
  });
  readonly total = computed(() => this.groups().reduce((sum, g) => sum + g.cents, 0) / 100);
  readonly gradient = computed(() => {
    let end = 0;
    return (
      'conic-gradient(' +
      this.groups()
        .map((g) => {
          const start = end;
          end += this.total() ? (g.cents / (this.total() * 100)) * 100 : 0;
          return g.color + ' ' + start + '% ' + end + '%';
        })
        .join(',') +
      ')'
    );
  });
}
