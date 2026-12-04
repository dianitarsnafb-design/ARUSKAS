import React, {useCallback, useEffect, useMemo, useState} from 'react';
import type {User} from 'firebase/auth';
import {
  BarChart3,
  Clock,
  FileSpreadsheet,
  Home,
  Plus,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {AuthOnboardingView, SheetConnectView} from './components/AuthOnboardingView';
import {ConfirmDialog} from './components/ConfirmDialog';
import {HistoryView, InvestmentView} from './components/InvestmentAndHistory';
import {PriceUpdateModal} from './components/PriceUpdateModal';
import {OfflineIndicator, PWAInstallButton} from './components/PWAControls';
import {SpreadsheetSetupModal} from './components/SpreadsheetSetupModal';
import {AnalyticsView, PeriodFilterBar, SummaryView} from './components/SummaryAndAnalytics';
import {ToastContainer} from './components/ToastContainer';
import {
  TransactionModal,
  type CashflowDraft,
  type InvestmentDraft,
} from './components/TransactionModal';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  appendCashflowRow,
  appendInvestmentRow,
  AuthExpiredError,
  connectExistingSpreadsheet,
  createArusKasSpreadsheet,
  deleteSheetRow,
  findExistingArusKasSpreadsheet,
  loadAllSheetData,
  SHEET_NAMES,
  syncAssetMarketPricesToSheet,
  updateCashflowRow,
  updateInvestmentRow,
} from './services/googleSheets';
import type {
  AppTab,
  CashflowTransaction,
  ConnectedSpreadsheet,
  InvestmentTransaction,
  MarketPricesData,
  PeriodFilter,
  PortfolioHolding,
  ToastMessage,
  TransactionKind,
} from './types/finance';
import {
  computeCashflowInsights,
  computePortfolioHoldings,
  formatIDR,
  getPeriodBounds,
  getTodayISO,
} from './utils/financeMath';

const STORAGE_SHEET_ID_KEY = 'aruskas_spreadsheet_id';

type PendingMutation =
  | {type: 'edit_cashflow'; draft: CashflowDraft}
  | {type: 'edit_investment'; draft: InvestmentDraft}
  | {type: 'delete_cashflow'; tx: CashflowTransaction}
  | {type: 'delete_investment'; tx: InvestmentTransaction};

