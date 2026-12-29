import { useMemo, useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import {
  type BakeryProfile,
  type CategoryBudget,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
  INCOME_CATEGORIES,
  type LedgerEntry,
  LIMITS,
  formatCurrency,
} from '../types/ledger';

interface CategoriesViewProps {
  entries: LedgerEntry[];
  budgets: CategoryBudget[];
  profile: BakeryProfile;
  onSaveBudget: (category: ExpenseCategory, limit: number, exists: boolean) => Promise<void>;
}

export function CategoriesView({
  entries,
  budgets,
  profile,
  onSaveBudget,
}: CategoriesViewProps) {
  const [editingCat, setEditingCat] = useState<ExpenseCategory | null>(null);
  const [limitDraft, setLimitDraft] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monthPrefix = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }, []);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date());
  }, []);

  const budgetMap = useMemo(() => {
    const m = new Map<ExpenseCategory, CategoryBudget>();
    for (const b of budgets) m.set(b.category, b);
    return m;
  }, [budgets]);

  const { expenseThisMonth, expenseAllTime, incomeThisMonth, incomeAllTime, totalIncomeAll } =
    useMemo(() => {
      const expM = new Map<string, number>();
      const expA = new Map<string, number>();
      const incM = new Map<string, number>();
      const incA = new Map<string, number>();
      let totInc = 0;

      for (const e of entries) {
        const isCurrentMonth = e.entryDate.startsWith(monthPrefix);
        if (e.type === 'expense') {
          expA.set(e.category, (expA.get(e.category) ?? 0) + e.amount);
          if (isCurrentMonth) expM.set(e.category, (expM.get(e.category) ?? 0) + e.amount);
        } else {
          totInc += e.amount;
          incA.set(e.category, (incA.get(e.category) ?? 0) + e.amount);
          if (isCurrentMonth) incM.set(e.category, (incM.get(e.category) ?? 0) + e.amount);
        }
      }

      return {
        expenseThisMonth: expM,
        expenseAllTime: expA,
        incomeThisMonth: incM,
        incomeAllTime: incA,
        totalIncomeAll: totInc,
      };
    }, [entries, monthPrefix]);

  const startEdit = (category: ExpenseCategory) => {
    const existing = budgetMap.get(category);
    setEditingCat(category);
    setLimitDraft(existing ? String(existing.monthlyLimit) : '');
    setError(null);
  };

  const commitEdit = async (category: ExpenseCategory) => {
    const numeric = Number(limitDraft || '0');
    if (!Number.isFinite(numeric) || numeric < 0 || numeric > LIMITS.BUDGET_MAX) {
      setError(`Budget must be between 0 and ${LIMITS.BUDGET_MAX.toLocaleString()}.`);
      return;
    }
    setSavingCat(true);
    setError(null);
    try {
      const exists = budgetMap.has(category);
      await onSaveBudget(category, numeric, exists);
      setEditingCat(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save budget.');
    } finally {
      setSavingCat(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Expense categories & monthly budgets */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2
              className="text-base font-semibold text-slate-900"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Expense Categories &amp; Budgets
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare {monthLabel} spending against optional monthly caps
            </p>
          </div>
          {error && (
            <p className="text-xs text-red-700" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {EXPENSE_CATEGORIES.map((category) => {
            const spentMonth = expenseThisMonth.get(category) ?? 0;
            const spentTotal = expenseAllTime.get(category) ?? 0;
            const cap = budgetMap.get(category)?.monthlyLimit ?? 0;
            const pct = cap > 0 ? Math.min(100, (spentMonth / cap) * 100) : 0;
            const statusText =
              cap <= 0
                ? 'No cap set'
                : spentMonth > cap
                  ? 'Over budget'
                  : spentMonth >= cap * 0.8
                    ? 'Approaching cap'
                    : 'Within budget';
            const isEditing = editingCat === category;

            return (
              <div key={category} className="px-6 py-4 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{category}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      <span className="font-mono tabular-nums">
                        {formatCurrency(spentMonth, profile.currency)}
                      </span>{' '}
                      this month
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatCurrency(spentTotal, profile.currency)}
                      </span>{' '}
                      all time
                      {cap > 0 && (
                        <>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                          <span
                            className={
                              spentMonth > cap
                                ? 'text-red-700 font-medium'
                                : spentMonth >= cap * 0.8
                                  ? 'text-amber-700 font-medium'
                                  : 'text-emerald-800'
                            }
                          >
                            {statusText}
                          </span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          max={LIMITS.BUDGET_MAX}
                          step="1"
                          value={limitDraft}
                          onChange={(e) => setLimitDraft(e.target.value)}
                          placeholder="0"
                          aria-label={`Monthly budget for ${category}`}
                          className="w-28 px-2.5 py-1.5 text-xs font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => void commitEdit(category)}
                          disabled={savingCat}
                          aria-label="Save budget"
                          className="p-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(null);
                            setError(null);
                          }}
                          aria-label="Cancel budget edit"
                          className="p-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(category)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3 h-3" />
                        {cap > 0
                          ? `Cap: ${formatCurrency(cap, profile.currency, true)}`
                          : 'Set cap'}
                      </button>
                    )}
                  </div>
                </div>

                {cap > 0 && (
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        spentMonth > cap
                          ? 'bg-red-700'
                          : spentMonth >= cap * 0.8
                            ? 'bg-amber-600'
                            : 'bg-slate-800'
                      }`}
                      style={{ width: `${Math.max(spentMonth > 0 ? 2 : 0, pct)}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Income streams summary */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2
            className="text-base font-semibold text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Income Streams
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Revenue distribution across bakery channels
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {INCOME_CATEGORIES.map((category) => {
            const monthVal = incomeThisMonth.get(category) ?? 0;
            const totalVal = incomeAllTime.get(category) ?? 0;
            const share = totalIncomeAll > 0 ? (totalVal / totalIncomeAll) * 100 : 0;

            return (
              <div key={category} className="px-6 py-4 space-y-2">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="text-sm font-medium text-slate-900">{category}</p>
                  <p className="text-xs font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    <span className="text-emerald-800 font-semibold">
                      {formatCurrency(totalVal, profile.currency)}
                    </span>
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                    <span>{formatCurrency(monthVal, profile.currency)} this month</span>
                    <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                    <span>{share.toFixed(1)}%</span>
                  </p>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-700 rounded-full"
                    style={{ width: `${totalVal > 0 ? Math.max(2, share) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
