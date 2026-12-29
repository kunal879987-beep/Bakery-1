export type EntryType = 'income' | 'expense';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'INR' | 'JPY';

export type PaymentMethod = 'Card' | 'Cash' | 'Bank Transfer' | 'Check' | 'POS';

export type EntryStatus = 'Cleared' | 'Pending';

export const INCOME_CATEGORIES = [
  'Retail Sales',
  'Custom Cakes',
  'Wholesale',
  'Catering',
  'Beverages',
  'Gift Cards',
  'Other Income',
] as const;

export const EXPENSE_CATEGORIES = [
  'Ingredients',
  'Packaging',
  'Payroll',
  'Rent & Utilities',
  'Equipment',
  'Marketing',
  'Delivery',
  'Other Expense',
] as const;

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type LedgerCategory = IncomeCategory | ExpenseCategory;

export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'Card',
  'Cash',
  'Bank Transfer',
  'Check',
  'POS',
] as const;

export const ENTRY_STATUSES: readonly EntryStatus[] = ['Cleared', 'Pending'] as const;

export const CURRENCIES: readonly { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'INR', label: 'Indian Rupee (INR)', symbol: '₹' },
  { code: 'USD', label: 'US Dollar (USD)', symbol: '$' },
  { code: 'EUR', label: 'Euro (EUR)', symbol: '€' },
  { code: 'GBP', label: 'British Pound (GBP)', symbol: '£' },
  { code: 'CAD', label: 'Canadian Dollar (CAD)', symbol: 'CA$' },
  { code: 'AUD', label: 'Australian Dollar (AUD)', symbol: 'A$' },
  { code: 'JPY', label: 'Japanese Yen (JPY)', symbol: '¥' },
] as const;

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  BAKERY_NAME_MIN: 1,
  BAKERY_NAME_MAX: 80,
  TITLE_MIN: 1,
  TITLE_MAX: 120,
  COUNTERPARTY_MAX: 80,
  NOTES_MAX: 300,
  AMOUNT_MAX: 9999999.99,
  TARGET_MAX: 10000000,
  BUDGET_MAX: 1000000,
  ENTRY_DATE_REGEX: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface BakeryProfile {
  ownerId: string;
  bakeryName: string;
  currency: CurrencyCode;
  monthlyRevenueTarget: number;
  monthlyExpenseBudget: number;
  sampleSeeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LedgerEntry {
  id: string;
  ownerId: string;
  type: EntryType;
  title: string;
  amount: number;
  category: LedgerCategory;
  entryDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  status: EntryStatus;
  counterparty: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LedgerEntryInput {
  type: EntryType;
  title: string;
  amount: number;
  category: LedgerCategory;
  entryDate: string;
  paymentMethod: PaymentMethod;
  status: EntryStatus;
  counterparty: string;
  notes: string;
}

export interface CategoryBudget {
  id: string;
  ownerId: string;
  category: ExpenseCategory;
  monthlyLimit: number;
  updatedAt?: unknown;
}

export type AppView = 'overview' | 'ledger' | 'categories' | 'reports' | 'settings';

export type PeriodPreset = 'this_month' | 'last_30' | 'last_90' | 'all';

export function categoryToBudgetId(category: ExpenseCategory): string {
  return category.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
}

export function isIncomeCategory(cat: string): cat is IncomeCategory {
  return (INCOME_CATEGORIES as readonly string[]).includes(cat);
}

export function isExpenseCategory(cat: string): cat is ExpenseCategory {
  return (EXPENSE_CATEGORIES as readonly string[]).includes(cat);
}

export function formatCurrency(amount: number, currency: CurrencyCode, compact = false): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: currency === 'JPY' ? 0 : compact && Math.abs(safeAmount) >= 1000 ? 0 : 2,
      maximumFractionDigits: currency === 'JPY' ? 0 : compact && Math.abs(safeAmount) >= 1000 ? 1 : 2,
      notation: compact && Math.abs(safeAmount) >= 10000 ? 'compact' : 'standard',
    }).format(safeAmount);
  } catch {
    return `${currency} ${safeAmount.toFixed(2)}`;
  }
}

export function formatShortDate(isoDate: string): string {
  if (!LIMITS.ENTRY_DATE_REGEX.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(dt);
}

export function formatMonthLabel(monthKey: string): string {
  // monthKey: YYYY-MM
  const parts = monthKey.split('-');
  if (parts.length !== 2) return monthKey;
  const y = Number(parts[0]);
  const m = Number(parts[1]);
  const dt = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(dt);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysAgoISO(daysAgo: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - daysAgo);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function filterEntriesByPeriod(entries: LedgerEntry[], period: PeriodPreset): LedgerEntry[] {
  if (period === 'all') return entries;
  const today = new Date();
  if (period === 'this_month') {
    const prefix = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    return entries.filter((e) => e.entryDate.startsWith(prefix));
  }
  const days = period === 'last_30' ? 30 : 90;
  const cutoff = getDaysAgoISO(days);
  return entries.filter((e) => e.entryDate >= cutoff);
}

export function getPeriodLabel(period: PeriodPreset): string {
  const now = new Date();
  switch (period) {
    case 'this_month':
      return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(now);
    case 'last_30':
      return 'Last 30 Days';
    case 'last_90':
      return 'Last 90 Days';
    case 'all':
      return 'All Time';
  }
}
