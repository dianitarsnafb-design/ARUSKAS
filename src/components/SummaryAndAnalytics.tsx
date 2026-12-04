import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Calendar,
  Pencil,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  CashflowTransaction,
  PeriodFilter,
  PortfolioHolding,
  TransactionKind,
} from '../types/finance';
import {
  formatDateID,
  formatIDR,
  type CashflowSummaryInsights,
  type PeriodBounds,
} from '../utils/financeMath';
import {
  CashflowTrendChart,
  ExpenseCategoryChart,
  IncomeVsExpenseComparison,
  PortfolioAllocationChart,
} from './FinanceCharts';

export const PeriodFilterBar: React.FC<{
  filter: PeriodFilter;
  customStart: string;
  customEnd: string;
  onChangeFilter: (f: PeriodFilter) => void;
  onChangeCustomStart: (v: string) => void;
  onChangeCustomEnd: (v: string) => void;
}> = ({
  filter,
  customStart,
  customEnd,
  onChangeFilter,
  onChangeCustomStart,
  onChangeCustomEnd,
}) => {
  const options: Array<{id: PeriodFilter; label: string}> = [
    {id: 'today', label: 'Hari Ini'},
    {id: 'week', label: 'Minggu Ini'},
    {id: 'month', label: 'Bulan Ini'},
    {id: 'all', label: 'Semua'},
    {id: 'custom', label: 'Custom'},
  ];

  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="inline-flex items-center p-1 rounded-2xl bg-slate-100 border border-slate-200/60 overflow-x-auto max-w-full">
        {options.map((opt) => {
          const active = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeFilter(opt.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {filter === 'custom' && (
        <div className="flex items-center gap-2 text-xs">
          <Calendar className="w-4 h-4 text-slate-400 shrink-0 hidden sm:block" />
          <input
            type="date"
            value={customStart}
            onChange={(e) => onChangeCustomStart(e.target.value)}
            className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-mono text-slate-800"
          />
          <span className="text-slate-400">–</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => onChangeCustomEnd(e.target.value)}
            className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-mono text-slate-800"
          />
        </div>
      )}
    </div>
  );
};

interface SummaryViewProps {
  isLoading: boolean;
  bounds: PeriodBounds;
  insights: CashflowSummaryInsights;
  totalPortfolioValue: number;
  totalUnrealizedGain: number;
  totalUnrealizedGainPct: number;
  recentCashflows: CashflowTransaction[];
  onQuickAdd: (kind?: TransactionKind) => void;
  onEditCashflow: (tx: CashflowTransaction) => void;
  onOpenHistory: () => void;
  onOpenInvestment: () => void;
  onShowAllPeriod?: () => void;
}

export const SummaryView: React.FC<SummaryViewProps> = ({
  isLoading,
  bounds,
  insights,
  totalPortfolioValue,
  totalUnrealizedGain,
  totalUnrealizedGainPct,
  recentCashflows,
  onQuickAdd,
  onEditCashflow,
  onOpenHistory,
  onOpenInvestment,
  onShowAllPeriod,
}) => {
  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse p-5" />
          ))}
        </div>
        <div className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  const outsidePeriodTxs = recentCashflows.filter(
    (tx) => tx.date < bounds.start || tx.date > bounds.end,
  );
  const outsideIncomeCount = outsidePeriodTxs.filter((tx) => tx.kind === 'pemasukan').length;
  const outsideExpenseCount = outsidePeriodTxs.filter((tx) => tx.kind === 'pengeluaran').length;

  return (
    <div className="space-y-6">
      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Saldo Bersih Hero Card */}
        <div className="rounded-2xl bg-gradient-to-br from-sky-600 to-teal-600 p-5 text-white shadow-lg shadow-sky-600/15">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-sky-100">Saldo Bersih · {bounds.label}</span>
            <Wallet className="w-4 h-4 text-sky-100" />
          </div>
          <p className="mt-2.5 text-2xl font-extrabold font-mono tabular-nums tracking-tight">
            {formatIDR(insights.netBalance)}
          </p>
          <p className="mt-1.5 text-xs text-sky-100/90">
            Selisih pemasukan dan pengeluaran periode aktif
          </p>
        </div>

        {/* Pemasukan */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Pemasukan</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(insights.totalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 truncate">
            Periode: {bounds.label}
          </p>
        </div>

        {/* Pengeluaran */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Pengeluaran</span>
            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(insights.totalExpense)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Rata-rata{' '}
            <span className="font-mono font-semibold text-slate-700 tabular-nums">
              {formatIDR(insights.avgDailyExpense)}
            </span>{' '}
            / hari
          </p>
        </div>

        {/* Portofolio Investasi */}
        <button
          type="button"
          onClick={onOpenInvestment}
          className="text-left rounded-2xl bg-white border border-slate-200/90 p-5 hover:border-sky-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Portofolio Investasi</span>
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                totalUnrealizedGain >= 0
                  ? 'bg-teal-50 text-teal-600'
                  : 'bg-rose-50 text-rose-600'
              }`}
            >
              {totalUnrealizedGain >= 0 ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4" />
              )}
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(totalPortfolioValue)}
          </p>
          <p
            className={`mt-1.5 text-xs font-semibold font-mono tabular-nums ${
              totalUnrealizedGain >= 0 ? 'text-teal-700' : 'text-rose-700'
            }`}
          >
            {totalUnrealizedGain >= 0 ? '+' : ''}
            {formatIDR(totalUnrealizedGain)} ({totalUnrealizedGainPct >= 0 ? '+' : ''}
            {totalUnrealizedGainPct.toFixed(1)}%)
          </p>
        </button>
      </div>

      {outsidePeriodTxs.length > 0 && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <span className="text-sky-900">
            Ada <strong className="font-mono">{outsideIncomeCount}</strong> pemasukan dan{' '}
            <strong className="font-mono">{outsideExpenseCount}</strong> pengeluaran yang
            tanggalnya berada di luar periode <strong>{bounds.label}</strong>.
          </span>
          {onShowAllPeriod && (
            <button
              type="button"
              onClick={onShowAllPeriod}
              className="self-start sm:self-auto min-h-[34px] px-3 rounded-xl bg-white border border-sky-200 text-sky-800 font-semibold hover:bg-sky-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tampilkan Semua Periode
            </button>
          )}
        </div>
      )}

      {/* Insight Berguna */}
      <section aria-labelledby="insight-heading">
        <h2 id="insight-heading" className="text-base font-bold text-slate-900 mb-3">
          Insight Keuangan Periode Ini
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4">
            <p className="text-xs text-slate-500">Kategori Pengeluaran Terbesar</p>
            {insights.topExpenseCategory ? (
              <>
                <p className="mt-1.5 text-base font-bold text-slate-900 truncate">
                  {insights.topExpenseCategory.category}
                </p>
                <p className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
                  {formatIDR(insights.topExpenseCategory.amount)} ·{' '}
                  {insights.topExpenseCategory.sharePct.toFixed(1)}% dari total
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-sm text-slate-400">Belum ada pengeluaran</p>
            )}
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 p-4">
            <p className="text-xs text-slate-500">Rata-Rata Pengeluaran Harian</p>
            <p className="mt-1.5 text-base font-bold text-slate-900 font-mono tabular-nums">
              {formatIDR(insights.avgDailyExpense)} / hari
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Dihitung selama {bounds.daysCount} hari berjalan
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200/90 p-4">
            <p className="text-xs text-slate-500">Perbandingan Periode Sebelumnya</p>
            {insights.expenseChangePct !== null ? (
              <>
                <p
                  className={`mt-1.5 text-base font-bold font-mono tabular-nums ${
                    insights.expenseChangePct <= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {insights.expenseChangePct > 0 ? 'Naik ' : 'Turun '}
                  {Math.abs(insights.expenseChangePct).toFixed(1)}%
                </p>
                <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  Sebelumnya: {formatIDR(insights.prevExpense)}
                </p>
              </>
            ) : (
              <>
                <p className="mt-1.5 text-sm font-semibold text-slate-700">
                  Belum ada pembanding
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Belum ada pengeluaran di periode sebelumnya
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Latest Transactions */}
      <section className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Transaksi Terbaru</h2>
          <button
            type="button"
            onClick={onOpenHistory}
            className="text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
          >
            Lihat Semua
          </button>
        </div>

        {recentCashflows.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">Belum ada transaksi tercatat</p>
            <p className="mt-1 text-xs text-slate-500">
              Catat pemasukan atau pengeluaran pertama Anda dalam hitungan detik.
            </p>
            <button
              type="button"
              onClick={() => onQuickAdd('pengeluaran')}
              className="mt-4 inline-flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Transaksi Pertama</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentCashflows.slice(0, 6).map((tx) => {
              const isIncome = tx.kind === 'pemasukan';
              return (
                <button
                  key={`${tx.kind}-${tx.id}-${tx.rowNumber}`}
                  type="button"
                  onClick={() => onEditCashflow(tx)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-50/90 transition-colors cursor-pointer"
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
                        {formatDateID(tx.date)}
                        {tx.notes ? ` · ${tx.notes}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-bold font-mono tabular-nums ${
                        isIncome ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {isIncome ? '+' : '-'}
                      {formatIDR(tx.amount)}
                    </span>
                    <Pencil className="w-3.5 h-3.5 text-slate-300" />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

interface AnalyticsViewProps {
  bounds: PeriodBounds;
  insights: CashflowSummaryInsights;
  cashflows: CashflowTransaction[];
  holdings: PortfolioHolding[];
  totalPortfolioValue: number;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  bounds,
  insights,
  cashflows,
  holdings,
  totalPortfolioValue,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/90 p-5">
        <h2 className="text-base font-bold text-slate-900">Pengeluaran per Kategori</h2>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Ketuk segmen atau daftar kategori untuk melihat rincian nominal ({bounds.label}).
        </p>
        <ExpenseCategoryChart
          data={insights.expenseByCategory}
          totalExpense={insights.totalExpense}
        />
      </div>

      <div className="lg:col-span-5 space-y-5">
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5">
          <h2 className="text-base font-bold text-slate-900">Pemasukan vs Pengeluaran</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Perbandingan arus kas pada periode {bounds.label}.
          </p>
          <IncomeVsExpenseComparison
            income={insights.totalIncome}
            expense={insights.totalExpense}
          />
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-5">
          <h2 className="text-base font-bold text-slate-900">Alokasi Portofolio Investasi</h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Sebaran nilai pasar terkini berdasarkan jenis aset.
          </p>
          <PortfolioAllocationChart
            holdings={holdings}
            totalValue={totalPortfolioValue}
          />
        </div>
      </div>

      <div className="lg:col-span-12 rounded-2xl bg-white border border-slate-200/90 p-5">
        <h2 className="text-base font-bold text-slate-900">Tren Arus Kas Harian &amp; Bulanan</h2>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Bandingkan pergerakan pemasukan dan pengeluaran dari waktu ke waktu.
        </p>
        <CashflowTrendChart transactions={cashflows} bounds={bounds} />
      </div>
    </div>
  );
};
