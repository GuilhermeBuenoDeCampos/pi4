import { Router } from 'express'
import { Notificacao } from '../models/index.js'
import { requireAuth, requireCompany } from '../auth/middleware.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()

router.get('/', requireAuth, requireCompany, asyncHandler(async (request, response) => {
  const notifications = await Notificacao.findAll({
    where: { empresaId: BigInt(request.auth!.empresaId!) },
    order: [['criadoEm', 'DESC'], ['id', 'DESC']],
    limit: 100,
  })
  response.json(notifications.map(item => ({
    id: String(item.id),
    title: item.titulo,
    message: item.mensagem,
    createdAt: item.criadoEm.toISOString(),
  })))
}))

export default router
