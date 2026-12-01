import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import { api, ApiError } from '../lib/api'

type Kpi = { id: string; label: string; value: number; unit: string; hint: string; tone: string; icon: string; progress: number }
type ChartBar = { label: string; value: number }
type ChartSlice = { label: string; value: number; color: string }

type KpiResponse = {
  updatedAt: string
  kpis: Kpi[]
  platform?: {
    totalCompanies: number
    activeCompanies: number
    averageCollaboratorsPerCompany: number
    mips: number
    knowledgeTests: number
  }
  charts: {
    activeUsers30d?: ChartBar[]
    companyStatus?: ChartSlice[]
    topCompaniesByCollaborators?: ChartBar[]
    mipsMonthly?: ChartBar[]
    knowledgeTestsMonthly?: ChartBar[]
  }
  metrics?: { activeUsers30d?: number }
  auditActions?: { date: string; user: string; action: string; ip: string }[]
}

type Collaborator = {
  id: string
  usuarioId: string
  nome: string
  email: string
  telefone: string | null
  fotoUrl: string | null
  cargo: string | null
  papel: 'ADMIN' | 'GESTOR' | 'INSTRUTOR' | 'COLABORADOR'
  status: 'ATIVO' | 'INATIVO' | 'CONVIDADO'
  dataEntrada: string | null
}

type HealthResponse = { status: string; service: string; uptimeSeconds?: number }

type IconName =
  | 'dashboard' | 'users' | 'reports' | 'settings' | 'audit'
  | 'search' | 'bell' | 'avatar' | 'back' | 'shield' | 'arrow-up'
  | 'arrow-down' | 'user-plus' | 'activity' | 'server' | 'key'
  | 'database' | 'copy' | 'check' | 'sparkles' | 'lock' | 'close' | 'building'

function AcIcon({ name, size = 18 }: { name: IconName; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
  switch (name) {
    case 'dashboard':
      return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1.4" /><rect x="14" y="3" width="7" height="7" rx="1.4" /><rect x="3" y="14" width="7" height="7" rx="1.4" /><rect x="14" y="14" width="7" height="7" rx="1.4" /></svg>
    case 'users':
      return <svg {...common}><path d="M16 20v-1.6a4.4 4.4 0 0 0-4.4-4.4H6.4A4.4 4.4 0 0 0 2 18.4V20" /><circle cx="9" cy="7" r="3.4" /><path d="M22 20v-1.6a4.4 4.4 0 0 0-3.3-4.3M16.5 4.2a3.4 3.4 0 0 1 0 6.6" /></svg>
    case 'reports':
      return <svg {...common}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
    case 'settings':
      return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.3 2.3-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.56V21h-3.25v-.09A1.7 1.7 0 0 0 10.25 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.3-2.3.06-.06A1.7 1.7 0 0 0 6.4 15a1.7 1.7 0 0 0-1.56-1.03H4.7v-3.25h.09A1.7 1.7 0 0 0 6.36 9.7a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.3-2.3.06.06A1.7 1.7 0 0 0 10.2 5.9a1.7 1.7 0 0 0 1.03-1.56V4.2h3.25v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.3 2.3-.06.06A1.7 1.7 0 0 0 19.4 9.7a1.7 1.7 0 0 0 1.56 1.03h.09v3.25h-.09A1.7 1.7 0 0 0 19.4 15Z" /></svg>
    case 'audit':
      return <svg {...common}><path d="M12 22s8-3.8 8-10V5l-8-3-8 3v7c0 6.2 8 10 8 10Z" /><path d="m8.5 12 2.2 2.2 4.8-5" /></svg>
    case 'search':
      return <svg {...common}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
    case 'bell':
      return <svg {...common}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
    case 'avatar':
      return <svg {...common}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
    case 'back':
      return <svg {...common}><path d="m15 18-6-6 6-6" /></svg>
    case 'shield':
      return <svg {...common}><path d="M12 22s8-3.8 8-10V5l-8-3-8 3v7c0 6.2 8 10 8 10Z" /></svg>
    case 'arrow-up':
      return <svg {...common}><path d="m6 15 6-6 6 6" /></svg>
    case 'arrow-down':
      return <svg {...common}><path d="m6 9 6 6 6-6" /></svg>
    case 'user-plus':
      return <svg {...common}><path d="M15 20v-1.6a4.4 4.4 0 0 0-4.4-4.4H6.4A4.4 4.4 0 0 0 2 18.4V20" /><circle cx="8.5" cy="7" r="3.4" /><path d="M19 8v6M16 11h6" /></svg>
    case 'activity':
      return <svg {...common}><path d="M3 12h4l2.5-7 5 14 2.5-7h4" /></svg>
    case 'server':
      return <svg {...common}><rect x="3" y="4" width="18" height="6" rx="2" /><rect x="3" y="14" width="18" height="6" rx="2" /><path d="M7 7h.01M7 17h.01" /></svg>
    case 'key':
      return <svg {...common}><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8M16 7l2 2M14 9l2 2" /></svg>
    case 'database':
      return <svg {...common}><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7" /></svg>
    case 'copy':
      return <svg {...common}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
    case 'check':
      return <svg {...common}><path d="m5 12 4.5 4.5L19 7" /></svg>
    case 'sparkles':
      return <svg {...common}><path d="m12 3 1.4 4.1L17.5 8.5l-4.1 1.4L12 14l-1.4-4.1L6.5 8.5l4.1-1.4L12 3ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" /></svg>
    case 'lock':
      return <svg {...common}><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
    case 'building':
      return <svg {...common}><path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20M8 7h4M8 11h4M8 15h4M8 19h4" /></svg>
    default:
      return <svg {...common}><path d="m6 9 6 6 6-6" /></svg>
  }
}

const numberFormat = new Intl.NumberFormat('pt-BR')

function formatUptime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—'
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (days > 0) return `${days}d ${hours}h`
  if (hours > 0) return `${hours}h ${minutes}min`
  return `${minutes}min`
}

