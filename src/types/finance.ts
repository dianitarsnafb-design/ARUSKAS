export const INCOME_CATEGORIES = [
  'Gaji Pokok',
  'Bonus & THR',
  'Dividen/Bunga investasi',
  'Freelance',
  'Lainnya',
] as const;

export const EXPENSE_CATEGORIES = [
  'Makan dan belanja dapur',
  'Transportasi',
  'Tagihan Rutin',
  'Pendidikan Anak',
  'Kesehatan',
  'Hiburan',
  'ZIS',
  'Cicilan',
  'Lain-Lain',
] as const;

export const ASSET_TYPES = ['Saham', 'Reksa Dana', 'Emas', 'Kripto'] as const;
export const INVESTMENT_TX_TYPES = ['Beli', 'Jual'] as const;

export type IncomeCategory = (typeof INCOME_CATEGORIES)[number];
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type AssetType = (typeof ASSET_TYPES)[number];
export type InvestmentTxType = (typeof INVESTMENT_TX_TYPES)[number];

export type TransactionKind = 'pemasukan' | 'pengeluaran' | 'investasi';
export type PeriodFilter = 'today' | 'week' | 'month' | 'all' | 'custom';
export type AppTab = 'ringkasan' | 'analitik' | 'investasi' | 'riwayat';

export interface CashflowTransaction {
  id: string;
  kind: 'pemasukan' | 'pengeluaran';
  rowNumber: number;
  date: string; // YYYY-MM-DD
  category: string;
  amount: number;
  notes: string;
  createdAt: string;
}

export interface InvestmentTransaction {
  id: string;
  rowNumber: number;
  date: string; // YYYY-MM-DD
  txType: InvestmentTxType;
  assetType: AssetType;
  assetName: string;
  units: number;
  pricePerUnit: number;
  totalAmount: number;
  marketPrice: number | null;
  lastUpdated: string;
  notes: string;
}

export interface PortfolioHolding {
  key: string;
  assetType: AssetType;
  assetName: string;
  totalUnits: number;
  avgBuyPrice: number;
  costBasis: number;
  currentMarketPrice: number;
  marketValue: number;
  unrealizedGain: number;
  unrealizedGainPct: number;
  lastUpdated: string;
  priceSource: 'auto' | 'manual' | 'cost';
  latestRowNumbers: number[];
}

export interface MarketPricesData {
  cryptoIdr: Record<string, {idr: number; name: string; change24h: number | null}>;
  goldIdrPerGram: number | null;
  usdIdr: number | null;
  updatedAt: string;
  source: string;
}

export interface SheetIdsMap {
  Pemasukan?: number;
  Pengeluaran?: number;
  'aset investasi'?: number;
}

export interface ConnectedSpreadsheet {
  spreadsheetId: string;
  title: string;
  url: string;
  sheetIds: SheetIdsMap;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}
