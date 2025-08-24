# Stock Market Dashboard — React + Node (Student Version)

This is a simple assignment-style project that shows live stock prices for a few NSE companies. It has:
- **Backend**: Node.js + Express + yahoo-finance2 (live data)
- **Frontend**: React (Vite) + Chart.js (via react-chartjs-2)
- Indicators: **SMA20**, **SMA50**, **EMA20**, **RSI14**
- Stats: Last close, Avg Vol (20d), 52-Week High/Low
- A small "next-day" prediction (just a baseline, not for trading).

> I kept the code straightforward and commented only where necessary, like a student would—no heavy architectures.

## How to Run Locally

### 1) Backend (API on port 8000)
```bash
cd backend
npm install
npm run dev   # or: npm start
```
API will be at: `http://127.0.0.1:8000`
- `/health`
- `/companies`
- `/history?symbol=RELIANCE.NS&range=6mo&interval=1d`

### 2) Frontend (Vite dev server on port 5173)
```bash
cd ../frontend
npm install
npm run dev
```
Open the printed `http://127.0.0.1:5173` URL.  
If your API isn’t on the default URL, set: `VITE_API_BASE=http://127.0.0.1:8000`

---

## 200–300 Word Brief (Approach, Tech, Challenges)

**Approach:** I built a basic stock dashboard with a left list of ~10+ NSE companies and a main line chart for the selected symbol. The backend talks to Yahoo Finance using `yahoo-finance2` to fetch historical data. On the server, I calculate simple indicators (SMA20/50, EMA20, RSI14) and some summary stats (last close, 52-week high/low, 20-day average volume). I added a very small prediction using a linear trend blended with a 5‑day SMA to satisfy the “AI” part, but it’s only for demonstration.

**Technologies:** Node.js, Express, CORS, yahoo-finance2; React (Vite) on the frontend with Chart.js (react-chartjs-2). I kept styling simple with plain CSS to look more like a student project instead of a production app.

**Challenges:** Handling different ranges/intervals with Yahoo data and keeping timestamps consistent. I mapped human ranges like `1mo`, `6mo`, `1y`, `ytd`, and `max` to `period1`/`period2` dates and limited the intervals to `1d`, `1wk`, and `1mo` to avoid confusion. Another challenge was deciding where to compute indicators; I did them on the server to keep the React code simpler. Since this is an assignment, I didn’t add a database or caching—just live calls. If needed, the companies list can be edited in `backend/index.js`. Overall, I aimed for correctness and clarity over complex architecture.