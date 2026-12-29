import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  type BakeryProfile,
  type CurrencyCode,
  type EntryType,
  type LedgerEntry,
  type PeriodPreset,
  formatCurrency,
  formatShortDate,
  getPeriodLabel,
} from '../types/ledger';

interface OverviewViewProps {
  entries: LedgerEntry[];
  allEntriesCount: number;
  profile: BakeryProfile;
  period: PeriodPreset;
  onPeriodChange: (period: PeriodPreset) => void;
  onAddEntry: (type: EntryType) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
  onViewAllLedger: () => void;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

const PERIOD_OPTIONS: { value: PeriodPreset; label: string }[] = [
  { value: 'this_month', label: 'This Month' },
  { value: 'last_30', label: 'Last 30 Days' },
  { value: 'last_90', label: 'Last 90 Days' },
  { value: 'all', label: 'All Time' },
];

export function OverviewView({
  entries,
  allEntriesCount,
  profile,
  period,
  onPeriodChange,
  onAddEntry,
  onEditEntry,
  onDeleteEntry,
  onViewAllLedger,
  onSeedSampleData,
  seeding,
}: OverviewViewProps) {
  const currency: CurrencyCode = profile.currency;

  const stats = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    let pendingIncome = 0;
    let pendingExpense = 0;

    const incomeCats = new Map<string, number>();
    const expenseCats = new Map<string, number>();

    for (const e of entries) {
      if (e.type === 'income') {
        totalIncome += e.amount;
        incomeCount += 1;
        if (e.status === 'Pending') pendingIncome += e.amount;
        incomeCats.set(e.category, (incomeCats.get(e.category) ?? 0) + e.amount);
      } else {
        totalExpense += e.amount;
        expenseCount += 1;
        if (e.status === 'Pending') pendingExpense += e.amount;
        expenseCats.set(e.category, (expenseCats.get(e.category) ?? 0) + e.amount);
      }
    }

    const netProfit = totalIncome - totalExpense;
    const profitMargin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

    const topIncome = Array.from(incomeCats.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    const topExpenses = Array.from(expenseCats.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    return {
      totalIncome,
      totalExpense,
      netProfit,
      profitMargin,
      incomeCount,
      expenseCount,
      pendingIncome,
      pendingExpense,
      topIncome,
      topExpenses,
    };
  }, [entries]);

  const chartData = useMemo(() => {
    const groupByMonth = period === 'last_90' || period === 'all';
    const buckets = new Map<string, { label: string; sortKey: string; income: number; expense: number }>();

    for (const e of entries) {
      const sortKey = groupByMonth ? e.entryDate.slice(0, 7) : e.entryDate;
      if (!buckets.has(sortKey)) {
        const label = groupByMonth
          ? new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit' }).format(
              new Date(Number(sortKey.slice(0, 4)), Number(sortKey.slice(5, 7)) - 1, 1)
            )
          : new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
              new Date(
                Number(sortKey.slice(0, 4)),
                Number(sortKey.slice(5, 7)) - 1,
                Number(sortKey.slice(8, 10))
              )
            );
        buckets.set(sortKey, { label, sortKey, income: 0, expense: 0 });
      }
      const bucket = buckets.get(sortKey)!;
      if (e.type === 'income') {
        bucket.income += e.amount;
      } else {
        bucket.expense += e.amount;
      }
    }

    return Array.from(buckets.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  }, [entries, period]);

  const recentEntries = entries.slice(0, 6);

