import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Printer } from 'lucide-react';
import {
  type BakeryProfile,
  type LedgerEntry,
  type PeriodPreset,
  filterEntriesByPeriod,
  formatCurrency,
  formatMonthLabel,
  getPeriodLabel,
} from '../types/ledger';
import { exportPLReportToCSV } from '../lib/ledgerService';

interface ReportsViewProps {
  entries: LedgerEntry[];
  profile: BakeryProfile;
}

const PERIOD_OPTIONS: { value: PeriodPreset; label: string }[] = [
  { value: 'this_month', label: 'This Month' },
  { value: 'last_30', label: 'Last 30 Days' },
  { value: 'last_90', label: 'Last 90 Days' },
  { value: 'all', label: 'All Time' },
];

export function ReportsView({ entries, profile }: ReportsViewProps) {
  const [period, setPeriod] = useState<PeriodPreset>('all');

  const scopedEntries = useMemo(() => filterEntriesByPeriod(entries, period), [entries, period]);

  const report = useMemo(() => {
    const incMap = new Map<string, number>();
    const expMap = new Map<string, number>();
    let totalIncome = 0;
    let totalExpense = 0;

    for (const e of scopedEntries) {
      if (e.type === 'income') {
        totalIncome += e.amount;
        incMap.set(e.category, (incMap.get(e.category) ?? 0) + e.amount);
      } else {
        totalExpense += e.amount;
        expMap.set(e.category, (expMap.get(e.category) ?? 0) + e.amount);
      }
    }

    const incomeByCategory = Array.from(incMap.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    const expenseByCategory = Array.from(expMap.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    const netProfit = totalIncome - totalExpense;
    const margin = totalIncome > 0 ? (netProfit / totalIncome) * 100 : 0;

    return {
      totalIncome,
      totalExpense,
      netProfit,
      margin,
      incomeByCategory,
      expenseByCategory,
    };
  }, [scopedEntries]);

  const monthlyHistory = useMemo(() => {
    const buckets = new Map<string, { month: string; income: number; expense: number }>();
    for (const e of entries) {
      const m = e.entryDate.slice(0, 7);
      if (!buckets.has(m)) {
        buckets.set(m, { month: m, income: 0, expense: 0 });
      }
      const b = buckets.get(m)!;
      if (e.type === 'income') b.income += e.amount;
      else b.expense += e.amount;
    }
    return Array.from(buckets.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .map((row) => ({
        ...row,
        label: formatMonthLabel(row.month),
        net: row.income - row.expense,
        margin: row.income > 0 ? ((row.income - row.expense) / row.income) * 100 : 0,
      }));
  }, [entries]);

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start overflow-x-auto max-w-full">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setPeriod(opt.value)}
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

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Print P&amp;L
          </button>
          <button
            type="button"
            onClick={() =>
              exportPLReportToCSV(
                profile.bakeryName,
                getPeriodLabel(period),
                profile.currency,
                report.incomeByCategory,
                report.expenseByCategory,
                report.totalIncome,
                report.totalExpense
              )
            }
            disabled={scopedEntries.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export P&amp;L CSV
          </button>
        </div>
      </div>

      {/* Profit & Loss Statement */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 pb-6 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1">Profit &amp; Loss Statement</p>
            <h2
              className="text-2xl font-semibold text-slate-900"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {profile.bakeryName}
            </h2>
          </div>
          <p className="text-xs font-mono text-slate-500 tabular-nums">
            {getPeriodLabel(period)} · {profile.currency}
          </p>
        </div>

        <div className="py-6 space-y-8">
          {/* Income section */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-3">Revenue / Income</h3>
            {report.incomeByCategory.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">No income recorded in this period.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {report.incomeByCategory.map((item) => (
                  <div
                    key={item.category}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="text-slate-700">{item.category}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(item.total, profile.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="pt-3 mt-1 border-t border-slate-200 flex items-center justify-between text-sm font-semibold">
              <span className="text-slate-900">Total Income</span>
              <span className="font-mono tabular-nums text-emerald-800">
                {formatCurrency(report.totalIncome, profile.currency)}
              </span>
            </div>
          </div>

          {/* Expenses section */}
          <div>
            <h3 className="text-xs font-semibold text-slate-500 mb-3">Operating Expenses</h3>
            {report.expenseByCategory.length === 0 ? (
              <p className="text-sm text-slate-500 py-2">No expenses recorded in this period.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {report.expenseByCategory.map((item) => (
                  <div
                    key={item.category}
                    className="py-2.5 flex items-center justify-between text-sm"
                  >
                    <span className="text-slate-700">{item.category}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatCurrency(item.total, profile.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="pt-3 mt-1 border-t border-slate-200 flex items-center justify-between text-sm font-semibold">
              <span className="text-slate-900">Total Expenses</span>
              <span className="font-mono tabular-nums text-red-700">
                {formatCurrency(report.totalExpense, profile.currency)}
              </span>
            </div>
          </div>

          {/* Net profit footer */}
          <div className="pt-5 border-t-2 border-slate-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-base font-semibold text-slate-900">Net Operating Profit</p>
              <p className="text-xs text-slate-500">
                Net margin:{' '}
                <span className="font-mono tabular-nums font-medium text-slate-700">
                  {report.totalIncome > 0 ? `${report.margin.toFixed(1)}%` : '0.0%'}
                </span>
              </p>
            </div>
            <p
              className={`text-2xl font-semibold font-mono tabular-nums ${
                report.netProfit >= 0 ? 'text-emerald-800' : 'text-red-700'
              }`}
            >
              {report.netProfit >= 0 ? '+' : ''}
              {formatCurrency(report.netProfit, profile.currency)}
            </p>
          </div>
        </div>
      </div>

      {/* Monthly Profit Trend */}
      {monthlyHistory.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div>
            <h3
              className="text-base font-semibold text-slate-900"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Monthly Net Profit Trend
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">All recorded bakery months</p>
          </div>

          {monthlyHistory.length >= 2 && (
            <div className="w-full h-[220px] no-print">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyHistory} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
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
                    tickFormatter={(v: number) => formatCurrency(v, profile.currency, true)}
                  />
                  <Tooltip
                    formatter={(value: unknown) => [
                      formatCurrency(Number(value), profile.currency),
                      'Net Profit',
                    ]}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontFamily: 'var(--font-mono)',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="net"
                    stroke="#0f172a"
                    strokeWidth={2}
                    fill="#e2e8f0"
                    fillOpacity={0.55}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2 pr-4 whitespace-nowrap">Month</th>
                  <th className="py-2 px-4 text-right whitespace-nowrap">Income</th>
                  <th className="py-2 px-4 text-right whitespace-nowrap">Expenses</th>
                  <th className="py-2 px-4 text-right whitespace-nowrap">Net Profit</th>
                  <th className="py-2 pl-4 text-right whitespace-nowrap">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {[...monthlyHistory].reverse().map((row) => (
                  <tr key={row.month}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-800 whitespace-nowrap">
                      {formatCurrency(row.income, profile.currency)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-700 whitespace-nowrap">
                      {formatCurrency(row.expense, profile.currency)}
                    </td>
                    <td
                      className={`py-2.5 px-4 text-right font-mono font-medium tabular-nums whitespace-nowrap ${
                        row.net >= 0 ? 'text-slate-900' : 'text-red-700'
                      }`}
                    >
                      {row.net >= 0 ? '+' : ''}
                      {formatCurrency(row.net, profile.currency)}
                    </td>
                    <td className="py-2.5 pl-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {row.income > 0 ? `${row.margin.toFixed(1)}%` : '0.0%'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
