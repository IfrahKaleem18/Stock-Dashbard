import express from "express";
import cors from "cors";
import yahooFinance from "yahoo-finance2";

const app = express();
app.use(cors());
app.use(express.json());

// Simple student-style list of companies (NSE tickers use .NS)
const COMPANIES = [
  { symbol: "RELIANCE.NS", name: "Reliance Industries Ltd", exchange: "NSE" },
  { symbol: "TCS.NS", name: "Tata Consultancy Services Ltd", exchange: "NSE" },
  { symbol: "INFY.NS", name: "Infosys Ltd", exchange: "NSE" },
  { symbol: "HDFCBANK.NS", name: "HDFC Bank Ltd", exchange: "NSE" },
  { symbol: "ICICIBANK.NS", name: "ICICI Bank Ltd", exchange: "NSE" },
  { symbol: "HINDUNILVR.NS", name: "Hindustan Unilever Ltd", exchange: "NSE" },
  { symbol: "LT.NS", name: "Larsen & Toubro Ltd", exchange: "NSE" },
  { symbol: "SBIN.NS", name: "State Bank of India", exchange: "NSE" },
  { symbol: "BHARTIARTL.NS", name: "Bharti Airtel Ltd", exchange: "NSE" },
  { symbol: "ITC.NS", name: "ITC Ltd", exchange: "NSE" },
  { symbol: "AXISBANK.NS", name: "Axis Bank Ltd", exchange: "NSE" },
  { symbol: "MARUTI.NS", name: "Maruti Suzuki India Ltd", exchange: "NSE" }
];

app.get("/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

app.get("/companies", (req, res) => {
  res.json(COMPANIES);
});

// Helpers to compute period1 based on 'range' like 1mo, 3mo, 6mo, 1y, 2y, 5y, ytd, max
function rangeToPeriod1(range) {
  const now = new Date();
  const d = new Date(now);
  switch(range) {
    case "1d": d.setDate(d.getDate() - 1); break;
    case "5d": d.setDate(d.getDate() - 5); break;
    case "1mo": d.setMonth(d.getMonth() - 1); break;
    case "3mo": d.setMonth(d.getMonth() - 3); break;
    case "6mo": d.setMonth(d.getMonth() - 6); break;
    case "1y": d.setFullYear(d.getFullYear() - 1); break;
    case "2y": d.setFullYear(d.getFullYear() - 2); break;
    case "5y": d.setFullYear(d.getFullYear() - 5); break;
    case "10y": d.setFullYear(d.getFullYear() - 10); break;
    case "ytd":
      return new Date(new Date().getFullYear(), 0, 1);
    case "max":
      return new Date(1900, 0, 1);
    default:
      d.setMonth(d.getMonth() - 6);
  }
  return d;
}

function sma(values, window) {
  const out = Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v == null || isNaN(v)) { sum += 0; } else { sum += v; }
    if (i >= window) {
      const prev = values[i - window];
      sum -= (prev == null || isNaN(prev)) ? 0 : prev;
    }
    if (i >= window - 1) {
      out[i] = sum / window;
    }
  }
  return out;
}

function ema(values, span) {
  const out = Array(values.length).fill(null);
  const k = 2 / (span + 1);
  let prev = null;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v == null || isNaN(v)) {
      out[i] = prev;
    } else if (prev == null) {
      out[i] = v;
      prev = v;
    } else {
      const cur = (v - prev) * k + prev;
      out[i] = cur;
      prev = cur;
    }
  }
  return out;
}

function rsi(values, period = 14) {
  const out = Array(values.length).fill(null);
  let gains = 0, losses = 0, prev = null;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (v == null || isNaN(v)) { out[i] = null; continue; }
    if (prev == null) { prev = v; out[i] = null; continue; }
    const change = v - prev;
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    if (i <= period) {
      gains += gain; losses += loss;
      out[i] = null;
    } else if (i === period + 1) {
      gains = (gains + gain) / period;
      losses = (losses + loss) / period;
      const rs = losses === 0 ? 100 : gains / losses;
      out[i] = 100 - (100 / (1 + rs));
    } else {
      gains = (gains * (period - 1) + gain) / period;
      losses = (losses * (period - 1) + loss) / period;
      const rs = losses === 0 ? 100 : gains / losses;
      out[i] = 100 - (100 / (1 + rs));
    }
    prev = v;
  }
  return out;
}


