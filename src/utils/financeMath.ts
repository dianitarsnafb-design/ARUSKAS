import type {
  AssetType,
  CashflowTransaction,
  InvestmentTransaction,
  MarketPricesData,
  PeriodFilter,
  PortfolioHolding,
} from '../types/finance';

export function formatIDR(amount: number, compact = false): string {
  const isNeg = amount < 0;
  const abs = Math.abs(Math.round(amount));

  if (compact) {
    if (abs >= 1_000_000_000) {
      return `${isNeg ? '-' : ''}Rp ${(abs / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
    }
    if (abs >= 1_000_000) {
      return `${isNeg ? '-' : ''}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')} Jt`;
    }
    if (abs >= 100_000) {
      return `${isNeg ? '-' : ''}Rp ${Math.round(abs / 1_000)} Rb`;
    }
  }

  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(abs);
  return `${isNeg ? '-' : ''}Rp ${formatted}`;
}

export function formatNumberID(value: number, maxFractionDigits = 4): string {
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFractionDigits,
  }).format(value);
}

export function formatDateID(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts.map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return isoDate;
  return dt.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toISO(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface PeriodBounds {
  start: string;
  end: string;
  prevStart: string;
  prevEnd: string;
  label: string;
  daysCount: number;
}

export function getPeriodBounds(
  filter: PeriodFilter,
  customStart?: string,
  customEnd?: string,
): PeriodBounds {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (filter === 'today') {
    const iso = toISO(today);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const prevIso = toISO(yesterday);
    return {
      start: iso,
      end: iso,
      prevStart: prevIso,
      prevEnd: prevIso,
      label: 'Hari Ini',
      daysCount: 1,
    };
  }

  if (filter === 'week') {
    const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const startDt = new Date(today);
    startDt.setDate(today.getDate() - diffToMonday);
    const endDt = new Date(today);
    const daysCount = Math.max(1, Math.round((endDt.getTime() - startDt.getTime()) / 86_400_000) + 1);

    const prevEndDt = new Date(startDt);
    prevEndDt.setDate(prevEndDt.getDate() - 1);
    const prevStartDt = new Date(prevEndDt);
    prevStartDt.setDate(prevStartDt.getDate() - 6);

    return {
      start: toISO(startDt),
      end: toISO(endDt),
      prevStart: toISO(prevStartDt),
      prevEnd: toISO(prevEndDt),
      label: 'Minggu Ini',
      daysCount,
    };
  }

  if (filter === 'all') {
    return {
      start: '1970-01-01',
      end: '2099-12-31',
      prevStart: '1900-01-01',
      prevEnd: '1900-01-01',
      label: 'Semua Periode',
      daysCount: 30,
    };
  }

  if (filter === 'custom' && customStart && customEnd) {
    const s = customStart <= customEnd ? customStart : customEnd;
    const e = customStart <= customEnd ? customEnd : customStart;
    const sDt = new Date(s + 'T00:00:00');
    const eDt = new Date(e + 'T00:00:00');
    const daysCount = Math.max(1, Math.round((eDt.getTime() - sDt.getTime()) / 86_400_000) + 1);

    const prevEndDt = new Date(sDt);
    prevEndDt.setDate(prevEndDt.getDate() - 1);
    const prevStartDt = new Date(prevEndDt);
    prevStartDt.setDate(prevStartDt.getDate() - (daysCount - 1));

    return {
      start: s,
      end: e,
      prevStart: toISO(prevStartDt),
      prevEnd: toISO(prevEndDt),
      label: `${formatDateID(s)} – ${formatDateID(e)}`,
      daysCount,
    };
  }

  // Default: 'month'
  const startDt = new Date(today.getFullYear(), today.getMonth(), 1);
  const endDt = new Date(today);
  const daysCount = Math.max(1, today.getDate());

  const prevStartDt = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const prevEndDt = new Date(today.getFullYear(), today.getMonth(), 0);

  return {
    start: toISO(startDt),
    end: toISO(endDt),
    prevStart: toISO(prevStartDt),
    prevEnd: toISO(prevEndDt),
    label: today.toLocaleDateString('id-ID', {month: 'long', year: 'numeric'}),
    daysCount,
  };
}

export function matchAutoMarketPrice(
  assetType: AssetType,
  assetName: string,
  marketPrices: MarketPricesData | null,
): number | null {
  if (!marketPrices) return null;
  const upper = assetName.trim().toUpperCase();

  if (assetType === 'Kripto') {
    for (const [symbol, data] of Object.entries(marketPrices.cryptoIdr)) {
      if (
        upper === symbol ||
        upper.includes(symbol) ||
        upper === data.name.toUpperCase()
      ) {
        return data.idr;
      }
    }
  }

  if (assetType === 'Emas') {
    if (marketPrices.goldIdrPerGram && marketPrices.goldIdrPerGram > 0) {
      return marketPrices.goldIdrPerGram;
    }
  }

  return null;
}

export function computePortfolioHoldings(
  transactions: InvestmentTransaction[],
  marketPrices: MarketPricesData | null,
): {
  holdings: PortfolioHolding[];
  totalPortfolioValue: number;
  totalCostBasis: number;
  totalUnrealizedGain: number;
  totalUnrealizedGainPct: number;
} {
  // Sort chronologically so buy/sell weighted average runs in accurate order
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));

  interface Acc {
    assetType: AssetType;
    assetName: string;
    units: number;
    costBasis: number;
    manualMarketPrice: number | null;
    lastUpdated: string;
    rowNumbers: number[];
  }

  const map = new Map<string, Acc>();

  for (const tx of sorted) {
    const cleanName = tx.assetName.trim();
    if (!cleanName) continue;
    const key = `${tx.assetType}::${cleanName.toUpperCase()}`;
    const existing = map.get(key) ?? {
      assetType: tx.assetType,
      assetName: cleanName,
      units: 0,
      costBasis: 0,
      manualMarketPrice: null,
      lastUpdated: '',
      rowNumbers: [],
    };

    existing.assetName = cleanName;
    existing.rowNumbers.push(tx.rowNumber);

    if (tx.txType === 'Beli') {
      existing.units += tx.units;
      existing.costBasis += tx.units * tx.pricePerUnit;
    } else {
      // Sell proportionally reduces costBasis at current average buy price
      const currentAvg = existing.units > 0 ? existing.costBasis / existing.units : 0;
      const unitsSold = Math.min(existing.units, tx.units);
      existing.units = Math.max(0, existing.units - unitsSold);
      existing.costBasis = Math.max(0, existing.costBasis - unitsSold * currentAvg);
    }

    if (tx.marketPrice !== null && tx.marketPrice > 0) {
      existing.manualMarketPrice = tx.marketPrice;
      existing.lastUpdated = tx.lastUpdated || tx.date;
    }

    map.set(key, existing);
  }

  const holdings: PortfolioHolding[] = [];

  for (const [key, acc] of map.entries()) {
    if (acc.units <= 0.0000001) continue;

    const avgBuyPrice = acc.costBasis / acc.units;
    const autoPrice = matchAutoMarketPrice(acc.assetType, acc.assetName, marketPrices);

    let currentMarketPrice = avgBuyPrice;
    let priceSource: 'auto' | 'manual' | 'cost' = 'cost';
    let lastUpdated = acc.lastUpdated;

    if (autoPrice !== null && autoPrice > 0) {
      currentMarketPrice = autoPrice;
      priceSource = 'auto';
      lastUpdated = marketPrices?.updatedAt ? marketPrices.updatedAt.slice(0, 10) : getTodayISO();
    } else if (acc.manualMarketPrice !== null && acc.manualMarketPrice > 0) {
      currentMarketPrice = acc.manualMarketPrice;
      priceSource = 'manual';
    }

    const marketValue = acc.units * currentMarketPrice;
    const unrealizedGain = marketValue - acc.costBasis;
    const unrealizedGainPct = acc.costBasis > 0 ? (unrealizedGain / acc.costBasis) * 100 : 0;

    holdings.push({
      key,
      assetType: acc.assetType,
      assetName: acc.assetName,
      totalUnits: acc.units,
      avgBuyPrice,
      costBasis: acc.costBasis,
      currentMarketPrice,
      marketValue,
      unrealizedGain,
      unrealizedGainPct,
      lastUpdated,
      priceSource,
      latestRowNumbers: acc.rowNumbers,
    });
  }

  holdings.sort((a, b) => b.marketValue - a.marketValue);

  const totalPortfolioValue = holdings.reduce((s, h) => s + h.marketValue, 0);
  const totalCostBasis = holdings.reduce((s, h) => s + h.costBasis, 0);
  const totalUnrealizedGain = totalPortfolioValue - totalCostBasis;
  const totalUnrealizedGainPct =
    totalCostBasis > 0 ? (totalUnrealizedGain / totalCostBasis) * 100 : 0;

  return {
    holdings,
    totalPortfolioValue,
    totalCostBasis,
    totalUnrealizedGain,
    totalUnrealizedGainPct,
  };
}

