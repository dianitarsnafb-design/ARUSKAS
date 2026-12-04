import type {
  AssetType,
  CashflowTransaction,
  ConnectedSpreadsheet,
  InvestmentTransaction,
  InvestmentTxType,
  SheetIdsMap,
} from '../types/finance';
import {ASSET_TYPES, INVESTMENT_TX_TYPES} from '../types/finance';
import {getTodayISO} from '../utils/financeMath';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_BASE = 'https://www.googleapis.com/drive/v3/files';

export const DEFAULT_SPREADSHEET_TITLE = 'ArusKas — Keuangan & Portofolio';

export const SHEET_NAMES = {
  PEMASUKAN: 'Pemasukan',
  PENGELUARAN: 'Pengeluaran',
  INVESTASI: 'aset investasi',
} as const;

export const PEMASUKAN_HEADERS = [
  'ID',
  'Tanggal',
  'Kategori',
  'Nominal',
  'Catatan',
  'Dibuat Pada',
];

export const PENGELUARAN_HEADERS = [
  'ID',
  'Tanggal',
  'Kategori',
  'Nominal',
  'Catatan',
  'Dibuat Pada',
];

export const INVESTASI_HEADERS = [
  'ID',
  'Tanggal',
  'Tipe',
  'Jenis Aset',
  'Nama Aset',
  'Jumlah Unit',
  'Harga Beli per Unit',
  'Total Nominal',
  'Harga Pasar Terkini',
  'Update Terakhir',
  'Catatan',
];

export class AuthExpiredError extends Error {
  constructor(message = 'Sesi akses Google Sheets berakhir. Silakan masuk ulang.') {
    super(message);
    this.name = 'AuthExpiredError';
  }
}

async function googleFetch<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    cache: 'no-store',
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new AuthExpiredError();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const apiMessage =
      data?.error?.message || `Permintaan Google API gagal (HTTP ${res.status})`;
    throw new Error(apiMessage);
  }

  return data as T;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

