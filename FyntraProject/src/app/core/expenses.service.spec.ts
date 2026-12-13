import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { ExpensesService } from './expenses.service';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';
const draft = {
  title: 'Internet',
  description: null,
  plannedAmountCents: 10000,
  dueDate: '2026-12-25',
  categoryId: null,
  accountId: null,
};
describe('ExpensesService new schema', () => {
  const user = signal<{ id: string } | null>({ id: 'user-a' });
  let chain: any;
  let result: any;
  let store: ExpensesService;
  function makeChain(getResult: () => any) {
    const target: any = {};
    for (const method of [
      'select',
      'eq',
      'gte',
      'lt',
      'order',
      'range',
      'insert',
      'update',
      'delete',
      'single',
      'in',
    ])
      target[method] = vi.fn(() => target);
    target.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve(getResult()).then(resolve);
    return target;
  }
  beforeEach(() => {
    user.set({ id: 'user-a' });
    result = { data: [], error: null };
    chain = makeChain(() => result);
    TestBed.configureTestingModule({
      providers: [
        {
          provide: SupabaseService,
          useValue: {
            client: {
              from: vi.fn((table: string) =>
                table === 'expenses' ? chain : makeChain(() => ({ data: [], error: null })),
              ),
            },
          },
        },
        { provide: AuthService, useValue: { user } },
      ],
    });
    store = TestBed.inject(ExpensesService);
  });
  it('queries owner/month and preserves integer planned and actual amounts', async () => {
    result.data = [
      {
        id: 'a',
        title: 'Internet',
        description: null,
        planned_amount_cents: 12345,
        actual_amount_cents: 12000,
        due_date: '2026-12-25',
        status: 'completed',
        account_id: null,
        category_id: null,
        paid_at: '2026-12-25T12:00:00Z',
        cancelled_at: null,
        cancellation_reason: null,
      },
    ];
    await store.load('2026-12');
    expect(chain.eq).toHaveBeenCalledWith('user_id', 'user-a');
    expect(chain.gte).toHaveBeenCalledWith('due_date', '2026-12-01');
    expect(chain.lt).toHaveBeenCalledWith('due_date', '2027-01-01');
    expect(store.items()[0].plannedAmountCents).toBe(12345);
    expect(store.items()[0].actualAmountCents).toBe(12000);
  });
  it('ignores responses belonging to a previous user', async () => {
    let finish!: (value: unknown) => void;
    chain.then = (resolve: (value: unknown) => unknown) =>
      new Promise((r) => (finish = r)).then(resolve);
    const request = store.load('2026-12');
    await Promise.resolve();
    user.set({ id: 'user-b' });
    store.reset();
    finish({ data: [{ id: 'private' }], error: null });
    await request;
    expect(store.items()).toEqual([]);
    expect(store.categories()).toEqual([]);
    expect(store.accounts()).toEqual([]);
  });
  it('ignores an older month response', async () => {
    let finish!: (value: unknown) => void;
    chain.then = (resolve: (value: unknown) => unknown) =>
      new Promise((r) => (finish = r)).then(resolve);
    const old = store.load('2026-11');
    await Promise.resolve();
    chain.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data: [], error: null }).then(resolve);
    await store.load('2026-12');
    finish({ data: [{ id: 'old' }], error: null });
    await old;
    expect(store.items()).toEqual([]);
  });
  it('inserts the new fields without inventing payment data', async () => {
    result.data = { id: 'new' };
    expect(await store.save(draft)).toBe(true);
    expect(chain.insert).toHaveBeenCalledWith({
      title: 'Internet',
      description: null,
      planned_amount_cents: 10000,
      due_date: '2026-12-25',
      account_id: null,
      category_id: null,
      user_id: 'user-a',
    });
  });
  it('rejects fractional cents before calling the backend', async () => {
    expect(await store.save({ ...draft, plannedAmountCents: 1.5 })).toBe(false);
    expect(chain.insert).not.toHaveBeenCalled();
  });
  it('records actual payment only when completing a pending expense', async () => {
    result.data = { id: 'a' };
    await store.resolve('a', {
      status: 'completed',
      actualAmountCents: 9800,
      occurredAt: '2026-12-25T12:00:00Z',
      reason: null,
    });
    expect(chain.update).toHaveBeenCalledWith({
      status: 'completed',
      actual_amount_cents: 9800,
      paid_at: '2026-12-25T12:00:00Z',
      cancelled_at: null,
      cancellation_reason: null,
    });
    expect(chain.eq).toHaveBeenCalledWith('status', 'pending');
  });
  it('cancels without recording a payment', async () => {
    result.data = { id: 'a' };
    await store.resolve('a', {
      status: 'cancelled',
      actualAmountCents: null,
      occurredAt: '2026-12-25T12:00:00Z',
      reason: 'Changed plans',
    });
    expect(chain.update).toHaveBeenCalledWith({
      status: 'cancelled',
      actual_amount_cents: null,
      paid_at: null,
      cancelled_at: '2026-12-25T12:00:00Z',
      cancellation_reason: 'Changed plans',
    });
  });
  it('clears all resolution fields when reopening', async () => {
    result.data = { id: 'a' };
    await store.reopen('a');
    expect(chain.update).toHaveBeenCalledWith({
      status: 'pending',
      actual_amount_cents: null,
      paid_at: null,
      cancelled_at: null,
      cancellation_reason: null,
    });
  });
  it('retains local records after a failed mutation', async () => {
    result = { data: null, error: { message: 'network' } };
    store.items.set([
      {
        id: 'a',
        ...draft,
        status: 'pending' as const,
        actualAmountCents: null,
        paidAt: null,
        cancelledAt: null,
        cancellationReason: null,
      },
    ]);
    expect(await store.remove('a')).toBe(false);
    expect(store.items()).toHaveLength(1);
    expect(store.error()).not.toBe('');
    expect(store.saving()).toBe(false);
  });
  it('does not write without a session', async () => {
    user.set(null);
    expect(await store.remove('a')).toBe(false);
    expect(chain.delete).not.toHaveBeenCalled();
  });
});