export default function App() {
  // Auth state
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Connected Spreadsheet & Data
  const [spreadsheet, setSpreadsheet] = useState<ConnectedSpreadsheet | null>(null);
  const [isCheckingSheet, setIsCheckingSheet] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [cashflows, setCashflows] = useState<CashflowTransaction[]>([]);
  const [investments, setInvestments] = useState<InvestmentTransaction[]>([]);
  const [marketPrices, setMarketPrices] = useState<MarketPricesData | null>(null);
  const [isRefreshingPrices, setIsRefreshingPrices] = useState(false);
  const [isSyncingPricesToSheet, setIsSyncingPricesToSheet] = useState(false);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<AppTab>('ringkasan');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('month');
  const [customStart, setCustomStart] = useState(() => {
    const today = getTodayISO();
    return `${today.slice(0, 8)}01`;
  });
  const [customEnd, setCustomEnd] = useState(() => getTodayISO());

  // Modals & Toasts
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultKind, setTxDefaultKind] = useState<TransactionKind>('pengeluaran');
  const [editingCashflow, setEditingCashflow] = useState<CashflowTransaction | null>(null);
  const [editingInvestment, setEditingInvestment] = useState<InvestmentTransaction | null>(null);
  const [isSubmittingTx, setIsSubmittingTx] = useState(false);

  const [priceModalHolding, setPriceModalHolding] = useState<PortfolioHolding | null>(null);
  const [isUpdatingPrice, setIsUpdatingPrice] = useState(false);

  const [sheetModalOpen, setSheetModalOpen] = useState(false);
  const [pendingMutation, setPendingMutation] = useState<PendingMutation | null>(null);
  const [isExecutingMutation, setIsExecutingMutation] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), {id, type, title, description}]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchMarketPrices = useCallback(
    async (refresh = false) => {
      setIsRefreshingPrices(true);
      try {
        const res = await fetch(`/api/market-prices${refresh ? '?refresh=1' : ''}`);
        if (!res.ok) throw new Error('Gagal memuat harga pasar.');
        const data = (await res.json()) as MarketPricesData;
        setMarketPrices(data);
        if (refresh) {
          addToast('success', 'Harga pasar harian diperbarui', `Sumber: ${data.source}`);
        }
      } catch (err) {
        if (refresh) {
          addToast(
            'error',
            'Gagal memperbarui harga pasar',
            err instanceof Error ? err.message : undefined,
          );
        }
      } finally {
        setIsRefreshingPrices(false);
      }
    },
    [addToast],
  );

  const loadSheetRecords = useCallback(
    async (token: string, targetSheetId: string) => {
      setIsLoadingData(true);
      try {
        const loaded = await loadAllSheetData(token, targetSheetId);
        setCashflows(loaded.cashflows);
        setInvestments(loaded.investments);
        setSpreadsheet({
          spreadsheetId: targetSheetId,
          title: loaded.title,
          url: loaded.url,
          sheetIds: loaded.sheetIds,
        });
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          clearAccessToken();
          setNeedsAuth(true);
          addToast('error', 'Sesi Google berakhir', 'Silakan masuk ulang dengan akun Google Anda.');
        } else {
          addToast(
            'error',
            'Gagal memuat data Google Sheets',
            err instanceof Error ? err.message : undefined,
          );
        }
      } finally {
        setIsLoadingData(false);
      }
    },
    [addToast],
  );

  const bootstrapSpreadsheet = useCallback(
    async (token: string) => {
      setIsCheckingSheet(true);
      try {
        const savedId = localStorage.getItem(STORAGE_SHEET_ID_KEY);
        if (savedId) {
          try {
            const connected = await connectExistingSpreadsheet(token, savedId);
            setSpreadsheet(connected);
            await loadSheetRecords(token, connected.spreadsheetId);
            return;
          } catch {
            localStorage.removeItem(STORAGE_SHEET_ID_KEY);
          }
        }

        const existing = await findExistingArusKasSpreadsheet(token);
        if (existing) {
          localStorage.setItem(STORAGE_SHEET_ID_KEY, existing.spreadsheetId);
          setSpreadsheet(existing);
          await loadSheetRecords(token, existing.spreadsheetId);
        }
      } catch (err) {
        if (err instanceof AuthExpiredError) {
          clearAccessToken();
          setNeedsAuth(true);
        }
      } finally {
        setIsCheckingSheet(false);
      }
    },
    [loadSheetRecords],
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setNeedsAuth(false);
        bootstrapSpreadsheet(token);
      },
      () => {
        setNeedsAuth(true);
      },
    );
    return () => unsubscribe();
  }, [bootstrapSpreadsheet]);

  useEffect(() => {
    fetchMarketPrices(false);
  }, [fetchMarketPrices]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setNeedsAuth(false);
      addToast('success', 'Berhasil masuk', `Terhubung sebagai ${result.user.email || 'Pengguna Google'}`);
      await bootstrapSpreadsheet(result.accessToken);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Login dibatalkan atau gagal. Pastikan pop-up browser diizinkan.';
      setAuthError(message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setSpreadsheet(null);
    setCashflows([]);
    setInvestments([]);
    setNeedsAuth(true);
    setSheetModalOpen(false);
  };

  const handleCreateNewSheet = async () => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setIsCheckingSheet(true);
    try {
      const created = await createArusKasSpreadsheet(token);
      localStorage.setItem(STORAGE_SHEET_ID_KEY, created.spreadsheetId);
      setSpreadsheet(created);
      await loadSheetRecords(token, created.spreadsheetId);
      addToast(
        'success',
        'Google Sheet 3-tab berhasil dibuat',
        'Tab Pemasukan, Pengeluaran, dan aset investasi siap digunakan.',
      );
    } finally {
      setIsCheckingSheet(false);
    }
  };

  const handleConnectExistingSheet = async (idOrUrl: string) => {
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setIsCheckingSheet(true);
    try {
      const connected = await connectExistingSpreadsheet(token, idOrUrl);
      localStorage.setItem(STORAGE_SHEET_ID_KEY, connected.spreadsheetId);
      setSpreadsheet(connected);
      await loadSheetRecords(token, connected.spreadsheetId);
      addToast('success', 'Spreadsheet terhubung', connected.title);
    } finally {
      setIsCheckingSheet(false);
    }
  };

  // Computed analytics & portfolio
  const bounds = useMemo(
    () => getPeriodBounds(periodFilter, customStart, customEnd),
    [periodFilter, customStart, customEnd],
  );

  const cashflowInsights = useMemo(
    () => computeCashflowInsights(cashflows, bounds),
    [cashflows, bounds],
  );

  const portfolio = useMemo(
    () => computePortfolioHoldings(investments, marketPrices),
    [investments, marketPrices],
  );

  // Submit Handlers
  const handleSubmitCashflow = async (draft: CashflowDraft, isEdit: boolean) => {
    if (isEdit) {
      setPendingMutation({type: 'edit_cashflow', draft});
      return;
    }
    const token = getAccessToken();
    if (!token || !spreadsheet) {
      setNeedsAuth(true);
      return;
    }
    setIsSubmittingTx(true);
    try {
      await appendCashflowRow(token, spreadsheet.spreadsheetId, {
        id: draft.id,
        kind: draft.kind,
        date: draft.date,
        category: draft.category,
        amount: draft.amount,
        notes: draft.notes,
        createdAt: draft.createdAt,
      });
      await loadSheetRecords(token, spreadsheet.spreadsheetId);
      setTxModalOpen(false);
      addToast(
        'success',
        `${draft.kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'} tersimpan`,
        `${draft.category} · ${formatIDR(draft.amount)} masuk ke Google Sheets.`,
      );
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        clearAccessToken();
        setNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal menyimpan transaksi',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setIsSubmittingTx(false);
    }
  };

  const handleSubmitInvestment = async (draft: InvestmentDraft, isEdit: boolean) => {
    if (isEdit) {
      setPendingMutation({type: 'edit_investment', draft});
      return;
    }
    const token = getAccessToken();
    if (!token || !spreadsheet) {
      setNeedsAuth(true);
      return;
    }
    setIsSubmittingTx(true);
    try {
      await appendInvestmentRow(token, spreadsheet.spreadsheetId, {
        id: draft.id,
        date: draft.date,
        txType: draft.txType,
        assetType: draft.assetType,
        assetName: draft.assetName,
        units: draft.units,
        pricePerUnit: draft.pricePerUnit,
        totalAmount: draft.totalAmount,
        marketPrice: draft.marketPrice,
        lastUpdated: draft.lastUpdated,
        notes: draft.notes,
      });
      await loadSheetRecords(token, spreadsheet.spreadsheetId);
      setTxModalOpen(false);
      addToast(
        'success',
        'Transaksi investasi tersimpan',
        `${draft.txType} ${draft.assetName} · ${formatIDR(draft.totalAmount)}`,
      );
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        clearAccessToken();
        setNeedsAuth(true);
      }
      addToast(
        'error',
        'Gagal menyimpan investasi',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setIsSubmittingTx(false);
    }
  };

  const executePendingMutation = async () => {
    if (!pendingMutation || !spreadsheet) return;
    const token = getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setIsExecutingMutation(true);
    try {
      if (pendingMutation.type === 'edit_cashflow') {
        const d = pendingMutation.draft;
        await updateCashflowRow(token, spreadsheet.spreadsheetId, {
          id: d.id,
          rowNumber: d.rowNumber!,
          kind: d.kind,
          date: d.date,
          category: d.category,
          amount: d.amount,
          notes: d.notes,
          createdAt: d.createdAt,
        });
        setTxModalOpen(false);
        setEditingCashflow(null);
        addToast('success', 'Perubahan transaksi disimpan', `${d.category} · ${formatIDR(d.amount)}`);
      } else if (pendingMutation.type === 'edit_investment') {
        const d = pendingMutation.draft;
        await updateInvestmentRow(token, spreadsheet.spreadsheetId, {
          id: d.id,
          rowNumber: d.rowNumber!,
          date: d.date,
          txType: d.txType,
          assetType: d.assetType,
          assetName: d.assetName,
          units: d.units,
          pricePerUnit: d.pricePerUnit,
          totalAmount: d.totalAmount,
          marketPrice: d.marketPrice,
          lastUpdated: d.lastUpdated,
          notes: d.notes,
        });
        setTxModalOpen(false);
        setEditingInvestment(null);
        addToast('success', 'Perubahan investasi disimpan', `${d.assetName} diperbarui di Google Sheets.`);
      } else if (pendingMutation.type === 'delete_cashflow') {
        const tx = pendingMutation.tx;
        const sheetId =
          tx.kind === 'pemasukan'
            ? spreadsheet.sheetIds.Pemasukan
            : spreadsheet.sheetIds.Pengeluaran;
        if (sheetId === undefined) {
          throw new Error('ID tab Google Sheet tidak ditemukan.');
        }
        await deleteSheetRow(token, spreadsheet.spreadsheetId, sheetId, tx.rowNumber);
        addToast('success', 'Transaksi dihapus', `${tx.category} telah dihapus dari Google Sheets.`);
      } else if (pendingMutation.type === 'delete_investment') {
        const tx = pendingMutation.tx;
        const sheetId = spreadsheet.sheetIds['aset investasi'];
        if (sheetId === undefined) {
          throw new Error('ID tab aset investasi tidak ditemukan.');
        }
        await deleteSheetRow(token, spreadsheet.spreadsheetId, sheetId, tx.rowNumber);
        addToast('success', 'Transaksi investasi dihapus', `${tx.assetName} telah dihapus.`);
      }

      setPendingMutation(null);
      await loadSheetRecords(token, spreadsheet.spreadsheetId);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        clearAccessToken();
        setNeedsAuth(true);
      }
      addToast(
        'error',
        'Operasi Google Sheets gagal',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setIsExecutingMutation(false);
    }
  };

  const handleConfirmPriceUpdate = async (holding: PortfolioHolding, newPrice: number) => {
    const token = getAccessToken();
    if (!token || !spreadsheet) {
      setNeedsAuth(true);
      return;
    }
    setIsUpdatingPrice(true);
    try {
      const today = getTodayISO();
      await syncAssetMarketPricesToSheet(
        token,
        spreadsheet.spreadsheetId,
        holding.latestRowNumbers.map((rowNumber) => ({
          rowNumber,
          marketPrice: newPrice,
          lastUpdated: today,
        })),
      );
      await loadSheetRecords(token, spreadsheet.spreadsheetId);
      setPriceModalHolding(null);
      addToast(
        'success',
        `Harga ${holding.assetName} diperbarui`,
        `Tersimpan ${formatIDR(newPrice)} ke sheet ${SHEET_NAMES.INVESTASI}.`,
      );
    } catch (err) {
      addToast(
        'error',
        'Gagal memperbarui harga pasar',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setIsUpdatingPrice(false);
    }
  };

  const handleSyncAutoPricesToSheet = async () => {
    const token = getAccessToken();
    if (!token || !spreadsheet) {
      setNeedsAuth(true);
      return;
    }
    const autoHoldings = portfolio.holdings.filter((h) => h.priceSource === 'auto');
    if (autoHoldings.length === 0) return;

    setIsSyncingPricesToSheet(true);
    try {
      const today = getTodayISO();
      const updates = autoHoldings.flatMap((h) =>
        h.latestRowNumbers.map((rowNumber) => ({
          rowNumber,
          marketPrice: Math.round(h.currentMarketPrice),
          lastUpdated: today,
        })),
      );
      await syncAssetMarketPricesToSheet(token, spreadsheet.spreadsheetId, updates);
      await loadSheetRecords(token, spreadsheet.spreadsheetId);
      addToast(
        'success',
        'Nilai harian tersinkron ke Sheet',
        `${autoHoldings.length} aset Kripto/Emas diperbarui pada tab ${SHEET_NAMES.INVESTASI}.`,
      );
    } catch (err) {
      addToast(
        'error',
        'Gagal sinkron harga harian',
        err instanceof Error ? err.message : undefined,
      );
    } finally {
      setIsSyncingPricesToSheet(false);
    }
  };

  const openQuickAdd = (defaultKind: TransactionKind = 'pengeluaran') => {
    setEditingCashflow(null);
    setEditingInvestment(null);
    setTxDefaultKind(defaultKind);
    setTxModalOpen(true);
  };

  // Render Auth or Sheet Onboarding Gate
  if (needsAuth) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <OfflineIndicator />
        <AuthOnboardingView
          isLoggingIn={isLoggingIn}
          error={authError}
          onLogin={handleLogin}
        />
      </>
    );
  }

  if (!spreadsheet) {
    return (
      <>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <OfflineIndicator />
        <SheetConnectView
          userEmail={user?.email ?? null}
          isBusy={isCheckingSheet}
          onCreateNew={handleCreateNewSheet}
          onConnectExisting={handleConnectExistingSheet}
          onLogout={handleLogout}
        />
      </>
    );
  }

  const confirmDialogProps = (() => {
    if (!pendingMutation) return null;
    if (pendingMutation.type === 'edit_cashflow') {
      const d = pendingMutation.draft;
      return {
        variant: 'primary' as const,
        title: 'Simpan Perubahan Transaksi?',
        description: `Perubahan ini akan langsung memperbarui baris pada tab "${d.kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}" di Google Sheets.`,
        details: [
          {label: 'Kategori', value: d.category},
          {label: 'Nominal Baru', value: formatIDR(d.amount)},
          {label: 'Tanggal', value: d.date},
        ],
        confirmLabel: 'Ya, Simpan',
      };
    }
    if (pendingMutation.type === 'edit_investment') {
      const d = pendingMutation.draft;
      return {
        variant: 'primary' as const,
        title: 'Simpan Perubahan Investasi?',
        description: 'Baris transaksi pada tab "aset investasi" di Google Sheets akan diperbarui.',
        details: [
          {label: 'Aset', value: `${d.txType} ${d.assetName}`},
          {label: 'Total Nilai', value: formatIDR(d.totalAmount)},
          {label: 'Tanggal', value: d.date},
        ],
        confirmLabel: 'Ya, Simpan',
      };
    }
    if (pendingMutation.type === 'delete_cashflow') {
      const tx = pendingMutation.tx;
      return {
        variant: 'danger' as const,
        title: 'Hapus Transaksi dari Google Sheets?',
        description: `Baris ini akan dihapus permanen dari tab "${tx.kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}" dan tidak dapat dibatalkan.`,
        details: [
          {label: 'Kategori', value: tx.category},
          {label: 'Nominal', value: formatIDR(tx.amount)},
          {label: 'Tanggal', value: tx.date},
        ],
        confirmLabel: 'Ya, Hapus',
      };
    }
    const tx = pendingMutation.tx;
    return {
      variant: 'danger' as const,
      title: 'Hapus Transaksi Investasi?',
      description: 'Baris ini akan dihapus permanen dari tab "aset investasi" di Google Sheets.',
      details: [
        {label: 'Aset', value: `${tx.txType} ${tx.assetName}`},
        {label: 'Total Nilai', value: formatIDR(tx.totalAmount)},
        {label: 'Tanggal', value: tx.date},
      ],
      confirmLabel: 'Ya, Hapus',
    };
  })();

  const navItems: Array<{id: AppTab; label: string; icon: React.FC<{className?: string}>}> = [
    {id: 'ringkasan', label: 'Ringkasan', icon: Home},
    {id: 'analitik', label: 'Analitik', icon: BarChart3},
    {id: 'investasi', label: 'Investasi', icon: TrendingUp},
    {id: 'riwayat', label: 'Riwayat', icon: Clock},
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <OfflineIndicator />

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 bg-white sticky top-0 h-screen p-5 justify-between">
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-1">
            <img src="/icon.svg" alt="ArusKas" className="w-9 h-9 rounded-xl shadow-xs" />
            <span className="text-lg font-extrabold tracking-tight text-slate-900 font-display">
              ArusKas
            </span>
          </div>

          <button
            type="button"
            onClick={() => openQuickAdd('pengeluaran')}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-sky-600 to-teal-600 text-white text-sm font-bold shadow-md shadow-sky-600/20 hover:from-sky-700 hover:to-teal-700 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Transaksi</span>
          </button>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-50 text-sky-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-sky-600' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-slate-100">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => setSheetModalOpen(true)}
            className="w-full text-left rounded-xl border border-slate-200 p-3 hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <FileSpreadsheet className="w-4 h-4 text-teal-600 shrink-0" />
              <span className="truncate">{spreadsheet.title}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 truncate">
              {user?.email || 'Google Sheets Terhubung'}
            </p>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col pb-28 lg:pb-10">
        {/* Compact Sticky Header */}
        <header className="sticky top-0 z-30 h-14 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 lg:hidden min-w-0">
            <img src="/icon.svg" alt="ArusKas" className="w-7 h-7 rounded-lg shrink-0" />
            <span className="text-base font-extrabold tracking-tight text-slate-900 font-display truncate">
              ArusKas
            </span>
          </div>

          <h1 className="hidden lg:block text-base font-bold text-slate-900 truncate">
            {activeTab === 'ringkasan'
              ? 'Ringkasan Keuangan'
              : activeTab === 'analitik'
                ? 'Visualisasi & Analitik'
                : activeTab === 'investasi'
                  ? 'Portofolio Investasi'
                  : 'Riwayat Transaksi'}
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={() => {
                const token = getAccessToken();
                if (token) loadSheetRecords(token, spreadsheet.spreadsheetId);
              }}
              disabled={isLoadingData}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              aria-label="Muat ulang data dari Google Sheets"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingData ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setSheetModalOpen(true)}
              className="min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-teal-600" />
              <span className="hidden sm:inline">Google Sheet</span>
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-5 space-y-5">
          {(activeTab === 'ringkasan' || activeTab === 'analitik') && (
            <PeriodFilterBar
              filter={periodFilter}
              customStart={customStart}
              customEnd={customEnd}
              onChangeFilter={setPeriodFilter}
              onChangeCustomStart={setCustomStart}
              onChangeCustomEnd={setCustomEnd}
            />
          )}

          {activeTab === 'ringkasan' && (
            <SummaryView
              isLoading={isLoadingData}
              bounds={bounds}
              insights={cashflowInsights}
              totalPortfolioValue={portfolio.totalPortfolioValue}
              totalUnrealizedGain={portfolio.totalUnrealizedGain}
              totalUnrealizedGainPct={portfolio.totalUnrealizedGainPct}
              recentCashflows={cashflows}
              onQuickAdd={openQuickAdd}
              onEditCashflow={(tx) => {
                setEditingInvestment(null);
                setEditingCashflow(tx);
                setTxModalOpen(true);
              }}
              onOpenHistory={() => setActiveTab('riwayat')}
              onOpenInvestment={() => setActiveTab('investasi')}
              onShowAllPeriod={() => setPeriodFilter('all')}
            />
          )}

          {activeTab === 'analitik' && (
            <AnalyticsView
              bounds={bounds}
              insights={cashflowInsights}
              cashflows={cashflows}
              holdings={portfolio.holdings}
              totalPortfolioValue={portfolio.totalPortfolioValue}
            />
          )}

          {activeTab === 'investasi' && (
            <InvestmentView
              holdings={portfolio.holdings}
              transactions={investments}
              totalValue={portfolio.totalPortfolioValue}
              totalCost={portfolio.totalCostBasis}
              totalGain={portfolio.totalUnrealizedGain}
              totalGainPct={portfolio.totalUnrealizedGainPct}
              marketPrices={marketPrices}
              isRefreshingPrices={isRefreshingPrices}
              isSyncingPricesToSheet={isSyncingPricesToSheet}
              onRefreshDailyPrices={() => fetchMarketPrices(true)}
              onSyncAutoPricesToSheet={handleSyncAutoPricesToSheet}
              onOpenPriceUpdateModal={setPriceModalHolding}
              onAddInvestment={() => openQuickAdd('investasi')}
              onEditInvestment={(tx) => {
                setEditingCashflow(null);
                setEditingInvestment(tx);
                setTxModalOpen(true);
              }}
              onDeleteInvestment={(tx) =>
                setPendingMutation({type: 'delete_investment', tx})
              }
            />
          )}

          {activeTab === 'riwayat' && (
            <HistoryView
              cashflows={cashflows}
              investments={investments}
              onEditCashflow={(tx) => {
                setEditingInvestment(null);
                setEditingCashflow(tx);
                setTxModalOpen(true);
              }}
              onDeleteCashflow={(tx) =>
                setPendingMutation({type: 'delete_cashflow', tx})
              }
              onEditInvestment={(tx) => {
                setEditingCashflow(null);
                setEditingInvestment(tx);
                setTxModalOpen(true);
              }}
              onDeleteInvestment={(tx) =>
                setPendingMutation({type: 'delete_investment', tx})
              }
              onAddNew={() => openQuickAdd('pengeluaran')}
            />
          )}
        </main>
      </div>

      {/* Mobile Floating "+ Tambah Transaksi" CTA (always thumb-accessible) */}
      <div className="lg:hidden fixed bottom-20 right-4 z-40">
        <button
          type="button"
          onClick={() =>
            openQuickAdd(activeTab === 'investasi' ? 'investasi' : 'pengeluaran')
          }
          className="h-12 px-4 rounded-2xl bg-gradient-to-r from-sky-600 to-teal-600 text-white text-sm font-bold shadow-lg shadow-sky-700/25 active:scale-95 transition-transform inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span>Tambah Transaksi</span>
        </button>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 backdrop-blur-md border-t border-slate-200/90 pb-safe"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-sky-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className={`w-5 h-5 ${active ? 'text-sky-600' : 'text-slate-400'}`} />
                <span className="text-[11px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <TransactionModal
        open={txModalOpen}
        editingCashflow={editingCashflow}
        editingInvestment={editingInvestment}
        defaultKind={txDefaultKind}
        isSubmitting={isSubmittingTx}
        onClose={() => {
          setTxModalOpen(false);
          setEditingCashflow(null);
          setEditingInvestment(null);
        }}
        onSubmitCashflow={handleSubmitCashflow}
        onSubmitInvestment={handleSubmitInvestment}
      />

      <PriceUpdateModal
        holding={priceModalHolding}
        isSubmitting={isUpdatingPrice}
        onClose={() => setPriceModalHolding(null)}
        onConfirmUpdate={handleConfirmPriceUpdate}
      />

      <SpreadsheetSetupModal
        open={sheetModalOpen}
        spreadsheet={spreadsheet}
        userEmail={user?.email ?? null}
        isBusy={isCheckingSheet}
        onClose={() => setSheetModalOpen(false)}
        onCreateNew={handleCreateNewSheet}
        onConnectExisting={handleConnectExistingSheet}
        onLogout={handleLogout}
      />

      {confirmDialogProps && (
        <ConfirmDialog
          open={Boolean(pendingMutation)}
          variant={confirmDialogProps.variant}
          title={confirmDialogProps.title}
          description={confirmDialogProps.description}
          details={confirmDialogProps.details}
          confirmLabel={confirmDialogProps.confirmLabel}
          isLoading={isExecutingMutation}
          onConfirm={executePendingMutation}
          onCancel={() => setPendingMutation(null)}
        />
      )}
    </div>
  );
}
