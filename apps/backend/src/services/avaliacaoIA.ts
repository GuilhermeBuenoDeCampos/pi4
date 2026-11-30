import { GoogleGenAI, Modality } from '@google/genai'

const MAX_TRANSCRIPT_LENGTH = 100_000
const MAX_GEMINI_ATTEMPTS = 4
const geminiModels = [
  process.env.GEMINI_MODEL ?? 'gemini-4-hydrogen',
  process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-3.5-flash-lite',
]
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
})

const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { apiVersion: 'v1beta' },
})

type Evaluation = {
  pontuacao: number
  resumo: string
  etapas: { etapa: string; status: string; justificativa: string }[]
  pontos_melhoria: string[]
  feedback: string
}

export type PopDraft = {
  titulo: string
  codigo: string
  categoria: string
  descricao: string
  procedimento: string
}

function isTemporaryGeminiError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false

  const candidate = error as { status?: unknown; message?: unknown }
  return candidate.status === 503
    || (typeof candidate.message === 'string'
      && (candidate.message.includes('"code":503') || candidate.message.includes('"status":"UNAVAILABLE"')))
}

function isUnavailableGeminiModelError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false

  const candidate = error as { status?: unknown; code?: unknown; message?: unknown }
  const message = typeof candidate.message === 'string' ? candidate.message : ''
  return candidate.status === 404
    || candidate.code === 404
    || message.includes('"code":404')
    || message.includes('"status":"NOT_FOUND"')
    || message.includes('no longer available')
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error)
}

export async function avaliarConhecimento(
  transcricaoAula: string,
  transcricaoColaborador: string,
): Promise<Evaluation> {
  if (typeof transcricaoAula !== 'string' || !transcricaoAula.trim()) {
    throw new Error('A transcrição da aula é obrigatória.')
  }
  if (typeof transcricaoColaborador !== 'string' || !transcricaoColaborador.trim()) {
    throw new Error('A transcrição do colaborador é obrigatória.')
  }
  if (transcricaoAula.length > MAX_TRANSCRIPT_LENGTH || transcricaoColaborador.length > MAX_TRANSCRIPT_LENGTH) {
    throw new Error('As transcrições excedem o limite permitido.')
  }

  const contents = `
        Você é um avaliador de treinamentos corporativos.

        Compare as duas transcrições.

        Identifique:
        - Etapas compreendidas.
        - Etapas parcialmente compreendidas.
        - Etapas não mencionadas.
        - Informações incorretas.
        - Pontos que precisam ser reforçados.

        Reconheça sinônimos e equivalências de significado.
        Não exija palavras idênticas.
        Não invente informações.

        AULA:
        ${transcricaoAula}

        RESPOSTA DO COLABORADOR:
        ${transcricaoColaborador}

        Retorne um JSON contendo:
        pontuacao, resumo, etapas,
        pontos_melhoria e feedback.

        A pontuacao deve ser um número de 0 a 100.
        Cada item de etapas deve conter etapa, status e justificativa.
        status deve ser um destes valores:
        compreendido, parcial, nao_mencionado ou incorreto.
      `
  let response
  let lastTemporaryError: unknown

  for (const model of geminiModels) {
    const request = {
      model,
      contents,
      config: {
        responseMimeType: 'application/json',
      },
    }

    for (let attempt = 1; attempt <= MAX_GEMINI_ATTEMPTS; attempt += 1) {
      try {
        response = await ai.models.generateContent(request)
        break
      } catch (error) {
        if (isUnavailableGeminiModelError(error)) {
          lastTemporaryError = error
          break
        }
        if (!isTemporaryGeminiError(error)) {
          throw new Error(`Erro ao consultar o Gemini (${model}): ${getErrorMessage(error)}`)
        }
        lastTemporaryError = error
        if (attempt < MAX_GEMINI_ATTEMPTS) {
          await new Promise((resolve) => setTimeout(resolve, 1_500 * attempt))
        }
      }
    }

    if (response) break
  }

  if (!response) {
    const detail = lastTemporaryError ? `: ${getErrorMessage(lastTemporaryError)}` : ''
    throw new Error(`Os modelos do Gemini estão temporariamente indisponíveis. Tente novamente em alguns instantes${detail}`)
  }

  const content = response.text
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('O Gemini não retornou uma avaliação.')
  }

  let result: Evaluation
  try {
    result = JSON.parse(content) as Evaluation
  } catch {
    throw new Error('O Gemini retornou uma avaliação em formato inválido.')
  }

  if (typeof result.pontuacao !== 'number' || result.pontuacao < 0 || result.pontuacao > 100) {
    throw new Error('O Gemini retornou uma pontuação inválida.')
  }
  if (!result.resumo || !Array.isArray(result.etapas) || !Array.isArray(result.pontos_melhoria) || !result.feedback) {
    throw new Error('O Gemini retornou uma avaliação incompleta.')
  }
  return result
}

