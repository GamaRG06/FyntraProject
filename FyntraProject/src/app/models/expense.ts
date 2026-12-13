export type ExpenseStatus = 'pending' | 'completed' | 'cancelled';
export interface Expense {
  id: string;
  title: string;
  description: string | null;
  plannedAmountCents: number;
  actualAmountCents: number | null;
  dueDate: string;
  status: ExpenseStatus;
  accountId: string | null;
  categoryId: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
}
export type NewExpense = Pick<
  Expense,
  'title' | 'description' | 'plannedAmountCents' | 'dueDate' | 'accountId' | 'categoryId'
>;
export type ExpenseDraft = Omit<NewExpense, 'plannedAmountCents'> & { amount: number | null };
export interface Category {
  id: string;
  name: string;
  color: string;
  parentId: string | null;
  archived: boolean;
}
export interface Account {
  id: string;
  title: string;
  type: 'debit' | 'savings' | 'credit' | 'budget';
  archived: boolean;
}
export interface ExpenseResolution {
  status: 'completed' | 'cancelled';
  actualAmountCents: number | null;
  occurredAt: string;
  reason: string | null;
}