function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

function dateFrom(value: string | null | undefined) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function initials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()
}

function percent(part: number, total: number) {
  return total > 0 ? Math.round((part / total) * 100) : 0
}

function generatePassword() {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnopqrstuvwxyz'
  const digits = '23456789'
  const symbols = '!@#$%&*'
  const all = upper + lower + digits + symbols
  const bytes = new Uint32Array(16)
  crypto.getRandomValues(bytes)
  const chars = Array.from(bytes, value => all[value % all.length])
  const forced = [upper[bytes[0] % upper.length], lower[bytes[1] % lower.length], digits[bytes[2] % digits.length], symbols[bytes[3] % symbols.length]]
  forced.forEach((char, index) => { chars[index] = char })
  for (let index = chars.length - 1; index > 0; index--) {
    const swap = bytes[index] % (index + 1)
    ;[chars[index], chars[swap]] = [chars[swap], chars[index]]
  }
  return chars.join('')
}

function LineChart({ points }: { points: ChartBar[] }) {
  const width = 920
  const height = 250
  const padX = 42
  const padY = 30
  const plotWidth = width - padX * 2
  const plotHeight = height - padY * 2
  const maxValue = Math.max(1, ...points.map(point => point.value))
  const max = Math.max(4, Math.ceil(maxValue / 4) * 4)
  const coords = points.map((point, index) => ({
    x: padX + (index * plotWidth) / Math.max(1, points.length - 1),
    y: height - padY - (point.value / max) * plotHeight,
  }))
  const line = coords.map(coord => `${coord.x.toFixed(1)},${coord.y.toFixed(1)}`).join(' ')
  const area = points.length
    ? `${padX},${height - padY} ${line} ${width - padX},${height - padY}`
    : ''
  const ticks = [0, 0.25, 0.5, 0.75, 1]

  return <div className="ac-line-chart">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Usuários ativos nos últimos 30 dias">
      <defs>
        <linearGradient id="ac-line-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#2563eb" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map(tick => {
        const y = height - padY - tick * plotHeight
        return <g key={tick}>
          <line x1={padX} x2={width - padX} y1={y} y2={y} stroke="#e8edf5" strokeWidth="1" />
          <text x={padX - 12} y={y + 4} textAnchor="end" fontSize="11" fill="#94a3b8">{Math.round(max * tick)}</text>
        </g>
      })}
      {area && <polygon points={area} fill="url(#ac-line-fill)" />}
      {points.length > 1 && <polyline points={line} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
      {coords.map((coord, index) => {
        const point = points[index]
        const showLabel = index % 5 === 0 || index === points.length - 1
        return <g key={`${point.label}-${index}`}>
          {index === points.length - 1 && <circle cx={coord.x} cy={coord.y} r="5" fill="#fff" stroke="#2563eb" strokeWidth="3" />}
          {showLabel && <text x={coord.x} y={height - 8} textAnchor="middle" fontSize="10.5" fill="#94a3b8">{point.label}</text>}
        </g>
      })}
    </svg>
    {points.every(point => point.value === 0) && <p className="ac-chart-empty">Nenhuma atividade registrada nos últimos 30 dias.</p>}
  </div>
}

