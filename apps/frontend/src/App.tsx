import { useEffect, useRef, useState } from 'react'
import { GoogleGenAI, Modality, type Session } from '@google/genai'
import { createPortal } from 'react-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { navigate, Redirect, usePathname } from './router'
import { LoginPage } from './pages/LoginPage'
import { SelectCompanyPage } from './pages/SelectCompanyPage'
import { ForgotPasswordPage } from './pages/ForgotPasswordPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { NewCollaboratorPage } from './pages/NewCollaboratorPage'
import { RegisterCompanyPage } from './pages/RegisterCompanyPage'
import { CollaboratorAssessmentsPage } from './pages/CollaboratorAssessmentsPage'
import { AdminKpisPage } from './pages/AdminKpisPage'
import { AdminConsolePage } from './pages/AdminConsolePage'
import { api, ApiError } from './lib/api'

type Page = 'landing' | 'dashboard' | 'admin-dashboard' | 'trainings' | 'course' | 'progress' | 'assessments' | 'certificates' | 'team-certificates' | 'admin-console' | 'admin-kpis' | 'notifications' | 'profile' | 'products' | 'pops' | 'mips' | 'history' | 'collaborators' | 'team-assessments'

const managerNavItems: { id: Page; label: string; icon: string }[] = [
  { id: 'admin-kpis', label: 'Indicadores (KPIs)', icon: '◫' },
  { id: 'collaborators', label: 'Colaboradores', icon: '☷' },
  { id: 'team-assessments', label: 'Avaliações da equipe', icon: '★' },
]

const adminNavItems: { id: Page; label: string; icon: string }[] = [
  { id: 'admin-dashboard', label: 'Dashboard', icon: '▣' },
  { id: 'admin-console', label: 'Administração', icon: '▦' },
  { id: 'team-certificates', label: 'Validade dos certificados', icon: '◷' },
]

const navItems: { id: Page; label: string; icon: string }[] = [
  { id: 'dashboard', label: 'Início', icon: '⌂' },
  { id: 'trainings', label: 'Meus treinamentos', icon: '◇' },
  { id: 'progress', label: 'Meu progresso', icon: '▥' },
  { id: 'assessments', label: 'Avaliações', icon: '☆' },
  { id: 'certificates', label: 'Certificados', icon: '♧' },
  { id: 'notifications', label: 'Notificações', icon: '♧' },
  { id: 'profile', label: 'Meu perfil', icon: '♙' },
  { id: 'products', label: 'Fichas técnicas', icon: '▤' },
  { id: 'pops', label: 'POP', icon: '⚙' },
  { id: 'mips', label: 'MIPs', icon: '▤' },
  { id: 'history', label: 'Histórico de visualizações', icon: '◷' },
]

type CourseVideo = { materialId?: string; videoIndex?: number; title: string; duration: string; youtubeId: string; transcript?: string }
type CoursePop = { title: string; description: string }
type CourseFicha = { title: string; category: string }

type Course = {
  id: string
  title: string
  area: string
  progress: number
  status: string
  description: string
  instructor: string
  duration: string
  certificateValidityDays?: number
  completedAt?: string | null
  videos: CourseVideo[]
  pops: CoursePop[]
  fichas: CourseFicha[]
  quiz?: QuizQuestion[] | null
}

async function saveTraining(training: Course) {
  const response = await api.put<{ training: Course }>(`/api/trainings/${training.id}`, training)
  return response.training
}

const trainings: Course[] = [
  {
    id: 'boas-praticas-cozinha',
    title: 'Boas Práticas na Cozinha',
    area: 'Cozinha',
    progress: 65,
    status: 'Em andamento',
    description: 'Aprenda os cuidados essenciais de higiene, organização e manipulação de alimentos para manter a cozinha segura e padronizada.',
    instructor: 'Marina Alves',
    duration: '2h 40min',
    videos: [
      { title: 'Introdução às boas práticas', duration: '08:12', youtubeId: 'ZUvV_C5HxY4' },
      { title: 'Higiene pessoal e uniforme', duration: '11:45', youtubeId: 'xLcPuu-8__I' },
      { title: 'Organização do posto de trabalho', duration: '09:30', youtubeId: 'Du6ZzY0965s' },
      { title: 'Contaminação cruzada', duration: '13:20', youtubeId: 'X1AHfNmLvOU' },
      { title: 'Checklist diário da cozinha', duration: '07:05', youtubeId: 'ODgiXaSvTDI' },
    ],
    pops: [
      { title: 'Higienização das Mãos', description: 'Lavagem correta antes e durante a produção' },
      { title: 'Organização da Bancada', description: 'Preparação e organização do posto de trabalho' },
      { title: 'Armazenamento de Ingredientes', description: 'Identificação, validade e conservação dos produtos' },
    ],
    fichas: [
      { title: 'Pastel de Carne', category: 'Salgados' },
      { title: 'Coxinha de Frango', category: 'Salgados' },
    ],
  },
  {
    id: 'atendimento-balcao',
    title: 'Atendimento no Balcão',
    area: 'Atendimento',
    progress: 30,
    status: 'Em andamento',
    description: 'Desenvolva uma comunicação clara, acolhedora e eficiente para oferecer uma experiência de atendimento consistente ao cliente.',
    instructor: 'Rafael Nogueira',
    duration: '1h 55min',
    videos: [
      { title: 'A primeira impressão no balcão', duration: '09:40', youtubeId: 'dpU6VjDMnus' },
      { title: 'Comunicação e tom de voz', duration: '12:15', youtubeId: 'iJLzVMBNfLs' },
      { title: 'Como lidar com reclamações', duration: '14:05', youtubeId: '4Oxou-kAtDQ' },
      { title: 'Fechamento e agradecimento', duration: '06:50', youtubeId: '9Oy7Uo5QGrA' },
    ],
    pops: [
      { title: 'Abertura do Balcão', description: 'Conferência e preparação para o atendimento' },
      { title: 'Atendimento ao Cliente', description: 'Fluxo padrão de recebimento, pedido e entrega' },
    ],
    fichas: [
      { title: 'Pastel de Queijo', category: 'Salgados' },
      { title: 'Pastel de Frango com Catupiry', category: 'Salgados' },
    ],
  },
  {
    id: 'higienizacao-utensilios',
    title: 'Higienização de Utensílios',
    area: 'Higiene',
    progress: 100,
    status: 'Concluído',
    description: 'Domine o processo correto de limpeza e desinfecção de utensílios, garantindo segurança e prolongando a vida útil dos equipamentos.',
    instructor: 'Camila Ribeiro',
    duration: '1h 20min',
    videos: [
      { title: 'Por que higienizar corretamente', duration: '07:20', youtubeId: 'Zo8xvJFYEHs' },
      { title: 'Etapas da limpeza e desinfecção', duration: '10:35', youtubeId: 'M9rZogjhcbY' },
      { title: 'Produtos e diluições', duration: '08:50', youtubeId: 'Du6ZzY0965s' },
      { title: 'Armazenamento dos utensílios', duration: '05:40', youtubeId: 'xNDIhRMIPMI' },
    ],
    pops: [
      { title: 'Higienização de Utensílios', description: 'Limpeza e desinfecção dos utensílios' },
      { title: 'Higienização das Mãos', description: 'Lavagem correta antes e durante a produção' },
    ],
    fichas: [
      { title: 'Pastel de Carne', category: 'Salgados' },
    ],
  },
  {
    id: 'seguranca-alimentar',
    title: 'Segurança Alimentar',
    area: 'Qualidade',
    progress: 0,
    status: 'Pendente',
    description: 'Entenda os riscos de contaminação e as boas práticas de armazenamento, temperatura e validade para proteger a saúde dos clientes.',
    instructor: 'Bruno Martins',
    duration: '2h 10min',
    videos: [
      { title: 'Introdução à segurança alimentar', duration: '10:00', youtubeId: 'ycy-3rdtzkg' },
      { title: 'Temperaturas e zonas de risco', duration: '13:45', youtubeId: 'E0jGNIds3YA' },
      { title: 'Rotulagem e controle de validade', duration: '11:30', youtubeId: 'o1vf9XZ66AA' },
      { title: 'Doenças transmitidas por alimentos', duration: '12:10', youtubeId: 'hQuzV92oqDw' },
    ],
    pops: [
      { title: 'Armazenamento de Ingredientes', description: 'Identificação, validade e conservação dos produtos' },
      { title: 'Controle de Temperatura', description: 'Monitoramento de câmaras e equipamentos' },
    ],
    fichas: [
      { title: 'Coxinha de Frango', category: 'Salgados' },
      { title: 'Pastel de Queijo', category: 'Salgados' },
    ],
  },
]

type QuizQuestion = { statement: string; options: string[]; answer: number; explanation: string }

type QuizResult = {
  score: number
  correct: number
  total: number
  passed: boolean
  answers: number[]
  submittedAt: string
}

const quizBank: Record<string, QuizQuestion[]> = {
  'boas-praticas-cozinha': [
    {
      statement: 'Qual é a forma correta de higienizar as mãos na cozinha?',
      options: [
        'Passar álcool em gel rapidamente sobre as mãos.',
        'Lavar com água e sabão, esfregando palmas, dorsos, entre os dedos e punhos por pelo menos 20 segundos.',
        'Apenas enxaguar as mãos com água corrente.',
        'Usar luvas sem lavar as mãos antes.',
      ],
      answer: 1,
      explanation: 'A higienização adequada exige água, sabão e fricção de todas as áreas das mãos por tempo suficiente para reduzir os microrganismos.',
    },
    {
      statement: 'O que é contaminação cruzada?',
      options: [
        'A transferência de microrganismos de um alimento ou superfície contaminada para outro alimento seguro.',
        'O cozimento incompleto de um alimento.',
        'O armazenamento de alimentos em temperatura ambiente.',
        'A mistura intencional de ingredientes de uma receita.',
      ],
      answer: 0,
      explanation: 'A contaminação cruzada acontece quando microrganismos passam de alimentos crus, mãos, utensílios ou superfícies para alimentos prontos.',
    },
    {
      statement: 'Qual atitude ajuda a evitar a contaminação cruzada?',
      options: [
        'Usar a mesma tábua para carnes cruas e alimentos cozidos.',
        'Guardar alimentos crus junto aos alimentos prontos.',
        'Usar tábuas e utensílios diferentes para alimentos crus e cozidos.',
        'Limpar a bancada apenas no final do turno.',
      ],
      answer: 2,
      explanation: 'Separar utensílios e superfícies por tipo de alimento reduz o risco de transferência de microrganismos entre eles.',
    },
    {
      statement: 'Onde os alimentos crus devem ser armazenados na geladeira?',
      options: [
        'Nas prateleiras superiores, próximos aos alimentos prontos.',
        'Nas prateleiras inferiores, em recipientes fechados e identificados.',
        'Na porta da geladeira, para facilitar o acesso.',
        'Fora da geladeira, desde que cobertos.',
      ],
      answer: 1,
      explanation: 'Alimentos crus devem ficar nas prateleiras inferiores para evitar que líquidos escorram sobre alimentos prontos.',
    },
    {
      statement: 'Com que frequência o checklist diário da cozinha deve ser preenchido?',
      options: [
        'Apenas quando houver uma inspeção.',
        'Uma vez por mês.',
        'Diariamente, antes e durante o turno de trabalho.',
        'Somente quando o responsável lembrar.',
      ],
      answer: 2,
      explanation: 'O checklist deve ser preenchido diariamente para garantir que os padrões de higiene e organização sejam mantidos.',
    },
  ],
  'atendimento-balcao': [
    {
      statement: 'O que mais contribui para a primeira impressão no balcão?',
      options: [
        'A forma como o cliente é recebido, incluindo postura, contato visual e saudação.',
        'A quantidade de produtos disponíveis.',
        'O tempo total que o cliente permanece no local.',
        'O valor da compra realizada.',
      ],
      answer: 0,
      explanation: 'A recepção acolhedora e a postura profissional transmitem confiança e abrem espaço para um bom atendimento.',
    },
    {
      statement: 'Qual tom de voz é mais adequado durante o atendimento?',
      options: [
        'Baixo e monótono, para não chamar atenção.',
        'Acolhedor, claro e em volume suficiente para ser ouvido sem esforço.',
        'Alto e firme, para demonstrar autoridade.',
        'Rápido e direto, para atender mais clientes.',
      ],
      answer: 1,
      explanation: 'Um tom acolhedor, claro e audível transmite atenção e respeito, sem soar agressivo ou desinteressado.',
    },
    {
      statement: 'Como lidar com a reclamação de um cliente?',
      options: [
        'Explicar imediatamente que o cliente está errado.',
        'Ignorar a reclamação até o cliente se acalmar.',
        'Ouvir com atenção, demonstrar empatia, pedir desculpas quando necessário e encaminhar a solução.',
        'Transferir o cliente para outro setor sem prestar atenção.',
      ],
      answer: 2,
      explanation: 'Escutar, acolher e buscar uma solução mostra respeito pelo cliente e aumenta a chance de recuperar a experiência.',
    },
    {
      statement: 'O que fazer ao encerrar o atendimento?',
      options: [
        'Encerrar a conversa assim que o pagamento for concluído.',
        'Agradecer ao cliente e convidá-lo a voltar.',
        'Pedir que o cliente avalie a loja imediatamente.',
        'Desligar-se do cliente para iniciar outro atendimento.',
      ],
      answer: 1,
      explanation: 'Agradecer e convidar a voltar reforça a boa experiência e incentiva o retorno do cliente.',
    },
    {
      statement: 'Interromper um cliente que está reclamando é uma atitude:',
      options: [
        'Recomendada para agilizar o atendimento.',
        'Que aumenta a insatisfação; o ideal é ouvir até o fim.',
        'Necessária para manter a ordem no balcão.',
        'Aceitável se o cliente estiver falando alto.',
      ],
      answer: 1,
      explanation: 'Interromper pode fazer o cliente se sentir desvalorizado. O ideal é ouvir com atenção e buscar a solução.',
    },
  ],
  'higienizacao-utensilios': [
    {
      statement: 'Qual é a ordem correta da higienização dos utensílios?',
      options: [
        'Desinfetar, lavar, enxaguar e secar.',
        'Remover resíduos, lavar com água e detergente, enxaguar, desinfetar e secar.',
        'Enxaguar, desinfetar, lavar e guardar.',
        'Lavar, secar e desinfetar com o utensílio já guardado.',
      ],
      answer: 1,
      explanation: 'A sequência correta remove a sujeira, reduz microrganismos e evita que resíduos permaneçam nos utensílios.',
    },
    {
      statement: 'Ao utilizar um produto químico de limpeza, deve-se:',
      options: [
        'Seguir a diluição e o tempo de contato indicados no rótulo.',
        'Usar o produto puro para garantir maior eficiência.',
        'Misturar produtos diferentes para reforçar a limpeza.',
        'Deixar o produto agir apenas por alguns segundos.',
      ],
      answer: 0,
      explanation: 'Cada produto tem uma diluição e um tempo de contato recomendados; segui-los garante eficácia e segurança.',
    },
    {
      statement: 'Como armazenar os utensílios após a higienização?',
      options: [
        'Em local limpo e seco, protegidos de poeira e contaminação.',
        'Ainda úmidos, empilhados sobre a bancada.',
        'Em caixas fechadas no chão da cozinha.',
        'Junto aos produtos de limpeza.',
      ],
      answer: 0,
      explanation: 'O armazenamento limpo e seco evita a recontaminação dos utensílios já higienizados.',
    },
    {
      statement: 'Qual cuidado é importante ao higienizar utensílios usados em alimentos crus?',
      options: [
        'Higienizá-los junto aos utensílios de alimentos prontos.',
        'Higienizá-los separadamente, para evitar contaminação cruzada.',
        'Apenas enxaguá-los com água.',
        'Reutilizá-los imediatamente em alimentos prontos.',
      ],
      answer: 1,
      explanation: 'Separar os utensílios de alimentos crus reduz o risco de transferir microrganismos para alimentos prontos.',
    },
    {
      statement: 'Por que é importante secar corretamente os utensílios?',
      options: [
        'A umidade favorece a multiplicação de microrganismos.',
        'Para deixar os utensílios mais brilhantes.',
        'Porque a água quente danifica o material.',
        'Para reduzir o tempo de armazenamento.',
      ],
      answer: 0,
      explanation: 'Superfícies úmidas criam condições favoráveis para a multiplicação de microrganismos.',
    },
  ],
  'seguranca-alimentar': [
    {
      statement: 'Qual é a chamada zona de perigo de temperatura dos alimentos?',
      options: [
        'Entre -18 °C e 0 °C.',
        'Entre 5 °C e 60 °C.',
        'Entre 60 °C e 100 °C.',
        'Acima de 100 °C.',
      ],
      answer: 1,
      explanation: 'Entre 5 °C e 60 °C os microrganismos encontram condições favoráveis para se multiplicar rapidamente.',
    },
    {
      statement: 'O que fazer com um alimento pronto que está sem identificação?',
      options: [
        'Utilizar mesmo assim, se aparentar estar bom.',
        'Descartar ou não utilizar, pois não é possível garantir validade e segurança.',
        'Recolocar o rótulo com a data do dia.',
        'Servir apenas para a equipe da cozinha.',
      ],
      answer: 1,
      explanation: 'Sem identificação não há como garantir a validade e a segurança do alimento, por isso ele não deve ser utilizado.',
    },
    {
      statement: 'As doenças transmitidas por alimentos são causadas principalmente por:',
      options: [
        'Consumo de alimentos contaminados por microrganismos ou toxinas.',
        'Alimentos com sabores muito fortes.',
        'Refeições preparadas em grande quantidade.',
        'Alimentos ricos em fibras.',
      ],
      answer: 0,
      explanation: 'Microrganismos e toxinas presentes em alimentos contaminados são as principais causas dessas doenças.',
    },
    {
      statement: 'Ao receber um alimento congelado, é importante:',
      options: [
        'Verificar temperatura, embalagem e condições de transporte antes de armazenar.',
        'Colocá-lo imediatamente no freezer sem conferir nada.',
        'Descongelá-lo em temperatura ambiente.',
        'Aceitar mesmo que a embalagem esteja danificada.',
      ],
      answer: 0,
      explanation: 'A conferência na recepção identifica falhas na cadeia de frio e embalagens danificadas, evitando riscos.',
    },
    {
      statement: 'Uma rotulagem adequada deve conter:',
      options: [
        'Apenas o nome do produto.',
        'Identificação do produto, data de manipulação/validade e responsável.',
        'Somente a data de compra.',
        'Apenas o preço e o peso.',
      ],
      answer: 1,
      explanation: 'A rotulagem permite rastrear o alimento, controlar sua validade e identificar o responsável pela manipulação.',
    },
  ],
}

