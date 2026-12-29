import React, { useEffect, useState } from 'react';
import {
  type BakeryProfile,
  CURRENCIES,
  type CurrencyCode,
  LIMITS,
} from '../types/ledger';

interface SettingsViewProps {
  profile: BakeryProfile;
  userEmail: string | null;
  saving: boolean;
  seeding: boolean;
  onSaveProfile: (
    patch: Pick<
      BakeryProfile,
      'bakeryName' | 'currency' | 'monthlyRevenueTarget' | 'monthlyExpenseBudget'
    >
  ) => Promise<void>;
  onSeedSampleData: () => Promise<void>;
}

export function SettingsView({
  profile,
  userEmail,
  saving,
  seeding,
  onSaveProfile,
  onSeedSampleData,
}: SettingsViewProps) {
  const [bakeryName, setBakeryName] = useState(profile.bakeryName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [revenueTarget, setRevenueTarget] = useState(String(profile.monthlyRevenueTarget));
  const [expenseBudget, setExpenseBudget] = useState(String(profile.monthlyExpenseBudget));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBakeryName(profile.bakeryName);
    setCurrency(profile.currency);
    setRevenueTarget(String(profile.monthlyRevenueTarget));
    setExpenseBudget(String(profile.monthlyExpenseBudget));
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = bakeryName.trim();
    if (!trimmed || trimmed.length > LIMITS.BAKERY_NAME_MAX) {
      setError(`Bakery name must be between 1 and ${LIMITS.BAKERY_NAME_MAX} characters.`);
      return;
    }
    const rev = Number(revenueTarget || '0');
    const exp = Number(expenseBudget || '0');
    if (!Number.isFinite(rev) || rev < 0 || rev > LIMITS.TARGET_MAX) {
      setError('Monthly income goal must be a valid positive number.');
      return;
    }
    if (!Number.isFinite(exp) || exp < 0 || exp > LIMITS.TARGET_MAX) {
      setError('Monthly expense budget must be a valid positive number.');
      return;
    }
    setError(null);
    try {
      await onSaveProfile({
        bakeryName: trimmed,
        currency,
        monthlyRevenueTarget: rev,
        monthlyExpenseBudget: exp,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2
          className="text-base font-semibold text-slate-900 mb-1"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          Bakery Workspace
        </h2>
        <p className="text-xs text-slate-500 mb-6">
          Customize your storefront display name, currency format, and monthly targets.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          <div>
            <label
              htmlFor="bakery-name"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Bakery name
            </label>
            <input
              id="bakery-name"
              type="text"
              required
              maxLength={LIMITS.BAKERY_NAME_MAX}
              value={bakeryName}
              onChange={(e) => setBakeryName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="bakery-currency"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Currency
            </label>
            <select
              id="bakery-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="monthly-rev-target"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Monthly income goal ({currency})
              </label>
              <input
                id="monthly-rev-target"
                type="number"
                min="0"
                max={LIMITS.TARGET_MAX}
                step="1"
                value={revenueTarget}
                onChange={(e) => setRevenueTarget(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="monthly-exp-budget"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Monthly expense budget ({currency})
              </label>
              <input
                id="monthly-exp-budget"
                type="number"
                min="0"
                max={LIMITS.TARGET_MAX}
                step="1"
                value={expenseBudget}
                onChange={(e) => setExpenseBudget(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          {error && (
            <p className="text-sm text-red-700" role="alert">
              {error}
            </p>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </section>

      {!profile.sampleSeeded && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Sample bakery entries</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              Load 10 example income and expense entries (retail sales, wholesale loaves, flour, dairy, payroll) once to preview reports.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSeedSampleData()}
            disabled={seeding}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            {seeding ? 'Loading...' : 'Load Sample Data'}
          </button>
        </section>
      )}

      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-slate-900 mb-1">Account</h3>
        <p className="text-xs text-slate-500">
          Signed in as <span className="font-medium text-slate-700">{userEmail ?? 'Verified account'}</span>. All records are stored privately under your account ID.
        </p>
      </section>
    </div>
  );
}