function parseNumericCell(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val !== 'string') return 0;
  const cleaned = val
    .replace(/Rp/gi, '')
    .replace(/\s+/g, '')
    .trim();
  if (!cleaned) return 0;

  // Handle plain decimal like "1250000.5", comma decimal "1250000,5", or Indonesian "1.250.000,5"
  if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return Number(cleaned) || 0;
  }
  if (/^-?\d+,\d{1,4}$/.test(cleaned)) {
    return Number(cleaned.replace(',', '.')) || 0;
  }
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.')) || 0;
  }
  const normalized = cleaned.replace(/,/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function serialToISODate(serial: number): string {
  const utc = new Date(Date.UTC(1899, 11, 30) + Math.floor(serial) * 86_400_000);
  return utc.toISOString().slice(0, 10);
}

function normalizeDateCell(val: unknown): string {
  // Google Sheets UNFORMATTED_VALUE returns dates as serial numbers (days since 1899-12-30)
  if (typeof val === 'number' && Number.isFinite(val) && val > 1000 && val < 200000) {
    return serialToISODate(val);
  }

  const str = String(val ?? '').trim();
  if (!str) return getTodayISO();

  if (/^\d{4,6}(\.\d+)?$/.test(str)) {
    const serial = Number(str);
    if (serial > 1000 && serial < 200000) {
      return serialToISODate(serial);
    }
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const isoPrefix = str.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (isoPrefix) {
    const [, y, m, d] = isoPrefix;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  const slashMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const [, a, b, y] = slashMatch;
    // Assume DD/MM/YYYY
    return `${y}-${b.padStart(2, '0')}-${a.padStart(2, '0')}`;
  }

  const dt = new Date(str);
  if (!Number.isNaN(dt.getTime()) && dt.getFullYear() >= 1970 && dt.getFullYear() <= 2100) {
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return getTodayISO();
}

export async function findExistingArusKasSpreadsheet(
  token: string,
): Promise<ConnectedSpreadsheet | null> {
  const query = `name='${DEFAULT_SPREADSHEET_TITLE}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
  const url = `${DRIVE_BASE}?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&orderBy=modifiedTime desc&pageSize=5`;

  const res = await googleFetch<{
    files?: Array<{id: string; name: string; webViewLink?: string}>;
  }>(url, token);

  const file = res.files?.[0];
  if (!file) return null;

  return await connectExistingSpreadsheet(token, file.id);
}

export async function createArusKasSpreadsheet(
  token: string,
): Promise<ConnectedSpreadsheet> {
  const payload = {
    properties: {
      title: DEFAULT_SPREADSHEET_TITLE,
      locale: 'id_ID',
    },
    sheets: [
      {properties: {title: SHEET_NAMES.PEMASUKAN, gridProperties: {frozenRowCount: 1}}},
      {properties: {title: SHEET_NAMES.PENGELUARAN, gridProperties: {frozenRowCount: 1}}},
      {properties: {title: SHEET_NAMES.INVESTASI, gridProperties: {frozenRowCount: 1}}},
    ],
  };

  const created = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: {title: string};
    sheets: Array<{properties: {sheetId: number; title: string}}>;
  }>(SHEETS_BASE, token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  const sheetIds: SheetIdsMap = {};
  for (const s of created.sheets) {
    if (s.properties.title === SHEET_NAMES.PEMASUKAN) sheetIds.Pemasukan = s.properties.sheetId;
    if (s.properties.title === SHEET_NAMES.PENGELUARAN) sheetIds.Pengeluaran = s.properties.sheetId;
    if (s.properties.title === SHEET_NAMES.INVESTASI)
      sheetIds['aset investasi'] = s.properties.sheetId;
  }

  // Write headers to all 3 sheets
  await googleFetch(`${SHEETS_BASE}/${created.spreadsheetId}/values:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: [
        {range: `'${SHEET_NAMES.PEMASUKAN}'!A1:F1`, values: [PEMASUKAN_HEADERS]},
        {range: `'${SHEET_NAMES.PENGELUARAN}'!A1:F1`, values: [PENGELUARAN_HEADERS]},
        {range: `'${SHEET_NAMES.INVESTASI}'!A1:K1`, values: [INVESTASI_HEADERS]},
      ],
    }),
  });

  // Format header rows cleanly with subtle teal/slate styling
  const headerRequests = Object.values(sheetIds)
    .filter((id): id is number => typeof id === 'number')
    .map((sheetId) => ({
      repeatCell: {
        range: {sheetId, startRowIndex: 0, endRowIndex: 1},
        cell: {
          userEnteredFormat: {
            backgroundColor: {red: 0.94, green: 0.98, blue: 0.99},
            textFormat: {bold: true, foregroundColor: {red: 0.06, green: 0.09, blue: 0.16}},
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    }));

  if (headerRequests.length > 0) {
    await googleFetch(`${SHEETS_BASE}/${created.spreadsheetId}:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({requests: headerRequests}),
    }).catch(() => {});
  }

  return {
    spreadsheetId: created.spreadsheetId,
    title: created.properties.title,
    url: created.spreadsheetUrl,
    sheetIds,
  };
}

export async function connectExistingSpreadsheet(
  token: string,
  spreadsheetIdOrUrl: string,
): Promise<ConnectedSpreadsheet> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdOrUrl);
  if (!spreadsheetId) {
    throw new Error('ID atau tautan Google Spreadsheet tidak valid.');
  }

  const meta = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: {title: string};
    sheets: Array<{properties: {sheetId: number; title: string}}>;
  }>(`${SHEETS_BASE}/${spreadsheetId}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties`, token);

  const existingByLower = new Map<string, {sheetId: number; title: string}>();
  for (const s of meta.sheets) {
    existingByLower.set(s.properties.title.trim().toLowerCase(), s.properties);
  }

  const requiredTabs = [
    {key: SHEET_NAMES.PEMASUKAN, headers: PEMASUKAN_HEADERS, endCol: 'F'},
    {key: SHEET_NAMES.PENGELUARAN, headers: PENGELUARAN_HEADERS, endCol: 'F'},
    {key: SHEET_NAMES.INVESTASI, headers: INVESTASI_HEADERS, endCol: 'K'},
  ];

  const missingTabs = requiredTabs.filter(
    (t) => !existingByLower.has(t.key.toLowerCase()),
  );

  if (missingTabs.length > 0) {
    const addRequests = missingTabs.map((t) => ({
      addSheet: {
        properties: {
          title: t.key,
          gridProperties: {frozenRowCount: 1},
        },
      },
    }));

    const batchRes = await googleFetch<{
      replies?: Array<{addSheet?: {properties?: {sheetId: number; title: string}}}>;
    }>(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({requests: addRequests}),
    });

    for (const reply of batchRes.replies ?? []) {
      const props = reply.addSheet?.properties;
      if (props) {
        existingByLower.set(props.title.trim().toLowerCase(), props);
      }
    }

    await googleFetch(`${SHEETS_BASE}/${spreadsheetId}/values:batchUpdate`, token, {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: missingTabs.map((t) => ({
          range: `'${t.key}'!A1:${t.endCol}1`,
          values: [t.headers],
        })),
      }),
    });
  }

  const sheetIds: SheetIdsMap = {
    Pemasukan: existingByLower.get(SHEET_NAMES.PEMASUKAN.toLowerCase())?.sheetId,
    Pengeluaran: existingByLower.get(SHEET_NAMES.PENGELUARAN.toLowerCase())?.sheetId,
    'aset investasi': existingByLower.get(SHEET_NAMES.INVESTASI.toLowerCase())?.sheetId,
  };

  return {
    spreadsheetId: meta.spreadsheetId,
    title: meta.properties.title,
    url: meta.spreadsheetUrl,
    sheetIds,
  };
}

export async function loadAllSheetData(
  token: string,
  spreadsheetId: string,
): Promise<{
  cashflows: CashflowTransaction[];
  investments: InvestmentTransaction[];
  sheetIds: SheetIdsMap;
  title: string;
  url: string;
}> {
  const meta = await googleFetch<{
    spreadsheetUrl: string;
    properties: {title: string};
    sheets: Array<{properties: {sheetId: number; title: string}}>;
  }>(`${SHEETS_BASE}/${spreadsheetId}?fields=spreadsheetUrl,properties.title,sheets.properties`, token);

  const findExactTab = (target: string) =>
    meta.sheets.find((s) => s.properties.title.trim().toLowerCase() === target.toLowerCase())
      ?.properties;

  const incomeTab = findExactTab(SHEET_NAMES.PEMASUKAN);
  const expenseTab = findExactTab(SHEET_NAMES.PENGELUARAN);
  const investTab = findExactTab(SHEET_NAMES.INVESTASI);

  const sheetIds: SheetIdsMap = {
    Pemasukan: incomeTab?.sheetId,
    Pengeluaran: expenseTab?.sheetId,
    'aset investasi': investTab?.sheetId,
  };

  const rangeRequests: Array<{kind: 'pemasukan' | 'pengeluaran' | 'investasi'; range: string}> = [];
  if (incomeTab) {
    rangeRequests.push({kind: 'pemasukan', range: `'${incomeTab.title}'!A1:F`});
  }
  if (expenseTab) {
    rangeRequests.push({kind: 'pengeluaran', range: `'${expenseTab.title}'!A1:F`});
  }
  if (investTab) {
    rangeRequests.push({kind: 'investasi', range: `'${investTab.title}'!A1:K`});
  }

  if (rangeRequests.length === 0) {
    return {
      cashflows: [],
      investments: [],
      sheetIds,
      title: meta.properties.title,
      url: meta.spreadsheetUrl,
    };
  }

  const query = rangeRequests.map((r) => `ranges=${encodeURIComponent(r.range)}`).join('&');
  const batch = await googleFetch<{
    valueRanges?: Array<{range: string; values?: unknown[][]}>;
  }>(
    `${SHEETS_BASE}/${spreadsheetId}/values:batchGet?${query}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`,
    token,
  );

  const cashflows: CashflowTransaction[] = [];
  const investments: InvestmentTransaction[] = [];

  const detectCashflowCols = (headerRow: unknown[] | undefined) => {
    const normalized = (headerRow ?? []).map((h) => String(h ?? '').trim().toLowerCase());
    const findCol = (keywords: string[], fallback: number) => {
      const idx = normalized.findIndex((h) => keywords.some((k) => h.includes(k)));
      return idx >= 0 ? idx : fallback;
    };
    const hasHeader = normalized.some(
      (h) => h.includes('tanggal') || h.includes('nominal') || h.includes('kategori'),
    );
    if (!hasHeader) {
      return {startRow: 0, id: 0, date: 1, category: 2, amount: 3, notes: 4, createdAt: 5};
    }
    return {
      startRow: 1,
      id: findCol(['id'], -1),
      date: findCol(['tanggal', 'tgl', 'date'], 1),
      category: findCol(['kategori', 'category'], 2),
      amount: findCol(['nominal', 'jumlah', 'amount', 'total'], 3),
      notes: findCol(['catatan', 'keterangan', 'notes', 'note'], 4),
      createdAt: findCol(['dibuat', 'created'], 5),
    };
  };

  (batch.valueRanges ?? []).forEach((vr, vrIdx) => {
    const rows = vr.values ?? [];
    const expectedKind = rangeRequests[vrIdx]?.kind;
    const rangeLower = vr.range.toLowerCase();
    const resolvedKind: 'pemasukan' | 'pengeluaran' | 'investasi' =
      expectedKind ??
      (rangeLower.includes('pemasukan')
        ? 'pemasukan'
        : rangeLower.includes('pengeluaran')
          ? 'pengeluaran'
          : 'investasi');

    if (resolvedKind === 'pemasukan' || resolvedKind === 'pengeluaran') {
      const cols = detectCashflowCols(rows[0]);

      for (let i = cols.startRow; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

        const id =
          cols.id >= 0 && row[cols.id] !== undefined && String(row[cols.id]).trim() !== ''
            ? String(row[cols.id]).trim()
            : `${resolvedKind}-${i + 1}`;
        const date = normalizeDateCell(row[cols.date]);
        const category = String(
          row[cols.category] ?? (resolvedKind === 'pemasukan' ? 'Lainnya' : 'Lain-Lain'),
        ).trim();
        const amount = parseNumericCell(row[cols.amount]);
        const notes = String(row[cols.notes] ?? '').trim();
        const createdAt = cols.createdAt >= 0 ? String(row[cols.createdAt] ?? '').trim() : '';

        if (amount <= 0 && !category) continue;
        cashflows.push({
          id,
          kind: resolvedKind,
          rowNumber: i + 1,
          date,
          category,
          amount,
          notes,
          createdAt,
        });
      }
    } else if (resolvedKind === 'investasi') {
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.every((c) => String(c ?? '').trim() === '')) continue;

        const id = String(row[0] ?? `inv-${i + 1}`).trim();
        const date = normalizeDateCell(row[1]);
        const rawTxType = String(row[2] ?? 'Beli').trim();
        const txType: InvestmentTxType = INVESTMENT_TX_TYPES.includes(
          rawTxType as InvestmentTxType,
        )
          ? (rawTxType as InvestmentTxType)
          : 'Beli';

        const rawAssetType = String(row[3] ?? 'Saham').trim();
        const assetType: AssetType = ASSET_TYPES.includes(rawAssetType as AssetType)
          ? (rawAssetType as AssetType)
          : 'Saham';

        const assetName = String(row[4] ?? '').trim();
        const units = parseNumericCell(row[5]);
        const pricePerUnit = parseNumericCell(row[6]);
        const totalAmount = parseNumericCell(row[7]) || units * pricePerUnit;
        const rawMarket = row[8];
        const marketPrice =
          rawMarket !== undefined && String(rawMarket).trim() !== ''
            ? parseNumericCell(rawMarket)
            : null;
        const lastUpdated = String(row[9] ?? '').trim();
        const notes = String(row[10] ?? '').trim();

        if (!assetName || units <= 0) continue;

        investments.push({
          id,
          rowNumber: i + 1,
          date,
          txType,
          assetType,
          assetName,
          units,
          pricePerUnit,
          totalAmount,
          marketPrice: marketPrice && marketPrice > 0 ? marketPrice : null,
          lastUpdated,
          notes,
        });
      }
    }
  });

  cashflows.sort((a, b) => b.date.localeCompare(a.date) || b.rowNumber - a.rowNumber);
  investments.sort((a, b) => b.date.localeCompare(a.date) || b.rowNumber - a.rowNumber);

  return {
    cashflows,
    investments,
    sheetIds,
    title: meta.properties.title,
    url: meta.spreadsheetUrl,
  };
}

export async function appendCashflowRow(
  token: string,
  spreadsheetId: string,
  entry: Omit<CashflowTransaction, 'rowNumber'>,
): Promise<void> {
  const sheetName =
    entry.kind === 'pemasukan' ? SHEET_NAMES.PEMASUKAN : SHEET_NAMES.PENGELUARAN;
  const range = `'${sheetName}'!A:F`;

  await googleFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            entry.id,
            entry.date,
            entry.category,
            entry.amount,
            entry.notes,
            entry.createdAt,
          ],
        ],
      }),
    },
  );
}

export async function updateCashflowRow(
  token: string,
  spreadsheetId: string,
  entry: CashflowTransaction,
): Promise<void> {
  const sheetName =
    entry.kind === 'pemasukan' ? SHEET_NAMES.PEMASUKAN : SHEET_NAMES.PENGELUARAN;
  const range = `'${sheetName}'!A${entry.rowNumber}:F${entry.rowNumber}`;

  await googleFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [
          [
            entry.id,
            entry.date,
            entry.category,
            entry.amount,
            entry.notes,
            entry.createdAt || new Date().toISOString(),
          ],
        ],
      }),
    },
  );
}

export async function appendInvestmentRow(
  token: string,
  spreadsheetId: string,
  entry: Omit<InvestmentTransaction, 'rowNumber'>,
): Promise<void> {
  const range = `'${SHEET_NAMES.INVESTASI}'!A:K`;

  await googleFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            entry.id,
            entry.date,
            entry.txType,
            entry.assetType,
            entry.assetName,
            entry.units,
            entry.pricePerUnit,
            entry.totalAmount,
            entry.marketPrice ?? '',
            entry.lastUpdated,
            entry.notes,
          ],
        ],
      }),
    },
  );
}

export async function updateInvestmentRow(
  token: string,
  spreadsheetId: string,
  entry: InvestmentTransaction,
): Promise<void> {
  const range = `'${SHEET_NAMES.INVESTASI}'!A${entry.rowNumber}:K${entry.rowNumber}`;

  await googleFetch(
    `${SHEETS_BASE}/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [
          [
            entry.id,
            entry.date,
            entry.txType,
            entry.assetType,
            entry.assetName,
            entry.units,
            entry.pricePerUnit,
            entry.totalAmount,
            entry.marketPrice ?? '',
            entry.lastUpdated,
            entry.notes,
          ],
        ],
      }),
    },
  );
}

export async function syncAssetMarketPricesToSheet(
  token: string,
  spreadsheetId: string,
  updates: Array<{rowNumber: number; marketPrice: number; lastUpdated: string}>,
): Promise<void> {
  if (updates.length === 0) return;
  await googleFetch(`${SHEETS_BASE}/${spreadsheetId}/values:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data: updates.map((u) => ({
        range: `'${SHEET_NAMES.INVESTASI}'!I${u.rowNumber}:J${u.rowNumber}`,
        values: [[u.marketPrice, u.lastUpdated]],
      })),
    }),
  });
}

export async function deleteSheetRow(
  token: string,
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number,
): Promise<void> {
  await googleFetch(`${SHEETS_BASE}/${spreadsheetId}:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: rowNumber - 1,
              endIndex: rowNumber,
            },
          },
        },
      ],
    }),
  });
}
