import React, {useEffect, useState} from 'react';
import {AlertCircle, X} from 'lucide-react';
import {
  ASSET_TYPES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  INVESTMENT_TX_TYPES,
  type AssetType,
  type CashflowTransaction,
  type InvestmentTransaction,
  type InvestmentTxType,
  type TransactionKind,
} from '../types/finance';
import {formatIDR, getTodayISO} from '../utils/financeMath';

export interface CashflowDraft {
  id: string;
  rowNumber?: number;
  kind: 'pemasukan' | 'pengeluaran';
  date: string;
  category: string;
  amount: number;
  notes: string;
  createdAt: string;
}

export interface InvestmentDraft {
  id: string;
  rowNumber?: number;
  date: string;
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

interface TransactionModalProps {
  open: boolean;
  editingCashflow: CashflowTransaction | null;
  editingInvestment: InvestmentTransaction | null;
  defaultKind?: TransactionKind;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmitCashflow: (draft: CashflowDraft, isEdit: boolean) => void;
  onSubmitInvestment: (draft: InvestmentDraft, isEdit: boolean) => void;
}

const QUICK_AMOUNTS = [
  {label: '50 Rb', value: 50_000},
  {label: '100 Rb', value: 100_000},
  {label: '250 Rb', value: 250_000},
  {label: '500 Rb', value: 500_000},
  {label: '1 Jt', value: 1_000_000},
];

const QUICK_ASSET_PRESETS: Record<AssetType, string[]> = {
  Saham: ['BBCA', 'BBRI', 'BMRI', 'TLKM', 'ASII'],
  'Reksa Dana': ['RDPU Sucor', 'RDPT Mandiri', 'RD Saham', 'Bibit Pasar Uang'],
  Emas: ['Emas Antam', 'Pegadaian Tabungan Emas', 'Emas Digital'],
  Kripto: ['BTC', 'ETH', 'SOL', 'USDT', 'BNB'],
};

export const TransactionModal: React.FC<TransactionModalProps> = ({
  open,
  editingCashflow,
  editingInvestment,
  defaultKind = 'pengeluaran',
  isSubmitting,
  onClose,
  onSubmitCashflow,
  onSubmitInvestment,
}) => {
  const isEdit = Boolean(editingCashflow || editingInvestment);

  const [kind, setKind] = useState<TransactionKind>(defaultKind);
  const [date, setDate] = useState(getTodayISO());
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [notes, setNotes] = useState('');

  // Investment fields
  const [invTxType, setInvTxType] = useState<InvestmentTxType>('Beli');
  const [assetType, setAssetType] = useState<AssetType>('Saham');
  const [assetName, setAssetName] = useState('');
  const [unitsStr, setUnitsStr] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (editingCashflow) {
      setKind(editingCashflow.kind);
      setDate(editingCashflow.date);
      setAmountStr(String(editingCashflow.amount));
      setCategory(editingCashflow.category);
      setNotes(editingCashflow.notes);
      return;
    }

    if (editingInvestment) {
      setKind('investasi');
      setDate(editingInvestment.date);
      setInvTxType(editingInvestment.txType);
      setAssetType(editingInvestment.assetType);
      setAssetName(editingInvestment.assetName);
      setUnitsStr(String(editingInvestment.units));
      setPriceStr(String(editingInvestment.pricePerUnit));
      setNotes(editingInvestment.notes);
      return;
    }

    setKind(defaultKind);
    setDate(getTodayISO());
    setAmountStr('');
    setCategory(
      defaultKind === 'pemasukan' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0],
    );
    setNotes('');
    setInvTxType('Beli');
    setAssetType('Saham');
    setAssetName('');
    setUnitsStr('');
    setPriceStr('');
  }, [open, editingCashflow, editingInvestment, defaultKind]);

  if (!open) return null;

  const handleKindSwitch = (next: TransactionKind) => {
    if (isEdit) return;
    setError(null);
    setKind(next);
    if (next === 'pemasukan') setCategory(INCOME_CATEGORIES[0]);
    if (next === 'pengeluaran') setCategory(EXPENSE_CATEGORIES[0]);
  };

  const parsedUnits = Number(unitsStr.replace(',', '.')) || 0;
  const parsedPrice = Number(priceStr.replace(/[^0-9.]/g, '')) || 0;
  const computedTotalInvest = parsedUnits * parsedPrice;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!date) {
      setError('Tanggal transaksi wajib diisi.');
      return;
    }

    if (kind === 'pemasukan' || kind === 'pengeluaran') {
      const amount = Number(amountStr.replace(/[^0-9]/g, ''));
      if (!amountStr.trim() || Number.isNaN(amount) || amount <= 0) {
        setError('Nominal tidak boleh kosong, nol, atau bernilai negatif.');
        return;
      }
      if (!category.trim()) {
        setError('Silakan pilih kategori transaksi.');
        return;
      }

      onSubmitCashflow(
        {
          id:
            editingCashflow?.id ??
            `${kind === 'pemasukan' ? 'IN' : 'OUT'}-${Date.now().toString(36).toUpperCase()}`,
          rowNumber: editingCashflow?.rowNumber,
          kind,
          date,
          category,
          amount,
          notes: notes.trim(),
          createdAt: editingCashflow?.createdAt || new Date().toISOString(),
        },
        Boolean(editingCashflow),
      );
      return;
    }

    // Investment validation
    if (!assetName.trim()) {
      setError('Nama atau kode aset investasi wajib diisi (contoh: BBCA, BTC, Antam).');
      return;
    }
    if (parsedUnits <= 0) {
      setError('Jumlah unit/lot/gram harus lebih besar dari 0.');
      return;
    }
    if (parsedPrice <= 0) {
      setError('Harga per unit harus lebih besar dari 0.');
      return;
    }

    onSubmitInvestment(
      {
        id:
          editingInvestment?.id ??
          `INV-${Date.now().toString(36).toUpperCase()}`,
        rowNumber: editingInvestment?.rowNumber,
        date,
        txType: invTxType,
        assetType,
        assetName: assetName.trim(),
        units: parsedUnits,
        pricePerUnit: parsedPrice,
        totalAmount: Math.round(computedTotalInvest),
        marketPrice: editingInvestment?.marketPrice ?? null,
        lastUpdated: editingInvestment?.lastUpdated ?? '',
        notes: notes.trim(),
      },
      Boolean(editingInvestment),
    );
  };

  const categories =
    kind === 'pemasukan' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Grab handle on mobile */}
        <div className="sm:hidden pt-2.5 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-slate-200" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-3 pb-3 border-b border-slate-100">
          <h2 id="tx-modal-title" className="text-lg font-bold text-slate-900">
            {isEdit ? 'Edit Transaksi' : 'Catat Transaksi Cepat'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Tutup form"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleFormSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* 3-way Type Switcher */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100">
            {(
              [
                {id: 'pengeluaran', label: 'Pengeluaran'},
                {id: 'pemasukan', label: 'Pemasukan'},
                {id: 'investasi', label: 'Investasi'},
              ] as const
            ).map((tab) => {
              const active = kind === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  disabled={isEdit && !active}
                  onClick={() => handleKindSwitch(tab.id)}
                  className={`min-h-[42px] rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 disabled:opacity-40'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {kind !== 'investasi' ? (
            <>
              {/* Nominal Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nominal (Rupiah)
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-bold text-slate-400 font-mono">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoFocus={!isEdit}
                    placeholder="0"
                    value={
                      amountStr
                        ? Number(amountStr.replace(/[^0-9]/g, '')).toLocaleString('id-ID')
                        : ''
                    }
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^0-9]/g, '');
                      setAmountStr(digits);
                    }}
                    className="w-full min-h-[54px] rounded-2xl border border-slate-200 bg-slate-50/70 pl-12 pr-4 text-2xl font-bold text-slate-900 font-mono tabular-nums focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
                {/* Quick amount buttons */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_AMOUNTS.map((qa) => (
                    <button
                      key={qa.value}
                      type="button"
                      onClick={() => setAmountStr(String(qa.value))}
                      className="min-h-[34px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors cursor-pointer"
                    >
                      +{qa.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category Touch Grid */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Kategori {kind === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {categories.map((cat) => {
                    const selected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-all cursor-pointer ${
                          selected
                            ? 'border-sky-600 bg-sky-50 text-sky-900 shadow-xs'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="line-clamp-2 leading-snug">{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Beli / Jual */}
              <div className="grid grid-cols-2 gap-2">
                {INVESTMENT_TX_TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInvTxType(t)}
                    className={`min-h-[44px] rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                      invTxType === t
                        ? t === 'Beli'
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-amber-600 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {t === 'Beli' ? 'Beli Aset' : 'Jual Aset'}
                  </button>
                ))}
              </div>

              {/* Jenis Aset */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Jenis Aset Investasi
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ASSET_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setAssetType(type)}
                      className={`min-h-[42px] px-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        assetType === type
                          ? 'border-sky-600 bg-sky-50 text-sky-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              {/* Nama / Kode Aset */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nama / Kode Aset
                </label>
                <input
                  type="text"
                  placeholder={
                    assetType === 'Kripto'
                      ? 'Contoh: BTC, ETH, SOL'
                      : assetType === 'Emas'
                        ? 'Contoh: Emas Antam'
                        : 'Contoh: BBCA, RDPU Sucor'
                  }
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_ASSET_PRESETS[assetType].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setAssetName(preset)}
                      className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:border-sky-300 hover:text-sky-700 cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {/* Jumlah Unit & Harga per Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Jumlah Unit {assetType === 'Emas' ? '(Gram)' : assetType === 'Saham' ? '(Lembar)' : ''}
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Contoh: 100 atau 0.05"
                    value={unitsStr}
                    onChange={(e) => setUnitsStr(e.target.value.replace(/[^0-9.,]/g, ''))}
                    className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-bold text-slate-900 font-mono tabular-nums focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Harga per Unit (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Contoh: 9500"
                    value={
                      priceStr
                        ? Number(priceStr.replace(/[^0-9]/g, '')).toLocaleString('id-ID')
                        : ''
                    }
                    onChange={(e) => setPriceStr(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-bold text-slate-900 font-mono tabular-nums focus:border-sky-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {computedTotalInvest > 0 && (
                <div className="rounded-xl bg-sky-50/70 border border-sky-200/70 px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-sky-900">Total Nilai Transaksi</span>
                  <span className="text-sm font-bold text-sky-800 font-mono tabular-nums">
                    {formatIDR(computedTotalInvest)}
                  </span>
                </div>
              )}
            </>
          )}

          {/* Tanggal & Catatan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tanggal</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm font-medium text-slate-900 font-mono focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: Belanja mingguan"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Submit footer */}
          <div className="pt-2 pb-safe">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-sky-600 to-teal-600 text-white text-sm font-bold shadow-md shadow-sky-600/20 hover:from-sky-700 hover:to-teal-700 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
            >
              {isSubmitting
                ? 'Menyimpan ke Google Sheets...'
                : isEdit
                  ? 'Tinjau Perubahan'
                  : 'Simpan ke Google Sheets'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
