import { formatCurrency, type CurrencyCode, type LedgerEntry } from '../types/ledger';

interface DeleteConfirmModalProps {
  entry: LedgerEntry | null;
  currency: CurrencyCode;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: (entry: LedgerEntry) => Promise<void>;
}

export function DeleteConfirmModal({
  entry,
  currency,
  deleting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!entry) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 shadow-lg">
        <h2
          id="delete-modal-title"
          className="text-lg font-semibold text-slate-900 mb-2"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Delete entry?
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-5">
          Remove <span className="font-medium text-slate-900">{entry.title}</span> (
          <span className="font-mono tabular-nums">
            {entry.type === 'income' ? '+' : '-'}
            {formatCurrency(entry.amount, currency)}
          </span>
          ) permanently from your bakery ledger. This cannot be undone.
        </p>
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void onConfirm(entry)}
            disabled={deleting}
            className="px-4 py-2 text-sm font-semibold text-white bg-red-700 rounded-lg hover:bg-red-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            {deleting ? 'Deleting...' : 'Delete Entry'}
          </button>
        </div>
      </div>
    </div>
  );
}
