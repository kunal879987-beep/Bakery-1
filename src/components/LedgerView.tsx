import { useMemo, useState } from 'react';
import { ArrowDownUp, Download, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  type BakeryProfile,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type LedgerEntry,
  type EntryStatus,
  type EntryType,
  formatCurrency,
  formatShortDate,
} from '../types/ledger';
import { exportEntriesToCSV } from '../lib/ledgerService';

interface LedgerViewProps {
  entries: LedgerEntry[];
  profile: BakeryProfile;
  onAddEntry: (type: EntryType) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (entry: LedgerEntry) => void;
}

type SortField = 'entryDate' | 'amount' | 'title';

export function LedgerView({
  entries,
  profile,
  onAddEntry,
  onEditEntry,
  onDeleteEntry,
}: LedgerViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | EntryType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | EntryStatus>('all');
  const [sortField, setSortField] = useState<SortField>('entryDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const availableCategories = useMemo(() => {
    if (typeFilter === 'income') return [...INCOME_CATEGORIES];
    if (typeFilter === 'expense') return [...EXPENSE_CATEGORIES];
    return [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];
  }, [typeFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = entries.filter((entry) => {
      if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && entry.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && entry.status !== statusFilter) return false;
      if (q) {
        const hay = `${entry.title} ${entry.category} ${entry.counterparty} ${entry.notes} ${entry.paymentMethod}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'entryDate') {
        cmp = a.entryDate.localeCompare(b.entryDate);
      } else if (sortField === 'amount') {
        cmp = a.amount - b.amount;
      } else {
        cmp = a.title.localeCompare(b.title);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [entries, search, typeFilter, categoryFilter, statusFilter, sortField, sortDir]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const e of filtered) {
      if (e.type === 'income') income += e.amount;
      else expense += e.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'title' ? 'asc' : 'desc');
    }
  };

  const hasFilters =
    search.trim().length > 0 ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    statusFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search descriptions, suppliers, notes..."
              aria-label="Search ledger entries"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-slate-900"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'income', 'expense'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t);
                    setCategoryFilter('all');
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    typeFilter === t
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'all' ? 'All' : t === 'income' ? 'Income' : 'Expenses'}
                </button>
              ))}
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="all">All categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | EntryStatus)}
              aria-label="Filter by status"
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              <option value="all">All statuses</option>
              <option value="Cleared">Cleared</option>
              <option value="Pending">Pending</option>
            </select>

            <button
              type="button"
              onClick={() => exportEntriesToCSV(filtered, profile.bakeryName, profile.currency)}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
            <span className="tabular-nums">
              Showing {filtered.length} of {entries.length} transactions
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Filtered summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex items-baseline justify-between">
          <span className="text-xs font-medium text-slate-500">Filtered Income</span>
          <span className="text-sm font-semibold font-mono tabular-nums text-emerald-800">
            +{formatCurrency(totals.income, profile.currency)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex items-baseline justify-between">
          <span className="text-xs font-medium text-slate-500">Filtered Expenses</span>
          <span className="text-sm font-semibold font-mono tabular-nums text-red-700">
            −{formatCurrency(totals.expense, profile.currency)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex items-baseline justify-between">
          <span className="text-xs font-medium text-slate-500">Filtered Net</span>
          <span
            className={`text-sm font-semibold font-mono tabular-nums ${
              totals.net >= 0 ? 'text-slate-900' : 'text-red-700'
            }`}
          >
            {totals.net >= 0 ? '+' : ''}
            {formatCurrency(totals.net, profile.currency)}
          </span>
        </div>
      </div>

      {/* Full data table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-900 mb-1">No matching entries</p>
            <p className="text-xs text-slate-500 mb-5">
              {entries.length === 0
                ? 'Log your first bakery sale or operating expense to populate the ledger.'
                : 'Try adjusting your search query or clearing active filters.'}
            </p>
            {entries.length === 0 ? (
              <button
                type="button"
                onClick={() => onAddEntry('income')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Entry
              </button>
            ) : (
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[12px] font-medium text-slate-600">
                  <th className="py-2.5 px-5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('entryDate')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Date
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer"
                    >
                      Description
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Category &amp; Method</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Party</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">Status</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('amount')}
                      className="inline-flex items-center gap-1 hover:text-slate-900 cursor-pointer ml-auto"
                    >
                      Amount
                      <ArrowDownUp className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                      {formatShortDate(entry.entryDate)}
                    </td>
                    <td className="py-3 px-4 max-w-[260px]">
                      <p className="font-medium text-slate-900 truncate">{entry.title}</p>
                      {entry.notes && (
                        <p className="text-xs text-slate-500 truncate mt-0.5">{entry.notes}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      <span>{entry.category}</span>
                      <span className="mx-1.5 text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-500">{entry.paymentMethod}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-[160px] truncate">
                      {entry.counterparty || '—'}
                    </td>
                    <td className="py-3 px-4 text-xs whitespace-nowrap">
                      <span
                        className={
                          entry.status === 'Cleared'
                            ? 'text-slate-600'
                            : 'text-amber-700 font-medium'
                        }
                      >
                        {entry.status}
                      </span>
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono text-sm font-medium tabular-nums whitespace-nowrap ${
                        entry.type === 'income' ? 'text-emerald-800' : 'text-red-700'
                      }`}
                    >
                      {entry.type === 'income' ? '+' : '−'}
                      {formatCurrency(entry.amount, profile.currency)}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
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