function nextDayPrediction(close) {
  const y = close.filter(v => v != null && !isNaN(v));
  if (y.length < 5) return { method: "naive", nextClose: null, details: "Insufficient data" };
  const N = Math.min(60, y.length);
  const yN = y.slice(-N);
  // linear regression
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < yN.length; i++) {
    sumX += i; sumY += yN[i]; sumXY += i * yN[i]; sumXX += i * i;
  }
  const n = yN.length;
  const denom = (n * sumXX - sumX * sumX);
  let linearPred = null;
  if (denom !== 0) {
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    linearPred = intercept + slope * (n); // next index
  }
  const sma5 = y.slice(-5).reduce((a,b)=>a+b,0) / 5;
  const blended = linearPred != null ? 0.5 * linearPred + 0.5 * sma5 : sma5;
  return { method: "linear+sma5_blend", nextClose: Number(blended.toFixed(2)) };
}

function computeStats(rows) {
  const highs = rows.map(r => r.high ?? r.High ?? r.high);
  const lows  = rows.map(r => r.low ?? r.Low ?? r.low);
  const closes = rows.map(r => r.close ?? r.Close ?? r.close);
  const volumes = rows.map(r => r.volume ?? r.Volume ?? r.volume ?? 0);
  const lastClose = closes.filter(v => v != null).slice(-1)[0] ?? null;
  const last252High = Math.max(...highs.slice(-252).filter(v => v != null));
  const last252Low = Math.min(...lows.slice(-252).filter(v => v != null));
  const avgVol20 = volumes.slice(-20).filter(v => v != null).reduce((a,b)=>a+b,0) / Math.max(1, volumes.slice(-20).filter(v=>v!=null).length);
  return {
    lastClose,
    averageVolume20: Math.round(avgVol20 || 0),
    fiftyTwoWeekHigh: isFinite(last252High) ? Number(last252High.toFixed(2)) : null,
    fiftyTwoWeekLow: isFinite(last252Low) ? Number(last252Low.toFixed(2)) : null
  };
}

app.get("/history", async (req, res) => {
  try {
    const symbol = req.query.symbol;
    const range = req.query.range || "6mo";
    const interval = req.query.interval || "1d"; // we'll support 1d, 1wk, 1mo
    if (!symbol) return res.status(400).json({ error: "symbol is required, e.g. RELIANCE.NS" });

    const p1 = rangeToPeriod1(range);
    const opts = {
      period1: p1,
      period2: new Date(),
      interval, // "1d" | "1wk" | "1mo"
    };
    const rows = await yahooFinance.historical(symbol, opts);
    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: "No data returned for symbol" });
    }

    // sort by date ascending just in case
    rows.sort((a, b) => new Date(a.date) - new Date(b.date));
    const dates = rows.map(r => new Date(r.date).toISOString().replace("T", " ").slice(0, 19));
    const open = rows.map(r => r.open ?? null);
    const high = rows.map(r => r.high ?? null);
    const low  = rows.map(r => r.low ?? null);
    const close = rows.map(r => r.close ?? null);
    const volume = rows.map(r => r.volume ?? 0);

    const indicators = {
      SMA_20: sma(close, 20),
      SMA_50: sma(close, 50),
      EMA_20: ema(close, 20),
      RSI_14: rsi(close, 14)
    };
    const stats = computeStats(rows);
    const prediction = nextDayPrediction(close);

    res.json({
      symbol, range, interval,
      dates, open, high, low, close, volume,
      indicators, stats, prediction
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: String(err?.message || err) });
  }
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`API running on http://127.0.0.1:${PORT}`);
});