const quizBankByTitle: Record<string, QuizQuestion[]> = {
  'Boas Práticas na Cozinha': quizBank['boas-praticas-cozinha'],
  'Atendimento no Balcão': quizBank['atendimento-balcao'],
  'Higienização de Utensílios': quizBank['higienizacao-utensilios'],
  'Segurança Alimentar': quizBank['seguranca-alimentar'],
}

function quizQuestionsFor(course: Course) {
  return course.quiz?.length ? course.quiz : quizBank[course.id] ?? quizBankByTitle[course.title] ?? null
}

function quizResultKey(userId: string | undefined, courseId: string) {
  return `infinity.quiz.result.${userId ?? 'anon'}.${courseId}`
}

function loadQuizResult(userId: string | undefined, courseId: string): QuizResult | null {
  try {
    const raw = window.localStorage.getItem(quizResultKey(userId, courseId))
    return raw ? JSON.parse(raw) as QuizResult : null
  } catch {
    return null
  }
}

function saveQuizResult(userId: string | undefined, courseId: string, result: QuizResult) {
  try {
    window.localStorage.setItem(quizResultKey(userId, courseId), JSON.stringify(result))
  } catch {
    // Se o armazenamento não estiver disponível, o resultado continua visível nesta sessão.
  }
}

const QUIZ_PASS_SCORE = 70

function KnowledgeQuiz({ course }: { course: Course }) {
  const { user } = useAuth()
  const questions = quizQuestionsFor(course)
  const [answers, setAnswers] = useState<number[]>([])
  const [result, setResult] = useState<QuizResult | null>(() => questions ? loadQuizResult(user?.id, course.id) : null)
  const [reviewing, setReviewing] = useState(() => Boolean(questions && loadQuizResult(user?.id, course.id)))
  const [savingResult, setSavingResult] = useState(false)
  const [submitError, setSubmitError] = useState('')

  if (!questions || !questions.length) {
    return <section className="knowledge-quiz">
      <div className="knowledge-recorder-heading">
        <div>
          <p className="eyebrow">Avaliação teórica</p>
          <h3>Teste seu conhecimento</h3>
          <p>Este treinamento ainda não possui um quiz configurado.</p>
        </div>
      </div>
    </section>
  }

  const answeredCount = answers.filter(answer => answer >= 0).length
  const allAnswered = answeredCount === questions.length

  function selectAnswer(questionIndex: number, optionIndex: number) {
    setAnswers(current => {
      const next = current.length === questions!.length ? [...current] : Array(questions!.length).fill(-1)
      next[questionIndex] = optionIndex
      return next
    })
  }

  async function submitQuiz() {
    if (!allAnswered || savingResult) return
    const correct = questions!.reduce((total, question, index) => total + (answers[index] === question.answer ? 1 : 0), 0)
    const score = Math.round((correct / questions!.length) * 100)
    const nextResult: QuizResult = {
      score,
      correct,
      total: questions!.length,
      passed: score >= QUIZ_PASS_SCORE,
      answers: [...answers],
      submittedAt: new Date().toISOString(),
    }
    setResult(nextResult)
    setReviewing(true)
    saveQuizResult(user?.id, course.id, nextResult)
    setSavingResult(true)
    setSubmitError('')
    try {
      await api.post('/api/assessments', {
        courseId: course.id,
        courseTitle: course.title,
        correct,
        total: questions!.length,
        answers: [...answers],
      })
    } catch (error) {
      setSubmitError(error instanceof ApiError ? error.message : 'Não foi possível salvar o resultado do quiz.')
    } finally {
      setSavingResult(false)
    }
  }

  function restartQuiz() {
    setAnswers(Array(questions!.length).fill(-1))
    setResult(null)
    setReviewing(false)
  }

  return <section className="knowledge-quiz" aria-live="polite">
    <div className="knowledge-recorder-heading">
      <div>
        <p className="eyebrow">Avaliação teórica</p>
        <h3>Teste seu conhecimento</h3>
        <p>Responda às {questions.length} perguntas sobre a aula. A nota mínima para aprovação é {QUIZ_PASS_SCORE}%.</p>
      </div>
      {!reviewing && <span className="quiz-progress-badge">{answeredCount}/{questions.length} respondidas</span>}
    </div>

    {reviewing && result
      ? <div className={result.passed ? 'quiz-result passed' : 'quiz-result failed'}>
        <div className="quiz-result-heading">
          <div>
            <p className="eyebrow">Resultado do quiz</p>
            <h3>{result.passed ? 'Parabéns, você atingiu o desempenho esperado!' : 'Você ainda não atingiu o desempenho esperado.'}</h3>
            <p>Você acertou {result.correct} de {result.total} perguntas.</p>
          </div>
          <div className="quiz-score"><strong>{result.score}%</strong><span>{result.passed ? 'Aprovado' : 'Reprovado'}</span></div>
        </div>
        <p className="quiz-result-message">{result.passed ? 'Continue revisando o conteúdo para manter o domínio do assunto.' : 'Revise as orientações abaixo e refaça o quiz para melhorar sua nota.'}</p>
        <div className="quiz-review">
          {questions.map((question, index) => {
            const chosen = result.answers[index]
            const isCorrect = chosen === question.answer
            return <div className={isCorrect ? 'quiz-review-item correct' : 'quiz-review-item incorrect'} key={question.statement}>
              <div className="quiz-review-question">
                <span className="quiz-review-icon">{isCorrect ? '✓' : '✕'}</span>
                <div>
                  <strong>{index + 1}. {question.statement}</strong>
                  <p>Sua resposta: {question.options[chosen] ?? 'Não respondida'}</p>
                  {!isCorrect && <p>Resposta correta: {question.options[question.answer]}</p>}
                  <p className="quiz-explanation">{question.explanation}</p>
                </div>
              </div>
            </div>
          })}
        </div>
        {submitError && <p className="form-alert">{submitError}</p>}
        <div className="quiz-actions">
          <button className="secondary" type="button" onClick={restartQuiz}>{result.passed ? 'Refazer quiz' : 'Tentar novamente'}</button>
        </div>
      </div>
      : <div className="quiz-form">
        {questions.map((question, questionIndex) => <fieldset className="quiz-question" key={question.statement}>
          <legend><span className="quiz-question-number">{questionIndex + 1}</span>{question.statement}</legend>
          <div className="quiz-options">
            {question.options.map((option, optionIndex) => <button
              className={answers[questionIndex] === optionIndex ? 'quiz-option selected' : 'quiz-option'}
              type="button"
              key={option}
              onClick={() => selectAnswer(questionIndex, optionIndex)}
            >
              <span className="quiz-option-letter">{String.fromCharCode(65 + optionIndex)}</span>
              {option}
            </button>)}
          </div>
        </fieldset>)}
        <div className="quiz-actions">
          <span className="quiz-answered-hint">{answeredCount === questions.length ? 'Todas as perguntas foram respondidas.' : `Responda todas as perguntas para enviar (${answeredCount}/${questions.length}).`}</span>
          <button className="form-submit" type="button" disabled={!allAnswered || savingResult} onClick={submitQuiz}>{savingResult ? 'Salvando resultado...' : 'Enviar respostas'} <span>→</span></button>
        </div>
      </div>}
  </section>
}

