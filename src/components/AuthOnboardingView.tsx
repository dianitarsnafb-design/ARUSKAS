import React, {useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  FileSpreadsheet,
  Link2,
  PieChart,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {PWAInstallButton} from './PWAControls';

interface AuthScreenProps {
  isLoggingIn: boolean;
  error: string | null;
  onLogin: () => void;
}

export const AuthOnboardingView: React.FC<AuthScreenProps> = ({
  isLoggingIn,
  error,
  onLogin,
}) => {
  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-sky-50/40 to-slate-50 flex flex-col justify-between p-5 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <img src="/icon.svg" alt="ArusKas" className="w-9 h-9 rounded-xl shadow-xs" />
          <span className="text-lg font-extrabold tracking-tight text-slate-900 font-display">
            ArusKas
          </span>
        </div>
        <PWAInstallButton compact />
      </header>

      <main className="max-w-5xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-5">
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12] text-balance">
            Catat arus kas dan investasi dalam hitungan detik.
          </h1>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
            Setiap pemasukan, pengeluaran, dan pembelian aset langsung tersimpan rapi ke Google
            Sheets pribadi Anda tanpa perlu membuka laptop.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
              <Zap className="w-5 h-5 text-sky-600" />
              <p className="mt-2.5 text-sm font-bold text-slate-900">Input &lt; 10 Detik</p>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Tombol nominal cepat dan kategori siap sentuh jempol.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
              <FileSpreadsheet className="w-5 h-5 text-teal-600" />
              <p className="mt-2.5 text-sm font-bold text-slate-900">3 Tab Otomatis</p>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Sinkron ke sheet Pemasukan, Pengeluaran, dan aset investasi.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4">
              <PieChart className="w-5 h-5 text-sky-700" />
              <p className="mt-2.5 text-sm font-bold text-slate-900">Rata-Rata Beli</p>
              <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                Hitung harga rata-rata aset dan nilai pasar harian otomatis.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-slate-200 bg-white/90 backdrop-blur-md p-6 sm:p-8 shadow-xl shadow-slate-900/5">
            <h2 className="text-xl font-bold text-slate-900">Hubungkan Akun Google Anda</h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Masuk untuk membuat atau menghubungkan spreadsheet keuangan pribadi Anda secara aman.
            </p>

            {error && (
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-6">
              <button
                type="button"
                onClick={onLogin}
                disabled={isLoggingIn}
                className="gsi-material-button"
              >
                <div className="gsi-material-button-content-wrapper">
                  <div className="gsi-material-button-icon">
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      style={{display: 'block'}}
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                  </div>
                  <span>
                    {isLoggingIn ? 'Menghubungkan...' : 'Masuk dengan Google'}
                  </span>
                </div>
              </button>
            </div>

            <div className="mt-5 flex items-start gap-2.5 text-xs text-slate-500 leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
              <span>
                Privasi terjaga: data hanya tersimpan di Google Drive &amp; Google Sheets akun Anda
                sendiri.
              </span>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-xs text-slate-400">
        ArusKas PWA · Terhubung langsung ke Google Sheets
      </footer>
    </div>
  );
};

interface SheetConnectScreenProps {
  userEmail: string | null;
  isBusy: boolean;
  onCreateNew: () => Promise<void>;
  onConnectExisting: (idOrUrl: string) => Promise<void>;
  onLogout: () => void;
}

export const SheetConnectView: React.FC<SheetConnectScreenProps> = ({
  userEmail,
  isBusy,
  onCreateNew,
  onConnectExisting,
  onLogout,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setError(null);
    try {
      await onCreateNew();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat spreadsheet baru.');
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!urlInput.trim()) {
      setError('Tempel tautan atau ID Google Spreadsheet Anda.');
      return;
    }
    try {
      await onConnectExisting(urlInput.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghubungkan spreadsheet.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-5">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xl shadow-slate-900/5 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-teal-700">Langkah Terakhir</p>
            <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
              Siapkan Google Sheets Anda
            </h1>
            {userEmail && <p className="text-xs text-slate-500 mt-1">Akun: {userEmail}</p>}
          </div>
          <img src="/icon.svg" alt="ArusKas" className="w-11 h-11 rounded-2xl shrink-0" />
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50/80 to-teal-50/60 p-5 space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            Buatkan Spreadsheet Baru Otomatis
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Aplikasi akan membuatkan file Google Sheets bernama{' '}
            <strong className="text-slate-900">ArusKas — Keuangan &amp; Portofolio</strong> lengkap
            dengan 3 tab: <span className="font-mono text-sky-800">Pemasukan</span>,{' '}
            <span className="font-mono text-sky-800">Pengeluaran</span>, dan{' '}
            <span className="font-mono text-sky-800">aset investasi</span> beserta header kolomnya.
          </p>
          <button
            type="button"
            disabled={isBusy}
            onClick={handleCreate}
            className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-sky-600 to-teal-600 text-white text-sm font-bold inline-flex items-center justify-center gap-2 hover:from-sky-700 hover:to-teal-700 transition-all cursor-pointer disabled:opacity-60"
          >
            <span>{isBusy ? 'Membuat Spreadsheet...' : 'Buat Spreadsheet Otomatis'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleConnect} className="space-y-3 pt-2 border-t border-slate-100">
          <label className="block text-xs font-semibold text-slate-700">
            Sudah punya file Google Sheet? Tempel URL atau ID di sini:
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              placeholder="https://docs.google.com/spreadsheets/d/..."
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="flex-1 min-h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={isBusy}
              className="min-h-[46px] px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Link2 className="w-4 h-4" />
              <span>Hubungkan</span>
            </button>
          </div>
        </form>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onLogout}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Ganti Akun Google
          </button>
        </div>
      </div>
    </div>
  );
};
