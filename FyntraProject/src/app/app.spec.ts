import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi } from 'vitest';
import { By } from '@angular/platform-browser';
import { App } from './app';
import { AuthService } from './core/auth.service';
import { ExpensesService } from './core/expenses.service';
import { ExpenseForm } from './components/expense-form/expense-form';
import { Expense } from './models/expense';
describe('App authenticated flow', () => {
  let auth: any;
  let store: any;
  beforeEach(async () => {
    auth = {
      configured: true,
      ready: signal(true),
      user: signal<any>({ id: 'a', email: 'a@example.com' }),
      recovering: signal(false),
      busy: signal(false),
      error: signal(''),
      message: signal(''),
      signOut: vi.fn(),
    };
    store = {
      items: signal<Expense[]>([]),
      categories: signal([]),
      accounts: signal([]),
      loading: signal(false),
      saving: signal(false),
      error: signal(''),
      reset: vi.fn(),
      load: vi.fn(async () => {}),
      save: vi.fn(async () => true),
      resolve: vi.fn(async () => true),
      reopen: vi.fn(async () => true),
      remove: vi.fn(async () => true),
    };
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: ExpensesService, useValue: store },
      ],
    }).compileComponents();
  });
  it('requires authentication before showing financial data', async () => {
    auth.user.set(null);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('app-auth-panel')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('app-expense-list')).toBeNull();
    expect(store.reset).toHaveBeenCalled();
  });
  it('loads the selected month and supports navigation', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.componentInstance.month.set('2026-12');
    await fixture.whenStable();
    expect(store.load).toHaveBeenCalledWith('2026-12');
    fixture.nativeElement.querySelectorAll('app-sidebar nav button')[1].click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('app-category-breakdown')).toBeNull();
    fixture.nativeElement.querySelector('[aria-label="Mes siguiente"]').click();
    await fixture.whenStable();
    expect(store.load).toHaveBeenCalledWith('2027-01');
  });
  it('keeps the form and draft open after a failed save', async () => {
    store.save.mockResolvedValue(false);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.nativeElement.querySelector('app-page-heading button').click();
    await fixture.whenStable();
    const form = fixture.debugElement.query(By.directive(ExpenseForm))
      .componentInstance as ExpenseForm;
    form.draft = {
      title: 'Internet',
      description: '',
      amount: 100,
      dueDate: '2026-12-25',
      categoryId: null,
      accountId: null,
    };
    form.save();
    await fixture.whenStable();
    expect(store.save).toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('app-expense-form')).toBeTruthy();
    expect(form.draft.title).toBe('Internet');
  });
  it('closes the form only after a successful persistent write', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.componentInstance.openForm();
    await fixture.whenStable();
    await fixture.componentInstance.save({
      title: 'Internet',
      description: null,
      plannedAmountCents: 10000,
      dueDate: '2026-12-25',
      categoryId: null,
      accountId: null,
    });
    await fixture.whenStable();
    expect(fixture.componentInstance.showForm()).toBe(false);
    expect(store.load).toHaveBeenCalledWith('2026-12');
  });
  it('requires confirmation before deleting a record', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const draft = {
      title: 'Internet',
      description: null,
      plannedAmountCents: 10000,
      dueDate: '2026-12-25',
      categoryId: null,
      accountId: null,
    };
    const expense = {
      id: 'a',
      ...draft,
      status: 'pending' as const,
      actualAmountCents: null,
      paidAt: null,
      cancelledAt: null,
      cancellationReason: null,
    };
    fixture.componentInstance.deleting.set(expense);
    await fixture.whenStable();
    expect(store.remove).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.delete-dialog')).toBeTruthy();
    await fixture.componentInstance.remove();
    await fixture.whenStable();
    expect(store.remove).toHaveBeenCalledWith('a');
    expect(fixture.componentInstance.deleting()).toBeNull();
  });
  it('separates pending, actual and cancelled amounts in the summary', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.componentInstance.month.set('2026-12');
    await fixture.whenStable();
    const draft = {
      title: 'Internet',
      description: null,
      plannedAmountCents: 10000,
      dueDate: '2026-12-25',
      categoryId: null,
      accountId: null,
    };
    const expense = {
      id: 'a',
      ...draft,
      status: 'pending' as const,
      actualAmountCents: null,
      paidAt: null,
      cancelledAt: null,
      cancellationReason: null,
    };
    store.items.set([
      expense,
      { ...expense, id: 'b', status: 'completed', actualAmountCents: 9000 },
      { ...expense, id: 'c', status: 'cancelled' },
    ]);
    await fixture.whenStable();
    expect(fixture.componentInstance.total()).toBe(300);
    expect(fixture.componentInstance.pendingAmount()).toBe(100);
    expect(fixture.componentInstance.paid()).toBe(90);
    expect(fixture.componentInstance.cancelledAmount()).toBe(100);
  });
});