function PlatformApp({ initialPage = 'landing' }: { initialPage?: Page }) {
  const { user, activeCompany, canManage, logout } = useAuth()
  const [courses, setCourses] = useState(trainings)
  const [page, setPage] = useState<Page>(initialPage)
  const [courseId, setCourseId] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  const selectedCourse = courses.find(course => course.id === courseId) ?? null
  const canEditTrainings = activeCompany?.papel === 'ADMIN' || activeCompany?.papel === 'GESTOR' || activeCompany?.papel === 'INSTRUTOR'
  useEffect(() => {
    let active = true
    if (user && activeCompany) {
      api.get<Course[]>('/api/trainings').then(data => {
        if (active) setCourses(data)
      }).catch(error => {
        if (active) console.error('Não foi possível carregar os treinamentos salvos.', error)
      })
    }
    return () => { active = false }
  }, [user, activeCompany])
  const openCourse = (id: string) => {
    setCourseId(id)
    setPage('course')
  }
  const refreshCourses = async () => {
    const data = await api.get<Course[]>('/api/trainings')
    setCourses(data)
  }
  const go = (next: Page) => {
    if (!user && next !== 'landing') {
      navigate('/login')
      return
    }
    if (next === 'admin-kpis') navigate('/admin/kpis')
    if (next === 'admin-console') navigate('/superadmin')
    setPage(next)
  }
  const notify = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(''), 2600)
  }
  const handleLogout = async () => {
    await logout()
    navigate('/login', true)
  }

  if (page === 'admin-console' && activeCompany?.papel === 'ADMIN') {
    return <>
      <AdminConsolePage notify={notify} onBack={() => navigate('/dashboard')} />
      {toast && <div className="toast">{toast}</div>}
    </>
  }

  return (
    <div className="app-shell">
      {page !== 'landing' && <Sidebar page={page} go={go} canManage={canManage} isAdmin={activeCompany?.papel === 'ADMIN'} onLogout={handleLogout} />}
      <main className={page === 'dashboard' ? 'main-content dashboard-content' : page === 'landing' ? 'landing-content' : 'main-content'}>
        {page === 'landing' && <Landing go={go} />}
        {page !== 'dashboard' && page !== 'landing' && <Topbar title={pageTitle(page, selectedCourse?.title)} />}
        {page === 'dashboard' && <Dashboard go={go} openCourse={openCourse} courses={courses} />}
        {page === 'admin-dashboard' && activeCompany?.papel === 'ADMIN' && <AdminDashboard />}
        {page === 'trainings' && <Trainings go={go} notify={notify} openCourse={openCourse} courses={courses} setCourses={setCourses} canCreate={canEditTrainings} canEdit={canEditTrainings} />}
        {page === 'course' && selectedCourse && <CourseDetail course={selectedCourse} go={go} notify={notify} canEdit={canEditTrainings} onProgress={refreshCourses} onUpdate={async updated => { const saved = await saveTraining(updated); setCourses(current => current.map(item => item.id === saved.id ? saved : item)); notify('Treinamento atualizado com sucesso.') }} onBack={() => setPage('trainings')} />}
        {page === 'progress' && <Progress courses={courses} />}
        {page === 'assessments' && <Assessments notify={notify} />}
        {page === 'certificates' && <Certificates notify={notify} courses={courses} />}
        {page === 'team-certificates' && activeCompany?.papel === 'ADMIN' && <TeamCertificates />}
        {page === 'admin-kpis' && canManage && <AdminKpisPage notify={notify} />}
        {page === 'notifications' && <Notifications notify={notify} />}
        {page === 'profile' && <Profile notify={notify} />}
        {page === 'products' && <Products notify={notify} canManage={canManage} />}
        {page === 'pops' && <Pops notify={notify} canManage={canManage} />}
        {page === 'mips' && <Mips notify={notify} canManage={canManage} />}
        {page === 'history' && <ViewHistory />}
        {page === 'collaborators' && <NewCollaboratorPage notify={notify} onBack={() => setPage('dashboard')} />}
        {page === 'team-assessments' && <CollaboratorAssessmentsPage notify={notify} />}
      </main>
      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

function pageTitle(page: Page, courseTitle?: string) {
  const titles: Record<Page, string> = { landing: 'Infinity Code', dashboard: 'Dashboard do funcionário', 'admin-dashboard': 'Dashboard da gestão', trainings: 'Meus treinamentos', course: courseTitle ?? 'Detalhes do curso', progress: 'Meu progresso', assessments: 'Avaliações', certificates: 'Certificados', 'team-certificates': 'Validade dos certificados', 'admin-console': 'Console administrativo', 'admin-kpis': 'Indicadores de desempenho', notifications: 'Notificações', profile: 'Meu perfil', products: 'Fichas técnicas dos produtos', pops: 'Selecionar POP', mips: 'Manuais internos de procedimento', history: 'Histórico de visualizações', collaborators: 'Colaboradores', 'team-assessments': 'Avaliação dos colaboradores' }
  return titles[page]
}

function Landing({ go }: { go: (page: Page) => void }) {
  return <div className="landing-page">
    <header className="landing-nav">
      <div className="brand landing-brand">INFINITY<br /><span>CODE</span></div>
      <nav><a href="#solucao">A solução</a><a href="#recursos">Recursos</a><a href="#beneficios">Benefícios</a></nav>
      <div className="landing-auth-actions">
        <button className="landing-register" type="button" onClick={() => navigate('/register')}>Registrar-se</button>
        <button className="landing-login" onClick={() => navigate('/login')}>Entrar <span>→</span></button>
      </div>
    </header>
    <section className="landing-hero">
      <div className="landing-hero-copy">
        <p className="eyebrow">Desenvolvimento que transforma</p>
        <h1>Conhecimento para fazer <em>melhor.</em></h1>
        <p className="landing-lead">Uma plataforma completa para capacitar equipes, padronizar processos e transformar conhecimento em excelência operacional.</p>
        <div className="landing-actions"><button className="primary landing-primary" onClick={() => go('dashboard')}>Conheça a plataforma <span>→</span></button><a href="#recursos" className="play-link"><span>▷</span> Explorar recursos</a></div>
        <div className="landing-proof"><div className="proof-avatars"><span>JS</span><span>MA</span><span>RC</span><b>+</b></div><p><strong>Mais de 500 profissionais</strong><br />aprendendo todos os dias</p></div>
      </div>
      <div className="landing-visual">
        <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
        <div className="visual-card visual-main-card"><div className="visual-card-top"><span>Seu progresso</span><b>⋮</b></div><div className="visual-progress"><div className="visual-ring"><strong>68<small>%</small></strong></div><div><strong>Você está evoluindo!</strong><p>4 de 6 treinamentos concluídos</p></div></div><div className="mini-bars"><span style={{ width: '85%' }} /><span style={{ width: '62%' }} /><span style={{ width: '46%' }} /></div></div>
        <div className="floating-card training-float"><span className="float-icon">✓</span><div><strong>Treinamento concluído</strong><small>Boas práticas na cozinha</small></div></div>
        <div className="floating-card pop-float"><span className="float-icon">✦</span><div><strong>POP atualizado</strong><small>Higienização de utensílios</small></div></div>
      </div>
    </section>
    <section className="landing-logos"><span>Feito para equipes que buscam</span><strong>PADRÃO</strong><strong>QUALIDADE</strong><strong>EVOLUÇÃO</strong><strong>RESULTADO</strong></section>
    <section className="landing-section" id="solucao"><div className="landing-section-heading"><p className="eyebrow">Tudo em um só lugar</p><h2>O próximo nível da sua equipe<br /><em>começa aqui.</em></h2><p>Centralize o desenvolvimento das pessoas e a operação do negócio em uma experiência simples, visual e feita para a rotina.</p></div><div className="feature-grid" id="recursos"><FeatureCard icon="◇" number="01" title="Treinamentos" text="Trilhas de aprendizagem para desenvolver habilidades e acompanhar a evolução de cada profissional." action={() => go('trainings')} /><FeatureCard icon="▤" number="02" title="Fichas técnicas" text="Receitas, rendimentos e padrões sempre acessíveis para garantir consistência em cada preparo." action={() => go('products')} /><FeatureCard icon="⚙" number="03" title="POPs" text="Procedimentos claros e atualizados para orientar a equipe e manter a excelência operacional." action={() => go('pops')} /></div></section>
    <section className="landing-benefits" id="beneficios"><div><p className="eyebrow">Resultados que aparecem na prática</p><h2>Mais clareza para quem<br /><em>ensina e para quem faz.</em></h2><p>Com a Infinity Code, sua equipe sabe o que fazer, como fazer e por que cada detalhe importa.</p><button className="landing-text-button" onClick={() => go('dashboard')}>Ver a plataforma em ação <span>→</span></button></div><div className="benefit-list"><Benefit icon="↗" title="Acompanhe a evolução" text="Indicadores claros para identificar avanços e oportunidades." /><Benefit icon="♧" title="Padronize a operação" text="Conhecimento acessível para entregar o mesmo padrão sempre." /><Benefit icon="♡" title="Engaje sua equipe" text="Uma jornada simples que valoriza cada conquista." /></div></section>
    <section className="landing-cta"><p className="eyebrow">Pronto para começar?</p><h2>Conhecimento que vira<br /><em>resultado.</em></h2><p>Leve mais confiança, padrão e evolução para a rotina da sua equipe.</p><button className="primary landing-primary" onClick={() => go('dashboard')}>Acessar a plataforma <span>→</span></button></section>
    <footer className="landing-footer"><div className="brand">INFINITY<br /><span>CODE</span></div><span>Desenvolvimento que transforma.</span><span>© 2025 Infinity Code</span></footer>
  </div>
}

function FeatureCard({ icon, number, title, text, action }: { icon: string; number: string; title: string; text: string; action: () => void }) {
  return <article className="feature-card"><div className="feature-card-top"><span className="feature-icon">{icon}</span><small>{number}</small></div><h3>{title}</h3><p>{text}</p><button onClick={action}>Saiba mais <span>→</span></button></article>
}

function Benefit({ icon, title, text }: { icon: string; title: string; text: string }) {
  return <div className="benefit-item"><span className="benefit-icon">{icon}</span><div><h3>{title}</h3><p>{text}</p></div></div>
}

function Sidebar({ page, go, canManage, isAdmin, onLogout }: { page: Page; go: (page: Page) => void; canManage: boolean; isAdmin: boolean; onLogout: () => void }) {
  const items = [...navItems, ...(canManage ? managerNavItems : []), ...(isAdmin ? adminNavItems : [])]
  return <aside className="sidebar">
    <div className="brand">INFINITY<br /><span>CODE</span></div>
    <nav>{items.map(item => <button key={item.id} className={page === item.id ? 'nav-item active' : 'nav-item'} onClick={() => go(item.id)}><span className="nav-icon">{item.icon}</span>{item.label}</button>)}</nav>
    <button className="nav-item logout" onClick={onLogout}><span className="nav-icon">↪</span>Sair</button>
  </aside>
}

function initials(name: string) {
  return name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()
}

function Topbar({ title, subtitle }: { title: string; subtitle?: string }) {
  const { user } = useAuth()
  const userName = user?.nome ?? 'João da Silva'
  return <header className="topbar"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div><div className="user-chip">{user?.fotoUrl ? <img className="avatar avatar-image" src={user.fotoUrl} alt="" /> : <span className="avatar">{initials(userName)}</span>}<strong>{userName}</strong><span className="chevron">⌄</span></div></header>
}

type AdminKpi = { key: string; label: string; value: number; format: 'number' | 'percent' | 'score'; detail?: string }

function AdminDashboard() {
  const [kpis, setKpis] = useState<AdminKpi[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get<{ kpis: AdminKpi[] }>('/api/dashboard/admin')
      .then(data => setKpis(data.kpis))
      .catch(err => setError(err instanceof ApiError ? err.message : 'Não foi possível carregar o dashboard.'))
      .finally(() => setLoading(false))
  }, [])

  const formatValue = (kpi: AdminKpi) => {
    if (kpi.format === 'percent') return `${kpi.value}%`
    if (kpi.format === 'score') return kpi.value.toFixed(1)
    return String(kpi.value)
  }

  return <div className="admin-dashboard-page">
    <div className="page-intro"><div><p className="eyebrow">Visão gerencial</p><h2>Dashboard da gestão</h2><p>Acompanhe os principais indicadores de treinamento, avaliação e conformidade da empresa.</p></div></div>
    {error && <div className="form-alert material-alert">{error}</div>}
    {loading ? <section className="panel material-empty">Carregando indicadores...</section>
      : <div className="admin-kpi-grid">{kpis.map(kpi => <article className="panel admin-kpi-card" key={kpi.key}><small>{kpi.label}</small><strong>{formatValue(kpi)}</strong><span className="muted">{kpi.detail ?? (kpi.format === 'percent' ? 'Percentual' : kpi.format === 'score' ? 'Nota média' : 'Total')}</span></article>)}</div>}
  </div>
}

function Dashboard({ go, openCourse, courses }: { go: (page: Page) => void; openCourse: (id: string) => void; courses: Course[] }) {
  const { user } = useAuth()
  const firstName = user?.nome.split(' ')[0] ?? 'João'
  return <div className="dashboard-wrap"><Topbar title="Dashboard do funcionário" /><section className="hero"><div><p className="eyebrow">Bom dia, {firstName}</p><h2>Continue evoluindo<br /><em>com propósito.</em></h2><p>Você está a um passo de concluir seus próximos treinamentos.</p><button className="primary" onClick={() => go('trainings')}>Ver meus treinamentos <span>→</span></button></div><div className="hero-art"><div className="ring">68<small>%</small></div><span>progresso geral</span></div></section><div className="metric-grid"><Metric label="Treinamentos em andamento" value="02" caption="Continue de onde parou" icon="▣" /><Metric label="Treinamentos concluídos" value="04" caption="+1 este mês" icon="✓" /><Metric label="Taxa de aprovação" value="86%" caption="Excelente desempenho" icon="↗" /><Metric label="Próxima avaliação" value="22 mai" caption="Boas práticas na cozinha" icon="◷" /></div><section className="panel recent"><div className="section-heading"><div><p className="eyebrow">Sua jornada</p><h3>Últimos treinamentos</h3></div><button className="text-button" onClick={() => go('trainings')}>Ver todos →</button></div><TrainingTable compact data={courses} onOpen={openCourse} /></section></div>
}

function Metric({ label, value, caption, icon }: { label: string; value: string; caption: string; icon: string }) {
  return <article className="metric-card"><span className="metric-icon">{icon}</span><p>{label}</p><strong>{value}</strong><small>{caption}</small></article>
}

function Trainings({ go, notify, openCourse, courses, setCourses, canCreate, canEdit }: { go: (page: Page) => void; notify: (message: string) => void; openCourse: (id: string) => void; courses: Course[]; setCourses: React.Dispatch<React.SetStateAction<Course[]>>; canCreate: boolean; canEdit: boolean }) {
  const [filter, setFilter] = useState('Todos')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newTraining, setNewTraining] = useState({ title: '', area: '', description: '', instructor: '', duration: '', certificateValidityDays: '365', quiz: [] as QuizQuestion[] })
  const [editingCourse, setEditingCourse] = useState<Course | null>(null)
  const filters = ['Todos', 'Em andamento', 'Concluídos', 'Pendentes', 'Reprovados']
  const visible = filter === 'Todos' ? courses : courses.filter(item => item.status === filter.replace('Concluídos', 'Concluído').replace('Pendentes', 'Pendente'))
  useEffect(() => {
    let active = true
    api.get<Course[]>('/api/trainings').then(data => {
      if (active && data.length) setCourses(data)
    }).catch(() => {
      if (active) notify('Não foi possível carregar os treinamentos salvos.')
    })
    return () => { active = false }
  }, [setCourses])
  function updateNewTraining(key: keyof typeof newTraining, value: string) {
    setNewTraining(current => ({ ...current, [key]: value }))
  }
  function addQuizQuestion() {
    setNewTraining(current => ({ ...current, quiz: [...current.quiz, { statement: '', options: ['', '', '', ''], answer: 0, explanation: '' }] }))
  }
  function updateQuizQuestion(index: number, patch: Partial<QuizQuestion>) {
    setNewTraining(current => ({ ...current, quiz: current.quiz.map((question, questionIndex) => questionIndex === index ? { ...question, ...patch } : question) }))
  }
  function removeQuizQuestion(index: number) {
    setNewTraining(current => ({ ...current, quiz: current.quiz.filter((_, questionIndex) => questionIndex !== index) }))
  }
  function updateQuizOption(questionIndex: number, optionIndex: number, value: string) {
    setNewTraining(current => ({ ...current, quiz: current.quiz.map((question, index) => index === questionIndex ? { ...question, options: question.options.map((option, index) => index === optionIndex ? value : option) } : question) }))
  }
  async function createTraining(event: React.FormEvent) {
    event.preventDefault()
    if (!newTraining.title.trim() || !newTraining.area.trim() || !newTraining.description.trim() || !newTraining.instructor.trim() || !newTraining.duration.trim()) {
      notify('Preencha todos os campos para criar o treinamento.')
      return
    }
    try {
      const response = await api.post<{ training: Course }>('/api/trainings', {
        title: newTraining.title,
        area: newTraining.area,
        description: newTraining.description,
        instructor: newTraining.instructor,
        duration: newTraining.duration,
        certificateValidityDays: Number(newTraining.certificateValidityDays),
        videos: [],
        quiz: newTraining.quiz.length ? newTraining.quiz : null,
      })
      setCourses(current => [response.training, ...current.filter(item => item.id !== response.training.id)])
      setNewTraining({ title: '', area: '', description: '', instructor: '', duration: '', certificateValidityDays: '365', quiz: [] })
      setShowCreateForm(false)
      notify('Treinamento criado com sucesso.')
    } catch (error) {
      notify(error instanceof ApiError ? error.message : 'Não foi possível salvar o treinamento.')
    }
  }
  async function updateCourse(updated: Course) {
    try {
      const saved = await saveTraining(updated)
      setCourses(current => current.map(item => item.id === saved.id ? saved : item))
      setEditingCourse(null)
      notify('Treinamento atualizado com sucesso.')
    } catch (error) {
      notify(error instanceof ApiError ? error.message : 'Não foi possível salvar o treinamento.')
    }
  }
  return <><div className="page-intro"><div><p className="eyebrow">Sua trilha de desenvolvimento</p><h2>Meus treinamentos</h2><p>Acompanhe seu progresso e continue aprendendo.</p></div><div className="training-page-actions">{canCreate && <button className="primary create-training-button" onClick={() => setShowCreateForm(current => !current)}>{showCreateForm ? 'Fechar formulário' : 'Novo treinamento'} <span>{showCreateForm ? '×' : '+'}</span></button>}<button className="secondary" onClick={() => notify('Filtros avançados em breve')}>Filtrar resultados</button></div></div>{showCreateForm && <form className="panel create-training-form" onSubmit={createTraining}><div className="section-heading"><div><p className="eyebrow">Área de gestão</p><h3>Novo treinamento</h3></div></div><div className="form-grid"><label className="field"><span>Nome do treinamento</span><input className="input" value={newTraining.title} onChange={event => updateNewTraining('title', event.target.value)} /></label><label className="field"><span>Área</span><input className="input" value={newTraining.area} onChange={event => updateNewTraining('area', event.target.value)} placeholder="Ex.: Atendimento" /></label><label className="field"><span>Instrutor</span><input className="input" value={newTraining.instructor} onChange={event => updateNewTraining('instructor', event.target.value)} /></label><label className="field"><span>Carga horária</span><input className="input" value={newTraining.duration} onChange={event => updateNewTraining('duration', event.target.value)} placeholder="Ex.: 2h 30min" /></label><label className="field"><span>Validade do certificado</span><select className="input" value={newTraining.certificateValidityDays} onChange={event => updateNewTraining('certificateValidityDays', event.target.value)}><option value="30">30 dias</option><option value="90">90 dias</option><option value="180">180 dias</option><option value="365">365 dias</option><option value="730">730 dias</option></select></label><label className="field field-wide"><span>Descrição</span><textarea className="input create-training-description" value={newTraining.description} onChange={event => updateNewTraining('description', event.target.value)} rows={3} /></label></div><div className="create-quiz"><div className="section-heading"><div><p className="eyebrow">Avaliação</p><h3>Quiz do treinamento</h3><p>Adicione perguntas para os colaboradores responderem após as aulas.</p></div><button className="secondary" type="button" onClick={addQuizQuestion}>+ Adicionar pergunta</button></div>{newTraining.quiz.map((question, questionIndex) => <div className="quiz-editor" key={questionIndex}><div className="quiz-editor-head"><strong>Pergunta {questionIndex + 1}</strong><button className="text-button" type="button" onClick={() => removeQuizQuestion(questionIndex)}>Remover</button></div><input className="input" placeholder="Enunciado da pergunta" value={question.statement} onChange={event => updateQuizQuestion(questionIndex, { statement: event.target.value })} />{question.options.map((option, optionIndex) => <input className="input" key={optionIndex} placeholder={`Opção ${String.fromCharCode(65 + optionIndex)}`} value={option} onChange={event => updateQuizOption(questionIndex, optionIndex, event.target.value)} />)}<select className="input" value={question.answer} onChange={event => updateQuizQuestion(questionIndex, { answer: Number(event.target.value) })}>{question.options.map((_, optionIndex) => <option key={optionIndex} value={optionIndex}>Resposta correta: {String.fromCharCode(65 + optionIndex)}</option>)}</select><input className="input" placeholder="Explicação da resposta correta" value={question.explanation} onChange={event => updateQuizQuestion(questionIndex, { explanation: event.target.value })} /></div>)}</div><div className="form-actions"><button className="form-submit" type="submit">Criar treinamento <span>→</span></button></div></form>}{editingCourse && <CourseEditor course={editingCourse} onSave={updateCourse} onCancel={() => setEditingCourse(null)} /> }<div className="tabs">{filters.map(item => <button className={filter === item ? 'tab active' : 'tab'} key={item} onClick={() => setFilter(item)}>{item}</button>)}</div><section className="panel"><TrainingTable data={visible} go={go} notify={notify} onOpen={openCourse} canEdit={canEdit} onEdit={setEditingCourse} /></section></>
}

