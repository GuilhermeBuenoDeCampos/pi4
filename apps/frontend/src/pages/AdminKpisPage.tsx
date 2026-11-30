import { useEffect, useState } from 'react'
import { api, ApiError } from '../lib/api'

type Kpi = {
  id: string
  label: string
  value: number
  unit: string
  hint: string
  tone: string
  icon: string
  progress: number
}

type ChartSlice = { label: string; value: number; color: string }
type ChartBar = { label: string; value: number }
type MonthPoint = { label: string; quizzes: number; praticas: number }

type KpiResponse = {
  updatedAt: string
  kpis: Kpi[]
  charts: {
    assignmentStatus: ChartSlice[]
    scoreDistribution: ChartBar[]
    monthlyEvaluations: MonthPoint[]
    topAreas: ChartBar[]
    certificateHealth: ChartSlice[]
  }
  engagement: { materialViews: number; notifications: number }
}

const numberFormat = new Intl.NumberFormat('pt-BR')

function formatValue(kpi: Kpi) {
  return kpi.unit === '%' ? `${kpi.value}%` : numberFormat.format(kpi.value)
}

function donutGradient(slices: ChartSlice[]) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  if (!total) return 'conic-gradient(#e7eceb 0 100%)'
  let cursor = 0
  return `conic-gradient(${slices.map(slice => {
    const start = cursor
    cursor += (slice.value / total) * 100
    return `${slice.color} ${start}% ${cursor}%`
  }).join(', ')})`
}

function percent(part: number, total: number) {
  return total > 0 ? Math.round((part / total) * 100) : 0
}

function KpiCard({ kpi }: { kpi: Kpi }) {
  return <article className={`kpi-card kpi-${kpi.tone}`}>
    <div className="kpi-card-top">
      <span className="kpi-icon">{kpi.icon}</span>
      <span className="kpi-label">{kpi.label}</span>
    </div>
    <strong className="kpi-value">{formatValue(kpi)}</strong>
    <p className="kpi-hint">{kpi.hint}</p>
    <div className="progress-bar kpi-progress"><span style={{ width: `${Math.max(0, Math.min(100, kpi.progress))}%` }} /></div>
  </article>
}

function ChartHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="kpi-chart-head">
    <p className="eyebrow">{eyebrow}</p>
    <h3>{title}</h3>
    <p>{description}</p>
  </div>
}

function SliceLegend({ slices }: { slices: ChartSlice[] }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  return <div className="kpi-legend">
    {slices.map(slice => <div className="kpi-legend-row" key={slice.label}>
      <span className="kpi-legend-dot" style={{ background: slice.color }} />
      <span>{slice.label}</span>
      <strong>{numberFormat.format(slice.value)}</strong>
      <small>{percent(slice.value, total)}%</small>
    </div>)}
  </div>
}

function BarList({ items }: { items: ChartBar[] }) {
  const max = Math.max(1, ...items.map(item => item.value))
  if (!items.length) return <p className="kpi-empty">Sem dados para este período.</p>
  return <div className="kpi-bar-list">
    {items.map(item => <div className="kpi-bar-row" key={item.label}>
      <div className="kpi-bar-label"><span>{item.label}</span><strong>{numberFormat.format(item.value)}</strong></div>
      <div className="kpi-bar-track"><span style={{ width: `${(item.value / max) * 100}%` }} /></div>
    </div>)}
  </div>
}

function TrendChart({ points }: { points: MonthPoint[] }) {
  const width = 640
  const height = 220
  const padX = 36
  const padY = 22
  const max = Math.max(1, ...points.flatMap(point => [point.quizzes, point.praticas]))
  const plotWidth = width - padX * 2
  const plotHeight = height - padY * 2
  const coords = (index: number, value: number) => ({
    x: padX + index * (plotWidth / Math.max(1, points.length - 1)),
    y: height - padY - (value / max) * plotHeight,
  })
  const line = (key: 'quizzes' | 'praticas') => points
    .map((point, index) => {
      const coord = coords(index, point[key])
      return `${coord.x},${coord.y}`
    })
    .join(' ')

  return <div className="kpi-trend">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Evolução mensal de avaliações">
      {[0, 0.25, 0.5, 0.75, 1].map(tick => {
        const y = height - padY - tick * plotHeight
        return <line key={tick} x1={padX} x2={width - padX} y1={y} y2={y} stroke="#e9eeee" strokeWidth="1" />
      })}
      <polyline points={line('quizzes')} fill="none" stroke="#1a7f78" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={line('praticas')} fill="none" stroke="#3d8cc4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((point, index) => {
        const quiz = coords(index, point.quizzes)
        const practical = coords(index, point.praticas)
        return <g key={point.label}>
          <circle cx={quiz.x} cy={quiz.y} r="4" fill="#1a7f78" />
          <circle cx={practical.x} cy={practical.y} r="4" fill="#3d8cc4" />
          <text x={quiz.x} y={height - 4} textAnchor="middle" fontSize="11" fill="#73787b">{point.label}</text>
        </g>
      })}
    </svg>
    <div className="kpi-chart-legend">
      <span><i style={{ background: '#1a7f78' }} /> Quizzes</span>
      <span><i style={{ background: '#3d8cc4' }} /> Avaliações práticas</span>
    </div>
  </div>
}

