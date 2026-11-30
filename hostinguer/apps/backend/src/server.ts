import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AvaliacaoPratica, AvaliacaoQuiz, Notificacao } from './models/index.js'
import assessmentRoutes from './routes/assessments.js'
import authRoutes from './routes/auth.js'
import collaboratorRoutes from './routes/collaborators.js'
import materialRoutes from './routes/materials.js'
import historyRoutes from './routes/history.js'
import notificationRoutes from './routes/notifications.js'
import trainingRoutes from './routes/trainings.js'
import { env } from './config/env.js'

const app = express()

app.use(cors())
app.use(express.json({ limit: '20mb' }))

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'infinity-code-api' })
})

app.get('/api/dashboard', (_request, response) => {
  response.json({
    user: { name: 'João da Silva', role: 'Auxiliar de Cozinha' },
    metrics: { inProgress: 2, completed: 4, approvalRate: 86, nextEvaluation: '22 mai' },
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/assessments', assessmentRoutes)
app.use('/api/admin/collaborators', collaboratorRoutes)
app.use('/api/materials', materialRoutes)
app.use('/api/history', historyRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/trainings', trainingRoutes)

const frontendDistPath = fileURLToPath(new URL('../../frontend/dist', import.meta.url))
app.use(express.static(frontendDistPath))
app.get(/^\/(?!api(?:\/|$)).*/, (_request, response) => {
  response.sendFile(resolve(frontendDistPath, 'index.html'))
})

async function ensureAssessmentTables() {
  try {
    await AvaliacaoQuiz.sync()
    await AvaliacaoPratica.sync()
    await Notificacao.sync()
  } catch (error) {
    console.error('Não foi possível verificar as tabelas de avaliação.', error)
  }
}

void ensureAssessmentTables()

app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  console.error(error)
  response.status(500).json({ message: 'Erro interno do servidor.' })
})

app.listen(env.port, () => {
  console.log(`Infinity Code API running at http://localhost:${env.port}`)
})
