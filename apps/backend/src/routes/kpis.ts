import { Router } from 'express'
import { Op } from 'sequelize'
import {
  Atribuicao, AvaliacaoPratica, AvaliacaoQuiz, Empresa, EmpresaUsuario,
  HistoricoVisualizacao, Material, Notificacao, Progresso, Trilha, Usuario,
} from '../models/index.js'
import { requireAuth } from '../auth/middleware.js'
import { asyncHandler } from '../utils/async-handler.js'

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

const router = Router()
const monthNames = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function ratio(part: number, total: number) {
  return total > 0 ? Math.round((part / total) * 100) : 0
}

function capped(value: number, target: number) {
  return Math.min(100, Math.round((value / Math.max(1, target)) * 100))
}

function average(values: number[]) {
  return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function dayKey(date: Date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
}

function dayLabel(date: Date) {
  return `${String(date.getUTCDate()).padStart(2, '0')}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

function monthLabel(key: string) {
  const [year, month] = key.split('-')
  return `${monthNames[Number(month) - 1]}/${year.slice(2)}`
}

function practicalItems(value: unknown): { status?: string }[] {
  return Array.isArray(value) ? value as { status?: string }[] : []
}

async function certificateNumbers(empresaId: bigint | undefined, expiresSoon: Date) {
  const assignments = await Atribuicao.findAll({
    where: { ...(empresaId ? { empresaId } : {}), status: { [Op.in]: ['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA'] } },
    include: [
      {
        model: EmpresaUsuario,
        as: 'vinculo',
        required: true,
        where: { status: 'ATIVO' },
        include: [{ model: Usuario, as: 'usuario', required: true, attributes: ['id', 'nome'] }],
      },
      {
        model: Trilha,
        as: 'trilha',
        required: true,
        where: { ativa: true },
        include: [{ model: Material, as: 'materiais', required: false, where: { ...(empresaId ? { empresaId } : {}), tipo: 'VIDEO', ativo: true }, through: { attributes: [] } }],
      },
    ],
  })

  if (!assignments.length) return { valid: 0, expiring: 0, expired: 0 }

  const assignmentIds = assignments.map(assignment => assignment.id)
  const progressRows = await Progresso.findAll({
    where: { ...(empresaId ? { empresaId } : {}), atribuicaoId: { [Op.in]: assignmentIds }, status: 'CONCLUIDO' },
    attributes: ['atribuicaoId', 'concluidoEm'],
    raw: true,
  }) as unknown as { atribuicaoId: bigint | string | number; concluidoEm: Date | null }[]
  const approvedKeys = new Set(
    (await AvaliacaoQuiz.findAll({
      where: { ...(empresaId ? { empresaId } : {}), pontuacao: { [Op.gte]: 90 } },
      attributes: ['usuarioId', 'trilhaId'],
      raw: true,
    }) as unknown as { usuarioId: bigint | string | number; trilhaId: string | null }[])
      .map(item => `${item.usuarioId}:${item.trilhaId ?? ''}`),
  )

  const completedByAssignment = new Map<string, Date[]>()
  for (const row of progressRows) {
    const key = String(row.atribuicaoId)
    const date = row.concluidoEm ? new Date(row.concluidoEm) : null
    completedByAssignment.set(key, [...(completedByAssignment.get(key) ?? []), ...(date ? [date] : [])])
  }

  let valid = 0
  let expiring = 0
  let expired = 0

  for (const assignment of assignments) {
    const training = assignment.get('trilha') as Trilha | null
    const membership = assignment.get('vinculo') as EmpresaUsuario | null
    const user = membership?.get('usuario') as Usuario | null
    const materials = (training?.get('materiais') as Material[] | undefined) ?? []
    const completed = completedByAssignment.get(String(assignment.id)) ?? []
    if (!training || !user || !materials.length || completed.length < materials.length
      || !approvedKeys.has(`${user.id}:${training.id}`)) continue

    const lastCompletion = completed.reduce<Date | null>((latest, date) => {
      return !latest || date > latest ? date : latest
    }, null)
    if (!lastCompletion) continue

    const expiresAt = new Date(lastCompletion)
    expiresAt.setUTCDate(expiresAt.getUTCDate() + (training.validadeCertificadoDias ?? 365))
    if (expiresAt.getTime() < Date.now()) expired++
    else {
      valid++
      if (expiresAt <= expiresSoon) expiring++
    }
  }

  return { valid, expiring, expired }
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (request, response) => {
    const isSuperadmin = !!request.auth?.superadmin
    if (!isSuperadmin) {
      if (!request.auth?.empresaId) {
        response.status(400).json({ message: 'Selecione uma empresa para continuar.' })
        return
      }
      if (!request.auth?.papel || !['ADMIN', 'GESTOR'].includes(request.auth.papel)) {
        response.status(403).json({ message: 'Você não tem permissão para esta ação.' })
        return
      }
    }
    const empresaIdParam = String(request.query?.empresaId ?? '').trim()
    const empresaId = isSuperadmin
      ? (/^\d+$/.test(empresaIdParam) ? BigInt(empresaIdParam) : undefined)
      : BigInt(request.auth!.empresaId!)
    const scope = empresaId ? { empresaId } : {}
    const now = new Date()
    const expiresSoon = new Date(now)
    expiresSoon.setUTCDate(expiresSoon.getUTCDate() + 30)

    const [
      activeMembers, invitedMembers, activeTrainings,
      pendingAssignments, runningAssignments, doneAssignments,
      notifications, materialViews,
    ] = await Promise.all([
      EmpresaUsuario.count({ where: { ...scope, status: 'ATIVO' } }),
      EmpresaUsuario.count({ where: { ...scope, status: 'CONVIDADO' } }),
      Trilha.count({ where: { ...scope, ativa: true } }),
      Atribuicao.count({ where: { ...scope, status: 'PENDENTE' } }),
      Atribuicao.count({ where: { ...scope, status: 'EM_ANDAMENTO' } }),
      Atribuicao.count({ where: { ...scope, status: 'CONCLUIDA' } }),
      Notificacao.count({ where: scope }),
      HistoricoVisualizacao.count({ where: scope }),
    ])

    const progressRows = await Progresso.findAll({
      where: scope,
      attributes: ['percentual'],
      raw: true,
    }) as unknown as { percentual: number }[]
    const quizzes = await AvaliacaoQuiz.findAll({
      where: scope,
      attributes: ['pontuacao', 'aprovado', 'criadoEm'],
      raw: true,
    }) as unknown as { pontuacao: number; aprovado: boolean; criadoEm: Date }[]
    const practicals = await AvaliacaoPratica.findAll({
      where: scope,
      attributes: ['pontuacao', 'aprovado', 'itens', 'criadoEm'],
      raw: true,
    }) as unknown as { pontuacao: number; aprovado: boolean; itens: unknown; criadoEm: Date }[]

    const quizAverage = average(quizzes.map(item => Number(item.pontuacao) || 0))
    const quizApproval = ratio(quizzes.filter(item => item.aprovado).length, quizzes.length)
    const practicalAverage = average(practicals.map(item => Number(item.pontuacao) || 0))
    const applicableItems = practicals.flatMap(item => practicalItems(item.itens)
      .filter(part => part.status === 'CONFORME' || part.status === 'NAO_CONFORME'))
    const conformity = ratio(applicableItems.filter(item => item.status === 'CONFORME').length, applicableItems.length)
    const certificates = await certificateNumbers(empresaId, expiresSoon)

    const [companyRows, activeMembershipRows, mipRows, knowledgeTestRows] = await Promise.all([
      Empresa.findAll({ attributes: ['id', 'nomeFantasia', 'ativa'], raw: true }) as unknown as { id: bigint | string | number; nomeFantasia: string; ativa: boolean }[],
      EmpresaUsuario.findAll({ where: { status: 'ATIVO' }, attributes: ['empresaId'], raw: true }) as unknown as { empresaId: bigint | string | number }[],
      Material.findAll({ where: { tipo: 'MIP' }, attributes: ['criadoEm'], raw: true }) as unknown as { criadoEm: Date }[],
      AvaliacaoQuiz.findAll({ attributes: ['criadoEm'], raw: true }) as unknown as { criadoEm: Date }[],
    ])
    const totalCompanies = companyRows.length
    const activeCompanies = companyRows.filter(company => company.ativa).length
    const averageCollaboratorsPerCompany = activeCompanies > 0
      ? Math.round((activeMembershipRows.length / activeCompanies) * 10) / 10
      : 0
    const membersByCompany = new Map<string, number>()
    for (const membership of activeMembershipRows) {
      const key = String(membership.empresaId)
      membersByCompany.set(key, (membersByCompany.get(key) ?? 0) + 1)
    }
    const topCompaniesByCollaborators: ChartBar[] = companyRows
      .map(company => ({ label: company.nomeFantasia, value: membersByCompany.get(String(company.id)) ?? 0 }))
      .filter(company => company.value > 0)
      .sort((left, right) => right.value - left.value)
      .slice(0, 5)
    const companyStatus: ChartSlice[] = [
      { label: 'Ativas', value: activeCompanies, color: '#10b981' },
      { label: 'Inativas', value: totalCompanies - activeCompanies, color: '#cbd5e1' },
    ]

    const activityStart = new Date(now)
    activityStart.setUTCHours(0, 0, 0, 0)
    activityStart.setUTCDate(activityStart.getUTCDate() - 29)

    const [recentViews, recentQuizzes, recentPracticals, recentMembers, recentNotifications] = await Promise.all([
      HistoricoVisualizacao.findAll({ where: { ...scope, visualizadoEm: { [Op.gte]: activityStart } }, attributes: ['usuarioId', 'visualizadoEm'], raw: true }) as unknown as { usuarioId: bigint | string | number; visualizadoEm: Date }[],
      AvaliacaoQuiz.findAll({ where: { ...scope, criadoEm: { [Op.gte]: activityStart } }, attributes: ['usuarioId', 'criadoEm'], raw: true }) as unknown as { usuarioId: bigint | string | number; criadoEm: Date }[],
      AvaliacaoPratica.findAll({ where: { ...scope, criadoEm: { [Op.gte]: activityStart } }, attributes: ['usuarioId', 'criadoEm'], raw: true }) as unknown as { usuarioId: bigint | string | number; criadoEm: Date }[],
      EmpresaUsuario.findAll({ where: scope, include: [{ model: Usuario, as: 'usuario', attributes: ['nome'] }], order: [['dataEntrada', 'DESC']], limit: 8 }),
      Notificacao.findAll({ where: scope, order: [['criadoEm', 'DESC']], limit: 8 }),
    ])

    const activityByDay = new Map<string, Set<string>>()
    const activeUserIds = new Set<string>()
    const registerActivity = (usuarioId: bigint | string | number, date: Date) => {
      const key = dayKey(date)
      activityByDay.set(key, (activityByDay.get(key) ?? new Set<string>()).add(String(usuarioId)))
      activeUserIds.add(String(usuarioId))
    }
    recentViews.forEach(item => registerActivity(item.usuarioId, new Date(item.visualizadoEm)))
    recentQuizzes.forEach(item => registerActivity(item.usuarioId, new Date(item.criadoEm)))
    recentPracticals.forEach(item => registerActivity(item.usuarioId, new Date(item.criadoEm)))

    const activeUsers30d: ChartBar[] = []
    for (let offset = 0; offset < 30; offset++) {
      const date = new Date(activityStart)
      date.setUTCDate(activityStart.getUTCDate() + offset)
      activeUsers30d.push({ label: dayLabel(date), value: activityByDay.get(dayKey(date))?.size ?? 0 })
    }

    const auditActions = [
      ...recentMembers.map(member => {
        const usuario = member.get('usuario') as Usuario | null
        return { date: member.dataEntrada ?? member.criadoEm, user: usuario?.nome ?? 'Sistema', action: 'Vínculo administrativo atualizado', ip: '—' }
      }),
      ...recentNotifications.map(notification => ({
        date: notification.criadoEm,
        user: 'Sistema',
        action: notification.titulo,
        ip: '—',
      })),
    ]
      .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime())
      .slice(0, 8)

    const kpis: Kpi[] = [
      { id: 'active-members', label: 'Colaboradores ativos', value: activeMembers, unit: '', hint: 'Vínculos ativos na empresa', tone: 'teal', icon: '☷', progress: capped(activeMembers, 30) },
      { id: 'invitations', label: 'Convites pendentes', value: invitedMembers, unit: '', hint: 'Aguardando aceite do colaborador', tone: 'amber', icon: '✉', progress: capped(invitedMembers, 10) },
      { id: 'active-trainings', label: 'Treinamentos ativos', value: activeTrainings, unit: '', hint: 'Trilhas disponíveis na plataforma', tone: 'blue', icon: '◇', progress: capped(activeTrainings, 12) },
      { id: 'pending-assignments', label: 'Atribuições pendentes', value: pendingAssignments, unit: '', hint: 'Aguardando início do colaborador', tone: 'amber', icon: '◷', progress: capped(pendingAssignments, 30) },
      { id: 'running-assignments', label: 'Atribuições em andamento', value: runningAssignments, unit: '', hint: 'Treinamentos sendo executados', tone: 'blue', icon: '↗', progress: capped(runningAssignments, 30) },
      { id: 'done-assignments', label: 'Atribuições concluídas', value: doneAssignments, unit: '', hint: 'Trilhas finalizadas pela equipe', tone: 'teal', icon: '✓', progress: capped(doneAssignments, 40) },
      { id: 'average-progress', label: 'Progresso médio geral', value: average(progressRows.map(item => Number(item.percentual) || 0)), unit: '%', hint: 'Média dos itens de progresso', tone: 'teal', icon: '▥', progress: average(progressRows.map(item => Number(item.percentual) || 0)) },
      { id: 'quizzes', label: 'Quizzes realizados', value: quizzes.length, unit: '', hint: 'Avaliações de conhecimento enviadas', tone: 'violet', icon: '☆', progress: capped(quizzes.length, 60) },
      { id: 'quiz-average', label: 'Nota média dos quizzes', value: quizAverage, unit: '%', hint: 'Desempenho consolidado da equipe', tone: 'violet', icon: '∑', progress: quizAverage },
      { id: 'quiz-approval', label: 'Aprovação em quizzes', value: quizApproval, unit: '%', hint: 'Quizzes aprovados sobre o total', tone: 'teal', icon: '★', progress: quizApproval },
      { id: 'practicals', label: 'Avaliações práticas', value: practicals.length, unit: '', hint: 'Verificações práticas registradas', tone: 'blue', icon: '⚙', progress: capped(practicals.length, 40) },
      { id: 'practical-average', label: 'Nota média prática', value: practicalAverage, unit: '%', hint: 'Média das avaliações práticas', tone: 'blue', icon: '◎', progress: practicalAverage },
      { id: 'conformity', label: 'Conformidade prática', value: conformity, unit: '%', hint: 'Itens avaliados como conformes', tone: 'teal', icon: '✓', progress: conformity },
      { id: 'valid-certificates', label: 'Certificados válidos', value: certificates.valid, unit: '', hint: `${certificates.expiring} vencem em até 30 dias`, tone: 'teal', icon: '♧', progress: capped(certificates.valid, 30) },
      { id: 'expired-certificates', label: 'Certificados vencidos', value: certificates.expired, unit: '', hint: 'Exigem renovação imediata', tone: 'red', icon: '!', progress: capped(certificates.expired, 10) },
    ]

    const assignmentStatus: ChartSlice[] = [
      { label: 'Pendentes', value: pendingAssignments, color: '#d6a033' },
      { label: 'Em andamento', value: runningAssignments, color: '#3d8cc4' },
      { label: 'Concluídas', value: doneAssignments, color: '#1a7f78' },
      { label: 'Canceladas', value: await Atribuicao.count({ where: { ...scope, status: 'CANCELADA' } }), color: '#b9c2c1' },
    ]

    const scoreDistribution: ChartBar[] = [
      { label: '0 a 59', value: quizzes.filter(item => item.pontuacao < 60).length },
      { label: '60 a 79', value: quizzes.filter(item => item.pontuacao >= 60 && item.pontuacao < 80).length },
      { label: '80 a 89', value: quizzes.filter(item => item.pontuacao >= 80 && item.pontuacao < 90).length },
      { label: '90 a 100', value: quizzes.filter(item => item.pontuacao >= 90).length },
    ]

    const monthKeys: string[] = []
    for (let offset = 5; offset >= 0; offset--) {
      const date = new Date(now.getFullYear(), now.getMonth() - offset, 1)
      monthKeys.push(monthKey(date))
    }
    const monthlyEvaluations: MonthPoint[] = monthKeys.map(key => ({
      label: monthLabel(key),
      quizzes: quizzes.filter(item => monthKey(new Date(item.criadoEm)) === key).length,
      praticas: practicals.filter(item => monthKey(new Date(item.criadoEm)) === key).length,
    }))
    const mipsMonthly: ChartBar[] = monthKeys.map(key => ({
      label: monthLabel(key),
      value: mipRows.filter(row => monthKey(new Date(row.criadoEm)) === key).length,
    }))
    const knowledgeTestsMonthly: ChartBar[] = monthKeys.map(key => ({
      label: monthLabel(key),
      value: knowledgeTestRows.filter(row => monthKey(new Date(row.criadoEm)) === key).length,
    }))

    const [assignmentRows, trilhaRows] = await Promise.all([
      Atribuicao.findAll({ where: scope, attributes: ['trilhaId'], raw: true }) as unknown as { trilhaId: bigint | string | number }[],
      Trilha.findAll({ where: scope, attributes: ['id', 'titulo', 'area'], raw: true }) as unknown as { id: bigint | string | number; titulo: string; area: string | null }[],
    ])
    const assignmentsByTrilha = new Map<string, number>()
    for (const row of assignmentRows) {
      const key = String(row.trilhaId)
      assignmentsByTrilha.set(key, (assignmentsByTrilha.get(key) ?? 0) + 1)
    }
    const topAreas: ChartBar[] = trilhaRows
      .map(row => ({ label: row.area?.trim() || row.titulo, value: assignmentsByTrilha.get(String(row.id)) ?? 0 }))
      .filter(row => row.value > 0)
      .sort((left, right) => right.value - left.value)
      .slice(0, 5)

    const certificateHealth: ChartSlice[] = [
      { label: 'Válidos', value: certificates.valid, color: '#1a7f78' },
      { label: 'A vencer', value: certificates.expiring, color: '#d6a033' },
      { label: 'Vencidos', value: certificates.expired, color: '#c85a52' },
    ]

    const baseCharts = {
      assignmentStatus,
      scoreDistribution,
      monthlyEvaluations,
      topAreas,
      certificateHealth,
      activeUsers30d,
    }
    const platformCharts = {
      ...baseCharts,
      companyStatus,
      topCompaniesByCollaborators,
      mipsMonthly,
      knowledgeTestsMonthly,
    }

    response.json({
      updatedAt: now.toISOString(),
      kpis,
      platform: {
        totalCompanies,
        activeCompanies,
        averageCollaboratorsPerCompany,
        mips: mipRows.length,
        knowledgeTests: knowledgeTestRows.length,
      },
      charts: platformCharts,
      metrics: { activeUsers30d: activeUserIds.size },
      auditActions,
      engagement: { materialViews, notifications },
    })
  }),
)

export default router
