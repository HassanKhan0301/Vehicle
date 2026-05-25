import { useEffect, useMemo, useState } from 'react'
import Papa from 'papaparse'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Bell,
  Car,
  Gauge,
  LayoutDashboard,
  LineChart as LineChartIcon,
  Search,
  SlidersHorizontal,
  SunMoon,
  UserCircle,
  X,
} from 'lucide-react'
import './App.css'

type VehicleRecord = {
  Description?: string
  [key: string]: unknown
}

type Toast = { id: number; message: string }

type TabKey = 'dashboard' | 'inventory' | 'eda'
type ViewMode = 'cards' | 'table'
type ThemeMode = 'dark' | 'light'

const DATA_PATH = '/uae_processed_vehicles_data.csv'
const PIE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#22d3ee', '#a78bfa', '#ef4444', '#14b8a6', '#84cc16']

const toNumber = (value: unknown) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string') {
    const parsed = Number(value.replace(/,/g, '').trim())
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

const getField = (row: VehicleRecord, ...keys: string[]) => {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
      return row[key]
    }
  }
  return ''
}

const App = () => {
  const [records, setRecords] = useState<VehicleRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard')
  const [viewMode, setViewMode] = useState<ViewMode>('cards')
  const [selectedVehicle, setSelectedVehicle] = useState<VehicleRecord | null>(null)
  const [search, setSearch] = useState('')
  const [makeFilter, setMakeFilter] = useState('')
  const [modelFilter, setModelFilter] = useState('')
  const [yearFilter, setYearFilter] = useState('')
  const [bodyTypeFilter, setBodyTypeFilter] = useState('')
  const [toasts, setToasts] = useState<Toast[]>([])
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = window.localStorage.getItem('vpip-theme')
    return saved === 'light' ? 'light' : 'dark'
  })

  const pushToast = (message: string) => {
    const id = Date.now() + Math.random()
    setToasts((prev) => [...prev, { id, message }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id))
    }, 2800)
  }

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    window.localStorage.setItem('vpip-theme', theme)
  }, [theme])

  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch(DATA_PATH)
        const csv = await response.text()
        const parsed = Papa.parse<VehicleRecord>(csv, {
          header: true,
          skipEmptyLines: true,
          transformHeader: (header: string) => header.trim(),
        })
        setRecords(parsed.data)
        pushToast('Dataset loaded successfully.')
      } catch {
        pushToast('Failed to load dataset. Check CSV path in /public.')
      } finally {
        setLoading(false)
      }
    }
    void loadData()
  }, [])

  const makeOptions = useMemo(() => {
    const set = new Set(records.map((r) => String(getField(r, 'Specs.Make', 'Make'))).filter(Boolean))
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [records])

  const modelOptions = useMemo(() => {
    if (!makeFilter) return []
    const set = new Set(
      records
        .filter((r) => String(getField(r, 'Specs.Make', 'Make')) === makeFilter)
        .map((r) => String(getField(r, 'Specs.Model', 'Model')))
        .filter(Boolean),
    )
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [records, makeFilter])

  const yearOptions = useMemo(() => {
    const set = new Set(records.map((r) => String(getField(r, 'Specs.ModelYear', 'ModelYear'))).filter(Boolean))
    return [...set].sort((a, b) => Number(b) - Number(a))
  }, [records])

  const bodyTypeOptions = useMemo(() => {
    const set = new Set(
      records.map((r) => String(getField(r, 'Specs.BodyType', 'Specs.VehicleType', 'BodyType', 'VehicleType'))).filter(Boolean),
    )
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [records])

  const filteredRecords = useMemo(() => {
    return records.filter((row) => {
      const make = String(getField(row, 'Specs.Make', 'Make'))
      const model = String(getField(row, 'Specs.Model', 'Model'))
      const desc = String(getField(row, 'Description'))
      const year = String(getField(row, 'Specs.ModelYear', 'ModelYear'))
      const body = String(getField(row, 'Specs.BodyType', 'Specs.VehicleType', 'BodyType', 'VehicleType'))

      const searchMatch =
        !search || [make, model, desc].some((value) => value.toLowerCase().includes(search.toLowerCase()))

      return (
        searchMatch &&
        (!makeFilter || make === makeFilter) &&
        (!modelFilter || model === modelFilter) &&
        (!yearFilter || year === yearFilter) &&
        (!bodyTypeFilter || body === bodyTypeFilter)
      )
    })
  }, [records, search, makeFilter, modelFilter, yearFilter, bodyTypeFilter])

  const kpis = useMemo(() => {
    const uniqueSpecs = new Set(
      filteredRecords.map((r) => `${getField(r, 'Specs.Make')}-${getField(r, 'Specs.Model')}-${getField(r, 'Specs.ModelYear')}`),
    ).size

    const avgMarketValue =
      filteredRecords.length > 0
        ? filteredRecords.reduce((acc, row) => acc + toNumber(getField(row, 'Specs.AvgPrice', 'AvgPrice')), 0) / filteredRecords.length
        : 0

    const maxRisk = Math.max(...filteredRecords.map((r) => toNumber(getField(r, 'Specs.MaxPrice', 'MaxPrice'))), 0)

    const avgSpread =
      filteredRecords.length > 0
        ? filteredRecords.reduce((acc, row) => acc + toNumber(getField(row, 'Derived.PriceSpreadPct', 'PriceSpreadPct')), 0) /
          filteredRecords.length
        : 0

    return { uniqueSpecs, avgMarketValue, maxRisk, avgSpread }
  }, [filteredRecords])

  const lineData = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>()
    filteredRecords.forEach((row) => {
      const year = String(getField(row, 'Specs.ModelYear', 'ModelYear'))
      const price = toNumber(getField(row, 'Specs.AvgPrice', 'AvgPrice'))
      if (!year) return
      const current = map.get(year) ?? { total: 0, count: 0 }
      map.set(year, { total: current.total + price, count: current.count + 1 })
    })
    return [...map.entries()]
      .map(([year, vals]) => ({ year, avgPrice: vals.count ? vals.total / vals.count : 0 }))
      .sort((a, b) => Number(a.year) - Number(b.year))
  }, [filteredRecords])

  const stackedBarData = useMemo(() => {
    return filteredRecords.slice(0, 20).map((row, idx) => {
      const min = toNumber(getField(row, 'Specs.MinPrice', 'MinPrice'))
      const max = toNumber(getField(row, 'Specs.MaxPrice', 'MaxPrice'))
      return {
        name: `${getField(row, 'Specs.Model', 'Model') || `Vehicle ${idx + 1}`}`,
        min,
        spread: Math.max(max - min, 0),
      }
    })
  }, [filteredRecords])

  const marketShareData = useMemo(() => {
    const map = new Map<string, number>()
    filteredRecords.forEach((row) => {
      const make = String(getField(row, 'Specs.Make', 'Make'))
      if (!make) return
      map.set(make, (map.get(make) ?? 0) + 1)
    })
    return [...map.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10)
  }, [filteredRecords])

  const powertrainData = useMemo(() => {
    const map = new Map<string, number>()
    filteredRecords.forEach((row) => {
      const type = String(getField(row, 'Derived.PowertrainType', 'PowertrainType', 'Specs.FuelType', 'FuelType')) || 'Unknown'
      map.set(type, (map.get(type) ?? 0) + 1)
    })
    return [...map.entries()].map(([name, value]) => ({ name, value }))
  }, [filteredRecords])

  const areaData = useMemo(() => {
    return filteredRecords.slice(0, 60).map((row, idx) => ({
      index: idx + 1,
      minPrice: toNumber(getField(row, 'Specs.MinPrice', 'MinPrice')),
      maxPrice: toNumber(getField(row, 'Specs.MaxPrice', 'MaxPrice')),
    }))
  }, [filteredRecords])

  const applyFiltersToast = () => pushToast(`Filters applied: ${filteredRecords.length} records`)

  const resetFilters = () => {
    setMakeFilter('')
    setModelFilter('')
    setYearFilter('')
    setBodyTypeFilter('')
    setSearch('')
    pushToast('Filters reset successfully.')
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-block">
          <div className="brand-icon">VP</div>
          <div>
            <h1>Vehicle Pricing Intelligence Platform</h1>
            <p>Insurance</p>
          </div>
        </div>

        <nav className="nav-links">
          <button className={activeTab === 'dashboard' ? 'active' : ''} onClick={() => setActiveTab('dashboard')}>
            <LayoutDashboard size={18} /> Executive Dashboard
          </button>
          <button className={activeTab === 'inventory' ? 'active' : ''} onClick={() => setActiveTab('inventory')}>
            <Car size={18} /> Vehicle Inventory Analytics
          </button>
          <button className={activeTab === 'eda' ? 'active' : ''} onClick={() => setActiveTab('eda')}>
            <LineChartIcon size={18} /> EDA & Market Trends
          </button>
        </nav>
      </aside>

      <main className="main-content">
        <header className="top-header">
          <div className="search-wrap">
            <Search size={16} />
            <input
              placeholder="Search Make, Model, Description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="header-actions">
            <button className="icon-btn" onClick={() => pushToast('No new notifications')}>
              <Bell size={18} />
            </button>

            <button
              className="icon-btn"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              <SunMoon size={18} />
            </button>

            <div className="user-pill">
              <UserCircle size={18} />
              <span>Analyst</span>
            </div>
          </div>
        </header>

        <section className="filters-panel">
          <div className="filters-head">
            <h3>
              <SlidersHorizontal size={16} /> Global Filters
            </h3>
            <button onClick={resetFilters}>Reset Filters</button>
          </div>

          <div className="filters-grid">
            <select
              value={makeFilter}
              onChange={(e) => {
                setMakeFilter(e.target.value)
                setModelFilter('')
              }}
              onBlur={applyFiltersToast}
            >
              <option value="">Select Make</option>
              {makeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            <select value={modelFilter} disabled={!makeFilter} onChange={(e) => setModelFilter(e.target.value)} onBlur={applyFiltersToast}>
              <option value="">Select Model</option>
              {modelOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} onBlur={applyFiltersToast}>
              <option value="">Select Year</option>
              {yearOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>

            <select value={bodyTypeFilter} onChange={(e) => setBodyTypeFilter(e.target.value)} onBlur={applyFiltersToast}>
              <option value="">Select Body Type</option>
              {bodyTypeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </section>

        {activeTab === 'dashboard' && (
          <section className="content-grid">
            <div className="kpi-grid">
              <div className="kpi-card">
                <p>Total Asset Volatility / Volume</p>
                <h2>{kpis.uniqueSpecs.toLocaleString()}</h2>
              </div>
              <div className="kpi-card">
                <p>Average Market Value</p>
                <h2>AED {kpis.avgMarketValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</h2>
              </div>
              <div className="kpi-card">
                <p>Maximum Premium Risk</p>
                <h2>AED {kpis.maxRisk.toLocaleString(undefined, { maximumFractionDigits: 0 })}</h2>
              </div>
              <div className="kpi-card">
                <p>Average Price Spread</p>
                <h2>{kpis.avgSpread.toFixed(2)}%</h2>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'inventory' && (
          <section className="inventory-section">
            <div className="inventory-top">
              <h3>Inventory View ({filteredRecords.length})</h3>
              <div className="segmented">
                <button className={viewMode === 'cards' ? 'active' : ''} onClick={() => setViewMode('cards')}>
                  Cards
                </button>
                <button className={viewMode === 'table' ? 'active' : ''} onClick={() => setViewMode('table')}>
                  Table
                </button>
              </div>
            </div>

            {viewMode === 'cards' ? (
              <div className="cards-grid">
                {filteredRecords.slice(0, 50).map((row, idx) => (
                  <article key={idx} className="vehicle-card">
                    <div className="vehicle-head">
                      <Gauge size={16} />
                      <strong>
                        {String(getField(row, 'Specs.ModelYear', 'ModelYear') || '')} {String(getField(row, 'Specs.Make', 'Make') || '')}{' '}
                        {String(getField(row, 'Specs.Model', 'Model') || '')}
                      </strong>
                    </div>
                    <p>Transmission: {String(getField(row, 'Specs.Transmission', 'Transmission') || '-')}</p>
                    <p>Fuel: {String(getField(row, 'Specs.FuelType', 'FuelType', 'Derived.PowertrainType') || '-')}</p>
                    <p className="price">AED {toNumber(getField(row, 'Specs.AvgPrice', 'AvgPrice')).toLocaleString()}</p>
                    <button
                      onClick={() => {
                        setSelectedVehicle(row)
                        pushToast('Vehicle detail opened.')
                      }}
                    >
                      View Details
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Year</th>
                      <th>Make</th>
                      <th>Model</th>
                      <th>Transmission</th>
                      <th>Fuel</th>
                      <th>Avg Price</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRecords.slice(0, 120).map((row, idx) => (
                      <tr key={idx}>
                        <td>{String(getField(row, 'Specs.ModelYear', 'ModelYear') || '-')}</td>
                        <td>{String(getField(row, 'Specs.Make', 'Make') || '-')}</td>
                        <td>{String(getField(row, 'Specs.Model', 'Model') || '-')}</td>
                        <td>{String(getField(row, 'Specs.Transmission', 'Transmission') || '-')}</td>
                        <td>{String(getField(row, 'Specs.FuelType', 'FuelType', 'Derived.PowertrainType') || '-')}</td>
                        <td>AED {toNumber(getField(row, 'Specs.AvgPrice', 'AvgPrice')).toLocaleString()}</td>
                        <td>
                          <button
                            className="table-btn"
                            onClick={() => {
                              setSelectedVehicle(row)
                              pushToast('Vehicle detail opened.')
                            }}
                          >
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {activeTab === 'eda' && (
          <section className="charts-grid">
            <div className="chart-card">
              <h4>Line Chart: Price Depreciation Trends</h4>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={lineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="year" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip />
                  <Line type="monotone" dataKey="avgPrice" stroke="#6366f1" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h4>Stacked Bar Chart: Pricing Architecture</h4>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={stackedBarData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="name" hide />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="min" stackId="a" fill="#10b981" />
                  <Bar dataKey="spread" stackId="a" fill="#f59e0b" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h4>Pie Chart: Market Share by Manufacturer</h4>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={marketShareData} dataKey="value" nameKey="name" outerRadius={110} label>
                    {marketShareData.map((entry, idx) => (
                      <Cell key={`${entry.name}-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card">
              <h4>Donut Chart: Powertrain Segment</h4>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={powertrainData} dataKey="value" nameKey="name" innerRadius={70} outerRadius={110}>
                    {powertrainData.map((entry, idx) => (
                      <Cell key={`${entry.name}-${idx}`} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-card full-width">
              <h4>Stacked Area Chart: Premium Risk Volatility</h4>
              <ResponsiveContainer width="100%" height={320}>
                <AreaChart data={areaData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="index" stroke="#94a3b8" />
                  <YAxis stroke="#94a3b8" />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="minPrice" stackId="1" stroke="#10b981" fill="#10b98166" />
                  <Area type="monotone" dataKey="maxPrice" stackId="1" stroke="#6366f1" fill="#6366f166" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {selectedVehicle && (
          <div className="modal-backdrop" onClick={() => setSelectedVehicle(null)}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-head">
                <h3>Vehicle Details</h3>
                <button onClick={() => setSelectedVehicle(null)}>
                  <X size={16} />
                </button>
              </div>
              <div className="modal-grid">
                <p><strong>Engine Size:</strong> {String(getField(selectedVehicle, 'Specs.EngineSize') || '-')}</p>
                <p><strong>No of Cyls:</strong> {String(getField(selectedVehicle, 'Specs.NoOfCyls') || '-')}</p>
                <p><strong>Horsepower:</strong> {String(getField(selectedVehicle, 'Specs.Hp') || '-')}</p>
                <p><strong>Transmission:</strong> {String(getField(selectedVehicle, 'Specs.Transmission') || '-')}</p>
                <p><strong>Doors:</strong> {String(getField(selectedVehicle, 'Specs.Doors') || '-')}</p>
                <p><strong>Seats:</strong> {String(getField(selectedVehicle, 'Specs.Seats') || '-')}</p>
                <p><strong>Final Drive:</strong> {String(getField(selectedVehicle, 'Specs.FinalDrive') || '-')}</p>
                <p><strong>Spec Category:</strong> {String(getField(selectedVehicle, 'Derived.SpecCategory') || '-')}</p>
                <p><strong>Min Price:</strong> AED {toNumber(getField(selectedVehicle, 'Specs.MinPrice')).toLocaleString()}</p>
                <p><strong>Avg Price:</strong> AED {toNumber(getField(selectedVehicle, 'Specs.AvgPrice')).toLocaleString()}</p>
                <p><strong>Max Price:</strong> AED {toNumber(getField(selectedVehicle, 'Specs.MaxPrice')).toLocaleString()}</p>
              </div>
            </div>
          </div>
        )}

        <div className="toast-wrap">
          {toasts.map((toast) => (
            <div key={toast.id} className="toast-item">{toast.message}</div>
          ))}
        </div>

        {loading && <div className="loading">Loading dataset...</div>}
      </main>
    </div>
  )
}

export default App