function TrainingTable({ compact = false, data = trainings, go, notify, onOpen, canEdit = false, onEdit }: { compact?: boolean; data?: Course[]; go?: (page: Page) => void; notify?: (message: string) => void; onOpen?: (id: string) => void; canEdit?: boolean; onEdit?: (course: Course) => void }) {
  return <div className={compact ? 'data-table compact' : 'data-table'}><div className="table-row table-head"><span>Treinamento</span><span>Área</span><span>Progresso</span><span>Status</span><span>Ações</span></div>{data.map(item => <div className="table-row" key={item.title}><div><strong>{item.title}</strong><small>{item.videos.length} aulas • {item.pops.length} POPs • {item.fichas.length} fichas</small></div><span className="muted">{item.area}</span><div className="progress-cell"><strong>{item.progress}%</strong><ProgressBar value={item.progress} /></div><Status value={item.status} /><div className="actions">{!compact && <button className="small-button" onClick={() => { if (!item.videos.length) { notify?.('Adicione uma aula em vídeo antes de iniciar este treinamento.'); return } notify?.(`${item.title} selecionado`); onOpen?.(item.id) }}>{item.progress ? 'Continuar' : 'Iniciar'}</button>}<button className="small-button ghost" onClick={() => { if (onOpen && item.videos.length) onOpen(item.id); else if (onOpen) notify?.('Adicione uma aula em vídeo para acessar o treinamento.'); else go?.('progress') }}>Detalhes</button>{canEdit && !compact && <button className="icon-button" title="Editar treinamento e aulas" aria-label={`Editar ${item.title}`} onClick={() => onEdit?.(item)}>✎</button>}</div></div>)}</div>
}

function ProgressBar({ value }: { value: number }) { return <div className="progress-bar"><span style={{ width: `${value}%` }} /></div> }
function Status({ value }: { value: string }) { return <span className={`status ${value.toLowerCase().replace(' ', '-')}`}>{value}</span> }

type SpeechRecognitionResultEvent = Event & {
  results: SpeechRecognitionResultList
  resultIndex: number
}

type SpeechRecognitionInstance = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null
  onerror: ((event: Event) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

function CourseEditor({ course, onSave, onCancel }: { course: Course; onSave: (course: Course) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState({ ...course, quiz: course.quiz ? course.quiz.map(question => ({ ...question, options: [...question.options] })) : [] })
  const [newVideo, setNewVideo] = useState({ title: '', duration: '', youtubeId: '', transcript: '' })
  const [saving, setSaving] = useState(false)
  const update = (key: 'title' | 'area' | 'instructor' | 'duration' | 'description', value: string) => {
    setDraft(current => ({ ...current, [key]: value }))
  }
  const updateVideo = (index: number, key: keyof CourseVideo, value: string) => {
    setDraft(current => ({ ...current, videos: current.videos.map((video, videoIndex) => videoIndex === index ? { ...video, [key]: value } : video) }))
  }
  const removeVideo = (index: number) => {
    setDraft(current => ({ ...current, videos: current.videos.filter((_, videoIndex) => videoIndex !== index) }))
  }
  function addQuizQuestion() {
    setDraft(current => ({ ...current, quiz: [...(current.quiz ?? []), { statement: '', options: ['', '', '', ''], answer: 0, explanation: '' }] }))
  }
  function updateQuizQuestion(index: number, patch: Partial<QuizQuestion>) {
    setDraft(current => ({ ...current, quiz: (current.quiz ?? []).map((question, questionIndex) => questionIndex === index ? { ...question, ...patch } : question) }))
  }
  function updateQuizOption(questionIndex: number, optionIndex: number, value: string) {
    setDraft(current => ({ ...current, quiz: (current.quiz ?? []).map((question, index) => index === questionIndex ? { ...question, options: question.options.map((option, index) => index === optionIndex ? value : option) } : question) }))
  }
  function removeQuizQuestion(index: number) {
    setDraft(current => ({ ...current, quiz: (current.quiz ?? []).filter((_, questionIndex) => questionIndex !== index) }))
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!draft.title.trim() || !draft.area.trim() || !draft.instructor.trim() || !draft.duration.trim() || !draft.description.trim()) return
    setSaving(true)
    try {
      await onSave({ ...draft, quiz: draft.quiz?.length ? draft.quiz : null, title: draft.title.trim(), area: draft.area.trim(), instructor: draft.instructor.trim(), duration: draft.duration.trim(), description: draft.description.trim() })
    } finally {
      setSaving(false)
    }
  }
  function addVideo() {
    if (!newVideo.title.trim() || !newVideo.duration.trim() || !newVideo.youtubeId.trim()) return
    setDraft(current => ({ ...current, videos: [...current.videos, { title: newVideo.title.trim(), duration: newVideo.duration.trim(), youtubeId: newVideo.youtubeId.trim(), transcript: newVideo.transcript.trim() }] }))
    setNewVideo({ title: '', duration: '', youtubeId: '', transcript: '' })
  }
  return <form className="panel course-editor" onSubmit={submit}>
    <div className="section-heading"><div><p className="eyebrow">Área de gestão</p><h3>Editar treinamento e aulas</h3></div></div>
    <div className="form-grid">
      <label className="field"><span>Nome do treinamento</span><input className="input" value={draft.title} onChange={event => update('title', event.target.value)} /></label>
      <label className="field"><span>Área</span><input className="input" value={draft.area} onChange={event => update('area', event.target.value)} /></label>
      <label className="field"><span>Instrutor</span><input className="input" value={draft.instructor} onChange={event => update('instructor', event.target.value)} /></label>
      <label className="field"><span>Carga horária</span><input className="input" value={draft.duration} onChange={event => update('duration', event.target.value)} /></label>
      <label className="field field-wide"><span>Descrição</span><textarea className="input create-training-description" value={draft.description} onChange={event => update('description', event.target.value)} rows={3} /></label>
    </div>
    <div className="course-editor-lessons"><div className="section-heading"><div><p className="eyebrow">Conteúdo</p><h3>Aulas em vídeo</h3></div></div>
      {draft.videos.map((video, index) => <div className="course-editor-video" key={`${video.youtubeId}-${index}`}><div className="course-editor-video-fields"><label className="field"><span>Título da aula</span><input className="input" value={video.title} onChange={event => updateVideo(index, 'title', event.target.value)} /></label><label className="field"><span>Duração</span><input className="input" value={video.duration} onChange={event => updateVideo(index, 'duration', event.target.value)} /></label><label className="field field-wide"><span>ID do vídeo no YouTube</span><input className="input" value={video.youtubeId} onChange={event => updateVideo(index, 'youtubeId', event.target.value)} /></label><label className="field field-wide"><span>Transcrição do vídeo</span><textarea className="input video-transcript-input" value={video.transcript} onChange={event => updateVideo(index, 'transcript', event.target.value)} rows={4} placeholder="Cole aqui a transcrição desta aula..." /></label></div><button className="small-button danger-button" type="button" onClick={() => removeVideo(index)}>Remover aula</button></div>)}
      <div className="course-editor-add"><label className="field"><span>Nova aula</span><input className="input" value={newVideo.title} onChange={event => setNewVideo(current => ({ ...current, title: event.target.value }))} placeholder="Título da aula" /></label><label className="field"><span>Duração</span><input className="input" value={newVideo.duration} onChange={event => setNewVideo(current => ({ ...current, duration: event.target.value }))} placeholder="Ex.: 08:12" /></label><label className="field"><span>ID do YouTube</span><input className="input" value={newVideo.youtubeId} onChange={event => setNewVideo(current => ({ ...current, youtubeId: event.target.value }))} placeholder="Ex.: ZUvV_C5HxY4" /></label><label className="field field-wide"><span>Transcrição do vídeo</span><textarea className="input video-transcript-input" value={newVideo.transcript} onChange={event => setNewVideo(current => ({ ...current, transcript: event.target.value }))} rows={4} placeholder="Cole aqui a transcrição desta aula..." /></label><button className="secondary" type="button" onClick={addVideo}>Adicionar aula</button></div>
    </div>
    <div className="create-quiz"><div className="section-heading"><div><p className="eyebrow">Avaliação</p><h3>Quiz do treinamento</h3><p>Crie ou edite as perguntas que os colaboradores responderão.</p></div><button className="secondary" type="button" onClick={addQuizQuestion}>+ Adicionar pergunta</button></div>
      {(draft.quiz ?? []).map((question, questionIndex) => <div className="quiz-editor" key={questionIndex}><div className="quiz-editor-head"><strong>Pergunta {questionIndex + 1}</strong><button className="text-button" type="button" onClick={() => removeQuizQuestion(questionIndex)}>Remover</button></div><input className="input" placeholder="Enunciado da pergunta" value={question.statement} onChange={event => updateQuizQuestion(questionIndex, { statement: event.target.value })} />{question.options.map((option, optionIndex) => <input className="input" key={optionIndex} placeholder={`Opção ${String.fromCharCode(65 + optionIndex)}`} value={option} onChange={event => updateQuizOption(questionIndex, optionIndex, event.target.value)} />)}<select className="input" value={question.answer} onChange={event => updateQuizQuestion(questionIndex, { answer: Number(event.target.value) })}>{question.options.map((_, optionIndex) => <option key={optionIndex} value={optionIndex}>Resposta correta: {String.fromCharCode(65 + optionIndex)}</option>)}</select><input className="input" placeholder="Explicação da resposta correta" value={question.explanation} onChange={event => updateQuizQuestion(questionIndex, { explanation: event.target.value })} /></div>)}
    </div>
    <div className="form-actions"><button className="form-submit" type="submit" disabled={saving}>{saving ? 'Salvando...' : 'Salvar alterações'} {!saving && <span>✓</span>}</button><button className="secondary" type="button" onClick={onCancel} disabled={saving}>Cancelar</button></div>
  </form>
}

function KnowledgeRecorder({ trainingId, video, onCompleted }: { trainingId: string; video: CourseVideo; onCompleted: () => Promise<void> }) {
  const [isRecording, setIsRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [interimTranscript, setInterimTranscript] = useState('')
  const [audioUrl, setAudioUrl] = useState('')
  const [error, setError] = useState('')
  const [evaluation, setEvaluation] = useState<TrainingEvaluation | null>(null)
  const [evaluating, setEvaluating] = useState(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const audioChunksRef = useRef<Blob[]>([])

  useEffect(() => () => {
    recognitionRef.current?.stop()
    mediaRecorderRef.current?.stream.getTracks().forEach(track => track.stop())
    if (audioUrl) URL.revokeObjectURL(audioUrl)
  }, [audioUrl])

  async function toggleRecording() {
    if (isRecording) {
      mediaRecorderRef.current?.stop()
      recognitionRef.current?.stop()
      setIsRecording(false)
      setInterimTranscript('')
      return
    }

    const SpeechRecognition = (window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor
      webkitSpeechRecognition?: SpeechRecognitionConstructor
    }).SpeechRecognition ?? (window as Window & {
      webkitSpeechRecognition?: SpeechRecognitionConstructor
    }).webkitSpeechRecognition

    if (!SpeechRecognition) {
      setError('A transcrição em tempo real não é compatível com este navegador. Use o Google Chrome ou Edge.')
      return
    }

    setError('')
    setEvaluation(null)
    setTranscript('')
    setInterimTranscript('')
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
      setAudioUrl('')
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      audioChunksRef.current = []
      recorder.ondataavailable = event => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop())
        const recording = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        setAudioUrl(URL.createObjectURL(recording))
      }

      const recognition = new SpeechRecognition()
      recognition.continuous = true
      recognition.interimResults = true
      recognition.lang = 'pt-BR'
      recognition.onresult = event => {
        let finalText = ''
        let temporaryText = ''
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const text = event.results[index][0].transcript
          if (event.results[index].isFinal) finalText += text
          else temporaryText += text
        }
        if (finalText) setTranscript(current => `${current}${current ? ' ' : ''}${finalText.trim()}`)
        setInterimTranscript(temporaryText)
      }
      recognition.onerror = () => {
        setError('Não foi possível transcrever sua fala. Verifique a permissão do microfone e tente novamente.')
      }
      recognitionRef.current = recognition
      mediaRecorderRef.current = recorder
      recorder.start()
      recognition.start()
      setIsRecording(true)
    } catch {
      setError('Não foi possível acessar o microfone. Autorize o acesso para iniciar a gravação.')
    }
  }

  return <section className="knowledge-recorder" aria-live="polite">
    <div className="knowledge-recorder-heading">
      <div>
        <p className="eyebrow">Reflexão da aula</p>
        <h3>Grave sua reflexão</h3>
        <p>Grave sua resposta falando o que você aprendeu. A transcrição aparecerá em tempo real.</p>
      </div>
      <button className={isRecording ? 'record-button recording' : 'record-button'} onClick={toggleRecording} type="button">
        <span className="record-button-icon">{isRecording ? '■' : '●'}</span>
        {isRecording ? 'Parar gravação' : 'Começar gravação'}
      </button>
    </div>
    <div className={isRecording ? 'transcript-box listening' : 'transcript-box'}>
      {transcript || interimTranscript ? <>{transcript}<span className="transcript-interim">{interimTranscript}</span></> : <span className="transcript-placeholder">Sua transcrição aparecerá aqui...</span>}
    </div>
    {isRecording && <p className="recording-status"><span /> Ouvindo e transcrevendo...</p>}
    {audioUrl && !isRecording && <div className="recording-preview"><span>Gravação salva nesta sessão</span><audio controls src={audioUrl}>Seu navegador não suporta áudio.</audio></div>}
    {transcript && !isRecording && <button className="secondary evaluate-button" type="button" disabled={evaluating} onClick={async () => {
      setEvaluating(true)
      setError('')
      try {
        const response = await api.post<{ evaluation: TrainingEvaluation }>(`/api/trainings/${trainingId}/evaluate`, { materialId: video.materialId, videoIndex: video.videoIndex, youtubeId: video.youtubeId, videoTitle: video.title, transcript })
        setEvaluation(response.evaluation)
        await onCompleted()
      } catch (evaluationError) {
        setError(evaluationError instanceof ApiError ? evaluationError.message : 'Não foi possível avaliar sua resposta.')
      } finally {
        setEvaluating(false)
      }
    }}>{evaluating ? 'Avaliando resposta...' : 'Avaliar meu conhecimento'}</button>}
    {evaluation && <EvaluationResult evaluation={evaluation} />}
    {error && <p className="recorder-error" role="alert">{error}</p>}
  </section>
}

type TrainingEvaluation = {
  pontuacao: number
  resumo: string
  etapas: { etapa: string; status: 'compreendido' | 'parcial' | 'nao_mencionado' | 'incorreto'; justificativa: string }[]
  pontos_melhoria: string[]
  feedback: string
}

function EvaluationResult({ evaluation }: { evaluation: TrainingEvaluation }) {
  const statusLabels = { compreendido: 'Compreendido', parcial: 'Parcial', nao_mencionado: 'Não mencionado', incorreto: 'Incorreto' }
  return <div className="evaluation-result">
    <div className="evaluation-result-heading"><div><p className="eyebrow">Resultado da avaliação</p><h3>Seu conhecimento</h3></div><strong>{Math.round(evaluation.pontuacao)}%</strong></div>
    <p className="evaluation-summary">{evaluation.resumo}</p>
    <div className="evaluation-steps">{evaluation.etapas.map((step, index) => <div className="evaluation-step" key={`${step.etapa}-${index}`}><div><strong>{step.etapa}</strong><p>{step.justificativa}</p></div><span className={`evaluation-status ${step.status}`}>{statusLabels[step.status]}</span></div>)}</div>
    {evaluation.pontos_melhoria.length > 0 && <div className="evaluation-improvements"><strong>Pontos para melhorar</strong><ul>{evaluation.pontos_melhoria.map(point => <li key={point}>{point}</li>)}</ul></div>}
    <p className="evaluation-feedback"><strong>Feedback:</strong> {evaluation.feedback}</p>
  </div>
}

