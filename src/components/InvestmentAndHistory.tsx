import React, {useMemo, useState} from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  type CashflowTransaction,
  type InvestmentTransaction,
  type MarketPricesData,
  type PortfolioHolding,
} from '../types/finance';
import {formatDateID, formatIDR, formatNumberID} from '../utils/financeMath';
import {PortfolioAllocationChart} from './FinanceCharts';

interface InvestmentViewProps {
  holdings: PortfolioHolding[];
  transactions: InvestmentTransaction[];
  totalValue: number;
  totalCost: number;
  totalGain: number;
  totalGainPct: number;
  marketPrices: MarketPricesData | null;
  isRefreshingPrices: boolean;
  isSyncingPricesToSheet: boolean;
  onRefreshDailyPrices: () => void;
  onSyncAutoPricesToSheet: () => void;
  onOpenPriceUpdateModal: (holding: PortfolioHolding) => void;
  onAddInvestment: () => void;
  onEditInvestment: (tx: InvestmentTransaction) => void;
  onDeleteInvestment: (tx: InvestmentTransaction) => void;
}

export const InvestmentView: React.FC<InvestmentViewProps> = ({
  holdings,
  transactions,
  totalValue,
  totalCost,
  totalGain,
  totalGainPct,
  marketPrices,
  isRefreshingPrices,
  isSyncingPricesToSheet,
  onRefreshDailyPrices,
  onSyncAutoPricesToSheet,
  onOpenPriceUpdateModal,
  onAddInvestment,
  onEditInvestment,
  onDeleteInvestment,
}) => {
  const autoPricedCount = holdings.filter((h) => h.priceSource === 'auto').length;

  return (
    <div className="space-y-6">
      {/* Portfolio Hero + Daily Sync Control */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-sky-600 to-teal-600 p-6 text-white shadow-lg shadow-sky-600/15 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-sky-100">Total Nilai Portofolio Investasi</p>
            <p className="mt-2 text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight">
              {formatIDR(totalValue)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sky-50 font-mono tabular-nums">
              <span>Modal: {formatIDR(totalCost)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-bold">
                P&amp;L: {totalGain >= 0 ? '+' : ''}
                {formatIDR(totalGain)} ({totalGainPct >= 0 ? '+' : ''}
                {totalGainPct.toFixed(2)}%)
              </span>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/20 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-sky-100">
              {marketPrices?.updatedAt
                ? `Harga Kripto & Emas diperbarui: ${new Date(marketPrices.updatedAt).toLocaleString('id-ID', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'})}`
                : 'Memuat referensi harga harian...'}
              {marketPrices?.goldIdrPerGram
                ? ` · Emas ${formatIDR(marketPrices.goldIdrPerGram)}/gr`
                : ''}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefreshDailyPrices}
                disabled={isRefreshingPrices}
                className="min-h-[38px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingPrices ? 'animate-spin' : ''}`} />
                <span>Update Harga Harian</span>
              </button>
              {autoPricedCount > 0 && (
                <button
                  type="button"
                  onClick={onSyncAutoPricesToSheet}
                  disabled={isSyncingPricesToSheet}
                  className="min-h-[38px] px-3.5 rounded-xl bg-white text-sky-800 hover:bg-sky-50 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isSyncingPricesToSheet ? 'Menyimpan...' : 'Simpan Harga ke Sheet'}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white border border-slate-200/90 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900">Komposisi Aset</h2>
            <button
              type="button"
              onClick={onAddInvestment}
              className="min-h-[36px] px-3 rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Catat Aset</span>
            </button>
          </div>
          <PortfolioAllocationChart holdings={holdings} totalValue={totalValue} />
        </div>
      </div>

      {/* Holdings with Average Buy Price */}
      <section className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Daftar Aset &amp; Harga Beli Rata-Rata
            </h2>
            <p className="text-xs text-slate-500">
              Kripto dan Emas terupdate otomatis; ketuk &ldquo;Update Harga&rdquo; untuk Saham &amp;
              Reksa Dana.
            </p>
          </div>
        </div>

        {holdings.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">Belum ada aset investasi</p>
            <p className="mt-1 text-xs text-slate-500">
              Catat pembelian Saham, Reksa Dana, Emas, atau Kripto untuk melacak harga beli
              rata-rata Anda.
            </p>
            <button
              type="button"
              onClick={onAddInvestment}
              className="mt-4 inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Catat Investasi Pertama</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {holdings.map((h) => {
              const isProfit = h.unrealizedGain >= 0;
              return (
                <div
                  key={h.key}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-bold text-slate-900 truncate">{h.assetName}</span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-medium text-slate-500">{h.assetType}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
                      <span>{formatNumberID(h.totalUnits)} unit</span>
                      <span aria-hidden="true">·</span>
                      <span>Rata-rata beli: {formatIDR(h.avgBuyPrice)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Harga pasar: {formatIDR(h.currentMarketPrice)}{' '}
                        {h.priceSource === 'auto'
                          ? '(Otomatis)'
                          : h.priceSource === 'manual'
                            ? '(Manual)'
                            : '(Harga Beli)'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="sm:text-right font-mono tabular-nums">
                      <p className="text-sm font-bold text-slate-900">{formatIDR(h.marketValue)}</p>
                      <p
                        className={`text-xs font-semibold ${
                          isProfit ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {isProfit ? '+' : ''}
                        {formatIDR(h.unrealizedGain)} ({isProfit ? '+' : ''}
                        {h.unrealizedGainPct.toFixed(1)}%)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenPriceUpdateModal(h)}
                      className="min-h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Update Harga
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Investment Transaction Log */}
      {transactions.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Riwayat Transaksi Investasi</h2>
          </div>
          <div className="divide-y divide-slate-100">
            {transactions.map((tx) => (
              <div
                key={`${tx.id}-${tx.rowNumber}`}
                className="px-5 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {tx.txType} {tx.assetName} · {tx.assetType}
                  </p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums truncate">
                    {formatDateID(tx.date)} · {formatNumberID(tx.units)} unit @{' '}
                    {formatIDR(tx.pricePerUnit)}
                    {tx.notes ? ` · ${tx.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-bold text-slate-900 font-mono tabular-nums mr-1">
                    {formatIDR(tx.totalAmount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditInvestment(tx)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                    aria-label="Edit transaksi investasi"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteInvestment(tx)}
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                    aria-label="Hapus transaksi investasi"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

interface HistoryViewProps {
  cashflows: CashflowTransaction[];
  investments: InvestmentTransaction[];
  onEditCashflow: (tx: CashflowTransaction) => void;
  onDeleteCashflow: (tx: CashflowTransaction) => void;
  onEditInvestment: (tx: InvestmentTransaction) => void;
  onDeleteInvestment: (tx: InvestmentTransaction) => void;
  onAddNew: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  cashflows,
  investments,
  onEditCashflow,
  onDeleteCashflow,
  onEditInvestment,
  onDeleteInvestment,
  onAddNew,
}) => {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'pemasukan' | 'pengeluaran' | 'investasi'>(
    'all',
  );
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const allCategories = useMemo(
    () => [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES],
    [],
  );

  const unifiedRows = useMemo(() => {
    type UnifiedItem =
      | {type: 'cashflow'; date: string; rowNumber: number; item: CashflowTransaction}
      | {type: 'investasi'; date: string; rowNumber: number; item: InvestmentTransaction};

    const items: UnifiedItem[] = [
      ...cashflows.map((item) => ({
        type: 'cashflow' as const,
        date: item.date,
        rowNumber: item.rowNumber,
        item,
      })),
      ...investments.map((item) => ({
        type: 'investasi' as const,
        date: item.date,
        rowNumber: item.rowNumber,
        item,
      })),
    ];

    const q = search.trim().toLowerCase();

    return items
      .filter((row) => {
        if (kindFilter === 'pemasukan') {
          if (row.type !== 'cashflow' || row.item.kind !== 'pemasukan') return false;
        } else if (kindFilter === 'pengeluaran') {
          if (row.type !== 'cashflow' || row.item.kind !== 'pengeluaran') return false;
        } else if (kindFilter === 'investasi') {
          if (row.type !== 'investasi') return false;
        }

        if (categoryFilter !== 'all') {
          if (row.type !== 'cashflow' || row.item.category !== categoryFilter) return false;
        }

        if (dateFrom && row.date < dateFrom) return false;
        if (dateTo && row.date > dateTo) return false;

        if (q) {
          if (row.type === 'cashflow') {
            const match =
              row.item.category.toLowerCase().includes(q) ||
              row.item.notes.toLowerCase().includes(q) ||
              String(row.item.amount).includes(q);
            if (!match) return false;
          } else {
            const match =
              row.item.assetName.toLowerCase().includes(q) ||
              row.item.assetType.toLowerCase().includes(q) ||
              row.item.notes.toLowerCase().includes(q);
            if (!match) return false;
          }
        }

        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.rowNumber - a.rowNumber);
  }, [cashflows, investments, kindFilter, categoryFilter, dateFrom, dateTo, search]);

  const hasActiveFilters =
    search !== '' || kindFilter !== 'all' || categoryFilter !== 'all' || dateFrom !== '' || dateTo !== '';

  return (
    <div className="space-y-4">
      {/* Search & Filter Controls */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari kategori, nama aset, atau catatan..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 overflow-x-auto">
            {(
              [
                {id: 'all', label: 'Semua'},
                {id: 'pengeluaran', label: 'Pengeluaran'},
                {id: 'pemasukan', label: 'Pemasukan'},
                {id: 'investasi', label: 'Investasi'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKindFilter(opt.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  kindFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">Semua Kategori</option>
            {allCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Dari tanggal"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-700"
          />

          <div className="flex gap-2">
            <input
              type="date"
              aria-label="Sampai tanggal"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="flex-1 min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-700"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setKindFilter('all');
                  setCategoryFilter('all');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="min-h-[42px] px-3 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Transaction List */}
      <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Menampilkan {unifiedRows.length} transaksi</span>
          <span>Tersinkron ke Google Sheets</span>
        </div>

        {unifiedRows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-700">Tidak ada transaksi ditemukan</p>
            <p className="mt-1 text-xs text-slate-500">
              {hasActiveFilters
                ? 'Coba ubah kata kunci pencarian atau filter tanggal Anda.'
                : 'Mulai catat transaksi keuangan Anda sekarang.'}
            </p>
            {!hasActiveFilters && (
              <button
                type="button"
                onClick={onAddNew}
                className="mt-4 inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Transaksi</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {unifiedRows.map((row) => {
              if (row.type === 'cashflow') {
                const tx = row.item;
                const isIncome = tx.kind === 'pemasukan';
                return (
                  <div
                    key={`cf-${tx.kind}-${tx.id}-${tx.rowNumber}`}
                    className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                          isIncome
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {tx.category}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {isIncome ? 'Pemasukan' : 'Pengeluaran'} · {formatDateID(tx.date)}
                          {tx.notes ? ` · ${tx.notes}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-sm font-bold font-mono tabular-nums mr-1 ${
                          isIncome ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatIDR(tx.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditCashflow(tx)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                        aria-label="Edit transaksi"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCashflow(tx)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        aria-label="Hapus transaksi"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              }

              const inv = row.item;
              return (
                <div
                  key={`inv-${inv.id}-${inv.rowNumber}`}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {inv.txType} {inv.assetName}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {inv.assetType} · {formatDateID(inv.date)} ·{' '}
                        <span className="font-mono">{formatNumberID(inv.units)} unit</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold text-sky-800 font-mono tabular-nums mr-1">
                      {formatIDR(inv.totalAmount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditInvestment(inv)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      aria-label="Edit investasi"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteInvestment(inv)}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                      aria-label="Hapus investasi"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
