import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  type BakeryProfile,
  type CurrencyCode,
  type ExpenseCategory,
  type LedgerEntry,
  type LedgerEntryInput,
  LIMITS,
  categoryToBudgetId,
  isExpenseCategory,
  isIncomeCategory,
} from '../types/ledger';
import { OperationType, db, handleFirestoreError } from './firebase';
import { buildSampleBakeryEntries } from './sampleData';

export function validateEntryInput(input: LedgerEntryInput): string | null {
  const title = input.title.trim();
  if (title.length < LIMITS.TITLE_MIN || title.length > LIMITS.TITLE_MAX) {
    return `Description must be between ${LIMITS.TITLE_MIN} and ${LIMITS.TITLE_MAX} characters.`;
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > LIMITS.AMOUNT_MAX) {
    return `Amount must be greater than 0 and up to ${LIMITS.AMOUNT_MAX.toLocaleString()}.`;
  }
  if (input.type === 'income' && !isIncomeCategory(input.category)) {
    return 'Please choose a valid income category.';
  }
  if (input.type === 'expense' && !isExpenseCategory(input.category)) {
    return 'Please choose a valid expense category.';
  }
  if (!LIMITS.ENTRY_DATE_REGEX.test(input.entryDate)) {
    return 'Please provide a valid date (YYYY-MM-DD).';
  }
  if (input.counterparty.trim().length > LIMITS.COUNTERPARTY_MAX) {
    return `Customer/vendor name must be ${LIMITS.COUNTERPARTY_MAX} characters or fewer.`;
  }
  if (input.notes.trim().length > LIMITS.NOTES_MAX) {
    return `Notes must be ${LIMITS.NOTES_MAX} characters or fewer.`;
  }
  return null;
}

function sanitizeEntryPayload(uid: string, input: LedgerEntryInput) {
  return {
    ownerId: uid,
    type: input.type,
    title: input.title.trim().slice(0, LIMITS.TITLE_MAX),
    amount: Math.round(input.amount * 100) / 100,
    category: input.category,
    entryDate: input.entryDate,
    paymentMethod: input.paymentMethod,
    status: input.status,
    counterparty: input.counterparty.trim().slice(0, LIMITS.COUNTERPARTY_MAX),
    notes: input.notes.trim().slice(0, LIMITS.NOTES_MAX),
  };
}