export function AdminKpisPage({ notify }: { notify: (message: string) => void }) {
  const [data, setData] = useState<KpiResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      setData(await api.get<KpiResponse>('/api/admin/kpis'))
    } catch (loadError) {
      const message = loadError instanceof ApiError ? loadError.message : 'Não foi possível carregar os indicadores.'
      setError(message)
      notify(message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  if (loading) return <div className="kpi-page"><div className="panel kpi-state">Carregando indicadores...</div></div>

  if (error || !data) return <div className="kpi-page">
    <div className="panel kpi-state kpi-state-error">
      <strong>Não foi possível exibir os KPIs</strong>
      <p>{error}</p>
      <button type="button" className="secondary" onClick={() => void load()}>Tentar novamente</button>
    </div>
  </div>

  const assignmentTotal = data.charts.assignmentStatus.reduce((sum, slice) => sum + slice.value, 0)
  const certificateTotal = data.charts.certificateHealth.reduce((sum, slice) => sum + slice.value, 0)
  const updatedAt = new Date(data.updatedAt).toLocaleString('pt-BR', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })

  return <div className="kpi-page">
    <div className="kpi-hero">
      <div>
        <p className="eyebrow">Inteligência de treinamento</p>
        <h2>Indicadores de desempenho</h2>
        <p>Visão consolidada de pessoas, trilhas, avaliações e conformidade da empresa.</p>
      </div>
      <div className="kpi-hero-actions">
        <span className="kpi-updated">Atualizado em {updatedAt}</span>
        <button type="button" className="secondary" onClick={() => void load()}>Atualizar</button>
      </div>
    </div>

    <div className="kpi-summary-strip">
      <span><i>◷</i> Visualizações de materiais <strong>{numberFormat.format(data.engagement.materialViews)}</strong></span>
      <span><i>✉</i> Notificações emitidas <strong>{numberFormat.format(data.engagement.notifications)}</strong></span>
      <span><i>◫</i> Indicadores monitorados <strong>{data.kpis.length}</strong></span>
    </div>

    <section className="kpi-grid" aria-label="15 indicadores principais">
      {data.kpis.map(kpi => <KpiCard kpi={kpi} key={kpi.id} />)}
    </section>

    <section className="kpi-chart-grid">
      <article className="panel kpi-chart-card">
        <ChartHeader eyebrow="Trilhas" title="Status das atribuições" description="Distribuição das trilhas atribuídas à equipe." />
        <div className="kpi-donut-layout">
          <div className="kpi-donut" style={{ background: donutGradient(data.charts.assignmentStatus) }}>
            <div><strong>{numberFormat.format(assignmentTotal)}</strong><small>atribuições</small></div>
          </div>
          <SliceLegend slices={data.charts.assignmentStatus} />
        </div>
      </article>

      <article className="panel kpi-chart-card">
        <ChartHeader eyebrow="Avaliações" title="Distribuição das notas" description="Faixas de pontuação dos quizzes realizados." />
        <BarList items={data.charts.scoreDistribution} />
      </article>
    </section>

    <section className="kpi-chart-grid kpi-chart-grid-three">
      <article className="panel kpi-chart-card kpi-chart-wide">
        <ChartHeader eyebrow="Evolução" title="Avaliações nos últimos 6 meses" description="Volume mensal de quizzes e avaliações práticas." />
        <TrendChart points={data.charts.monthlyEvaluations} />
      </article>

      <article className="panel kpi-chart-card">
        <ChartHeader eyebrow="Alcance" title="Áreas com mais treinamentos" description="Atribuições agrupadas por área das trilhas." />
        <BarList items={data.charts.topAreas} />
      </article>

      <article className="panel kpi-chart-card">
        <ChartHeader eyebrow="Conformidade" title="Saúde dos certificados" description="Situação dos certificados calculada a partir das trilhas." />
        <div className="kpi-donut-layout">
          <div className="kpi-donut kpi-donut-small" style={{ background: donutGradient(data.charts.certificateHealth) }}>
            <div><strong>{numberFormat.format(certificateTotal)}</strong><small>certificados</small></div>
          </div>
          <SliceLegend slices={data.charts.certificateHealth} />
        </div>
      </article>
    </section>
  </div>
}