function CourseDetail({ course, go, notify, canEdit, onProgress, onUpdate, onBack }: { course: Course; go: (page: Page) => void; notify: (message: string) => void; canEdit: boolean; onProgress: () => Promise<void>; onUpdate: (course: Course) => Promise<void>; onBack: () => void }) {
  const [activeVideo, setActiveVideo] = useState(0)
  const currentVideo = course.videos[activeVideo]
  return <>
    <div className="course-back"><button className="text-button" onClick={onBack}>← Voltar para meus treinamentos</button></div>
    <section className="course-hero">
      <div className="course-hero-copy">
        <p className="eyebrow">{course.area}</p>
        <h2>{course.title}</h2>
        <p>{course.description}</p>
        <div className="course-meta">
          <span><small>Instrutor</small><strong>{course.instructor}</strong></span>
          <span><small>Carga horária</small><strong>{course.duration}</strong></span>
          <span><small>Aulas em vídeo</small><strong>{course.videos.length}</strong></span>
          <Status value={course.status} />
        </div>
        <div className="course-progress"><div><strong>{course.progress}% concluído</strong><ProgressBar value={course.progress} /></div></div>
      </div>
    </section>
    <div className="course-layout">
      <div className="course-main">
        <section className="panel course-player">
          <div className="course-video">
            <iframe
              className="course-video-frame"
              src={`https://www.youtube.com/embed/${currentVideo.youtubeId}`}
              title={currentVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
          <div className="course-video-caption">
            <div><strong>{currentVideo.title}</strong><small>Aula {activeVideo + 1} de {course.videos.length} • {currentVideo.duration}</small></div>
            <a className="small-button ghost" href={`https://www.youtube.com/watch?v=${currentVideo.youtubeId}`} target="_blank" rel="noreferrer">Abrir no YouTube</a>
          </div>
          <div className="course-video-actions">
            <button className="secondary" onClick={async () => {
              if (!currentVideo.materialId) {
                notify('Aula ainda não está vinculada ao banco de dados.')
                return
              }
              try {
                await api.post(`/api/trainings/${course.id}/progress`, { materialId: currentVideo.materialId })
                await onProgress()
                notify(`Aula "${currentVideo.title}" marcada como concluída`)
              } catch (error) {
                notify(error instanceof ApiError ? error.message : 'Não foi possível salvar o progresso.')
              }
            }}>Marcar como concluída</button>
          </div>
          <KnowledgeRecorder key={`${currentVideo.youtubeId}-${activeVideo}`} trainingId={course.id} video={{ ...currentVideo, videoIndex: activeVideo }} onCompleted={onProgress} />
          <KnowledgeQuiz key={`${course.id}-${course.quiz?.length ?? 0}`} course={course} />
        </section>
        <section className="panel course-lessons">
          <div className="section-heading"><div><p className="eyebrow">Conteúdo do curso</p><h3>Aulas em vídeo</h3></div></div>
          <div className="lesson-list">
            {course.videos.map((video, index) => <button key={video.title} className={index === activeVideo ? 'lesson-row active' : 'lesson-row'} onClick={() => { setActiveVideo(index); notify(`Aula selecionada: ${video.title}`) }}><span className="lesson-number">{String(index + 1).padStart(2, '0')}</span><div><strong>{video.title}</strong><small>{index < 2 ? 'Assistida' : 'Aula em vídeo'}</small></div><span className="muted">{video.duration}</span><span className="lesson-state">{index === activeVideo ? '▶' : '○'}</span></button>)}
          </div>
        </section>
      </div>
      <aside className="course-side">
        <section className="panel course-support">
          <div className="section-heading"><div><p className="eyebrow">Materiais de apoio</p><h3>Consulte também</h3></div></div>
          <button className="support-card" onClick={() => go('pops')}><span className="support-icon">⚙</span><div><strong>POPs do curso</strong><small>{course.pops.length} procedimentos vinculados</small></div><span>→</span></button>
          <button className="support-card" onClick={() => go('products')}><span className="support-icon">▤</span><div><strong>Fichas técnicas</strong><small>{course.fichas.length} fichas relacionadas</small></div><span>→</span></button>
        </section>
        <section className="panel course-support">
          <div className="section-heading"><div><p className="eyebrow">POPs</p><h3>Procedimentos do curso</h3></div></div>
          <div className="support-list">
            {course.pops.map(pop => <button key={pop.title} className="support-row" onClick={() => go('pops')}><div><strong>{pop.title}</strong><small>{pop.description}</small></div><span>→</span></button>)}
          </div>
          <button className="text-button" onClick={() => go('pops')}>Ver todos os POPs →</button>
        </section>
        <section className="panel course-support">
          <div className="section-heading"><div><p className="eyebrow">Fichas técnicas</p><h3>Produtos do curso</h3></div></div>
          <div className="support-list">
            {course.fichas.map(ficha => <button key={ficha.title} className="support-row" onClick={() => go('products')}><div><strong>{ficha.title}</strong><small>{ficha.category}</small></div><span>→</span></button>)}
          </div>
          <button className="text-button" onClick={() => go('products')}>Ver todas as fichas →</button>
        </section>
      </aside>
    </div>
  </>
}

type ProgressRecord = { id: string; courseId: string | null; courseTitle: string; score: number; submittedAt: string; passed?: boolean; lesson?: string; answer?: string; response?: TrainingEvaluation; feedback?: string | null; evaluator?: string | null; criteria?: { descricao: string; status: string; observacao?: string }[] }
type TrainingProgressHistory = { quizzes: ProgressRecord[]; knowledgeChecks: ProgressRecord[]; managerFeedback: ProgressRecord[] }

function ProgressHistory({ title, records, category }: { title: string; records: ProgressRecord[]; category: 'quiz' | 'knowledge' | 'manager' }) {
  return <section className="progress-history"><h4>{title}</h4>{records.length === 0 ? <p className="muted">Ainda sem avaliações.</p> : records.map((record, index) => {
    const previous = records[index - 1]
    const delta = previous ? Math.round(record.score - previous.score) : null
    return <article className="progress-attempt" key={record.id}>
      <div className="progress-attempt-heading"><div><strong>{Math.round(record.score)}%</strong>{category === 'knowledge' && <small>{record.lesson}</small>}{category === 'manager' && record.evaluator && <small>Avaliado por {record.evaluator}</small>}</div><div className="progress-attempt-meta"><time>{new Date(record.submittedAt).toLocaleDateString('pt-BR')}</time>{delta !== null && <span className={delta >= 0 ? 'progress-delta positive' : 'progress-delta negative'}>{delta > 0 ? '+' : ''}{delta} p.p.</span>}</div></div>
      <ProgressBar value={record.score} />
      {category === 'knowledge' && record.response && <details className="progress-ai-response"><summary>Ver resposta da IA</summary>{record.response.resumo && <p><strong>Resumo:</strong> {record.response.resumo}</p>}{record.response.etapas?.map((step, stepIndex) => <p key={`${record.id}-${stepIndex}`}><strong>{step.etapa}:</strong> {step.justificativa} ({step.status})</p>)}{record.response.pontos_melhoria?.length ? <div><strong>Pontos para melhorar</strong><ul>{record.response.pontos_melhoria.map((point, pointIndex) => <li key={`${record.id}-point-${pointIndex}`}>{point}</li>)}</ul></div> : null}{record.response.feedback && <p><strong>Feedback da IA:</strong> {record.response.feedback}</p>}</details>}
      {category === 'manager' && <div className="progress-manager-feedback">{record.feedback ? <p><strong>Feedback do gestor:</strong> {record.feedback}</p> : <p className="muted">O gestor não deixou observações gerais.</p>}{record.criteria?.length ? <details><summary>Ver critérios avaliados</summary><ul>{record.criteria.map((criterion, criterionIndex) => <li key={`${record.id}-criterion-${criterionIndex}`}>{criterion.descricao}: {criterion.status.replace(/_/g, ' ').toLowerCase()}{criterion.observacao ? ` — ${criterion.observacao}` : ''}</li>)}</ul></details> : null}</div>}
    </article>
  })}</section>
}

function Progress({ courses }: { courses: Course[] }) {
  const [history, setHistory] = useState<TrainingProgressHistory>({ quizzes: [], knowledgeChecks: [], managerFeedback: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get<TrainingProgressHistory>('/api/assessments/progress').then(data => {
      if (active) setHistory(data)
    }).catch(loadError => {
      if (active) setError(loadError instanceof ApiError ? loadError.message : 'Não foi possível carregar sua evolução.')
    }).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  return <><div className="page-intro"><div><p className="eyebrow">Visão geral</p><h2>Meu progresso</h2><p>Acompanhe sua evolução nos quizzes, nas avaliações de conhecimento da IA e nos feedbacks do gestor.</p></div></div>{loading && <section className="panel material-empty">Carregando sua evolução...</section>}{error && <div className="form-alert">{error}</div>}{!loading && !error && courses.map(course => {
    const matches = (record: ProgressRecord) => record.courseId === course.id || (!record.courseId && record.courseTitle === course.title) || record.courseTitle === course.title
    const quizzes = history.quizzes.filter(matches)
    const knowledge = history.knowledgeChecks.filter(matches)
    const manager = history.managerFeedback.filter(matches)
    return <article className="panel progress-training" key={course.id}><div className="progress-training-heading"><div><p className="eyebrow">{course.area}</p><h3>{course.title}</h3></div><div className="progress-training-completion"><strong>{course.progress}% concluído</strong><ProgressBar value={course.progress} /></div></div><div className="progress-history-grid"><ProgressHistory title="Evolução do quiz" records={quizzes} category="quiz" /><ProgressHistory title="Teste de conhecimento com IA" records={knowledge} category="knowledge" /><ProgressHistory title="Feedback do gestor" records={manager} category="manager" /></div></article>
  })}{!loading && !error && courses.length === 0 && <section className="panel material-empty">Nenhum treinamento disponível para acompanhar.</section>}</>
}


function Assessments({ notify }: { notify: (message: string) => void }) { return <ListPage eyebrow="Avalie seu desempenho" title="Avaliações" description="Consulte suas avaliações teóricas e práticas." tabs={['Todas', 'Pendentes', 'Aprovadas', 'Reprovadas']}><div className="assessment-list">{[['Boas Práticas na Cozinha', 'Quiz', '10/05/2025', 'Aprovado', '9,0'], ['Atendimento no Balcão', 'Prática', '12/05/2025', 'Em análise', '—'], ['Segurança Alimentar', 'Quiz', 'Pendente', 'Pendente', '—']].map(row => <div className="assessment-row" key={row[0]}><div><strong>{row[0]}</strong><small>{row[1]}</small></div><span>{row[2]}</span><Status value={row[3]} /><strong>{row[4]}</strong><button className="small-button ghost" onClick={() => notify('Abrindo resultado da avaliação')}>{row[3] === 'Aprovado' ? 'Ver resultado' : 'Ver detalhes'}</button></div>)}</div></ListPage> }

type QuizAssessment = { courseId: string | null; courseTitle: string; score: number; submittedAt: string }
type EarnedCertificate = { course: string; date: string; hours: string; score: number; summary: string; contents: string[] }

function Certificates({ notify, courses }: { notify: (message: string) => void; courses: Course[] }) {
  const { user, activeCompany } = useAuth()
  const [certificates, setCertificates] = useState<EarnedCertificate[]>([])
  const [selected, setSelected] = useState<EarnedCertificate | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    api.get<QuizAssessment[]>('/api/assessments/mine').then(assessments => {
      if (!active) return
      const earned = courses.flatMap(course => {
        if (course.progress < 100) return []
        const qualifyingAssessments = assessments.filter(assessment =>
          assessment.score >= 90
          && (assessment.courseId === course.id || (!assessment.courseId && assessment.courseTitle === course.title)),
        )
        if (!qualifyingAssessments.length) return []
        const bestAssessment = qualifyingAssessments.reduce((best, assessment) => assessment.score > best.score ? assessment : best)
        const completionDate = course.completedAt ?? bestAssessment.submittedAt
        return [{
          course: course.title,
          date: new Date(completionDate).toLocaleDateString('pt-BR'),
          hours: course.duration,
          score: bestAssessment.score,
          summary: course.description,
          contents: course.videos.map(video => video.title),
        }]
      })
      setCertificates(earned)
    }).catch(loadError => {
      if (active) setError(loadError instanceof ApiError ? loadError.message : 'Não foi possível carregar seus certificados.')
    }).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [courses])

  return <>
    <ListPage eyebrow="Conquistas desbloqueadas" title="Certificados" description="Certificados liberados ao concluir o treinamento com aproveitamento mínimo de 90%.">
      <div className="info-banner"><span>i</span><div><strong>Certificados gerados automaticamente</strong><p>Conclua todas as aulas e alcance pelo menos 90% no quiz do treinamento.</p></div></div>
      <div className="certificate-grid">
        {loading && <section className="panel material-empty">Carregando certificados...</section>}
        {error && <div className="form-alert">{error}</div>}
        {!loading && !error && certificates.map(item => <article className="certificate-card" key={item.course}>
          <span className="certificate-seal">✦</span>
          <div><p className="eyebrow">Certificado de conclusão</p><h3>{item.course}</h3><small>Concluído em {item.date} • {item.hours} • Aproveitamento: {item.score}%</small></div>
          <button className="secondary" onClick={() => setSelected(item)}>Visualizar certificado</button>
        </article>)}
        {!loading && !error && certificates.length === 0 && <section className="panel material-empty">Nenhum certificado disponível. Conclua um treinamento e obtenha 90% ou mais no quiz para liberar o certificado.</section>}
      </div>
    </ListPage>
    {selected && <CertificatePreview course={selected.course} date={selected.date} hours={selected.hours} score={selected.score} summary={selected.summary} contents={selected.contents} user={user} company={activeCompany} onClose={() => setSelected(null)} notify={notify} />}
  </>
}

type TeamCertificate = { id: string; collaborator: string; email: string; training: string; completedAt: string; expiresAt: string; validityDays: number }

function certificateCalendarDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return new Date(year, month - 1, day)
}

function TeamCertificates() {
  const [items, setItems] = useState<TeamCertificate[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get<TeamCertificate[]>('/api/trainings/certificates/team').then(data => {
      if (active) setItems(data)
    }).catch(loadError => {
      if (active) setError(loadError instanceof ApiError ? loadError.message : 'Não foi possível carregar os certificados dos colaboradores.')
    }).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const soonLimit = new Date(today)
  soonLimit.setDate(soonLimit.getDate() + 30)
  const expired = items.filter(item => certificateCalendarDate(item.expiresAt) < today)
  const expiringSoon = items.filter(item => {
    const date = certificateCalendarDate(item.expiresAt)
    return date >= today && date <= soonLimit
  })
  const valid = items.filter(item => certificateCalendarDate(item.expiresAt) > soonLimit)

  function group(title: string, description: string, certificates: TeamCertificate[], status: 'Vencido' | 'Vence em breve' | 'Válido') {
    return <section className="team-certificate-section"><div className="section-heading"><div><h3>{title}</h3><p>{description}</p></div><span className="status">{certificates.length}</span></div>{certificates.length
      ? <div className="certificate-grid">{certificates.map(item => <article className="certificate-card" key={item.id}><span className="certificate-seal">{status === 'Vencido' ? '!' : '✓'}</span><div><p className="eyebrow">{status}</p><h3>{item.training}</h3><small>{item.collaborator} • {item.email}</small><small>Concluído em {certificateCalendarDate(item.completedAt).toLocaleDateString('pt-BR')} • Válido até {certificateCalendarDate(item.expiresAt).toLocaleDateString('pt-BR')}</small></div></article>)}</div>
      : <section className="panel material-empty">Nenhum certificado nesta categoria.</section>}</section>
  }

  return <ListPage eyebrow="Acompanhamento da equipe" title="Validade dos certificados" description="Acompanhe os certificados de treinamentos concluídos pelos colaboradores. Os certificados próximos do vencimento são os que vencem em até 30 dias.">
    {loading && <section className="panel material-empty">Carregando certificados dos colaboradores...</section>}
    {error && <div className="form-alert">{error}</div>}
    {!loading && !error && <>{group('Certificados vencidos', 'Precisam de um novo treinamento para renovar a validade.', expired, 'Vencido')}{group('Vencem em breve', 'Certificados que vencem nos próximos 30 dias.', expiringSoon, 'Vence em breve')}{group('Certificados válidos', 'Treinamentos concluídos com certificados ainda válidos.', valid, 'Válido')}</>}
  </ListPage>
}

function CertificatePreview({ course, date, hours, score, summary, contents, user, company, onClose, notify }: {
  course: string
  date: string
  hours: string
  score: number
  summary: string
  contents: string[]
  user: { nome: string; email: string } | null
  company: { nomeFantasia: string; razaoSocial: string; cnpj: string | null; cargo: string | null } | null
  onClose: () => void
  notify: (message: string) => void
}) {
  const holder = user?.nome ?? 'Colaborador'
  const companyName = company?.nomeFantasia ?? 'Infinity Code'
  const issueDate = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
  return createPortal(<div className="certificate-overlay" role="dialog" aria-modal="true" aria-label="Certificado de conclusão">
    <div className="certificate-modal">
      <div className="certificate-toolbar">
        <div><strong>Prévia do certificado</strong><small>{course}</small></div>
        <div className="certificate-toolbar-actions">
          <button className="secondary" onClick={onClose}>Fechar</button>
          <button className="primary" onClick={() => { notify('Abrindo impressão — escolha "Salvar como PDF"'); window.print() }}>Imprimir / Salvar PDF</button>
        </div>
      </div>
      <div className="certificate-document">
        <div className="certificate-frame">
          <span className="certificate-corner corner-tl" /><span className="certificate-corner corner-tr" />
          <span className="certificate-corner corner-bl" /><span className="certificate-corner corner-br" />
          <div className="certificate-brand">INFINITY<br /><span>CODE</span></div>
          <p className="certificate-kicker">Certificado de conclusão</p>
          <h2 className="certificate-heading">Certificamos que</h2>
          <p className="certificate-name">{holder}</p>
          <p className="certificate-text">concluiu com êxito o treinamento</p>
          <h3 className="certificate-course">{course}</h3>
          <p className="certificate-text certificate-description">
            com carga horária de <strong>{hours}</strong> e aproveitamento de <strong>{score}%</strong>, promovido por <strong>{companyName}</strong>
            {company?.cnpj ? ` — CNPJ ${company.cnpj}` : ''}.
          </p>
          <div className="certificate-course-content"><strong>Conteúdo programático</strong>{summary && <p>{summary}</p>}<ul>{contents.map((content, index) => <li key={`${content}-${index}`}>{content}</li>)}</ul></div>
          <div className="certificate-footer">
            <div className="certificate-meta">
              <span><small>Colaborador</small><strong>{user?.email ?? 'colaborador@infinitycode.com'}</strong></span>
              <span><small>Cargo</small><strong>{company?.cargo ?? 'Colaborador'}</strong></span>
              <span><small>Conclusão</small><strong>{date}</strong></span>
              <span><small>Emissão</small><strong>{issueDate}</strong></span>
            </div>
            <div className="certificate-signature">
              <span className="certificate-signature-script">Luiz Eduardo Guarino de Vasconcelos</span>
              <span className="certificate-signature-line" />
              <strong>Luiz Eduardo Guarino de Vasconcelos</strong>
              <small>Diretor</small>
            </div>
          </div>
          <p className="certificate-legal">{company?.razaoSocial ?? 'Infinity Code Desenvolvimento LTDA'} • Certificado emitido eletronicamente pela plataforma Infinity Code.</p>
        </div>
      </div>
    </div>
  </div>, document.body)
}

type NotificationItem = { id: string; title: string; message: string; createdAt: string }

function Notifications({ notify }: { notify: (message: string) => void }) {
  const [items, setItems] = useState<NotificationItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get<NotificationItem[]>('/api/notifications').then(data => {
      if (active) setItems(data)
    }).catch(loadError => {
      if (active) setError(loadError instanceof ApiError ? loadError.message : 'Não foi possível carregar as notificações.')
    }).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [])

  return <ListPage eyebrow="Central de avisos" title="Notificações" description="Acompanhe as novidades da sua jornada."><div className="notification-actions"><div className="tabs"><button className="tab active">Todas</button><button className="tab">Não lidas</button><button className="tab">Lidas</button></div><button className="secondary" onClick={() => notify('Todas as notificações foram marcadas como lidas')}>Marcar todas como lidas</button></div>{error && <div className="form-alert">{error}</div>}<section className="panel notifications-list">{loading && <div className="material-empty">Carregando notificações...</div>}{!loading && !error && items.map(item => <div className="notification-row" key={item.id}><span className="unread-dot" /><div><strong>{item.title}</strong><p>{item.message}</p></div><time>{new Date(item.createdAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</time><span className="muted">›</span></div>)}{!loading && !error && items.length === 0 && <div className="material-empty">Nenhuma notificação disponível.</div>}</section></ListPage>
}
function Profile({ notify }: { notify: (message: string) => void }) {
  const { user, activeCompany, updateProfile } = useAuth()
  const [editing, setEditing] = useState(false)
  const [nome, setNome] = useState(user?.nome ?? '')
  const [telefone, setTelefone] = useState(user?.telefone ?? '')
  const [fotoUrl, setFotoUrl] = useState(user?.fotoUrl ?? null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  async function handlePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 2 * 1024 * 1024) {
      setError('Escolha uma imagem de até 2 MB.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setFotoUrl(String(reader.result))
    reader.readAsDataURL(file)
  }

  async function save() {
    if (!nome.trim()) {
      setError('Informe seu nome.')
      return
    }
    if (telefone && telefone.replace(/\D/g, '').length < 10) {
      setError('Informe um telefone válido com DDD.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await updateProfile({ nome: nome.trim(), telefone: telefone.trim(), fotoUrl })
      setEditing(false)
      notify('Perfil atualizado com sucesso.')
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Não foi possível atualizar o perfil.')
    } finally {
      setSaving(false)
    }
  }

  return <><div className="page-intro"><div><p className="eyebrow">Sua conta</p><h2>Meu perfil</h2><p>Gerencie seus dados pessoais, foto e empresa atual.</p></div></div><div className="profile-layout"><div className="profile-side"><div className="profile-avatar">{fotoUrl ? <img src={fotoUrl} alt={`Foto de ${nome}`} /> : initials(nome || 'Usuário')}</div>{editing && <><input ref={fileInput} className="profile-file-input" type="file" accept="image/*" onChange={handlePhoto} /><button className="secondary profile-photo-button" onClick={() => fileInput.current?.click()}>Alterar foto</button>{fotoUrl && <button className="text-button" onClick={() => setFotoUrl(null)}>Remover foto</button>}</>}</div><div className="profile-sections"><section className="panel profile-panel"><div className="section-heading"><h3>Dados pessoais</h3>{editing ? <div className="profile-actions"><button className="secondary" onClick={() => { setEditing(false); setNome(user?.nome ?? ''); setTelefone(user?.telefone ?? ''); setFotoUrl(user?.fotoUrl ?? null); setError('') }}>Cancelar</button><button className="form-submit" disabled={saving} onClick={save}>{saving ? 'Salvando...' : 'Salvar alterações'}</button></div> : <button className="secondary" onClick={() => setEditing(true)}>Editar perfil</button>}</div>{error && <div className="form-alert">{error}</div>}{editing ? <div className="profile-edit-grid"><label className="field"><span>Nome completo</span><input className="input" value={nome} onChange={event => setNome(event.target.value)} /></label><label className="field"><span>Telefone</span><input className="input" value={telefone} onChange={event => setTelefone(event.target.value)} placeholder="(00) 00000-0000" /></label></div> : <><div className="detail-row"><span>Nome</span><strong>{user?.nome}</strong></div><div className="detail-row"><span>E-mail</span><strong>{user?.email}</strong></div><div className="detail-row"><span>Telefone</span><strong>{user?.telefone || 'Não informado'}</strong></div></>}</section><section className="panel profile-panel"><div className="section-heading"><h3>Empresa atual</h3><span className="status ativo">Vínculo ativo</span></div><div className="company-profile-card"><div className="company-profile-logo">{initials(activeCompany?.nomeFantasia ?? 'IC')}</div><div><strong>{activeCompany?.nomeFantasia ?? 'Nenhuma empresa selecionada'}</strong><small>{activeCompany?.razaoSocial ?? 'Selecione uma empresa para visualizar seus dados'}</small></div></div>{activeCompany && <><div className="detail-row"><span>Cargo</span><strong>{activeCompany.cargo || 'Não informado'}</strong></div><div className="detail-row"><span>Permissão</span><strong>{activeCompany.papel}</strong></div><div className="detail-row"><span>CNPJ</span><strong>{activeCompany.cnpj || 'Não informado'}</strong></div></>}</section><section className="panel profile-panel"><div className="section-heading"><h3>Dados de acesso</h3><button className="secondary" onClick={() => notify('Use “Esqueci minha senha” na tela de login para alterar sua senha.')}>Alterar senha</button></div><div className="detail-row"><span>E-mail de acesso</span><strong>{user?.email}</strong></div><div className="detail-row"><span>Senha</span><strong>••••••••</strong></div></section></div></div></>
}

type MipPhoto = { nome: string; legenda: string; dados: string }
type Material = { id: string; titulo: string; descricao: string | null; tipo: 'POP' | 'MIP' | 'FICHA_TECNICA'; versao: number; codigo: string | null; categoria: string | null; rendimento: string | null; conteudo: string | null; ingredientes: string | null; montagemPorcionamento: string | null; conservacao: string | null; urlDocumento: string | null; fotos?: MipPhoto[] | null }

function Products({ notify, canManage }: { notify: (message: string) => void; canManage: boolean }) {
  return <MaterialsPage type="FICHA_TECNICA" title="Fichas técnicas dos produtos" eyebrow="Base de conhecimento" description="Selecione um produto para consultar sua ficha técnica." notify={notify} canManage={canManage} />
}

function Pops({ notify, canManage }: { notify: (message: string) => void; canManage: boolean }) {
  return <MaterialsPage type="POP" title="Selecionar POP" eyebrow="Procedimentos operacionais" description="Escolha um procedimento para consultar." notify={notify} canManage={canManage} />
}

function Mips({ notify, canManage }: { notify: (message: string) => void; canManage: boolean }) {
  return <MaterialsPage type="MIP" title="Manuais internos de procedimento" eyebrow="Documentação interna" description="Consulte os manuais internos de procedimento da empresa." notify={notify} canManage={canManage} />
}

type ViewHistoryItem = { id: string; materialId: string; titulo: string; tipo: 'POP' | 'MIP' | 'FICHA_TECNICA'; codigo: string | null; categoria: string | null; versao: number; visualizadoEm: string }

function ViewHistory() {
  const [items, setItems] = useState<ViewHistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get<ViewHistoryItem[]>('/api/history/views').then(setItems).catch(error => {
      setError(error instanceof ApiError ? error.message : 'Não foi possível carregar o histórico.')
    }).finally(() => setLoading(false))
  }, [])

  function formatDate(value: string) {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
  }

  return <div className="history-page"><div className="page-intro"><div><p className="eyebrow">Acompanhamento pessoal</p><h2>Histórico de visualizações</h2><p>Consulte os POPs e fichas técnicas que você acessou.</p></div></div>{error && <div className="form-alert material-alert">{error}</div>}{loading ? <section className="panel material-empty">Carregando histórico...</section> : items.length === 0 ? <section className="panel material-empty">Você ainda não visualizou nenhum POP ou ficha técnica.</section> : <section className="panel history-panel"><div className="history-table history-head"><span>Documento</span><span>Tipo</span><span>Categoria</span><span>Versão visualizada</span><span>Data e hora</span></div>{items.map(item => <div className="history-table history-row" key={item.id}><div><strong>{item.titulo}</strong><small>{item.codigo || 'Código não informado'}</small></div><span className="history-type">{item.tipo === 'POP' ? 'POP' : 'Ficha técnica'}</span><span>{item.categoria || 'Não informada'}</span><strong>v{item.versao}</strong><time dateTime={item.visualizadoEm}>{formatDate(item.visualizadoEm)}</time></div>)}</section>}</div>
}

function MaterialsPage({ type, title, eyebrow, description, notify, canManage }: { type: 'POP' | 'MIP' | 'FICHA_TECNICA'; title: string; eyebrow: string; description: string; notify: (message: string) => void; canManage: boolean }) {
  const [materials, setMaterials] = useState<Material[]>([])
  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null)
  const [editingMaterial, setEditingMaterial] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get<Material[]>('/api/materials').then(data => {
      if (active) setMaterials(data.filter(item => item.tipo === type))
    }).catch(error => {
      if (active) setError(error instanceof ApiError ? error.message : 'Não foi possível carregar os materiais.')
    }).finally(() => active && setLoading(false))
    return () => { active = false }
  }, [type])

  function addMaterial(material: Material) {
    setMaterials(current => [material, ...current])
    setShowForm(false)
    notify(`${type === 'POP' ? 'POP' : type === 'MIP' ? 'MIP' : 'Ficha técnica'} criado com sucesso.`)
  }

  function updateMaterial(material: Material) {
    setMaterials(current => current.map(item => item.id === material.id ? material : item))
    setSelectedMaterial(material)
    setEditingMaterial(false)
    notify(`${type === 'POP' ? 'POP' : type === 'MIP' ? 'MIP' : 'Ficha técnica'} atualizado com sucesso.`)
  }

  async function openMaterial(material: Material) {
    try {
      await api.post(`/api/history/views/${material.id}`, {})
      setSelectedMaterial(material)
    } catch (error) {
      setError(error instanceof ApiError ? error.message : 'Não foi possível registrar a visualização.')
    }
  }

  if (selectedMaterial) {
    return editingMaterial
      ? <MaterialForm type={type} initialMaterial={selectedMaterial} onCreated={updateMaterial} onError={setError} onCancel={() => setEditingMaterial(false)} />
      : <MaterialViewer material={selectedMaterial} type={type} canManage={canManage} onEdit={() => setEditingMaterial(true)} onBack={() => setSelectedMaterial(null)} />
  }

  const materialLabel = type === 'POP' ? 'POP' : type === 'MIP' ? 'MIP' : 'ficha técnica'
  return <><div className="page-intro"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2><p>{description}</p></div>{canManage && <button className="primary material-create-button" onClick={() => setShowForm(current => !current)}>{showForm ? 'Fechar formulário' : `Criar ${materialLabel}`} <span>+</span></button>}</div>{showForm && <MaterialForm type={type} onCreated={addMaterial} onError={setError} />}{error && <div className="form-alert material-alert">{error}</div>}{loading ? <section className="panel material-empty">Carregando materiais...</section> : <div className={type === 'POP' ? 'pop-list' : 'product-grid'}>{materials.length ? materials.map(material => <MaterialCard key={material.id} material={material} type={type} onOpen={openMaterial} />) : <section className="panel material-empty">Nenhum {materialLabel} cadastrado para esta empresa.</section>}</div>}</>
}