async function gerarDocumento(transcricao: string, tipo: 'POP' | 'MIP'): Promise<PopDraft> {
  if (typeof transcricao !== 'string' || !transcricao.trim()) {
    throw new Error(`A transcrição para criar o ${tipo} é obrigatória.`)
  }
  if (transcricao.length > MAX_TRANSCRIPT_LENGTH) {
    throw new Error('A transcrição excede o limite permitido.')
  }

  const contents = `
    Você é um especialista sênior em documentação corporativa e procedimentos internos.
    Transforme a transcrição abaixo em um ${tipo === 'MIP' ? 'Manual Interno de Procedimento (MIP)' : 'Procedimento Operacional Padrão (POP)'} profissional, claro, operacional e seguro.
    Baseie-se EXCLUSIVAMENTE no que a transcrição descreve. Não invente dados, pessoas, equipamentos, normas, materiais, parâmetros, prazos ou responsabilidades.
    Não presuma o ramo da empresa. Não introduza assuntos, produtos, serviços, tratamentos, medicamentos, terapias, saúde, jurídico ou qualquer tema não mencionado na transcrição.
    Se a transcrição não trouxer detalhes suficientes sobre algum campo, use "[A definir]" em vez de presumir.
    Preserve a terminologia usada pela pessoa e escreva em português brasileiro com tom imperativo e objetivo.
    ${tipo === 'MIP' ? `
    Estruture o MIP exatamente com estas seções, usando modelo corporativo profissional:
    1. OBJETIVO
    2. ESCOPO
    3. RESPONSABILIDADES
    4. RECURSOS E MATERIAIS NECESSÁRIOS
    5. REQUISITOS DE SEGURANÇA E QUALIDADE
    6. PROCEDIMENTO PASSO A PASSO
    7. CRITÉRIOS DE CONFIRMAÇÃO E FINALIZAÇÃO
    8. REGISTROS E REFERÊNCIAS
    9. ESPAÇOS PARA FOTOS

    Use títulos em maiúsculas e etapas numeradas. Inclua alertas apenas quando o risco estiver mencionado ou for claramente inerente ao procedimento descrito.
    Onde houver pontos que devem ser ilustrados, inclua marcadores no formato "[Foto 1: descrição da imagem esperada]".
    ` : 'Organize o procedimento em etapas numeradas, mantendo alertas e critérios de segurança quando aplicável ao procedimento descrito.'}
    Retorne somente JSON válido com exatamente estes campos:
    titulo, codigo, categoria, descricao e procedimento.
    titulo deve ter no máximo 200 caracteres; codigo no máximo 60; categoria no máximo 100;
    descricao deve ser um resumo curto; procedimento deve conter as etapas completas.

    TRANSCRIÇÃO:
    ${transcricao}
  `

  let response
  let lastTemporaryError: unknown
  for (const model of geminiModels) {
    for (let attempt = 1; attempt <= MAX_GEMINI_ATTEMPTS; attempt += 1) {
      try {
        response = await ai.models.generateContent({
          model,
          contents,
          config: { responseMimeType: 'application/json' },
        })
        break
      } catch (error) {
        if (isUnavailableGeminiModelError(error)) {
          lastTemporaryError = error
          break
        }
        if (!isTemporaryGeminiError(error)) {
          throw new Error(`Erro ao consultar o Gemini (${model}): ${getErrorMessage(error)}`)
        }
        lastTemporaryError = error
        if (attempt < MAX_GEMINI_ATTEMPTS) await new Promise(resolve => setTimeout(resolve, 1_500 * attempt))
      }
    }
    if (response) break
  }

  if (!response) {
    const detail = lastTemporaryError ? `: ${getErrorMessage(lastTemporaryError)}` : ''
    throw new Error(`Os modelos do Gemini estão temporariamente indisponíveis. Tente novamente em alguns instantes${detail}`)
  }
  const content = response.text
  if (typeof content !== 'string' || !content.trim()) throw new Error(`O Gemini não retornou um ${tipo}.`)

  let draft: Partial<PopDraft> & {
    etapas?: unknown
    passos?: unknown
    steps?: unknown
    instrucoes?: unknown
    passos_procedimento?: unknown
    conteudo?: unknown
    resumo?: unknown
  }
  try {
    const normalizedContent = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    draft = JSON.parse(normalizedContent) as Partial<PopDraft>
  } catch {
    throw new Error(`O Gemini retornou o ${tipo} em formato inválido.`)
  }
  const procedureKeys = ['procedimento', 'conteudo', 'instrucoes', 'passos_procedimento', 'etapas', 'passos', 'steps']
  function extractProcedure(value: unknown, depth = 0): string {
    if (depth > 3 || value === null || value === undefined) return ''
    if (typeof value === 'string') return value.trim()
    if (Array.isArray(value)) {
      return value.map((step, index) => {
        const text = extractProcedure(step, depth + 1)
        return text ? `${index + 1}. ${text}` : ''
      }).filter(Boolean).join('\n')
    }
    if (typeof value === 'object') {
      const object = value as Record<string, unknown>
      for (const key of procedureKeys) {
        const text = extractProcedure(object[key], depth + 1)
        if (text) return text
      }
      for (const key of ['data', 'resultado', 'pop', 'documento']) {
        const text = extractProcedure(object[key], depth + 1)
        if (text) return text
      }
    }
    return ''
  }
  const procedure = extractProcedure(draft)
  const titulo = String(draft.titulo ?? '').trim() || (tipo === 'MIP' ? 'Manual Interno de Procedimento' : 'Procedimento Operacional Padrão')
  const codigo = String(draft.codigo ?? '').trim() || `${tipo}-${Date.now().toString().slice(-6)}`
  const categoria = String(draft.categoria ?? '').trim() || (tipo === 'MIP' ? 'Manual interno' : 'Procedimento operacional')
  const descricao = String(draft.descricao ?? draft.resumo ?? '').trim() || `Documento ${tipo} gerado a partir de uma transcrição.`
  if (!procedure) {
    throw new Error(`O Gemini retornou um ${tipo} sem etapas ou procedimento.`)
  }
  return {
    titulo: titulo.slice(0, 200),
    codigo: codigo.slice(0, 60),
    categoria: categoria.slice(0, 100),
    descricao: descricao.slice(0, 2000),
    procedimento: procedure.slice(0, MAX_TRANSCRIPT_LENGTH),
  }
}

export function gerarPop(transcricao: string): Promise<PopDraft> {
  return gerarDocumento(transcricao, 'POP')
}

export function gerarMip(transcricao: string): Promise<PopDraft> {
  return gerarDocumento(transcricao, 'MIP')
}

export async function criarTokenLiveMip(): Promise<{ token: string; modelo: string }> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY não está configurada.')
  }

  const modelo = process.env.GEMINI_LIVE_MODEL ?? 'gemini-3.8-live'
  const agora = new Date()
  const result = await liveAi.authTokens.create({
    config: {
      uses: 1,
      expireTime: new Date(agora.getTime() + 30 * 60 * 1000).toISOString(),
      newSessionExpireTime: new Date(agora.getTime() + 60 * 1000).toISOString(),
      liveConnectConstraints: {
        model: modelo,
        config: {
          responseModalities: [Modality.AUDIO],
        },
      },
    },
  })
  if (!result.name) {
    throw new Error('O Gemini não criou o token da sessão de voz.')
  }
  return { token: result.name, modelo }
}