  // Full account empty state
  if (allEntriesCount === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 sm:p-14 text-center">
        <h2
          className="text-2xl font-semibold text-slate-900 mb-3"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Welcome to {profile.bakeryName}
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed mb-8">
          Start tracking your bakery&apos;s daily income and operating expenses. Log your first sale or supplier bill, or load 10 realistic sample entries to explore the charts right away.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onAddEntry('income')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add First Entry
          </button>
          {!profile.sampleSeeded && (
            <button
              type="button"
              onClick={() => void onSeedSampleData()}
              disabled={seeding}
              className="px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {seeding ? 'Loading sample data...' : 'Load Sample Bakery Data'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const revenueTargetPct =
    period === 'this_month' && profile.monthlyRevenueTarget > 0
      ? Math.min(100, (stats.totalIncome / profile.monthlyRevenueTarget) * 100)
      : null;

  const expenseBudgetPct =
    period === 'this_month' && profile.monthlyExpenseBudget > 0
      ? Math.min(100, (stats.totalExpense / profile.monthlyExpenseBudget) * 100)
      : null;

  return (
    <div className="space-y-6">
      {/* Period filter bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-sm text-slate-600">
          Showing <span className="font-medium text-slate-900">{getPeriodLabel(period)}</span>
          <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{entries.length}</span> entries
        </p>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto overflow-x-auto max-w-full">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onPeriodChange(opt.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                period === opt.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4-Column KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Total Income</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-emerald-800">
            {formatCurrency(stats.totalIncome, currency)}
          </p>
          <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500">
            <span className="tabular-nums">{stats.incomeCount} sales</span>
            {stats.pendingIncome > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {formatCurrency(stats.pendingIncome, currency, true)} pending
                </span>
              </>
            )}
          </div>
          {revenueTargetPct !== null && (
            <div className="mt-3">
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-700 rounded-full transition-all"
                  style={{ width: `${revenueTargetPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                {Math.round(revenueTargetPct)}% of {formatCurrency(profile.monthlyRevenueTarget, currency, true)} goal
              </p>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Total Expenses</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-red-700">
            {formatCurrency(stats.totalExpense, currency)}
          </p>
          <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500">
            <span className="tabular-nums">{stats.expenseCount} bills</span>
            {stats.pendingExpense > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {formatCurrency(stats.pendingExpense, currency, true)} pending
                </span>
              </>
            )}
          </div>
          {expenseBudgetPct !== null && (
            <div className="mt-3">
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    expenseBudgetPct >= 95
                      ? 'bg-red-700'
                      : expenseBudgetPct >= 80
                        ? 'bg-amber-600'
                        : 'bg-slate-700'
                  }`}
                  style={{ width: `${expenseBudgetPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                {Math.round(expenseBudgetPct)}% of {formatCurrency(profile.monthlyExpenseBudget, currency, true)} budget
              </p>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Net Profit</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums ${
              stats.netProfit >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {stats.netProfit >= 0 ? '+' : ''}
            {formatCurrency(stats.netProfit, currency)}
          </p>
          <p className="mt-2.5 text-xs text-slate-500">
            {stats.netProfit > 0
              ? 'Operating at a surplus'
              : stats.netProfit < 0
                ? 'Expenses exceed income'
                : 'Break-even for period'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Profit Margin</p>
          <p
            className={`text-2xl font-semibold font-mono tabular-nums ${
              stats.profitMargin >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {stats.totalIncome > 0 ? `${stats.profitMargin.toFixed(1)}%` : '0.0%'}
          </p>
          <p className="mt-2.5 text-xs text-slate-500">
            {stats.topExpenses[0]
              ? `Largest cost: ${stats.topExpenses[0].category}`
              : 'Net income ÷ total income'}
          </p>
        </div>
      </div>

      {/* Cash Flow Chart + Category Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <div>
              <h2
                className="text-base font-semibold text-slate-900"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Income vs. Expenses
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {period === 'last_90' || period === 'all' ? 'Grouped by month' : 'Grouped by entry date'}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-700" aria-hidden="true" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-red-600" aria-hidden="true" />
                Expenses
              </span>
            </div>
          </div>

          {chartData.length === 0 ? (
            <div className="flex-1 min-h-[260px] flex items-center justify-center text-sm text-slate-500">
              No transactions in this date range.
            </div>
          ) : (
            <div className="w-full h-[270px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={62}
                    tickFormatter={(v: number) => formatCurrency(v, currency, true)}
                  />
                  <Tooltip
                    cursor={{ fill: '#f1f5f9' }}
                    formatter={(value: unknown, name: unknown) => [
                      formatCurrency(Number(value), currency),
                      name === 'income' ? 'Income' : 'Expenses',
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                  <Bar dataKey="income" fill="#15803d" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="expense" fill="#dc2626" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Category breakdown panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div>
            <h2
              className="text-base font-semibold text-slate-900 mb-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Expense Breakdown
            </h2>
            <p className="text-xs text-slate-500 mb-4">Where bakery cash is going</p>
            {stats.topExpenses.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No expenses logged in this period.</p>
            ) : (
              <div className="space-y-3.5">
                {stats.topExpenses.slice(0, 4).map((item) => {
                  const pct = stats.totalExpense > 0 ? (item.total / stats.totalExpense) * 100 : 0;
                  return (
                    <div key={item.category}>
                      <div className="flex items-baseline justify-between text-xs mb-1">
                        <span className="font-medium text-slate-800">{item.category}</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {formatCurrency(item.total, currency)} · {Math.round(pct)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-red-600 rounded-full"
                          style={{ width: `${Math.max(2, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-5 border-t border-slate-200">
            <h2
              className="text-base font-semibold text-slate-900 mb-1"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Income Streams
            </h2>
            <p className="text-xs text-slate-500 mb-4">Top revenue sources</p>
            {stats.topIncome.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No income logged in this period.</p>
            ) : (
              <div className="space-y-3.5">
                {stats.topIncome.slice(0, 4).map((item) => {
                  const pct = stats.totalIncome > 0 ? (item.total / stats.totalIncome) * 100 : 0;
                  return (
                    <div key={item.category}>
                      <div className="flex items-baseline justify-between text-xs mb-1">
                        <span className="font-medium text-slate-800">{item.category}</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          {formatCurrency(item.total, currency)} · {Math.round(pct)}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-700 rounded-full"
                          style={{ width: `${Math.max(2, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent entries preview */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2
            className="text-base font-semibold text-slate-900"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Recent Activity
          </h2>
          <button
            type="button"
            onClick={onViewAllLedger}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer whitespace-nowrap"
          >
            View full ledger
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No entries match this period. Try switching to All Time or add a new entry.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[12px] font-medium text-slate-500">
                  <th className="py-2.5 px-6 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Description</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Details</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Amount</th>
                  <th className="py-2.5 px-6 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {recentEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-6 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                      {formatShortDate(entry.entryDate)}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 max-w-xs truncate">
                      {entry.title}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                      <span>{entry.category}</span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                      <span>{entry.paymentMethod}</span>
                      {entry.status === 'Pending' && (
                        <>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                          <span className="text-amber-700 font-medium">Pending</span>
                        </>
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                        entry.type === 'income' ? 'text-emerald-800' : 'text-red-700'
                      }`}
                    >
                      {entry.type === 'income' ? '+' : '−'}
                      {formatCurrency(entry.amount, currency)}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditEntry(entry)}
                          aria-label={`Edit ${entry.title}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteEntry(entry)}
                          aria-label={`Delete ${entry.title}`}
                          className="p-1.5 rounded-md text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
