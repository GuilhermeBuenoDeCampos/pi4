import { Router } from 'express'
import { Op, fn, col } from 'sequelize'
import { requireAuth, requireCompany, requireRole } from '../auth/middleware.js'
import { asyncHandler } from '../utils/async-handler.js'
import {
  Atribuicao, Avaliacao, AvaliacaoPratica, AvaliacaoQuiz, EmpresaUsuario,
  Material, Progresso, Trilha, TrilhaMaterial, Usuario,
} from '../models/index.js'

const router = Router()

router.get('/admin', requireAuth, requireCompany, requireRole(['ADMIN']), asyncHandler(async (request, response) => {
  const empresaId = BigInt(request.auth!.empresaId!)
  const now = new Date()
  const in30Days = new Date(now); in30Days.setUTCDate(in30Days.getUTCDate() + 30)
  const since30 = new Date(now); since30.setUTCDate(since30.getUTCDate() - 30)

  const [
    activeCollaborators, activeTrainings, publishedMaterials, pendingAssignments,
    quizAgg, practicalAgg, quizPass, practicalTotal, practicalPass,
    aiEvaluations30d, assignments, progressRows, materialCounts, passedQuizzes,
  ] = await Promise.all([
    EmpresaUsuario.count({ where: { empresaId, status: 'ATIVO' } }),
    Trilha.count({ where: { empresaId, ativa: true } }),
    Material.count({ where: { empresaId, ativo: true, tipo: { [Op.in]: ['POP', 'MIP', 'FICHA_TECNICA'] } } }),
    Atribuicao.count({ where: { empresaId, status: { [Op.in]: ['PENDENTE', 'EM_ANDAMENTO'] } } }),
    AvaliacaoQuiz.findOne({ where: { empresaId }, attributes: [[fn('COUNT', col('id')), 'total'], [fn('AVG', col('pontuacao')), 'avg']], raw: true }) as Promise<any>,
    AvaliacaoPratica.findOne({ where: { empresaId }, attributes: [[fn('AVG', col('pontuacao')), 'avg']], raw: true }) as Promise<any>,
    AvaliacaoQuiz.count({ where: { empresaId, aprovado: true } }),
    AvaliacaoPratica.count({ where: { empresaId } }),
    AvaliacaoPratica.count({ where: { empresaId, aprovado: true } }),
    Avaliacao.count({ where: { empresaId, criadoEm: { [Op.gte]: since30 } } }),
    Atribuicao.findAll({
      where: { empresaId, status: { [Op.in]: ['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA'] } },
      include: [
        { model: Trilha, as: 'trilha', required: true, where: { ativa: true }, attributes: ['id', 'validadeCertificadoDias'] },
        { model: EmpresaUsuario, as: 'vinculo', required: true, attributes: ['usuarioId'] },
      ],
      attributes: ['id', 'trilhaId'],
    }),
    Progresso.findAll({ where: { empresaId, status: 'CONCLUIDO' }, attributes: ['atribuicaoId', 'concluidoEm'] }),
    TrilhaMaterial.findAll({ where: { empresaId }, attributes: ['trilhaId', [fn('COUNT', col('id')), 'total']], group: ['trilhaId'], raw: true }) as Promise<any[]>,
    AvaliacaoQuiz.findAll({ where: { empresaId, aprovado: true }, attributes: ['usuarioId', 'trilhaId'], raw: true }) as Promise<any[]>,
  ])

  const quizTotal = Number(quizAgg?.total ?? 0)
  const quizAvg = Number(quizAgg?.avg ?? 0)
  const practicalAvg = Number(practicalAgg?.avg ?? 0)
  const materialCount = new Map(materialCounts.map((i: any) => [String(i.trilhaId), Number(i.total ?? 0)]))
  const completedByAssignment = new Map<string, Date[]>()
  for (const p of progressRows) {
    const k = String(p.atribuicaoId)
    const arr = completedByAssignment.get(k) ?? []
    if (p.concluidoEm) arr.push(new Date(p.concluidoEm))
    completedByAssignment.set(k, arr)
  }
  const passedQuizSet = new Set(passedQuizzes.map((q: any) => `${q.usuarioId}:${q.trilhaId ?? ''}`))

  let completedTrainings = 0
  let expiredCertificates = 0
  let expiringSoon = 0
  let completionSum = 0
  let completionDen = 0

  for (const a of assignments) {
    const trilha = a.get('trilha') as Trilha | null
    const vinculo = a.get('vinculo') as EmpresaUsuario | null
    const totalLessons = materialCount.get(String(a.trilhaId)) ?? 0
    const done = (completedByAssignment.get(String(a.id)) ?? []).length
    if (totalLessons > 0) {
      completionSum += Math.min(done / totalLessons, 1)
      completionDen += 1
    }
    if (!trilha || !vinculo || totalLessons === 0 || done < totalLessons) continue
    if (!passedQuizSet.has(`${vinculo.usuarioId}:${trilha.id}`)) continue
    completedTrainings += 1
    const completedAt = (completedByAssignment.get(String(a.id)) ?? []).sort((x, y) => +y - +x)[0]
    if (!completedAt) continue
    const expiresAt = new Date(completedAt)
    expiresAt.setUTCDate(expiresAt.getUTCDate() + (trilha.validadeCertificadoDias ?? 365))
    if (expiresAt < now) expiredCertificates += 1
    else if (expiresAt <= in30Days) expiringSoon += 1
  }

  response.json({
    kpis: [
      { key: 'active_collaborators', label: 'Colaboradores ativos', value: activeCollaborators, format: 'number' },
      { key: 'active_trainings', label: 'Treinamentos ativos', value: activeTrainings, format: 'number' },
      { key: 'completion_rate', label: 'Taxa média de conclusão', value: completionDen ? Math.round((completionSum / completionDen) * 100) : 0, format: 'percent' },
      { key: 'pending_assignments', label: 'Atribuições pendentes/em andamento', value: pendingAssignments, format: 'number' },
      { key: 'completed_trainings', label: 'Treinamentos concluídos', value: completedTrainings, format: 'number' },
      { key: 'quiz_avg', label: 'Média nas avaliações quiz', value: Math.round(quizAvg * 10) / 10, format: 'score' },
      { key: 'quiz_pass_rate', label: 'Aprovação nos quizzes', value: quizTotal ? Math.round((quizPass / quizTotal) * 100) : 0, format: 'percent' },
      { key: 'practical_avg', label: 'Média nas avaliações práticas', value: Math.round(practicalAvg * 10) / 10, format: 'score' },
      { key: 'expired_certs', label: 'Certificados vencidos/a vencer (30d)', value: expiredCertificates + expiringSoon, format: 'number', detail: `${expiredCertificates} vencidos, ${expiringSoon} a vencer` },
      { key: 'ai_evals_30d', label: 'Avaliações por IA (30 dias)', value: aiEvaluations30d, format: 'number' },
    ],
    materials: { published: publishedMaterials, practicalTotal, practicalPass },
  })
}))

export default router