export async function ensureBakeryProfile(
  uid: string,
  displayName?: string | null
): Promise<BakeryProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as BakeryProfile;
    }
    const defaultName = displayName?.trim()
      ? `${displayName.trim().split(/\s+/)[0]}'s Bakery`.slice(0, LIMITS.BAKERY_NAME_MAX)
      : 'My Artisan Bakery';
    const profilePayload = {
      ownerId: uid,
      bakeryName: defaultName,
      currency: 'INR' as CurrencyCode,
      monthlyRevenueTarget: 15000,
      monthlyExpenseBudget: 9000,
      sampleSeeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, profilePayload);
    return {
      ownerId: uid,
      bakeryName: defaultName,
      currency: 'INR',
      monthlyRevenueTarget: 15000,
      monthlyExpenseBudget: 9000,
      sampleSeeded: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateBakeryProfile(
  uid: string,
  patch: Pick<
    BakeryProfile,
    'bakeryName' | 'currency' | 'monthlyRevenueTarget' | 'monthlyExpenseBudget'
  >
): Promise<void> {
  const path = `users/${uid}`;
  const name = patch.bakeryName.trim().slice(0, LIMITS.BAKERY_NAME_MAX);
  if (name.length < LIMITS.BAKERY_NAME_MIN) {
    throw new Error('Bakery name is required.');
  }
  const revTarget = Math.min(
    Math.max(0, Number.isFinite(patch.monthlyRevenueTarget) ? patch.monthlyRevenueTarget : 0),
    LIMITS.TARGET_MAX
  );
  const expBudget = Math.min(
    Math.max(0, Number.isFinite(patch.monthlyExpenseBudget) ? patch.monthlyExpenseBudget : 0),
    LIMITS.TARGET_MAX
  );
  try {
    await updateDoc(doc(db, 'users', uid), {
      bakeryName: name,
      currency: patch.currency,
      monthlyRevenueTarget: Math.round(revTarget * 100) / 100,
      monthlyExpenseBudget: Math.round(expBudget * 100) / 100,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createLedgerEntry(uid: string, input: LedgerEntryInput): Promise<void> {
  const validationError = validateEntryInput(input);
  if (validationError) throw new Error(validationError);

  const entryRef = doc(collection(db, 'users', uid, 'entries'));
  const path = `users/${uid}/entries/${entryRef.id}`;
  try {
    await setDoc(entryRef, {
      ...sanitizeEntryPayload(uid, input),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLedgerEntry(
  uid: string,
  entryId: string,
  input: LedgerEntryInput
): Promise<void> {
  const validationError = validateEntryInput(input);
  if (validationError) throw new Error(validationError);

  const path = `users/${uid}/entries/${entryId}`;
  try {
    const clean = sanitizeEntryPayload(uid, input);
    await updateDoc(doc(db, 'users', uid, 'entries', entryId), {
      type: clean.type,
      title: clean.title,
      amount: clean.amount,
      category: clean.category,
      entryDate: clean.entryDate,
      paymentMethod: clean.paymentMethod,
      status: clean.status,
      counterparty: clean.counterparty,
      notes: clean.notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLedgerEntry(uid: string, entryId: string): Promise<void> {
  const path = `users/${uid}/entries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'entries', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCategoryBudget(
  uid: string,
  category: ExpenseCategory,
  monthlyLimit: number,
  exists: boolean
): Promise<void> {
  const budgetId = categoryToBudgetId(category);
  const path = `users/${uid}/budgets/${budgetId}`;
  const safeLimit = Math.min(
    Math.max(0, Number.isFinite(monthlyLimit) ? Math.round(monthlyLimit * 100) / 100 : 0),
    LIMITS.BUDGET_MAX
  );
  try {
    const ref = doc(db, 'users', uid, 'budgets', budgetId);
    if (exists) {
      await updateDoc(ref, {
        monthlyLimit: safeLimit,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        category,
        monthlyLimit: safeLimit,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, exists ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function seedSampleBakeryData(
  uid: string,
  profile: BakeryProfile
): Promise<void> {
  if (profile.sampleSeeded) return;
  const path = `users/${uid}/entries`;
  try {
    const batch = writeBatch(db);
    const samples = buildSampleBakeryEntries();
    for (const item of samples) {
      const ref = doc(collection(db, 'users', uid, 'entries'));
      batch.set(ref, {
        ...sanitizeEntryPayload(uid, item),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'users', uid), {
      sampleSeeded: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function escapeCSV(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportEntriesToCSV(
  entries: LedgerEntry[],
  bakeryName: string,
  currency: CurrencyCode
): void {
  const header = [
    'Date',
    'Type',
    'Description',
    'Category',
    `Amount (${currency})`,
    'Signed Amount',
    'Payment Method',
    'Status',
    'Customer / Vendor',
    'Notes',
  ];
  const rows = entries.map((e) => [
    escapeCSV(e.entryDate),
    escapeCSV(e.type === 'income' ? 'Income' : 'Expense'),
    escapeCSV(e.title),
    escapeCSV(e.category),
    escapeCSV(e.amount.toFixed(2)),
    escapeCSV((e.type === 'income' ? e.amount : -e.amount).toFixed(2)),
    escapeCSV(e.paymentMethod),
    escapeCSV(e.status),
    escapeCSV(e.counterparty),
    escapeCSV(e.notes),
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const slug = bakeryName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bakery';
  triggerDownload(`${slug}-ledger.csv`, csv);
}

export function exportPLReportToCSV(
  bakeryName: string,
  periodLabel: string,
  currency: CurrencyCode,
  incomeByCategory: { category: string; total: number }[],
  expenseByCategory: { category: string; total: number }[],
  totalIncome: number,
  totalExpense: number
): void {
  const netProfit = totalIncome - totalExpense;
  const margin = totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : '0.0';
  const lines: string[] = [
    `${escapeCSV(bakeryName)} — Profit & Loss Statement`,
    `Period,${escapeCSV(periodLabel)}`,
    `Currency,${escapeCSV(currency)}`,
    '',
    'Section,Category,Amount',
    ...incomeByCategory.map((i) => `Income,${escapeCSV(i.category)},${i.total.toFixed(2)}`),
    `Income,Total Income,${totalIncome.toFixed(2)}`,
    '',
    ...expenseByCategory.map((e) => `Expense,${escapeCSV(e.category)},${e.total.toFixed(2)}`),
    `Expense,Total Expenses,${totalExpense.toFixed(2)}`,
    '',
    `Summary,Net Profit,${netProfit.toFixed(2)}`,
    `Summary,Profit Margin (%),${margin}%`,
  ];
  const slug = bakeryName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bakery';
  triggerDownload(`${slug}-profit-and-loss.csv`, lines.join('\n'));
}
