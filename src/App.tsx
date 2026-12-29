import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  BarChart3,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  PieChart,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import {
  type AppView,
  type BakeryProfile,
  type CategoryBudget,
  type EntryType,
  type ExpenseCategory,
  type LedgerEntry,
  type LedgerEntryInput,
  type PeriodPreset,
  filterEntriesByPeriod,
} from './types/ledger';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './lib/firebase';
import {
  createLedgerEntry,
  deleteLedgerEntry,
  ensureBakeryProfile,
  saveCategoryBudget,
  seedSampleBakeryData,
  updateBakeryProfile,
  updateLedgerEntry,
} from './lib/ledgerService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { OverviewView } from './components/OverviewView';
import { LedgerView } from './components/LedgerView';
import { CategoriesView } from './components/CategoriesView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { EntryModal } from './components/EntryModal';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';

const NAV_ITEMS: { id: AppView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'ledger', label: 'Ledger', icon: BookOpen },
  { id: 'categories', label: 'Categories', icon: PieChart },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function BakeryWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<BakeryProfile | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [budgets, setBudgets] = useState<CategoryBudget[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [period, setPeriod] = useState<PeriodPreset>('this_month');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalDefaultType, setModalDefaultType] = useState<EntryType>('income');
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [savingEntry, setSavingEntry] = useState(false);

  const [entryToDelete, setEntryToDelete] = useState<LedgerEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState(false);

  const [savingSettings, setSavingSettings] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setEntries([]);
        setBudgets([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Load profile + scoped live listeners once authenticated
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    let cancelled = false;
    setDataLoading(true);

    void ensureBakeryProfile(uid, user?.displayName).then(async (initial) => {
      if (cancelled) return;
      const migrationKey = `hearth_currency_inr_migrated_${uid}`;
      if (initial.currency === 'USD' && !window.localStorage.getItem(migrationKey)) {
        try {
          await updateBakeryProfile(uid, {
            bakeryName: initial.bakeryName,
            currency: 'INR',
            monthlyRevenueTarget: initial.monthlyRevenueTarget,
            monthlyExpenseBudget: initial.monthlyExpenseBudget,
          });
          window.localStorage.setItem(migrationKey, '1');
          if (!cancelled) {
            setProfile({ ...initial, currency: 'INR' });
          }
          return;
        } catch {
          // Keep loaded profile if update fails
        }
      }
      setProfile(initial);
    });

    const profileRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as BakeryProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      }
    );

    const entriesPath = `users/${uid}/entries`;
    const entriesQuery = query(
      collection(db, entriesPath),
      where('ownerId', '==', uid),
      limit(250)
    );
    const unsubEntries = onSnapshot(
      entriesQuery,
      (snapshot) => {
        const docs: LedgerEntry[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<LedgerEntry, 'id'>),
        }));
        docs.sort((a, b) => b.entryDate.localeCompare(a.entryDate));
        setEntries(docs);
        setDataLoading(false);
      },
      (error) => {
        setDataLoading(false);
        handleFirestoreError(error, OperationType.LIST, entriesPath);
      }
    );

    const budgetsPath = `users/${uid}/budgets`;
    const budgetsQuery = query(
      collection(db, budgetsPath),
      where('ownerId', '==', uid),
      limit(20)
    );
    const unsubBudgets = onSnapshot(
      budgetsQuery,
      (snapshot) => {
        const docs: CategoryBudget[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CategoryBudget, 'id'>),
        }));
        setBudgets(docs);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, budgetsPath);
      }
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubEntries();
      unsubBudgets();
    };
  }, [authReady, uid, user?.displayName]);

  const scopedEntries = useMemo(
    () => filterEntriesByPeriod(entries, period),
    [entries, period]
  );

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user') {
        setAuthError(null);
      } else {
        setAuthError('Sign-in was interrupted. Please try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const openAddModal = (defaultType: EntryType) => {
    setEditingEntry(null);
    setModalDefaultType(defaultType);
    setModalOpen(true);
  };

  const openEditModal = (entry: LedgerEntry) => {
    setEditingEntry(entry);
    setModalDefaultType(entry.type);
    setModalOpen(true);
  };

  const handleSaveEntry = async (input: LedgerEntryInput, editId: string | null) => {
    if (!uid) return;
    setSavingEntry(true);
    try {
      if (editId) {
        await updateLedgerEntry(uid, editId, input);
        showToast('Entry updated');
      } else {
        await createLedgerEntry(uid, input);
        showToast(input.type === 'income' ? 'Income logged' : 'Expense logged');
      }
    } finally {
      setSavingEntry(false);
    }
  };

  const handleConfirmDelete = async (entry: LedgerEntry) => {
    if (!uid) return;
    setDeletingEntry(true);
    try {
      await deleteLedgerEntry(uid, entry.id);
      setEntryToDelete(null);
      showToast('Entry deleted');
    } finally {
      setDeletingEntry(false);
    }
  };

  const handleSaveBudget = async (
    category: ExpenseCategory,
    monthlyLimit: number,
    exists: boolean
  ) => {
    if (!uid) return;
    await saveCategoryBudget(uid, category, monthlyLimit, exists);
    showToast(`Budget updated for ${category}`);
  };

  const handleSaveProfile = async (
    patch: Pick<
      BakeryProfile,
      'bakeryName' | 'currency' | 'monthlyRevenueTarget' | 'monthlyExpenseBudget'
    >
  ) => {
    if (!uid) return;
    setSavingSettings(true);
    try {
      await updateBakeryProfile(uid, patch);
      showToast('Settings saved');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSeedSampleData = async () => {
    if (!uid || !profile) return;
    setSeeding(true);
    try {
      await seedSampleBakeryData(uid, profile);
      setPeriod('last_30');
      showToast('10 sample bakery entries added');
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] flex items-center justify-center">
        <p className="text-sm text-slate-500">Loading Hearth Ledger...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen onSignIn={handleSignIn} signingIn={signingIn} error={authError} />
    );
  }

  const currentViewMeta = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];
  const displayProfile: BakeryProfile = profile ?? {
    ownerId: user.uid,
    bakeryName: 'My Artisan Bakery',
    currency: 'INR',
    monthlyRevenueTarget: 15000,
    monthlyExpenseBudget: 9000,
    sampleSeeded: false,
  };

  const userInitial = (user.displayName || user.email || 'B').slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen bg-[#f8f9fa] flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 fixed inset-y-0 left-0 z-30 no-print">
        <div className="px-6 py-5 border-b border-slate-200">
          <p
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Hearth Ledger
          </p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">{displayProfile.bakeryName}</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName ?? 'User avatar'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center shrink-0">
                {userInitial}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 truncate">
                {user.displayName || 'Bakery Owner'}
              </p>
              <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile navigation drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[82vw] bg-white h-full flex flex-col border-r border-slate-200 shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <p
                  className="text-base font-bold text-slate-900"
                  style={{ fontFamily: 'var(--font-display)' }}
                >
                  Hearth Ledger
                </p>
                <p className="text-xs text-slate-500 truncate">{displayProfile.bakeryName}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main workspace column */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 h-16 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 truncate">
                {displayProfile.bakeryName}
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
              <h1
                className="text-base font-semibold text-slate-900 whitespace-nowrap"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {currentViewMeta.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openAddModal('expense')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-800 bg-white border border-slate-300 rounded-lg hover:bg-red-50 hover:border-red-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Log Expense
            </button>
            <button
              type="button"
              onClick={() => openAddModal('income')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Entry
            </button>
          </div>
        </header>

        {/* Main view content */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1360px] w-full mx-auto">
          {dataLoading ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : activeView === 'overview' ? (
            <OverviewView
              entries={scopedEntries}
              allEntriesCount={entries.length}
              profile={displayProfile}
              period={period}
              onPeriodChange={setPeriod}
              onAddEntry={openAddModal}
              onEditEntry={openEditModal}
              onDeleteEntry={setEntryToDelete}
              onViewAllLedger={() => setActiveView('ledger')}
              onSeedSampleData={handleSeedSampleData}
              seeding={seeding}
            />
          ) : activeView === 'ledger' ? (
            <LedgerView
              entries={entries}
              profile={displayProfile}
              onAddEntry={openAddModal}
              onEditEntry={openEditModal}
              onDeleteEntry={setEntryToDelete}
            />
          ) : activeView === 'categories' ? (
            <CategoriesView
              entries={entries}
              budgets={budgets}
              profile={displayProfile}
              onSaveBudget={handleSaveBudget}
            />
          ) : activeView === 'reports' ? (
            <ReportsView entries={entries} profile={displayProfile} />
          ) : (
            <SettingsView
              profile={displayProfile}
              userEmail={user.email}
              saving={savingSettings}
              seeding={seeding}
              onSaveProfile={handleSaveProfile}
              onSeedSampleData={handleSeedSampleData}
            />
          )}
        </main>
      </div>

      {/* Add / Edit modal */}
      <EntryModal
        open={modalOpen}
        initialEntry={editingEntry}
        defaultType={modalDefaultType}
        currency={displayProfile.currency}
        saving={savingEntry}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveEntry}
      />

      {/* Delete confirmation modal */}
      <DeleteConfirmModal
        entry={entryToDelete}
        currency={displayProfile.currency}
        deleting={deletingEntry}
        onCancel={() => setEntryToDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Toast notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 rounded-lg shadow-lg no-print"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BakeryWorkspace />
    </ErrorBoundary>
  );
}
