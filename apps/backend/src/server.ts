import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import { AvaliacaoPratica, AvaliacaoQuiz } from './models/index.js'
import assessmentRoutes from './routes/assessments.js'
import authRoutes from './routes/auth.js'
import collaboratorRoutes from './routes/collaborators.js'
import materialRoutes from './routes/materials.js'
import historyRoutes from './routes/history.js'
import kpisRoutes from './routes/kpis.js'
import notificationRoutes from './routes/notifications.js'
import trainingRoutes from './routes/trainings.js'
import { env } from './config/env.js'

const app = express()

const allowedOrigins = [
  'https://aimetric.com.br',
  'https://www.aimetric.com.br',
  'http://localhost:5173',
  'http://localhost:3333',
]

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || origin.endsWith('.aimetric.com.br')) {
      callback(null, true)
      return
    }
    callback(new Error('Origem não permitida pelo CORS.'))
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  optionsSuccessStatus: 204,
}))
app.use(express.json({ limit: '20mb' }))

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'infinity-code-api', uptimeSeconds: Math.round(process.uptime()) })
})

app.use('/api/auth', authRoutes)
app.use('/api/assessments', assessmentRoutes)
app.use('/api/admin/collaborators', collaboratorRoutes)
app.use('/api/materials', materialRoutes)
app.use('/api/history', historyRoutes)
app.use('/api/admin/kpis', kpisRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/trainings', trainingRoutes)

async function ensureAssessmentTables() {
  try {
    await AvaliacaoQuiz.sync()
    await AvaliacaoPratica.sync()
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
