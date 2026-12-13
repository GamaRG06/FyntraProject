import { Injectable, inject, signal } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { AuthService } from './auth.service';
import { Account, Category, Expense, ExpenseResolution, NewExpense } from '../models/expense';
import { MAX_AMOUNT_CENTS } from './money';
interface ExpenseRow {
  id: string;
  title: string;
  description: string | null;
  planned_amount_cents: number;
  actual_amount_cents: number | null;
  due_date: string;
  status: Expense['status'];
  account_id: string | null;
  category_id: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
}
interface CategoryRow {
  id: string;
  name: string;
  color: string;
  parent_id: string | null;
  archived: boolean;
}
const columns =
  'id,title,description,planned_amount_cents,actual_amount_cents,due_date,status,account_id,category_id,paid_at,cancelled_at,cancellation_reason';
const fromRow = (r: ExpenseRow): Expense => ({
  id: r.id,
  title: r.title,
  description: r.description,
  plannedAmountCents: r.planned_amount_cents,
  actualAmountCents: r.actual_amount_cents,
  dueDate: r.due_date,
  status: r.status,
  accountId: r.account_id,
  categoryId: r.category_id,
  paidAt: r.paid_at,
  cancelledAt: r.cancelled_at,
  cancellationReason: r.cancellation_reason,
});
@Injectable({ providedIn: 'root' })
export class ExpensesService {
  private readonly backend = inject(SupabaseService);
  private readonly auth = inject(AuthService);
  readonly items = signal<Expense[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly accounts = signal<Account[]>([]);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly error = signal('');
  private revision = 0;
  reset() {
    this.revision++;
    this.items.set([]);
    this.categories.set([]);
    this.accounts.set([]);
    this.loading.set(false);
    this.error.set('');
  }
  async load(month: string) {
    const revision = ++this.revision;
    const userId = this.auth.user()?.id;
    this.items.set([]);
    this.categories.set([]);
    this.accounts.set([]);
    this.error.set('');
    if (!userId || !this.backend.client) {
      this.loading.set(false);
      return;
    }
    this.loading.set(true);
    try {
      const [expenses, categories, accounts] = await Promise.all([
        this.readRows('expenses', columns, userId, month),
        this.readRows('categories', 'id,name,color,parent_id,archived', userId),
        this.readRows('accounts', 'id,title,type,archived', userId),
      ]);
      if (revision !== this.revision || this.auth.user()?.id !== userId) return;
      this.items.set((expenses as ExpenseRow[]).map(fromRow));
      this.categories.set(
        (categories as CategoryRow[]).map((c) => ({
          id: c.id,
          name: c.name,
          color: c.color,
          parentId: c.parent_id,
          archived: c.archived,
        })),
      );
      this.accounts.set(accounts as Account[]);
    } catch {
      if (revision === this.revision && this.auth.user()?.id === userId)
        this.error.set(
          'No pudimos cargar tus gastos, cuentas y categorías. Verifica la conexión y que el nuevo esquema esté creado en Supabase.',
        );
    } finally {
      if (revision === this.revision) this.loading.set(false);
    }
  }
  private async readRows(
    table: string,
    fields: string,
    userId: string,
    month?: string,
  ): Promise<unknown[]> {
    const client = this.backend.client!;
    const rows: unknown[] = [];
    for (let offset = 0; ; offset += 500) {
      let query = client.from(table).select(fields).eq('user_id', userId);
      if (month) {
        const [year, number] = month.split('-').map(Number);
        const next = new Date(year, number, 1);
        const end = next.getFullYear() + '-' + String(next.getMonth() + 1).padStart(2, '0') + '-01';
        query = query
          .gte('due_date', month + '-01')
          .lt('due_date', end)
          .order('due_date');
      }
      const { data, error } = await query.order('id').range(offset, offset + 499);
      if (error) throw error;
      if (this.auth.user()?.id !== userId) return [];
      rows.push(...data);
      if (data.length < 500) return rows;
    }
  }
  async save(expense: NewExpense, id?: string) {
    return this.mutate(async (client, userId) => {
      if (
        !expense.title.trim() ||
        expense.title.trim().length > 80 ||
        !Number.isSafeInteger(expense.plannedAmountCents) ||
        expense.plannedAmountCents <= 0 ||
        expense.plannedAmountCents > MAX_AMOUNT_CENTS
      )
        throw new Error('Invalid expense');
      const payload = {
        title: expense.title.trim(),
        description: expense.description?.trim() || null,
        planned_amount_cents: expense.plannedAmountCents,
        due_date: expense.dueDate,
        account_id: expense.accountId || null,
        category_id: expense.categoryId || null,
      };
      const query = id
        ? client.from('expenses').update(payload).eq('id', id).eq('user_id', userId)
        : client.from('expenses').insert({ ...payload, user_id: userId });
      const { data, error } = await query.select('id').single();
      if (error || !data) throw error ?? new Error('Not found');
    });
  }
  async resolve(id: string, resolution: ExpenseResolution) {
    return this.mutate(async (client, userId) => {
      if (!Number.isFinite(Date.parse(resolution.occurredAt))) throw new Error('Invalid date');
      if (
        resolution.status === 'completed' &&
        (!Number.isSafeInteger(resolution.actualAmountCents) ||
          resolution.actualAmountCents! <= 0 ||
          resolution.actualAmountCents! > MAX_AMOUNT_CENTS)
      )
        throw new Error('Invalid amount');
      const { data, error } = await client
        .from('expenses')
        .update({
          status: resolution.status,
          actual_amount_cents:
            resolution.status === 'completed' ? resolution.actualAmountCents : null,
          paid_at: resolution.status === 'completed' ? resolution.occurredAt : null,
          cancelled_at: resolution.status === 'cancelled' ? resolution.occurredAt : null,
          cancellation_reason:
            resolution.status === 'cancelled' ? resolution.reason?.trim() || null : null,
        })
        .eq('id', id)
        .eq('user_id', userId)
        .eq('status', 'pending')
        .select('id')
        .single();
      if (error || !data) throw error ?? new Error('Expense is no longer pending');
    });
  }
  async reopen(id: string) {
    return this.mutate(async (client, userId) => {
      const { data, error } = await client
        .from('expenses')
        .update({
          status: 'pending',
          actual_amount_cents: null,
          paid_at: null,
          cancelled_at: null,
          cancellation_reason: null,
        })
        .eq('id', id)
        .eq('user_id', userId)
        .in('status', ['completed', 'cancelled'])
        .select('id')
        .single();
      if (error || !data) throw error ?? new Error('Not found');
    });
  }
  async remove(id: string) {
    return this.mutate(async (client, userId) => {
      const { data, error } = await client
        .from('expenses')
        .delete()
        .eq('id', id)
        .eq('user_id', userId)
        .select('id')
        .single();
      if (error || !data) throw error ?? new Error('Not found');
    });
  }
  private async mutate(
    operation: (client: NonNullable<SupabaseService['client']>, userId: string) => Promise<void>,
  ) {
    const userId = this.auth.user()?.id;
    const client = this.backend.client;
    if (!userId || !client || this.saving()) return false;
    this.saving.set(true);
    this.error.set('');
    try {
      await operation(client, userId);
      return this.auth.user()?.id === userId;
    } catch {
      if (this.auth.user()?.id === userId)
        this.error.set(
          'No pudimos confirmar el cambio. Vuelve a cargar tus gastos antes de reintentarlo.',
        );
      return false;
    } finally {
      this.saving.set(false);
    }
  }
}
