import React, {useMemo, useState} from 'react';
import type {CashflowTransaction, PortfolioHolding} from '../types/finance';
import {formatIDR, type PeriodBounds} from '../utils/financeMath';

const CHART_PALETTE = [
  '#0284C7', // Sky 600
  '#0D9488', // Teal 600
  '#0EA5E9', // Sky 500
  '#14B8A6', // Teal 500
  '#38BDF8', // Sky 400
  '#6366F1', // Indigo 500
  '#F59E0B', // Amber 500
  '#EC4899', // Pink 500
  '#64748B', // Slate 500
];

export const ExpenseCategoryChart: React.FC<{
  data: Array<{category: string; amount: number; sharePct: number}>;
  totalExpense: number;
}> = ({data, totalExpense}) => {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const slices = useMemo(() => {
    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    let accumulated = 0;

    return data.map((item, idx) => {
      const pct = totalExpense > 0 ? item.amount / totalExpense : 0;
      const dashLength = pct * circumference;
      const offset = -accumulated;
      accumulated += dashLength;

      return {
        ...item,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
        dashArray: `${Math.max(0, dashLength - 2)} ${circumference}`,
        dashOffset: offset,
      };
    });
  }, [data, totalExpense]);

  if (data.length === 0 || totalExpense <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center">
        <p className="text-sm font-medium text-slate-600">Belum ada pengeluaran pada periode ini</p>
        <p className="mt-1 text-xs text-slate-400">
          Catat pengeluaran pertama Anda untuk melihat distribusi kategori.
        </p>
      </div>
    );
  }

  const activeSlice = activeIndex !== null ? slices[activeIndex] : null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
      <div className="sm:col-span-5 flex items-center justify-center relative">
        <svg viewBox="0 0 180 180" className="w-44 h-44 -rotate-90">
          <circle
            cx="90"
            cy="90"
            r="64"
            fill="none"
            stroke="#F1F5F9"
            strokeWidth="22"
          />
          {slices.map((slice, idx) => {
            const isSelected = activeIndex === idx;
            return (
              <circle
                key={slice.category}
                cx="90"
                cy="90"
                r="64"
                fill="none"
                stroke={slice.color}
                strokeWidth={isSelected ? 26 : 22}
                strokeDasharray={slice.dashArray}
                strokeDashoffset={slice.dashOffset}
                className="transition-all duration-200 cursor-pointer"
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                onClick={() => setActiveIndex(isSelected ? null : idx)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
          <span className="text-[11px] font-medium text-slate-500 truncate max-w-[96px]">
            {activeSlice ? activeSlice.category : 'Total Keluar'}
          </span>
          <span className="text-sm font-bold text-slate-900 font-mono tabular-nums mt-0.5">
            {formatIDR(activeSlice ? activeSlice.amount : totalExpense, true)}
          </span>
          {activeSlice && (
            <span className="text-[11px] font-semibold text-sky-700 font-mono tabular-nums">
              {activeSlice.sharePct.toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      <div className="sm:col-span-7 space-y-2.5">
        {slices.map((slice, idx) => {
          const isSelected = activeIndex === idx;
          return (
            <button
              key={slice.category}
              type="button"
              onClick={() => setActiveIndex(isSelected ? null : idx)}
              className={`w-full text-left rounded-xl p-2 transition-colors cursor-pointer ${
                isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{backgroundColor: slice.color}}
                  />
                  <span className="font-medium text-slate-700 truncate">{slice.category}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                  <span className="font-semibold text-slate-900">{formatIDR(slice.amount)}</span>
                  <span className="text-slate-400 w-11 text-right">
                    {slice.sharePct.toFixed(0)}%
                  </span>
                </div>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.max(2, slice.sharePct)}%`,
                    backgroundColor: slice.color,
                  }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const CashflowTrendChart: React.FC<{
  transactions: CashflowTransaction[];
  bounds: PeriodBounds;
}> = ({transactions, bounds}) => {
  const [mode, setMode] = useState<'daily' | 'monthly'>('daily');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const map = new Map<string, {label: string; income: number; expense: number}>();

    if (mode === 'daily') {
      const filtered = transactions.filter(
        (tx) => tx.date >= bounds.start && tx.date <= bounds.end,
      );

      // Build day buckets up to 31 days if reasonable, else group active days
      const startDt = new Date(bounds.start + 'T00:00:00');
      const endDt = new Date(bounds.end + 'T00:00:00');
      const spanDays = Math.round((endDt.getTime() - startDt.getTime()) / 86_400_000) + 1;

      if (spanDays <= 31) {
        for (let i = 0; i < spanDays; i++) {
          const d = new Date(startDt);
          d.setDate(startDt.getDate() + i);
          const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          map.set(iso, {
            label: `${d.getDate()}/${d.getMonth() + 1}`,
            income: 0,
            expense: 0,
          });
        }
      }

      for (const tx of filtered) {
        const entry = map.get(tx.date) ?? {
          label: tx.date.slice(5).replace('-', '/'),
          income: 0,
          expense: 0,
        };
        if (tx.kind === 'pemasukan') entry.income += tx.amount;
        else entry.expense += tx.amount;
        map.set(tx.date, entry);
      }
    } else {
      // Last 6 months
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        map.set(ym, {
          label: d.toLocaleDateString('id-ID', {month: 'short'}),
          income: 0,
          expense: 0,
        });
      }
      for (const tx of transactions) {
        const ym = tx.date.slice(0, 7);
        const entry = map.get(ym);
        if (!entry) continue;
        if (tx.kind === 'pemasukan') entry.income += tx.amount;
        else entry.expense += tx.amount;
      }
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, val]) => ({key, ...val}));
  }, [transactions, bounds, mode]);

  const maxVal = Math.max(
    1,
    ...series.map((s) => Math.max(s.income, s.expense)),
  );

  const activePoint = hoveredIdx !== null ? series[hoveredIdx] : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-sky-600" />
            Pemasukan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-teal-500" />
            Pengeluaran
          </span>
        </div>

        <div className="inline-flex items-center p-1 rounded-xl bg-slate-100">
          <button
            type="button"
            onClick={() => {
              setMode('daily');
              setHoveredIdx(null);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'daily'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Tren Harian
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('monthly');
              setHoveredIdx(null);
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'monthly'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            Tren 6 Bulan
          </button>
        </div>
      </div>

      {activePoint && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs">
          <span className="font-semibold text-slate-800">Periode {activePoint.label}</span>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span className="text-sky-700 font-semibold">
              Masuk: {formatIDR(activePoint.income)}
            </span>
            <span className="text-teal-700 font-semibold">
              Keluar: {formatIDR(activePoint.expense)}
            </span>
          </div>
        </div>
      )}

      {series.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400">
          Belum ada data tren untuk periode ini.
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[300px] h-48 flex items-end gap-1.5 pt-4 border-b border-slate-200">
            {series.map((item, idx) => {
              const incH = Math.round((item.income / maxVal) * 144);
              const expH = Math.round((item.expense / maxVal) * 144);
              const showLabel =
                series.length <= 10 ||
                idx === 0 ||
                idx === series.length - 1 ||
                idx % Math.ceil(series.length / 6) === 0;

              return (
                <button
                  key={item.key}
                  type="button"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(hoveredIdx === idx ? null : idx)}
                  className={`flex-1 min-w-[16px] flex flex-col items-center justify-end h-full rounded-t-lg transition-colors cursor-pointer ${
                    hoveredIdx === idx ? 'bg-slate-100/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="w-full flex items-end justify-center gap-0.5 px-0.5">
                    <div
                      className="w-2 sm:w-2.5 rounded-t bg-sky-600 transition-all duration-300"
                      style={{height: `${item.income > 0 ? Math.max(4, incH) : 0}px`}}
                    />
                    <div
                      className="w-2 sm:w-2.5 rounded-t bg-teal-500 transition-all duration-300"
                      style={{height: `${item.expense > 0 ? Math.max(4, expH) : 0}px`}}
                    />
                  </div>
                  <span className="mt-1.5 text-[10px] font-mono text-slate-400 h-4 leading-4">
                    {showLabel ? item.label : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const IncomeVsExpenseComparison: React.FC<{
  income: number;
  expense: number;
}> = ({income, expense}) => {
  const maxVal = Math.max(1, income, expense);
  const incomePct = (income / maxVal) * 100;
  const expensePct = (expense / maxVal) * 100;
  const savingRate = income > 0 ? ((income - expense) / income) * 100 : 0;

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-medium text-slate-700">Total Pemasukan</span>
          <span className="font-bold text-emerald-700 font-mono tabular-nums">
            {formatIDR(income)}
          </span>
        </div>
        <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all duration-300"
            style={{width: `${income > 0 ? Math.max(3, incomePct) : 0}%`}}
          />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-medium text-slate-700">Total Pengeluaran</span>
          <span className="font-bold text-rose-700 font-mono tabular-nums">
            {formatIDR(expense)}
          </span>
        </div>
        <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-300"
            style={{width: `${expense > 0 ? Math.max(3, expensePct) : 0}%`}}
          />
        </div>
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
        <span className="text-slate-500">Rasio Arus Kas Tersisa</span>
        <span
          className={`font-bold font-mono tabular-nums ${
            savingRate >= 0 ? 'text-teal-700' : 'text-rose-700'
          }`}
        >
          {savingRate >= 0 ? '+' : ''}
          {savingRate.toFixed(1)}% dari pemasukan
        </span>
      </div>
    </div>
  );
};

export const PortfolioAllocationChart: React.FC<{
  holdings: PortfolioHolding[];
  totalValue: number;
}> = ({holdings, totalValue}) => {
  const byType = useMemo(() => {
    const map = new Map<string, number>();
    for (const h of holdings) {
      map.set(h.assetType, (map.get(h.assetType) ?? 0) + h.marketValue);
    }
    return Array.from(map.entries())
      .map(([assetType, value]) => ({
        assetType,
        value,
        pct: totalValue > 0 ? (value / totalValue) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [holdings, totalValue]);

  const colors: Record<string, string> = {
    Saham: '#0284C7',
    'Reksa Dana': '#0D9488',
    Emas: '#D97706',
    Kripto: '#6366F1',
  };

  if (byType.length === 0 || totalValue <= 0) {
    return (
      <div className="py-8 text-center text-xs text-slate-400">
        Belum ada portofolio investasi yang tercatat.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="h-3.5 w-full rounded-full bg-slate-100 overflow-hidden flex gap-0.5">
        {byType.map((item) => (
          <div
            key={item.assetType}
            style={{
              width: `${Math.max(2, item.pct)}%`,
              backgroundColor: colors[item.assetType] ?? '#64748B',
            }}
            className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
          />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {byType.map((item) => (
          <div
            key={item.assetType}
            className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
          >
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{backgroundColor: colors[item.assetType] ?? '#64748B'}}
              />
              <span className="font-medium truncate">{item.assetType}</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-slate-900 font-mono tabular-nums">
              {formatIDR(item.value, true)}
            </p>
            <p className="text-[11px] text-slate-500 font-mono tabular-nums">
              {item.pct.toFixed(1)}% alokasi
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
