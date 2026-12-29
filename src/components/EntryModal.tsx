import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  type CurrencyCode,
  type EntryStatus,
  type EntryType,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  LIMITS,
  type LedgerCategory,
  type LedgerEntry,
  type LedgerEntryInput,
  PAYMENT_METHODS,
  type PaymentMethod,
  ENTRY_STATUSES,
  getTodayISO,
} from '../types/ledger';
import { validateEntryInput } from '../lib/ledgerService';

interface EntryModalProps {
  open: boolean;
  initialEntry: LedgerEntry | null;
  defaultType?: EntryType;
  currency: CurrencyCode;
  saving: boolean;
  onClose: () => void;
  onSave: (input: LedgerEntryInput, editId: string | null) => Promise<void>;
}

export function EntryModal({
  open,
  initialEntry,
  defaultType = 'income',
  currency,
  saving,
  onClose,
  onSave,
}: EntryModalProps) {
  const [type, setType] = useState<EntryType>(defaultType);
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<LedgerCategory>(INCOME_CATEGORIES[0]);
  const [entryDate, setEntryDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [status, setStatus] = useState<EntryStatus>('Cleared');
  const [counterparty, setCounterparty] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialEntry) {
      setType(initialEntry.type);
      setTitle(initialEntry.title);
      setAmountStr(String(initialEntry.amount));
      setCategory(initialEntry.category);
      setEntryDate(initialEntry.entryDate);
      setPaymentMethod(initialEntry.paymentMethod);
      setStatus(initialEntry.status);
      setCounterparty(initialEntry.counterparty);
      setNotes(initialEntry.notes);
    } else {
      setType(defaultType);
      setTitle('');
      setAmountStr('');
      setCategory(defaultType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
      setEntryDate(getTodayISO());
      setPaymentMethod(defaultType === 'income' ? 'POS' : 'Card');
      setStatus('Cleared');
      setCounterparty('');
      setNotes('');
    }
    setError(null);
  }, [open, initialEntry, defaultType]);

  if (!open) return null;

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleTypeChange = (nextType: EntryType) => {
    setType(nextType);
    const nextList = nextType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!(nextList as readonly string[]).includes(category)) {
      setCategory(nextList[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountStr);
    const payload: LedgerEntryInput = {
      type,
      title,
      amount: numericAmount,
      category,
      entryDate,
      paymentMethod,
      status,
      counterparty,
      notes,
    };
    const validationErr = validateEntryInput(payload);
    if (validationErr) {
      setError(validationErr);
      return;
    }
    setError(null);
    try {
      await onSave(payload, initialEntry ? initialEntry.id : null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save entry.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2
            id="entry-modal-title"
            className="text-lg font-semibold text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {initialEntry ? 'Edit Entry' : 'Add Entry'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-5">
          {/* Type segmented toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`py-2 px-4 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                type === 'income'
                  ? 'bg-white text-emerald-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Income
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`py-2 px-4 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                type === 'expense'
                  ? 'bg-white text-red-800 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Expense
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="entry-amount"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Amount ({currency})
              </label>
              <input
                id="entry-amount"
                type="number"
                step="0.01"
                min="0.01"
                max={LIMITS.AMOUNT_MAX}
                required
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="entry-date"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Date
              </label>
              <input
                id="entry-date"
                type="date"
                required
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="entry-title"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Description
            </label>
            <input
              id="entry-title"
              type="text"
              required
              maxLength={LIMITS.TITLE_MAX}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === 'income'
                  ? 'e.g. Saturday morning retail pastry sales'
                  : 'e.g. Organic bread flour — 10 × 50lb sacks'
              }
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="entry-category"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Category
              </label>
              <select
                id="entry-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as LedgerCategory)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="entry-method"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Payment method
              </label>
              <select
                id="entry-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="entry-counterparty"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                {type === 'income' ? 'Customer (optional)' : 'Supplier / vendor (optional)'}
              </label>
              <input
                id="entry-counterparty"
                type="text"
                maxLength={LIMITS.COUNTERPARTY_MAX}
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                placeholder={type === 'income' ? 'e.g. Alder Coffee Roasters' : 'e.g. Central Milling Co.'}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="entry-status"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Status
              </label>
              <select
                id="entry-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as EntryStatus)}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
              >
                {ENTRY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="entry-notes"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Notes or invoice reference (optional)
            </label>
            <textarea
              id="entry-notes"
              rows={2}
              maxLength={LIMITS.NOTES_MAX}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Invoice number, batch details, or settlement memo..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900 resize-none"
            />
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : initialEntry ? 'Save Changes' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