export interface CashflowSummaryInsights {
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
  prevExpense: number;
  prevIncome: number;
  expenseChangePct: number | null;
  avgDailyExpense: number;
  topExpenseCategory: {category: string; amount: number; sharePct: number} | null;
  expenseByCategory: Array<{category: string; amount: number; sharePct: number}>;
}

export function computeCashflowInsights(
  transactions: CashflowTransaction[],
  bounds: PeriodBounds,
): CashflowSummaryInsights {
  let totalIncome = 0;
  let totalExpense = 0;
  let prevIncome = 0;
  let prevExpense = 0;

  const categoryTotals = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.date >= bounds.start && tx.date <= bounds.end) {
      if (tx.kind === 'pemasukan') {
        totalIncome += tx.amount;
      } else {
        totalExpense += tx.amount;
        categoryTotals.set(tx.category, (categoryTotals.get(tx.category) ?? 0) + tx.amount);
      }
    } else if (tx.date >= bounds.prevStart && tx.date <= bounds.prevEnd) {
      if (tx.kind === 'pemasukan') {
        prevIncome += tx.amount;
      } else {
        prevExpense += tx.amount;
      }
    }
  }

  const netBalance = totalIncome - totalExpense;
  const avgDailyExpense = totalExpense / Math.max(1, bounds.daysCount);
  const expenseChangePct =
    prevExpense > 0 ? ((totalExpense - prevExpense) / prevExpense) * 100 : null;

  const expenseByCategory = Array.from(categoryTotals.entries())
    .map(([category, amount]) => ({
      category,
      amount,
      sharePct: totalExpense > 0 ? (amount / totalExpense) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const topExpenseCategory = expenseByCategory.length > 0 ? expenseByCategory[0] : null;

  return {
    totalIncome,
    totalExpense,
    netBalance,
    prevExpense,
    prevIncome,
    expenseChangePct,
    avgDailyExpense,
    topExpenseCategory,
    expenseByCategory,
  };
}