function MaterialForm({ type, initialMaterial, onCreated, onError, onCancel }: { type: 'POP' | 'MIP' | 'FICHA_TECNICA'; initialMaterial?: Material; onCreated: (material: Material) => void; onError: (message: string) => void; onCancel?: () => void }) {
  const [form, setForm] = useState({ titulo: initialMaterial?.titulo ?? '', codigo: initialMaterial?.codigo ?? '', categoria: initialMaterial?.categoria ?? '', rendimento: initialMaterial?.rendimento ?? '', descricao: initialMaterial?.descricao ?? '', conteudo: initialMaterial?.conteudo ?? '', ingredientes: initialMaterial?.ingredientes ?? '', montagemPorcionamento: initialMaterial?.montagemPorcionamento ?? '', conservacao: initialMaterial?.conservacao ?? '', urlDocumento: initialMaterial?.urlDocumento ?? '', fotos: (initialMaterial?.fotos ?? []) as MipPhoto[] })
  const [saving, setSaving] = useState(false)
  const [recording, setRecording] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [generating, setGenerating] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const formRef = useRef<HTMLFormElement | null>(null)
  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const liveSessionRef = useRef<Session | null>(null)
  const liveMicStreamRef = useRef<MediaStream | null>(null)
  const liveInputContextRef = useRef<AudioContext | null>(null)
  const liveProcessorRef = useRef<ScriptProcessorNode | null>(null)
  const liveOutputContextRef = useRef<AudioContext | null>(null)
  const liveOutputQueueRef = useRef<number>(0)
  const liveTranscriptRef = useRef('')
  const liveUserDraftRef = useRef('')
  const liveAssistantDraftRef = useRef('')
  const [liveConnected, setLiveConnected] = useState(false)
  const [liveListening, setLiveListening] = useState(false)
  const [liveThinking, setLiveThinking] = useState(false)
  const [liveChatOpen, setLiveChatOpen] = useState(false)
  const [liveMessages, setLiveMessages] = useState<{ role: 'assistant' | 'user'; text: string }[]>([])
  const liveMessagesEndRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    liveMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [liveMessages])
  useEffect(() => {
    if (!liveChatOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeLiveChatModal()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [liveChatOpen])
  const update = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }))
  async function resizeMipPhoto(file: File): Promise<MipPhoto> {
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('Não foi possível ler a foto selecionada.'))
      reader.readAsDataURL(file)
    })
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('A foto selecionada é inválida.'))
      element.src = data
    })
    const maxWidth = 1600
    const maxHeight = 1600
    const scale = Math.min(1, maxWidth / image.width, maxHeight / image.height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * scale)
    canvas.height = Math.round(image.height * scale)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Não foi possível processar a foto.')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return { nome: file.name, legenda: '', dados: canvas.toDataURL('image/jpeg', 0.78) }
  }
  async function addMipPhotos(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    if (!files.length) return
    if (form.fotos.length + files.length > 12) {
      onError('Um MIP pode conter no máximo 12 fotos.')
      event.target.value = ''
      return
    }
    try {
      const photos = await Promise.all(files.map(resizeMipPhoto))
      setForm(current => ({ ...current, fotos: [...current.fotos, ...photos] }))
      onError('')
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível adicionar as fotos.')
    } finally {
      event.target.value = ''
    }
  }
  function float32ToBase64(values: Float32Array) {
    const pcm = new Int16Array(values.length)
    for (let index = 0; index < values.length; index += 1) {
      const value = Math.max(-1, Math.min(1, values[index]))
      pcm[index] = value < 0 ? value * 0x8000 : value * 0x7fff
    }
    const bytes = new Uint8Array(pcm.buffer)
    let binary = ''
    const chunkSize = 0x8000
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
    }
    return btoa(binary)
  }
  async function playLivePcm(base64: string) {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
    const samples = new Int16Array(bytes.buffer)
    const context = liveOutputContextRef.current ?? new AudioContext({ sampleRate: 24000 })
    liveOutputContextRef.current = context
    await context.resume()
    const buffer = context.createBuffer(1, samples.length, 24000)
    const channel = buffer.getChannelData(0)
    for (let index = 0; index < samples.length; index += 1) {
      channel[index] = samples[index] / (samples[index] < 0 ? 0x8000 : 0x7fff)
    }
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    const startAt = Math.max(context.currentTime, liveOutputQueueRef.current)
    source.start(startAt)
    liveOutputQueueRef.current = startAt + buffer.duration
  }
  async function startLiveMipChat() {
    if (liveConnected) return
    setLiveThinking(true)
    liveUserDraftRef.current = ''
    liveAssistantDraftRef.current = ''
    setLiveMessages([])
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Este navegador não permite acesso ao microfone. Use Chrome ou Edge em localhost ou em uma conexão HTTPS.')
      }
      if (!window.isSecureContext) {
        throw new Error('O microfone exige HTTPS ou localhost. Abra o aplicativo usando http://localhost:5173.')
      }

      let stream: MediaStream
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: false,
        })
      } catch (error) {
        const microphoneError = error as DOMException
        if (microphoneError.name === 'NotAllowedError' || microphoneError.name === 'PermissionDeniedError') {
          throw new Error('Permissão do microfone negada. Clique no ícone de cadeado na barra do navegador e permita o acesso ao microfone.')
        }
        if (microphoneError.name === 'NotFoundError' || microphoneError.name === 'DevicesNotFoundError') {
          throw new Error('Nenhum microfone foi encontrado. Conecte um dispositivo e tente novamente.')
        }
        if (microphoneError.name === 'NotReadableError' || microphoneError.name === 'TrackStartError') {
          throw new Error('O microfone está sendo usado por outro aplicativo ou está indisponível. Feche o aplicativo que o utiliza e tente novamente.')
        }
        throw new Error('Não foi possível acessar o microfone. Verifique as permissões e o dispositivo.')
      }

      liveMicStreamRef.current = stream
      const response = await api.post<{ token: string; modelo: string }>('/api/materials/live-mip-token', {})
      const ai = new GoogleGenAI({
        apiKey: response.token,
        httpOptions: { apiVersion: 'v1beta' },
      })
      const session = await ai.live.connect({
        model: response.modelo,
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          temperature: 0.4,
          systemInstruction: `Você é um assistente para criar MIP (Manual Interno de Procedimento). MIP aqui significa documento operacional interno de uma empresa, descrevendo como executar um procedimento de trabalho. NÃO é produto, NÃO é medicamento, NÃO é item terapêutico e NÃO tem relação com saúde/tratamentos.
            Conduza a entrevista em português do Brasil, com tom profissional e objetivo, fazendo somente uma pergunta por vez.
            Comece perguntando: "Qual procedimento interno você quer documentar no MIP e em qual contexto ele é realizado?" Depois, pergunte apenas detalhes faltantes: objetivo, quando/onde se aplica, responsáveis, materiais/recursos, etapas, cuidados de segurança/qualidade e registros.
            Baseie-se somente no que a pessoa disser. Não presuma ramo, empresa, produto ou serviço.
            É proibido mencionar ou perguntar sobre princípio ativo, indicação terapêutica, medicamentos, tratamentos, produtos terapêuticos, saúde clínica ou qualquer assunto não citado pela pessoa.
            Se a pessoa não souber um detalhe, aceite "[A definir]" e prossiga.
            Quando tiver o essencial, resuma brevemente, pergunte se falta algo e, após confirmação, diga que o MIP está pronto para revisão e que a pessoa pode clicar em "Criar MIP e abrir para edição".`,
        },
        callbacks: {
          onopen: () => setLiveConnected(true),
          onmessage: message => {
            const payload = message as unknown as {
              serverContent?: {
                inputTranscription?: { text?: string }
                outputTranscription?: { text?: string }
                turnComplete?: boolean
                modelTurn?: { parts?: { inlineData?: { data?: string; mimeType?: string } }[] }
              }
            }
            const content = payload.serverContent
            if (!content) return
            if (content.inputTranscription?.text) {
              const text = content.inputTranscription.text
              const previous = liveUserDraftRef.current
              const isCumulative = previous.length > 0 && text.startsWith(previous)
              const transcriptDelta = isCumulative ? text.slice(previous.length) : text
              const next = isCumulative ? text : `${previous}${previous && !/[\s.,!?;:]$/.test(previous) ? ' ' : ''}${text}`
              liveUserDraftRef.current = next
              liveTranscriptRef.current = `${liveTranscriptRef.current}${liveTranscriptRef.current && transcriptDelta && !/[\s.,!?;:]$/.test(liveTranscriptRef.current) ? ' ' : ''}${transcriptDelta}`
              setLiveMessages(current => {
                const last = current[current.length - 1]
                return last?.role === 'user' && !last.text.startsWith('Conversa iniciada.')
                  ? [...current.slice(0, -1), { role: 'user', text: next }]
                  : [...current, { role: 'user', text }]
              })
            }
            if (content.outputTranscription?.text) {
              const text = content.outputTranscription.text
              const previous = liveAssistantDraftRef.current
              const next = text.startsWith(previous) ? text : `${previous}${previous && !/[\s.,!?;:]$/.test(previous) ? ' ' : ''}${text}`
              liveAssistantDraftRef.current = next
              setLiveMessages(current => {
                const last = current[current.length - 1]
                return last?.role === 'assistant'
                  ? [...current.slice(0, -1), { role: 'assistant', text: next }]
                  : [...current, { role: 'assistant', text: next }]
              })
            }
            if (content.turnComplete) {
              liveUserDraftRef.current = ''
              liveAssistantDraftRef.current = ''
            }
            for (const part of content.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) void playLivePcm(part.inlineData.data)
            }
          },
          onerror: event => {
            console.error('Erro da sessão Live do Gemini:', event)
            onError('Não foi possível manter o bate-papo por voz com o Gemini.')
            setLiveConnected(false)
            setLiveListening(false)
          },
          onclose: event => {
            console.warn('Sessão Live encerrada:', event)
            const reason = event?.reason ? ` Motivo: ${event.reason}.` : ''
            if (event?.code && event.code !== 1000) {
              onError(`A conversa por voz foi encerrada pelo servidor (código ${event.code}).${reason}`)
            }
            liveProcessorRef.current?.disconnect()
            liveProcessorRef.current = null
            liveMicStreamRef.current?.getTracks().forEach(track => track.stop())
            liveMicStreamRef.current = null
            void liveInputContextRef.current?.close()
            liveInputContextRef.current = null
            setLiveConnected(false)
            setLiveListening(false)
          },
        },
      })
      liveSessionRef.current = session
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: 'Inicie a entrevista para criar um MIP (Manual Interno de Procedimento operacional de trabalho). Pergunte qual procedimento interno será documentado. Não pergunte sobre produtos, medicamentos, princípio ativo, indicação terapêutica ou saúde.' }] }],
        turnComplete: true,
      })
      if (!stream) throw new Error('O microfone não está disponível.')
      const context = new AudioContext({ sampleRate: 16000 })
      liveInputContextRef.current = context
      await context.resume()
      const source = context.createMediaStreamSource(stream)
      const processor = context.createScriptProcessor(4096, 1, 1)
      liveProcessorRef.current = processor
      processor.onaudioprocess = event => {
        const data = float32ToBase64(event.inputBuffer.getChannelData(0))
        session.sendRealtimeInput({ audio: { data, mimeType: 'audio/pcm;rate=16000' } })
      }
      source.connect(processor)
      processor.connect(context.destination)
      setLiveListening(true)
    } catch (error) {
      liveProcessorRef.current?.disconnect()
      liveProcessorRef.current = null
      liveMicStreamRef.current?.getTracks().forEach(track => track.stop())
      liveMicStreamRef.current = null
      void liveInputContextRef.current?.close()
      liveInputContextRef.current = null
      liveSessionRef.current?.close()
      liveSessionRef.current = null
      setLiveListening(false)
      setLiveConnected(false)
      console.error('Falha ao iniciar o bate-papo Live:', error)
      onError(error instanceof ApiError ? error.message : error instanceof Error ? error.message : 'Não foi possível iniciar o bate-papo por voz.')
    } finally {
      setLiveThinking(false)
    }
  }
  function stopLiveMipChat() {
    liveProcessorRef.current?.disconnect()
    liveProcessorRef.current = null
    liveMicStreamRef.current?.getTracks().forEach(track => track.stop())
    liveMicStreamRef.current = null
    void liveInputContextRef.current?.close()
    liveInputContextRef.current = null
    liveSessionRef.current?.close()
    liveSessionRef.current = null
    setLiveListening(false)
    setLiveConnected(false)
  }
  function openLiveChatModal() {
    setLiveChatOpen(true)
    if (!liveConnected && !liveThinking) {
      void startLiveMipChat()
    }
  }
  function closeLiveChatModal() {
    stopLiveMipChat()
    setLiveChatOpen(false)
  }
  async function createMipFromLiveChat() {
    const chatTranscript = liveMessages
      .filter(message => message.text !== 'Conectando ao assistente de MIP...')
      .map(message => `${message.role === 'assistant' ? 'ASSISTENTE' : 'USUÁRIO'}: ${message.text}`)
      .join('\n')
    const transcription = liveTranscriptRef.current.trim()
    const transcript = [chatTranscript, transcription ? `TRANSCRIÇÃO DA VOZ:\n${transcription}` : '']
      .filter(Boolean)
      .join('\n\n')
      .trim()
    if (!transcript) {
      onError('Converse com o assistente por voz ou texto antes de criar o MIP.')
      return
    }
    setGenerating(true)
    try {
      const response = await api.post<{ mip: { titulo: string; codigo: string; categoria: string; descricao: string; procedimento: string } }>('/api/materials/generate-mip', { transcricao: transcript })
      setForm(current => ({ ...current, titulo: response.mip.titulo, codigo: response.mip.codigo, categoria: response.mip.categoria, descricao: response.mip.descricao, conteudo: response.mip.procedimento }))
      onError('')
      closeLiveChatModal()
      requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    } catch (error) {
      onError(error instanceof ApiError ? error.message : 'Não foi possível criar o MIP com o bate-papo.')
    } finally {
      setGenerating(false)
    }
  }
  function toggleTranscript() {
    if (recording) {
      recognitionRef.current?.stop()
      setRecording(false)
      return
    }
    const SpeechRecognition = (window as Window & { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor }).SpeechRecognition
      ?? (window as Window & { webkitSpeechRecognition?: SpeechRecognitionConstructor }).webkitSpeechRecognition
    if (!SpeechRecognition) {
      onError('A transcrição em tempo real não é compatível com este navegador. Use o Google Chrome ou Edge.')
      return
    }
    const recognition = new SpeechRecognition()
    recognition.continuous = true
    recognition.interimResults = true
    recognition.lang = 'pt-BR'
    recognition.onresult = event => {
      let finalText = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        if (event.results[index].isFinal) finalText += event.results[index][0].transcript
      }
      if (finalText.trim()) setTranscript(current => `${current}${current ? ' ' : ''}${finalText.trim()}`)
    }
    recognition.onerror = () => {
      setRecording(false)
      onError('Não foi possível transcrever o áudio. Verifique a permissão do microfone.')
    }
    recognition.onend = () => setRecording(false)
    recognitionRef.current = recognition
    setTranscript('')
    recognition.start()
    setRecording(true)
  }
  async function generateDocument() {
    if (!transcript.trim()) {
      onError(`Grave ou informe uma transcrição antes de criar o ${materialName}.`)
      return
    }
    setGenerating(true)
    try {
      const response = await api.post<{ pop?: { titulo: string; codigo: string; categoria: string; descricao: string; procedimento: string }; mip?: { titulo: string; codigo: string; categoria: string; descricao: string; procedimento: string } }>(`/api/materials/generate-${type === 'MIP' ? 'mip' : 'pop'}`, { transcricao: transcript })
      const document = response[type === 'MIP' ? 'mip' : 'pop']
      if (!document) throw new Error(`A IA não retornou o ${materialName}.`)
      setForm(current => ({ ...current, titulo: document.titulo, codigo: document.codigo, categoria: document.categoria, descricao: document.descricao, conteudo: document.procedimento }))
      onError('')
    } catch (error) {
      onError(error instanceof ApiError ? error.message : `Não foi possível criar o ${materialName} com a IA.`)
    } finally {
      setGenerating(false)
    }
  }
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!form.titulo.trim() || !form.codigo.trim() || !form.categoria.trim() || !form.conteudo.trim()) {
      onError('Informe título, código, categoria e conteúdo.')
      return
    }
    setSaving(true)
    try {
      const data = initialMaterial
        ? await api.put<{ material: Material }>(`/api/materials/${initialMaterial.id}`, { ...form })
        : await api.post<{ material: Material }>('/api/materials', { ...form, tipo: type })
      onCreated(data.material)
    } catch (error) {
      onError(error instanceof ApiError ? error.message : 'Não foi possível criar o material.')
    } finally { setSaving(false) }
  }
  const materialName = type === 'POP' ? 'POP' : type === 'MIP' ? 'MIP' : 'ficha técnica'
  const mipPhotosSection = type === 'MIP' ? <section className="mip-photo-section field-wide"><div className="section-heading"><div><p className="eyebrow">Ilustrações do procedimento</p><h3>Fotos do MIP</h3><p>Adicione até 12 fotos e uma legenda para cada etapa ilustrada.</p></div><button className="secondary" type="button" onClick={() => photoInputRef.current?.click()}>Adicionar fotos</button></div><input ref={photoInputRef} className="mip-photo-input" type="file" accept="image/*" multiple onChange={addMipPhotos} /><div className="mip-photo-grid">{form.fotos.map((photo, index) => <div className="mip-photo-card" key={`${photo.nome}-${index}`}><img src={photo.dados} alt={photo.legenda || `Foto ${index + 1}`} /><input className="input" value={photo.legenda} onChange={event => setForm(current => ({ ...current, fotos: current.fotos.map((item, itemIndex) => itemIndex === index ? { ...item, legenda: event.target.value } : item) }))} placeholder={`Legenda da foto ${index + 1}`} /><button className="text-button" type="button" onClick={() => setForm(current => ({ ...current, fotos: current.fotos.filter((_, itemIndex) => itemIndex !== index) }))}>Remover</button></div>)}</div></section> : null
  const mipLiveChatSection = type === 'MIP' ? <section className="mip-live-chat-trigger field-wide"><div className="section-heading"><div><p className="eyebrow">Assistente de voz em tempo real</p><h3>Bate-papo com a IA para criar o MIP</h3><p>A IA fará perguntas, esclarecerá informações e aprimorará o procedimento com você.</p></div><button className="record-button" type="button" onClick={openLiveChatModal}>Iniciar bate-papo por voz</button></div></section> : null
  const mipLiveChatModal = liveChatOpen ? createPortal(
    <div className="mip-live-overlay" role="dialog" aria-modal="true" aria-label="Bate-papo com a IA para criar MIP" onMouseDown={event => { if (event.target === event.currentTarget) closeLiveChatModal() }}>
      <div className="mip-live-modal">
        <div className="mip-live-modal-head">
          <div><p className="eyebrow">Assistente de voz em tempo real</p><h3>Bate-papo para criar o MIP</h3><p className="muted">Após gerar, o rascunho será preenchido no formulário para você revisar antes de salvar.</p></div>
          <button className="practical-close" type="button" onClick={closeLiveChatModal} aria-label="Fechar bate-papo">×</button>
        </div>
        <div className="mip-live-chat-layout">
          <div className="mip-live-avatar">
            <video src="/wireframes/Robot_opening_eye_and_mouth_cb4650a0_t0-7.3.mp4" autoPlay loop muted playsInline aria-label="Assistente robô da IA" />
            <div className="mip-live-avatar-status"><span className={liveListening ? 'live-avatar-dot active' : 'live-avatar-dot'} />{liveListening ? 'Assistente ouvindo' : liveConnected ? 'Assistente conectado' : 'Assistente aguardando'}</div>
          </div>
          <div className="mip-live-conversation">
            <div className="mip-chat-messages" aria-live="polite" aria-label="Conversa por voz com a IA">
              {liveMessages.length > 0
                ? liveMessages.map((message, index) => <div className={`mip-chat-message ${message.role}`} key={index}><strong>{message.role === 'assistant' ? 'Gemini' : 'Você'}</strong><p>{message.text}</p></div>)
                : <div className="mip-chat-empty">Fale para iniciar a conversa. Suas falas e as respostas da IA aparecerão aqui.</div>}
              <div ref={liveMessagesEndRef} />
            </div>
          </div>
        </div>
        <div className="mip-live-modal-actions">
          <span className={liveListening ? 'live-status listening' : 'live-status'}>{liveListening ? '● Microfone conectado' : liveConnected ? 'Conversa ativa' : 'Microfone desligado'}</span>
          {liveConnected
            ? <button className="record-button recording" type="button" onClick={stopLiveMipChat}>Encerrar áudio</button>
            : <button className="record-button" type="button" onClick={startLiveMipChat} disabled={liveThinking}>{liveThinking ? 'Conectando...' : 'Iniciar conversa por voz'}</button>}
          <button className="primary mip-live-create-button" type="button" onClick={createMipFromLiveChat} disabled={generating || liveMessages.length === 0}>
            {generating ? 'Gerando rascunho do MIP...' : 'Criar MIP e abrir para edição'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  ) : null
  return <><form ref={formRef} className="panel material-form" onSubmit={submit}><div className="section-heading"><div><p className="eyebrow">Área administrativa</p><h3>{initialMaterial ? 'Editar' : 'Novo'} {materialName}</h3></div></div>{(type === 'POP' || type === 'MIP') && <section className="pop-ai-capture"><div className="section-heading"><div><p className="eyebrow">Assistente de IA</p><h3>Crie um {materialName} por áudio</h3><p>Grave o procedimento; a transcrição será usada para preencher um rascunho revisável.</p></div><button className={recording ? 'record-button recording' : 'record-button'} type="button" onClick={toggleTranscript}><span className="record-button-icon">{recording ? '■' : '●'}</span>{recording ? 'Parar transcrição' : 'Captar áudio'}</button></div><textarea className="input material-textarea" value={transcript} onChange={event => setTranscript(event.target.value)} rows={4} placeholder="A transcrição do áudio aparecerá aqui. Você também pode colar ou editar o texto." /><div className="form-actions"><button className="secondary" type="button" onClick={generateDocument} disabled={generating || recording || !transcript.trim()}>{generating ? `Criando ${materialName} com IA...` : `Criar ${materialName} através da transcrição`}</button></div></section>}{mipLiveChatSection}{mipPhotosSection}<div className="material-form-grid"><label className="field"><span>Título</span><input className="input" value={form.titulo} onChange={event => update('titulo', event.target.value)} /></label><label className="field"><span>Código</span><input className="input" value={form.codigo} onChange={event => update('codigo', event.target.value)} /></label><label className="field"><span>Categoria</span><input className="input" value={form.categoria} onChange={event => update('categoria', event.target.value)} placeholder={type === 'POP' ? 'Ex.: Higienização' : 'Ex.: Salgados'} /></label>{type === 'FICHA_TECNICA' && <label className="field"><span>Rendimento</span><input className="input" value={form.rendimento} onChange={event => update('rendimento', event.target.value)} placeholder="Ex.: 25 unidades" /></label>}<label className="field field-wide"><span>Descrição</span><input className="input" value={form.descricao} onChange={event => update('descricao', event.target.value)} /></label><label className="field field-wide"><span>{type === 'POP' ? 'Procedimento' : type === 'MIP' ? 'Conteúdo do manual' : 'Especificações'}</span><textarea className="input material-textarea" value={form.conteudo} onChange={event => setForm(current => ({ ...current, conteudo: event.target.value }))} rows={5} /></label>{type === 'FICHA_TECNICA' && <><label className="field field-wide"><span>Ingredientes</span><textarea className="input material-textarea" value={form.ingredientes} onChange={event => update('ingredientes', event.target.value)} rows={4} placeholder="Um ingrediente por linha" /></label><label className="field"><span>Montagem e porcionamento</span><textarea className="input material-textarea" value={form.montagemPorcionamento} onChange={event => update('montagemPorcionamento', event.target.value)} rows={4} /></label><label className="field"><span>Conservação</span><textarea className="input material-textarea" value={form.conservacao} onChange={event => update('conservacao', event.target.value)} rows={4} /></label></>}<label className="field field-wide"><span>Link do documento <small>(opcional)</small></span><input className="input" type="url" value={form.urlDocumento} onChange={event => update('urlDocumento', event.target.value)} placeholder="https://..." /></label></div><div className="form-actions">{onCancel && <button className="secondary" type="button" onClick={onCancel}>Cancelar</button>}<button className="form-submit" type="submit" disabled={saving}>{saving ? 'Salvando...' : initialMaterial ? 'Salvar alterações' : 'Salvar material'} <span>→</span></button></div></form>{mipLiveChatModal}</>
}

