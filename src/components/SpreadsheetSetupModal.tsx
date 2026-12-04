import React, {useState} from 'react';
import {
  AlertCircle,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  LogOut,
  PlusCircle,
  X,
} from 'lucide-react';
import type {ConnectedSpreadsheet} from '../types/finance';

interface SpreadsheetSetupModalProps {
  open: boolean;
  spreadsheet: ConnectedSpreadsheet | null;
  userEmail: string | null;
  isBusy: boolean;
  onClose: () => void;
  onCreateNew: () => Promise<void>;
  onConnectExisting: (idOrUrl: string) => Promise<void>;
  onLogout: () => void;
}

export const SpreadsheetSetupModal: React.FC<SpreadsheetSetupModalProps> = ({
  open,
  spreadsheet,
  userEmail,
  isBusy,
  onClose,
  onCreateNew,
  onConnectExisting,
  onLogout,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!urlInput.trim()) {
      setError('Masukkan tautan atau ID Google Spreadsheet terlebih dahulu.');
      return;
    }
    try {
      await onConnectExisting(urlInput.trim());
      setUrlInput('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungkan spreadsheet.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Pengaturan Google Sheets</h3>
              {userEmail && <p className="text-xs text-slate-500">{userEmail}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup pengaturan"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {spreadsheet && (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs text-slate-500">Spreadsheet Terhubung</p>
            <p className="mt-0.5 text-sm font-bold text-slate-900 truncate">
              {spreadsheet.title}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tab aktif: Pemasukan · Pengeluaran · aset investasi
            </p>
            <a
              href={spreadsheet.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-800"
            >
              <span>Buka Spreadsheet di Tab Baru</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        <div className="mt-5 space-y-4">
          <button
            type="button"
            disabled={isBusy}
            onClick={async () => {
              setError(null);
              try {
                await onCreateNew();
                onClose();
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : 'Gagal membuat spreadsheet baru.',
                );
              }
            }}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 text-sky-800 text-sm font-semibold hover:bg-sky-100 transition-colors cursor-pointer disabled:opacity-60"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Buat Spreadsheet Baru (3 Tab Otomatis)</span>
          </button>

          <form onSubmit={handleConnect} className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="block text-xs font-semibold text-slate-700">
              Atau Hubungkan Spreadsheet Lain (URL / ID)
            </label>
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="https://docs.google.com/spreadsheets/d/..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={isBusy}
                className="min-h-[44px] px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Hubungkan</span>
              </button>
            </div>
          </form>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex justify-between items-center">
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 min-h-[40px] px-3 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Akun Google</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 hover:bg-slate-200 cursor-pointer"
          >
            Selesai
          </button>
        </div>
      </div>
    </div>
  );
};
