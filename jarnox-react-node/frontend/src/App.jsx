import React, { useEffect, useMemo, useState } from 'react'
import { Line } from 'react-chartjs-2'
import {
  Chart as ChartJS, LineElement, PointElement, LinearScale, CategoryScale, Legend, Tooltip
} from 'chart.js'

ChartJS.register(LineElement, PointElement, LinearScale, CategoryScale, Legend, Tooltip)

const API_BASE = import.meta.env.VITE_API_BASE || 'http://127.0.0.1:8000'

export default function App() {
  const [companies, setCompanies] = useState([])
  const [active, setActive] = useState(null)
  const [range, setRange] = useState('6mo')
  const [interval, setInterval] = useState('1d')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`${API_BASE}/companies`).then(r => r.json()).then(setCompanies).catch(e => setError(String(e)))
  }, [])

  useEffect(() => {
    if (!active) return
    setLoading(true)
    setError('')
    fetch(`${API_BASE}/history?symbol=${encodeURIComponent(active)}&range=${range}&interval=${interval}`)
      .then(r => r.json()).then(d => {
        if (d.error) throw new Error(d.error)
        setData(d)
      }).catch(e => setError(String(e)))
      .finally(() => setLoading(false))
  }, [active, range, interval])

  const chartData = useMemo(() => {
    if (!data) return null
    return {
      labels: data.dates,
      datasets: [
        { label: `${data.symbol} Close`, data: data.close, borderWidth: 2, pointRadius: 0 },
        { label: 'SMA 20', data: data.indicators?.SMA_20, borderWidth: 1, pointRadius: 0, borderDash: [4,4] },
        { label: 'SMA 50', data: data.indicators?.SMA_50, borderWidth: 1, pointRadius: 0, borderDash: [6,4] },
      ]
    }
  }, [data])

  return (
    <>
      <header>
        <h1>JarNox Stock Dashboard (Student)</h1>
        <div className="controls">
          <label>Range:
            <select value={range} onChange={e => setRange(e.target.value)}>
              <option>1mo</option><option>3mo</option><option selected>6mo</option>
              <option>1y</option><option>2y</option><option>5y</option>
              <option>ytd</option><option>max</option>
            </select>
          </label>
          <label>Interval:
            <select value={interval} onChange={e => setInterval(e.target.value)}>
              <option>1d</option><option>1wk</option><option>1mo</option>
            </select>
          </label>
        </div>
      </header>

      <main>
        <aside>
          {companies.map(c => (
            <div key={c.symbol}
              className={`company ${active === c.symbol ? 'active' : ''}`}
              onClick={() => setActive(c.symbol)}>
              <b>{c.symbol}</b><br/><small>{c.name}</small>
            </div>
          ))}
          {!companies.length && <p style={{padding:10}}>loading companies...</p>}
        </aside>

        <section className="section">
          {error && <p style={{ color: '#f99' }}>Error: {error}</p>}
          {!data && !error && <p style={{ color: '#8b949e' }}>{loading ? 'loading data...' : 'select a company'}</p>}
          {data && (
            <>
              <div className="chart-wrap">
                <Line data={chartData} options={{
                  responsive: true, maintainAspectRatio: false,
                  scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { beginAtZero: false } },
                  plugins: { legend: { position: 'top' } }
                }}/>
              </div>

              <div className="stats">
                <div className="stat"><span>Last Close</span><b>{fmt(data.stats?.lastClose, 2)}</b></div>
                <div className="stat"><span>Avg Vol (20d)</span><b>{fmt(data.stats?.averageVolume20, 0)}</b></div>
                <div className="stat"><span>52W High</span><b>{fmt(data.stats?.fiftyTwoWeekHigh, 2)}</b></div>
                <div className="stat"><span>52W Low</span><b>{fmt(data.stats?.fiftyTwoWeekLow, 2)}</b></div>
                <div className="stat"><span>Next-day Pred</span><b>{fmt(data.prediction?.nextClose, 2)}</b></div>
              </div>
            </>
          )}
        </section>
      </main>

      <footer>
        Live data via yahoo-finance2 • Backend: Express • Frontend: React + Chart.js
      </footer>
    </>
  )
}

function fmt(n, digits=2) {
  if (n == null || Number.isNaN(n)) return "—"
  return Number(n).toLocaleString(undefined, { maximumFractionDigits: digits })
}