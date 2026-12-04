import 'dotenv/config';
import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface MarketPricesPayload {
  cryptoIdr: Record<string, {idr: number; name: string; change24h: number | null}>;
  goldIdrPerGram: number | null;
  usdIdr: number | null;
  updatedAt: string;
  source: string;
}

let cachedMarketPrices: MarketPricesPayload | null = null;
let lastFetchedMs = 0;
const CACHE_TTL_MS = 1000 * 60 * 60 * 3; // 3 hours

const CRYPTO_NAME_MAP: Record<string, {id: string; name: string}> = {
  BTC: {id: 'bitcoin', name: 'Bitcoin'},
  ETH: {id: 'ethereum', name: 'Ethereum'},
  SOL: {id: 'solana', name: 'Solana'},
  BNB: {id: 'binancecoin', name: 'BNB'},
  XRP: {id: 'ripple', name: 'XRP'},
  ADA: {id: 'cardano', name: 'Cardano'},
  USDT: {id: 'tether', name: 'Tether USD'},
  USDC: {id: 'usd-coin', name: 'USD Coin'},
  DOGE: {id: 'dogecoin', name: 'Dogecoin'},
  TON: {id: 'the-open-network', name: 'Toncoin'},
};

async function fetchJsonWithTimeout(url: string, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ArusKas-Finance-Tracker/1.0',
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} from ${url}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchLiveMarketPrices(forceRefresh = false): Promise<MarketPricesPayload> {
  const now = Date.now();
  if (!forceRefresh && cachedMarketPrices && now - lastFetchedMs < CACHE_TTL_MS) {
    return cachedMarketPrices;
  }

  const cryptoIdr: Record<string, {idr: number; name: string; change24h: number | null}> = {};
  let goldIdrPerGram: number | null = null;
  let usdIdr: number | null = null;
  const sources: string[] = [];

  // 1. Fetch Crypto IDR prices via CoinGecko public API
  try {
    const ids = Object.values(CRYPTO_NAME_MAP)
      .map((c) => c.id)
      .join(',');
    const cgData = (await fetchJsonWithTimeout(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=idr&include_24hr_change=true`,
    )) as Record<string, {idr?: number; idr_24h_change?: number}>;

    for (const [symbol, meta] of Object.entries(CRYPTO_NAME_MAP)) {
      const entry = cgData[meta.id];
      if (entry && typeof entry.idr === 'number') {
        cryptoIdr[symbol] = {
          idr: Math.round(entry.idr),
          name: meta.name,
          change24h:
            typeof entry.idr_24h_change === 'number'
              ? Number(entry.idr_24h_change.toFixed(2))
              : null,
        };
      }
    }
    if (Object.keys(cryptoIdr).length > 0) {
      sources.push('CoinGecko');
    }
  } catch (err) {
    console.warn('CoinGecko fetch warning:', err instanceof Error ? err.message : err);
  }

  // 2. Fetch USD/IDR exchange rate
  try {
    const fxData = (await fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD')) as {
      rates?: {IDR?: number};
    };
    if (fxData?.rates?.IDR && typeof fxData.rates.IDR === 'number') {
      usdIdr = Math.round(fxData.rates.IDR);
    }
  } catch (err) {
    console.warn('FX fetch warning:', err instanceof Error ? err.message : err);
  }

  // 3. Fetch Gold price (XAU -> IDR per gram, 1 troy ounce = 31.1034768 grams)
  try {
    const goldData = (await fetchJsonWithTimeout('https://data-asg.goldprice.org/dbXRates/IDR')) as {
      items?: Array<{xauPrice?: number}>;
    };
    const ozPriceIdr = goldData?.items?.[0]?.xauPrice;
    if (typeof ozPriceIdr === 'number' && ozPriceIdr > 0) {
      goldIdrPerGram = Math.round(ozPriceIdr / 31.1034768);
      sources.push('GoldPrice');
    }
  } catch {
    try {
      const goldUsdData = (await fetchJsonWithTimeout('https://api.gold-api.com/price/XAU')) as {
        price?: number;
      };
      if (typeof goldUsdData?.price === 'number' && usdIdr) {
        goldIdrPerGram = Math.round((goldUsdData.price * usdIdr) / 31.1034768);
        sources.push('Gold-API');
      }
    } catch (err) {
      console.warn('Gold fallback warning:', err instanceof Error ? err.message : err);
    }
  }

  const payload: MarketPricesPayload = {
    cryptoIdr:
      Object.keys(cryptoIdr).length > 0
        ? cryptoIdr
        : (cachedMarketPrices?.cryptoIdr ?? {}),
    goldIdrPerGram: goldIdrPerGram ?? cachedMarketPrices?.goldIdrPerGram ?? null,
    usdIdr: usdIdr ?? cachedMarketPrices?.usdIdr ?? null,
    updatedAt: new Date().toISOString(),
    source: sources.length > 0 ? sources.join(' + ') : cachedMarketPrices?.source || 'Cached',
  };

  if (Object.keys(payload.cryptoIdr).length > 0 || payload.goldIdrPerGram !== null) {
    cachedMarketPrices = payload;
    lastFetchedMs = now;
  }

  return payload;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ok: true, timestamp: new Date().toISOString()});
  });

  app.get('/api/market-prices', async (req, res) => {
    try {
      const force = req.query.refresh === '1';
      const data = await fetchLiveMarketPrices(force);
      res.json(data);
    } catch (err) {
      res.status(500).json({
        error: 'Gagal mengambil harga pasar terbaru.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ArusKas server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