function MaterialCard({ material, type, onOpen }: { material: Material; type: 'POP' | 'MIP' | 'FICHA_TECNICA'; onOpen: (material: Material) => void }) {
  return <article className={type === 'POP' ? 'pop-card' : 'product-card'}><div className="product-image">{type === 'POP' ? '✧' : '♨'}</div><div className="product-name"><strong>{material.titulo}</strong><small>{material.codigo} · {material.descricao || 'Sem descrição'}</small></div><div><small>Versão</small><strong>v{material.versao}</strong></div><div><small>Conteúdo</small><strong>{material.conteudo ? `${material.conteudo.slice(0, 38)}${material.conteudo.length > 38 ? '...' : ''}` : '—'}</strong></div><Status value="Ativa" /><button className="small-button ghost" onClick={() => onOpen(material)}>{material.urlDocumento ? 'Abrir documento' : 'Ver detalhes'}</button></article>
}

function MaterialViewer({ material, type, canManage, onEdit, onBack }: { material: Material; type: 'POP' | 'MIP' | 'FICHA_TECNICA'; canManage: boolean; onEdit: () => void; onBack: () => void }) {
  const isPop = type === 'POP'; const isMip = type === 'MIP'
  const mipPhotos = Array.isArray(material.fotos) ? material.fotos : []
  return <div className="material-detail" aria-labelledby="material-detail-title">
    <div className="material-detail-header">
      <div><p className="eyebrow">{isPop ? 'Procedimento operacional padrão' : isMip ? 'Manual interno de procedimento' : 'Ficha técnica do produto'}</p><h2 id="material-detail-title">{material.titulo}</h2><Status value="Ativa" /></div>
      <div className="material-detail-actions">{canManage && <button className="secondary" onClick={onEdit}>Editar {isPop ? 'POP' : isMip ? 'MIP' : 'ficha'}</button>}{material.urlDocumento && <a className="secondary" href={material.urlDocumento} target="_blank" rel="noreferrer">Abrir documento <span>↗</span></a>}<button className="primary" onClick={onBack}>← Voltar para {isPop ? 'POPs' : isMip ? 'MIPs' : 'produtos'}</button></div>
    </div>
    <section className="panel material-info-panel"><h3>Informações gerais</h3><div className="material-info-grid">{(!isPop && !isMip) && <MaterialInfo icon="◉" label="Rendimento" value={material.rendimento || 'Não informado'} />}<MaterialInfo icon="⌑" label="Código" value={material.codigo || 'Não informado'} /><MaterialInfo icon="◇" label="Categoria" value={material.categoria || 'Não informada'} /><MaterialInfo icon="◷" label="Versão" value={`v${material.versao}`} /><MaterialInfo icon="▣" label="Tipo" value={isPop ? 'POP' : isMip ? 'MIP' : 'Ficha técnica'} /><MaterialInfo icon="✓" label="Status" value="Ativa" /></div></section>
    <div className="material-detail-grid">
      <section className="panel material-detail-card"><h3>{isPop ? 'Objetivo do procedimento' : 'Descrição do produto'}</h3><div className="material-detail-icon">{isPop ? '◎' : '♨'}</div><p>{material.descricao || 'Nenhuma descrição informada.'}</p></section>
      <section className="panel material-detail-card"><h3>{isPop ? 'Modo de fazer' : 'Especificações técnicas'}</h3><div className="material-detail-icon">{isPop ? '☷' : '≡'}</div><div className="material-detail-content">{material.conteudo || 'Nenhum conteúdo informado.'}</div></section>
      {(!isPop && !isMip) && <><section className="panel material-detail-card"><h3>Ingredientes</h3><div className="material-detail-icon">♧</div><div className="material-detail-content">{material.ingredientes || 'Nenhum ingrediente informado.'}</div></section><section className="panel material-detail-card"><h3>Montagem e porcionamento</h3><div className="material-detail-icon">⚖</div><div className="material-detail-content">{material.montagemPorcionamento || 'Nenhuma informação de montagem e porcionamento.'}</div></section><section className="panel material-detail-card"><h3>Conservação</h3><div className="material-detail-icon">▣</div><div className="material-detail-content">{material.conservacao || 'Nenhuma informação de conservação.'}</div></section></>}
    </div>
    {isMip && mipPhotos.length > 0 && <section className="panel mip-photo-viewer"><h3>Fotos do MIP</h3><div className="mip-photo-view-grid">{mipPhotos.map((photo, index) => <figure key={`${photo.nome}-${index}`}><img src={photo.dados} alt={photo.legenda || `Foto ${index + 1}`} />{photo.legenda && <figcaption>{photo.legenda}</figcaption>}</figure>)}</div></section>}<section className="panel material-observations"><div className="material-detail-icon">✎</div><div><h3>Observações</h3><p>{material.urlDocumento ? 'Consulte também o documento completo para mais informações.' : 'Nenhuma observação adicional informada.'}</p></div></section>
  </div>
}