function DonutChart({ slices, centerValue, centerLabel }: { slices: ChartSlice[]; centerValue: string; centerLabel: string }) {
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  let cursor = 0
  const gradient = total > 0
    ? `conic-gradient(${slices.map(slice => {
      const start = cursor
      cursor += (slice.value / total) * 100
      return `${slice.color} ${start}% ${cursor}%`
    }).join(', ')})`
    : 'conic-gradient(#e2e8f0 0 100%)'

  return <div className="ac-donut-layout">
    <div className="ac-donut" style={{ background: gradient }}>
      <div><strong>{centerValue}</strong><small>{centerLabel}</small></div>
    </div>
    <div className="ac-donut-legend">
      {slices.map(slice => <div className="ac-donut-row" key={slice.label}>
        <i style={{ background: slice.color }} />
        <span>{slice.label}</span>
        <strong>{numberFormat.format(slice.value)}</strong>
        <small>{percent(slice.value, total)}%</small>
      </div>)}
    </div>
  </div>
}

function RankingBars({ items, emptyText }: { items: ChartBar[]; emptyText: string }) {
  const max = Math.max(1, ...items.map(item => item.value))
  if (!items.length) return <div className="ac-chart-empty">{emptyText}</div>
  return <div className="ac-ranking-list">
    {items.map((item, index) => <div className="ac-ranking-row" key={`${item.label}-${index}`}>
      <div className="ac-ranking-label"><span>{item.label}</span><strong>{numberFormat.format(item.value)}</strong></div>
      <div className="ac-ranking-track"><span style={{ width: `${(item.value / max) * 100}%` }} /></div>
    </div>)}
  </div>
}

function MonthlyBars({ points, emptyText }: { points: ChartBar[]; emptyText: string }) {
  const max = Math.max(1, ...points.map(point => point.value))
  const total = points.reduce((sum, point) => sum + point.value, 0)
  if (!points.length || total === 0) return <div className="ac-chart-empty">{emptyText}</div>
  return <div className="ac-monthly-chart">
    {points.map(point => <div className="ac-monthly-col" key={point.label}>
      <span className="ac-monthly-value">{numberFormat.format(point.value)}</span>
      <div className="ac-monthly-track"><span style={{ height: `${Math.max(4, (point.value / max) * 100)}%` }} /></div>
      <small>{point.label}</small>
    </div>)}
  </div>
}

function Card({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`ac-card ${className}`.trim()}>{children}</section>
}

