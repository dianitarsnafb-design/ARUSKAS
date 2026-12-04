import React, {useEffect, useState} from 'react';
import {AlertCircle, TrendingUp, X} from 'lucide-react';
import type {PortfolioHolding} from '../types/finance';
import {formatIDR, formatNumberID} from '../utils/financeMath';

interface PriceUpdateModalProps {
  holding: PortfolioHolding | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirmUpdate: (holding: PortfolioHolding, newPrice: number) => void;
}

export const PriceUpdateModal: React.FC<PriceUpdateModalProps> = ({
  holding,
  isSubmitting,
  onClose,
  onConfirmUpdate,
}) => {
  const [priceStr, setPriceStr] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (holding) {
      setPriceStr(String(Math.round(holding.currentMarketPrice)));
      setError(null);
    }
  }, [holding]);

  if (!holding) return null;

  const parsed = Number(priceStr.replace(/[^0-9]/g, ''));
  const previewValue = parsed > 0 ? parsed * holding.totalUnits : 0;
  const previewPnl = previewValue - holding.costBasis;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsed || parsed <= 0) {
      setError('Harga pasar terkini harus lebih besar dari Rp 0.');
      return;
    }
    onConfirmUpdate(holding, parsed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Perbarui Harga Pasar — {holding.assetName}
              </h3>
              <p className="text-xs text-slate-500">
                {holding.assetType} · {formatNumberID(holding.totalUnits)} unit
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Harga Pasar Terkini per Unit (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={priceStr ? Number(priceStr).toLocaleString('id-ID') : ''}
              onChange={(e) => setPriceStr(e.target.value.replace(/[^0-9]/g, ''))}
              className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-lg font-bold text-slate-900 font-mono tabular-nums focus:border-sky-500 focus:bg-white focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Harga beli rata-rata Anda:{' '}
              <span className="font-mono font-semibold text-slate-700">
                {formatIDR(holding.avgBuyPrice)}
              </span>
            </p>
          </div>

          {parsed > 0 && (
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Estimasi Nilai Baru</span>
                <span className="font-bold text-slate-900 font-mono tabular-nums">
                  {formatIDR(previewValue)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Estimasi Untung/Rugi</span>
                <span
                  className={`font-bold font-mono tabular-nums ${
                    previewPnl >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {previewPnl >= 0 ? '+' : ''}
                  {formatIDR(previewPnl)}
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 min-h-[44px] rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 text-white text-sm font-semibold hover:from-sky-700 hover:to-teal-700 cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan ke Sheet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
