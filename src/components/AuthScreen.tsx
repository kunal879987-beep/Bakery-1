import { useState } from 'react';
import { ArrowRight, Wheat } from 'lucide-react';

interface AuthScreenProps {
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  error: string | null;
}

const HERO_IMAGE_PATH = '/src/assets/images/bakery_ledger_hero_1798525176656.jpg';

export function AuthScreen({ onSignIn, signingIn, error }: AuthScreenProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#f8f9fa] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left editorial sign-in panel */}
      <div className="lg:col-span-7 flex flex-col justify-between px-8 py-10 sm:px-14 lg:px-20 lg:py-14 bg-white border-b lg:border-b-0 lg:border-r border-slate-200">
        <header className="flex items-center justify-between">
          <span
            className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Hearth Ledger
          </span>
        </header>

        <main className="my-12 lg:my-0 max-w-xl">
          <p className="text-sm font-medium text-slate-500 mb-4">
            Bakery Income &amp; Expenses
          </p>
          <h1
            className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.08] mb-6"
            style={{ fontFamily: 'var(--font-display)', textWrap: 'balance' }}
          >
            Clear daily margins for every batch you bake.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed mb-10 max-w-lg">
            Record retail register totals, wholesale invoices, flour and dairy bills, payroll, and monthly category budgets in one private cloud ledger designed for independent bakeries.
          </p>

          <div className="space-y-4">
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-3 px-6 py-3.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {error && (
              <p className="text-sm text-red-700" role="alert">
                {error}
              </p>
            )}

            <p className="text-xs text-slate-500">
              Your ledger is private to your Google account and saved automatically across devices.
            </p>
          </div>
        </main>

        <footer className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-8 border-t border-slate-200 text-sm">
          <div>
            <p className="font-semibold text-slate-900 mb-1">Daily cash flow</p>
            <p className="text-slate-500 text-xs leading-relaxed">
              Track retail sales, custom cakes, and operating costs side by side.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 mb-1">Budget targets</p>
            <p className="text-slate-500 text-xs leading-relaxed">
              Set monthly spending caps for ingredients, packaging, and payroll.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900 mb-1">P&amp;L exports</p>
            <p className="text-slate-500 text-xs leading-relaxed">
              Generate clean profit and loss statements and CSV downloads anytime.
            </p>
          </div>
        </footer>
      </div>

      {/* Right full-bleed bakery photography */}
      <div className="lg:col-span-5 relative min-h-[340px] lg:min-h-screen overflow-hidden bg-slate-900">
        {!imageFailed ? (
          <img
            src={HERO_IMAGE_PATH}
            alt="Artisan croissants, crusty sourdough loaves, and a brass scale on a limestone bakery counter in morning light"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-slate-200 p-10 text-center">
            <Wheat className="w-10 h-10 mb-4 text-slate-400" />
            <p className="text-lg font-medium" style={{ fontFamily: 'var(--font-display)' }}>
              Hearth Ledger
            </p>
          </div>
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent"
        />
        <div className="absolute bottom-8 left-8 right-8 text-white">
          <p className="text-sm font-medium text-white/90 leading-relaxed max-w-sm">
            Morning counter closeouts, supplier invoices, and monthly net margin — organized without spreadsheet clutter.
          </p>
        </div>
      </div>
    </div>
  );
}