function MaterialInfo({ icon, label, value }: { icon: string; label: string; value: string }) {
  return <div className="material-info-item"><span className="material-info-icon">{icon}</span><div><small>{label}</small><strong>{value}</strong></div></div>
}

function ListPage({ eyebrow, title, description, tabs, children }: { eyebrow: string; title: string; description: string; tabs?: string[]; children: React.ReactNode }) { return <><div className="page-intro"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2><p>{description}</p></div></div>{tabs && <div className="tabs">{tabs.map((tab, index) => <button className={index === 0 ? 'tab active' : 'tab'} key={tab}>{tab}</button>)}</div>}{children}</> }

function Splash() {
  return <div className="auth-splash"><div className="brand">INFINITY<br /><span>CODE</span></div><p>Carregando sua sessão...</p></div>
}

function SuperAdminApp({ pathname }: { pathname: string }) {
  const { companies, activeCompany, selectCompany } = useAuth()
  const [switchFailed, setSwitchFailed] = useState(false)
  const adminCompany = companies.find(company => company.papel === 'ADMIN')

  useEffect(() => {
    if (activeCompany?.papel === 'ADMIN' || !adminCompany || switchFailed) return
    let alive = true
    selectCompany(adminCompany.id).catch(() => {
      if (alive) setSwitchFailed(true)
    })
    return () => { alive = false }
  }, [activeCompany?.papel, adminCompany, selectCompany, switchFailed])

  if (activeCompany?.papel === 'ADMIN') return <PlatformApp key={pathname} initialPage="admin-console" />
  if (!adminCompany) return <Redirect to="/dashboard" />
  if (switchFailed) return <Redirect to="/select-company" />
  return <Splash />
}

function AppRouter() {
  const pathname = usePathname()
  const { user, companies, activeCompany, loading, canManage } = useAuth()

  if (loading) return <Splash />

  if (pathname === '/login') {
    if (user) return <Redirect to={activeCompany ? '/dashboard' : '/select-company'} />
    return <LoginPage />
  }
  if (pathname === '/register') {
    if (user) return <Redirect to={activeCompany ? '/dashboard' : '/select-company'} />
    return <RegisterCompanyPage />
  }

  if (pathname === '/forgot-password') return <ForgotPasswordPage />
  if (pathname === '/reset-password') return <ResetPasswordPage />

  if (pathname === '/select-company') {
    if (!user) return <Redirect to="/login" />
    return <SelectCompanyPage />
  }

  if (pathname === '/') return <PlatformApp initialPage="landing" />

  if (!user) return <Redirect to="/login" />

  if (pathname === '/superadmin' || pathname === '/superadmin/dashboard') {
    return <SuperAdminApp key={pathname} pathname={pathname} />
  }

  if (!activeCompany && companies.length > 1) return <Redirect to="/select-company" />

  if (pathname === '/admin/collaborators/new') {
    if (!canManage) return <Redirect to="/dashboard" />
    return <PlatformApp key={pathname} initialPage="collaborators" />
  }

  if (pathname === '/admin/kpis') {
    if (!canManage) return <Redirect to="/dashboard" />
    return <PlatformApp key={pathname} initialPage="admin-kpis" />
  }

  if (pathname === '/admin/console') return <Redirect to="/superadmin" />

  return <PlatformApp key={pathname} initialPage="dashboard" />
}

function App() {
  return <AuthProvider><AppRouter /></AuthProvider>
}

export default App