export function AdminConsolePage({ notify, onBack }: { notify: (message: string) => void; onBack: () => void }) {
  const { user, activeCompany } = useAuth()
  const [kpiData, setKpiData] = useState<KpiResponse | null>(null)
  const [collaborators, setCollaborators] = useState<Collaborator[]>([])
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [activeNav, setActiveNav] = useState('dashboard')
  const [search, setSearch] = useState('')
  const [form, setForm] = useState({ nome: '', email: '', senha: '', confirmarSenha: '', status: 'ATIVO', forceChange: true })
  const [formError, setFormError] = useState('')
  const [provisioned, setProvisioned] = useState(false)
  const [settings, setSettings] = useState({ emailAlerts: true, auditLog: true, sessionLimit: false })

  useEffect(() => {
    let alive = true

    async function load() {
      setLoading(true)
      setLoadError('')
      const results = await Promise.allSettled([
        api.get<KpiResponse>('/api/admin/kpis?scope=global'),
        api.get<Collaborator[]>('/api/admin/collaborators'),
        api.get<HealthResponse>('/api/health'),
      ])
      if (!alive) return
      const [kpiResult, collaboratorResult, healthResult] = results
      if (kpiResult.status === 'fulfilled') setKpiData(kpiResult.value)
      else setLoadError(kpiResult.reason instanceof ApiError ? kpiResult.reason.message : 'Não foi possível carregar os indicadores.')
      if (collaboratorResult.status === 'fulfilled') setCollaborators(collaboratorResult.value)
      if (healthResult.status === 'fulfilled') setHealth(healthResult.value)
      setLoading(false)
    }

    void load()
    return () => { alive = false }
  }, [refreshKey])

  const now = new Date()
  const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000)

  const totalUsers = collaborators.length
  const activeMembers = collaborators.filter(item => item.status === 'ATIVO').length
  const superAdmins = collaborators.filter(item => item.papel === 'ADMIN' && item.status === 'ATIVO').length
  const newUsers7 = collaborators.filter(item => {
    const date = dateFrom(item.dataEntrada)
    return date ? date >= sevenDaysAgo : false
  }).length
  const joinedCurrentMonth = collaborators.filter(item => {
    const date = dateFrom(item.dataEntrada)
    return date ? date >= currentMonthStart : false
  }).length
  const joinedPreviousMonth = collaborators.filter(item => {
    const date = dateFrom(item.dataEntrada)
    return date ? date >= previousMonthStart && date < currentMonthStart : false
  }).length
  const userVariation = joinedPreviousMonth > 0
    ? Math.round(((joinedCurrentMonth - joinedPreviousMonth) / joinedPreviousMonth) * 100)
    : joinedCurrentMonth > 0 ? 100 : 0
  const activationRate = percent(activeMembers, totalUsers)
  const activeUsers30d = kpiData?.metrics?.activeUsers30d ?? 0
  const uptimeSeconds = health?.uptimeSeconds ?? 0
  const isHealthy = health?.status === 'ok'
  const activeUsersSeries = kpiData?.charts.activeUsers30d ?? []
  const auditActions = kpiData?.auditActions ?? []
  const platform = kpiData?.platform
  const companyStatus = kpiData?.charts.companyStatus ?? []
  const topCompaniesByCollaborators = kpiData?.charts.topCompaniesByCollaborators ?? []
  const mipsMonthly = kpiData?.charts.mipsMonthly ?? []
  const knowledgeTestsMonthly = kpiData?.charts.knowledgeTestsMonthly ?? []
  const expiredCertificates = kpiData?.kpis.find(item => item.id === 'expired-certificates')?.value ?? 0
  const pendingInvites = kpiData?.kpis.find(item => item.id === 'invitations')?.value ?? 0
  const criticalAlerts = [
    expiredCertificates > 0 ? { tone: 'danger', title: 'Certificados vencidos', text: `${numberFormat.format(expiredCertificates)} certificados exigem renovação imediata.` } : null,
    !isHealthy && health ? { tone: 'warning', title: 'Saúde do sistema instável', text: 'A API não retornou status operacional na última verificação.' } : null,
    pendingInvites > 0 ? { tone: 'warning', title: 'Convites aguardando aceite', text: `${numberFormat.format(pendingInvites)} convites ainda não foram aceitos.` } : null,
  ].filter((alert): alert is { tone: string; title: string; text: string } => Boolean(alert))

  const filteredActions = auditActions.filter(action => {
    const term = search.trim().toLowerCase()
    if (!term) return true
    return `${action.user} ${action.action} ${action.ip}`.toLowerCase().includes(term)
  })

  const passwordStrength = [
    form.senha.length >= 12,
    /[A-Z]/.test(form.senha) && /[a-z]/.test(form.senha),
    /[0-9]/.test(form.senha) && /[^A-Za-z0-9]/.test(form.senha),
  ].filter(Boolean).length

  function goToSection(id: string) {
    setActiveNav(id)
    document.getElementById(`ac-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function submitSuperAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProvisioned(false)
    const nome = form.nome.trim()
    const email = form.email.trim().toLowerCase()
    if (nome.length < 3) {
      setFormError('Informe o nome completo do novo SuperAdmin.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('Informe um e-mail corporativo válido.')
      return
    }
    if (form.senha.length < 12) {
      setFormError('A senha temporária deve ter ao menos 12 caracteres.')
      return
    }
    if (form.senha !== form.confirmarSenha) {
      setFormError('A confirmação de senha não confere.')
      return
    }
    setFormError('')
    setProvisioned(true)
    notify('Dados do SuperAdmin validados com sucesso.')
  }

  function resetForm() {
    setForm({ nome: '', email: '', senha: '', confirmarSenha: '', status: 'ATIVO', forceChange: true })
    setFormError('')
    setProvisioned(false)
  }

  const userName = user?.nome ?? 'Administrador'
  const companyName = activeCompany?.nomeFantasia ?? 'Infinity Code'
  const navItems: { id: string; label: string; icon: IconName }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'users', label: 'Usuários', icon: 'users' },
    { id: 'reports', label: 'Relatórios', icon: 'reports' },
    { id: 'settings', label: 'Configurações', icon: 'settings' },
    { id: 'audit', label: 'Auditoria', icon: 'audit' },
  ]

  return <div className="ac-shell">
    <aside className="ac-sidebar">
      <div className="ac-brand">
        <span className="ac-brand-mark"><AcIcon name="sparkles" size={20} /></span>
        <div><strong>Infinity Code</strong><small>Admin Console</small></div>
      </div>
      <div className="ac-company">
        <span>{initials(companyName)}</span>
        <div><small>Empresa ativa</small><strong>{companyName}</strong></div>
      </div>
      <nav className="ac-nav" aria-label="Navegação administrativa">
        <small className="ac-nav-label">Workspace</small>
        {navItems.map(item => <button key={item.id} type="button" className={activeNav === item.id ? 'ac-nav-item active' : 'ac-nav-item'} onClick={() => goToSection(item.id)}>
          <AcIcon name={item.icon} />
          <span>{item.label}</span>
          {item.id === 'audit' && criticalAlerts.length > 0 && <b className="ac-nav-badge">{criticalAlerts.length}</b>}
        </button>)}
      </nav>
      <div className="ac-sidebar-footer">
        <div className="ac-user-card">
          <span className="ac-avatar">{initials(userName)}</span>
          <div><strong>{userName}</strong><small>{activeCompany?.papel ?? 'ADMIN'}</small></div>
        </div>
        <button type="button" className="ac-back-button" onClick={onBack}><AcIcon name="back" size={16} /> Voltar ao sistema</button>
      </div>
    </aside>

    <div className="ac-main">
      <header className="ac-header">
        <div className="ac-breadcrumb">
          <span>Administração</span>
          <i>/</i>
          <strong>{navItems.find(item => item.id === activeNav)?.label ?? 'Dashboard'}</strong>
        </div>
        <div className="ac-header-actions">
          <label className="ac-search">
            <AcIcon name="search" size={17} />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar usuários, ações..." aria-label="Busca global" />
            <kbd>⌘ K</kbd>
          </label>
          <button type="button" className="ac-icon-button" aria-label="Notificações" onClick={() => goToSection('audit')}>
            <AcIcon name="bell" size={19} />
            {criticalAlerts.length > 0 && <span className="ac-notification-dot">{criticalAlerts.length}</span>}
          </button>
          <div className="ac-header-user">
            <span className="ac-avatar">{initials(userName)}</span>
            <div><strong>{userName}</strong><small>{activeCompany?.papel ?? 'ADMIN'}</small></div>
          </div>
        </div>
      </header>

      <main className="ac-content">
        <section id="ac-dashboard" className="ac-section ac-dashboard-section">
          <div className="ac-page-heading">
            <div>
              <p className="ac-eyebrow">Visão geral da plataforma</p>
              <h1>Dashboard de administração</h1>
              <p>Acompanhe a saúde da base de usuários e execute ações críticas com segurança.</p>
            </div>
            <div className="ac-heading-actions">
              <span className={`ac-status-pill ${isHealthy ? 'success' : 'warning'}`}><i /> {isHealthy ? 'Sistema operacional' : 'Verificando sistema'}</span>
              <button type="button" className="ac-secondary-button" onClick={() => setRefreshKey(current => current + 1)}>Atualizar dados</button>
            </div>
          </div>

          {loadError && <div className="ac-alert danger"><AcIcon name="shield" /><div><strong>Falha ao carregar parte dos dados</strong><p>{loadError}</p></div></div>}

          <div className="ac-kpi-grid">
            <article className="ac-kpi-card blue">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="users" /></span><span className={`ac-trend ${userVariation >= 0 ? 'up' : 'down'}`}><AcIcon name={userVariation >= 0 ? 'arrow-up' : 'arrow-down'} size={13} />{userVariation >= 0 ? '+' : ''}{userVariation}%</span></div>
              <p>Total de Usuários</p>
              <strong>{loading ? '—' : numberFormat.format(totalUsers)}</strong>
              <small>vs mês anterior</small>
            </article>
            <article className="ac-kpi-card cyan">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="activity" /></span><span className="ac-kpi-tag">30 dias</span></div>
              <p>Usuários Ativos</p>
              <strong>{loading ? '—' : numberFormat.format(activeUsers30d)}</strong>
              <small>com atividade registrada</small>
            </article>
            <article className="ac-kpi-card violet">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="shield" /></span><span className="ac-kpi-tag">Privilégios totais</span></div>
              <p>SuperAdmins Ativos</p>
              <strong>{loading ? '—' : numberFormat.format(superAdmins)}</strong>
              <small>acesso administrativo global</small>
            </article>
            <article className="ac-kpi-card green">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="user-plus" /></span><span className="ac-kpi-tag">7 dias</span></div>
              <p>Novos Usuários</p>
              <strong>{loading ? '—' : numberFormat.format(newUsers7)}</strong>
              <small>cadastros recentes</small>
            </article>
            <article className="ac-kpi-card amber">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="reports" /></span><span className="ac-kpi-tag">{activeMembers}/{totalUsers}</span></div>
              <p>Taxa de Ativação</p>
              <strong>{loading ? '—' : `${activationRate}%`}</strong>
              <div className="ac-mini-progress"><span style={{ width: `${activationRate}%` }} /></div>
            </article>
            <article className="ac-kpi-card health">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="server" /></span><span className={`ac-health-dot ${isHealthy ? 'ok' : 'warn'}`} /></div>
              <p>Saúde do Sistema</p>
              <strong>{formatUptime(uptimeSeconds)}</strong>
              <small>{isHealthy ? 'Uptime • todos os serviços online' : 'Verificação pendente'}</small>
            </article>
          </div>

          <div className="ac-platform-heading">
            <div><p className="ac-eyebrow">Escala da plataforma</p><h2>Indicadores globais</h2></div>
            <span className="ac-platform-updated">Consolidado de todas as empresas</span>
          </div>

          <div className="ac-kpi-grid ac-kpi-grid-four">
            <article className="ac-kpi-card blue">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="building" /></span><span className="ac-kpi-tag">Global</span></div>
              <p>Empresas Ativas</p>
              <strong>{loading ? '—' : numberFormat.format(platform?.activeCompanies ?? 0)}</strong>
              <small>{loading ? 'carregando base' : `${numberFormat.format(platform?.totalCompanies ?? 0)} empresas cadastradas`}</small>
            </article>
            <article className="ac-kpi-card cyan">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="users" /></span><span className="ac-kpi-tag">Média</span></div>
              <p>Colaboradores por Empresa</p>
              <strong>{loading ? '—' : (platform?.averageCollaboratorsPerCompany ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</strong>
              <small>colaboradores ativos por empresa</small>
            </article>
            <article className="ac-kpi-card violet">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="database" /></span><span className="ac-kpi-tag">Documentos</span></div>
              <p>MIPs Gerados</p>
              <strong>{loading ? '—' : numberFormat.format(platform?.mips ?? 0)}</strong>
              <small>manuais internos de procedimento</small>
            </article>
            <article className="ac-kpi-card green">
              <div className="ac-kpi-top"><span className="ac-kpi-icon"><AcIcon name="reports" /></span><span className="ac-kpi-tag">Avaliações</span></div>
              <p>Testes de Conhecimento</p>
              <strong>{loading ? '—' : numberFormat.format(platform?.knowledgeTests ?? 0)}</strong>
              <small>quizzes de conhecimento realizados</small>
            </article>
          </div>

          <div className="ac-platform-chart-grid">
            <Card className="ac-platform-chart-card">
              <div className="ac-card-heading">
                <div><p className="ac-eyebrow">Base de clientes</p><h3>Empresas por status</h3></div>
                <span className="ac-card-metric"><strong>{numberFormat.format(platform?.totalCompanies ?? 0)}</strong><small>empresas</small></span>
              </div>
              {loading ? <div className="ac-skeleton ac-platform-skeleton" /> : <DonutChart slices={companyStatus} centerValue={numberFormat.format(platform?.activeCompanies ?? 0)} centerLabel="empresas ativas" />}
            </Card>

            <Card className="ac-platform-chart-card">
              <div className="ac-card-heading">
                <div><p className="ac-eyebrow">Distribuição</p><h3>Colaboradores por empresa</h3></div>
                <span className="ac-card-metric"><strong>Top 5</strong><small>empresas</small></span>
              </div>
              {loading ? <div className="ac-skeleton ac-platform-skeleton" /> : <RankingBars items={topCompaniesByCollaborators} emptyText="Nenhum colaborador ativo vinculado às empresas." />}
            </Card>

            <Card className="ac-platform-chart-card">
              <div className="ac-card-heading">
                <div><p className="ac-eyebrow">Produção</p><h3>MIPs gerados por mês</h3></div>
                <span className="ac-card-metric"><strong>{numberFormat.format(platform?.mips ?? 0)}</strong><small>total</small></span>
              </div>
              {loading ? <div className="ac-skeleton ac-platform-skeleton" /> : <MonthlyBars points={mipsMonthly} emptyText="Nenhum MIP gerado no período." />}
            </Card>

            <Card className="ac-platform-chart-card">
              <div className="ac-card-heading">
                <div><p className="ac-eyebrow">Aprendizado</p><h3>Testes de conhecimento por mês</h3></div>
                <span className="ac-card-metric"><strong>{numberFormat.format(platform?.knowledgeTests ?? 0)}</strong><small>total</small></span>
              </div>
              {loading ? <div className="ac-skeleton ac-platform-skeleton" /> : <MonthlyBars points={knowledgeTestsMonthly} emptyText="Nenhum teste de conhecimento realizado no período." />}
            </Card>
          </div>

          <div className="ac-dashboard-grid">
            <Card id="ac-reports" className="ac-chart-card">
              <div className="ac-card-heading">
                <div><p className="ac-eyebrow">Engajamento</p><h2>Usuários ativos nos últimos 30 dias</h2></div>
                <span className="ac-card-metric"><strong>{numberFormat.format(activeUsers30d)}</strong><small>usuários únicos</small></span>
              </div>
              {loading ? <div className="ac-skeleton ac-chart-skeleton" /> : <LineChart points={activeUsersSeries} />}
            </Card>

            <Card className="ac-alerts-card">
              <div className="ac-card-heading">
                <div><p className="ac-eyebrow">Monitoramento</p><h2>Alertas críticos</h2></div>
                <span className={`ac-count-badge ${criticalAlerts.length ? 'danger' : 'success'}`}>{criticalAlerts.length}</span>
              </div>
              {criticalAlerts.length > 0 ? <div className="ac-alert-list">
                {criticalAlerts.map(alert => <div className={`ac-alert-item ${alert.tone}`} key={alert.title}>
                  <span className="ac-alert-icon"><AcIcon name="shield" size={16} /></span>
                  <div><strong>{alert.title}</strong><p>{alert.text}</p></div>
                </div>)}
              </div> : <div className="ac-empty-state"><span><AcIcon name="check" size={22} /></span><strong>Nenhum alerta crítico</strong><p>Todos os indicadores operacionais estão dentro do esperado.</p></div>}
            </Card>
          </div>

          <Card id="ac-audit" className="ac-table-card">
            <div className="ac-card-heading">
              <div><p className="ac-eyebrow">Segurança</p><h2>Últimas ações administrativas</h2></div>
              <span className="ac-card-metric"><strong>{filteredActions.length}</strong><small>eventos recentes</small></span>
            </div>
            <div className="ac-table-wrap">
              <table className="ac-table">
                <thead><tr><th>Data</th><th>Usuário</th><th>Ação</th><th>IP</th></tr></thead>
                <tbody>
                  {filteredActions.length ? filteredActions.map((action, index) => <tr key={`${action.date}-${index}`}>
                    <td><span className="ac-mono">{formatDate(action.date)}</span></td>
                    <td><div className="ac-table-user"><span className="ac-mini-avatar">{initials(action.user)}</span>{action.user}</div></td>
                    <td>{action.action}</td>
                    <td><span className="ac-ip">{action.ip || '—'}</span></td>
                  </tr>) : <tr><td colSpan={4}><div className="ac-table-empty">Nenhuma ação administrativa encontrada.</div></td></tr>}
                </tbody>
              </table>
            </div>
          </Card>
        </section>

        <section id="ac-users" className="ac-section ac-provision-section">
          <div className="ac-section-heading">
            <div><p className="ac-eyebrow">Controle de acesso</p><h2>Criar novo SuperAdmin</h2><p>Conceda privilégios administrativos totais a um novo membro da equipe.</p></div>
            <span className="ac-secure-badge"><AcIcon name="lock" size={15} /> Ação sensível</span>
          </div>

          <div className="ac-provision-grid">
            <Card className="ac-form-card">
              <div className="ac-card-heading"><div><p className="ac-eyebrow">Novo acesso</p><h3>Dados do SuperAdmin</h3></div><span className="ac-step">01</span></div>
              <form onSubmit={submitSuperAdmin} className="ac-form">
                <div className="ac-field ac-field-full">
                  <label htmlFor="ac-nome">Nome completo</label>
                  <input id="ac-nome" value={form.nome} onChange={event => setForm({ ...form, nome: event.target.value })} placeholder="Ex.: Ana Carolina Souza" autoComplete="off" />
                </div>
                <div className="ac-field ac-field-full">
                  <label htmlFor="ac-email">E-mail corporativo</label>
                  <input id="ac-email" type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} placeholder="ana@empresa.com" autoComplete="off" />
                </div>
                <div className="ac-field">
                  <label htmlFor="ac-senha">Senha temporária</label>
                  <div className="ac-password-input">
                    <input id="ac-senha" value={form.senha} onChange={event => setForm({ ...form, senha: event.target.value })} placeholder="Mínimo de 12 caracteres" autoComplete="new-password" />
                    <button type="button" className="ac-generate" onClick={() => setForm({ ...form, senha: generatePassword(), confirmarSenha: '' })}><AcIcon name="key" size={15} /> Gerar</button>
                  </div>
                  <div className={`ac-password-strength strength-${passwordStrength}`}>
                    <span /><span /><span /><small>{passwordStrength === 0 ? 'Crie uma senha forte' : passwordStrength === 1 ? 'Senha fraca' : passwordStrength === 2 ? 'Senha média' : 'Senha forte'}</small>
                  </div>
                </div>
                <div className="ac-field">
                  <label htmlFor="ac-confirmar">Confirmar senha</label>
                  <input id="ac-confirmar" value={form.confirmarSenha} onChange={event => setForm({ ...form, confirmarSenha: event.target.value })} placeholder="Repita a senha" autoComplete="new-password" />
                </div>
                <div className="ac-field">
                  <label htmlFor="ac-status">Status</label>
                  <select id="ac-status" value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}>
                    <option value="ATIVO">Ativo</option>
                    <option value="PENDENTE">Pendente</option>
                  </select>
                </div>
                <label className="ac-checkbox ac-field-full">
                  <input type="checkbox" checked={form.forceChange} onChange={event => setForm({ ...form, forceChange: event.target.checked })} />
                  <span><b>Forçar troca de senha no primeiro login</b><small>O usuário precisará definir uma senha definitiva antes de acessar o console.</small></span>
                </label>
                {formError && <div className="ac-form-error ac-field-full"><AcIcon name="close" size={15} /> {formError}</div>}
                {provisioned && <div className="ac-form-success ac-field-full"><AcIcon name="check" size={17} /><div><strong>Dados validados com sucesso</strong><p>O novo SuperAdmin está pronto para ser criado.</p></div></div>}
                <div className="ac-form-actions ac-field-full">
                  <button type="submit" className="ac-primary-button"><AcIcon name="user-plus" size={16} /> Criar SuperAdmin</button>
                  <button type="button" className="ac-secondary-button" onClick={resetForm}>Cancelar</button>
                </div>
              </form>
            </Card>

            <div className="ac-security-warning">
              <span className="ac-warning-icon"><AcIcon name="shield" size={20} /></span>
              <div><strong>Aviso de segurança</strong><p>Esta ação cria um usuário com privilégios totais. Registre a ação no log de auditoria e compartilhe a senha temporária por um canal seguro.</p></div>
            </div>
          </div>
        </section>

        <section id="ac-settings" className="ac-section ac-settings-section">
          <div className="ac-section-heading">
            <div><p className="ac-eyebrow">Preferências</p><h2>Configurações do console</h2><p>Ajuste o comportamento operacional do ambiente administrativo.</p></div>
          </div>
          <Card className="ac-settings-card">
            <div className="ac-setting-row">
              <div className="ac-setting-icon blue"><AcIcon name="bell" size={18} /></div>
              <div><strong>Alertas por e-mail</strong><p>Receba notificações de eventos críticos de segurança e auditoria.</p></div>
              <button type="button" className={settings.emailAlerts ? 'ac-toggle on' : 'ac-toggle'} onClick={() => setSettings({ ...settings, emailAlerts: !settings.emailAlerts })} aria-pressed={settings.emailAlerts}><span /></button>
            </div>
            <div className="ac-setting-row">
              <div className="ac-setting-icon violet"><AcIcon name="audit" size={18} /></div>
              <div><strong>Log de auditoria detalhado</strong><p>Registre IP, navegador e alterações de permissão de forma completa.</p></div>
              <button type="button" className={settings.auditLog ? 'ac-toggle on' : 'ac-toggle'} onClick={() => setSettings({ ...settings, auditLog: !settings.auditLog })} aria-pressed={settings.auditLog}><span /></button>
            </div>
            <div className="ac-setting-row">
              <div className="ac-setting-icon green"><AcIcon name="lock" size={18} /></div>
              <div><strong>Limite de sessões simultâneas</strong><p>Restrinja o acesso administrativo a uma sessão ativa por usuário.</p></div>
              <button type="button" className={settings.sessionLimit ? 'ac-toggle on' : 'ac-toggle'} onClick={() => setSettings({ ...settings, sessionLimit: !settings.sessionLimit })} aria-pressed={settings.sessionLimit}><span /></button>
            </div>
          </Card>
        </section>

        <footer className="ac-footer">
          <span><AcIcon name="database" size={15} /> Dados atualizados em {formatDate(kpiData?.updatedAt ?? new Date().toISOString())}</span>
          <span>Infinity Code Admin • Ambiente seguro</span>
        </footer>
      </main>
    </div>
  </div>
}
