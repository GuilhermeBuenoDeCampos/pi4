import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { Op } from 'sequelize'
import { Cargo, Empresa, EmpresaUsuario, TokenSenha, Usuario } from '../models/index.js'
import { requireAuth } from '../auth/middleware.js'
import { signAccessToken, signRefreshToken, verifyToken } from '../auth/jwt.js'
import { buildPasswordLink, createOneTimeToken, hashToken } from '../services/token-senha.js'
import { resetEmailHtml, sendMail } from '../services/mailer.js'
import { env } from '../config/env.js'
import { asyncHandler } from '../utils/async-handler.js'
import { sequelize } from '../database/sequelize.js'

const router = Router()

function normalizeEmail(value: unknown) {
  return String(value ?? '').trim().toLowerCase()
}

function serializarEmpresa(vinculo: EmpresaUsuario) {
  const empresa = vinculo.get('empresa') as Empresa
  const cargo = vinculo.get('cargo') as Cargo | null
  return {
    id: String(vinculo.empresaId),
    nomeFantasia: empresa.nomeFantasia,
    razaoSocial: empresa.razaoSocial,
    cnpj: empresa.cnpj,
    papel: vinculo.papel,
    status: vinculo.status,
    cargo: cargo?.nome ?? null,
  }
}

async function carregarEmpresas(usuarioId: bigint) {
  const vinculos = await EmpresaUsuario.findAll({
    where: { usuarioId, status: { [Op.in]: ['ATIVO', 'CONVIDADO'] } },
    include: [
      { model: Empresa, as: 'empresa', required: true, where: { ativa: true } },
      { model: Cargo, as: 'cargo', required: false },
    ],
    order: [['id', 'ASC']],
  })
  return vinculos.map(serializarEmpresa)
}

function usuarioPublico(usuario: Usuario) {
  return {
    id: String(usuario.id),
    nome: usuario.nome,
    email: usuario.email,
    telefone: usuario.telefone,
    fotoUrl: usuario.fotoUrl,
    superadmin: !!usuario.superadmin,
  }
}

router.post('/login', asyncHandler(async (request, response) => {
  const email = normalizeEmail(request.body?.email)
  const senha = String(request.body?.senha ?? '')

  if (!email || !senha) {
    response.status(400).json({ message: 'Informe e-mail e senha.' })
    return
  }

  const usuario = await Usuario.findOne({ where: { email } })
  if (!usuario || !usuario.ativo) {
    response.status(401).json({ message: 'E-mail ou senha inválidos.' })
    return
  }

  const senhaValida = await bcrypt.compare(senha, usuario.senhaHash)
  if (!senhaValida) {
    response.status(401).json({ message: 'E-mail ou senha inválidos.' })
    return
  }

  const companies = await carregarEmpresas(usuario.id)
  if (!companies.length) {
    response.status(403).json({ message: 'Seu usuário ainda não está vinculado a nenhuma empresa ativa.' })
    return
  }

  const base = { sub: String(usuario.id), email: usuario.email, nome: usuario.nome, superadmin: !!usuario.superadmin }

  response.json({
    user: usuarioPublico(usuario),
    companies,
    accessToken: signAccessToken(base),
    refreshToken: signRefreshToken(base),
    requiresCompanySelection: !usuario.superadmin && companies.length > 1,
  })
}))

router.post('/register-company', asyncHandler(async (request, response) => {
  const nome = String(request.body?.nome ?? '').trim()
  const email = normalizeEmail(request.body?.email)
  const telefone = String(request.body?.telefone ?? '').trim()
  const senha = String(request.body?.senha ?? '')
  const razaoSocial = String(request.body?.razaoSocial ?? '').trim()
  const nomeFantasia = String(request.body?.nomeFantasia ?? '').trim()
  const cnpj = String(request.body?.cnpj ?? '').replace(/\D/g, '')

  if (!nome || !email || !senha || !razaoSocial || !nomeFantasia) {
    response.status(400).json({ message: 'Preencha todos os campos obrigatórios.' })
    return
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    response.status(400).json({ message: 'Informe um e-mail válido.' })
    return
  }
  if (senha.length < 8) {
    response.status(400).json({ message: 'A senha deve ter no mínimo 8 caracteres.' })
    return
  }
  if (cnpj && cnpj.length !== 14) {
    response.status(400).json({ message: 'Informe um CNPJ válido com 14 dígitos.' })
    return
  }

  const existingUser = await Usuario.findOne({ where: { email } })
  if (existingUser) {
    response.status(409).json({ message: 'Já existe um usuário cadastrado com este e-mail.' })
    return
  }
  if (cnpj && await Empresa.findOne({ where: { cnpj } })) {
    response.status(409).json({ message: 'Já existe uma empresa cadastrada com este CNPJ.' })
    return
  }

  const transaction = await sequelize.transaction()
  try {
    const senhaHash = await bcrypt.hash(senha, 10)
    const empresa = await Empresa.create({
      razaoSocial,
      nomeFantasia,
      cnpj: cnpj || null,
      ativa: true,
    }, { transaction })
    const usuario = await Usuario.create({
      nome,
      email,
      telefone: telefone || null,
      senhaHash,
      ativo: true,
    }, { transaction })
    await EmpresaUsuario.create({
      empresaId: empresa.id,
      usuarioId: usuario.id,
      cargoId: null,
      papel: 'ADMIN',
      status: 'ATIVO',
      dataEntrada: new Date(),
    }, { transaction })
    await transaction.commit()
    response.status(201).json({
      message: 'Empresa cadastrada com sucesso. Agora você já pode entrar.',
      company: { id: String(empresa.id), razaoSocial: empresa.razaoSocial, nomeFantasia: empresa.nomeFantasia },
      user: { id: String(usuario.id), nome: usuario.nome, email: usuario.email },
    })
  } catch (error) {
    await transaction.rollback()
    throw error
  }
}))

router.post('/select-company', requireAuth, asyncHandler(async (request, response) => {
  const empresaId = String(request.body?.empresaId ?? '')
  if (!/^\d+$/.test(empresaId)) {
    response.status(400).json({ message: 'Empresa inválida.' })
    return
  }

  const vinculo = await EmpresaUsuario.findOne({
    where: {
      usuarioId: request.auth!.sub,
      empresaId,
      status: { [Op.in]: ['ATIVO', 'CONVIDADO'] },
    },
    include: [
      { model: Empresa, as: 'empresa', required: true, where: { ativa: true } },
      { model: Cargo, as: 'cargo', required: false },
    ],
  })

  if (!vinculo) {
    response.status(403).json({ message: 'Você não tem acesso a esta empresa.' })
    return
  }

  const payload = {
    sub: request.auth!.sub,
    email: request.auth!.email,
    nome: request.auth!.nome,
    superadmin: !!request.auth!.superadmin,
    empresaId: String(vinculo.empresaId),
    papel: vinculo.papel,
  }

  response.json({
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
    activeCompany: serializarEmpresa(vinculo),
  })
}))

router.put('/me', requireAuth, asyncHandler(async (request, response) => {
  const nome = String(request.body?.nome ?? '').trim()
  const telefone = String(request.body?.telefone ?? '').trim()
  const fotoUrl = request.body?.fotoUrl === null ? null : String(request.body?.fotoUrl ?? '')

  if (!nome) {
    response.status(400).json({ message: 'Informe seu nome.' })
    return
  }
  if (telefone && telefone.replace(/\D/g, '').length < 10) {
    response.status(400).json({ message: 'Informe um telefone válido com DDD.' })
    return
  }
  if (fotoUrl && (!fotoUrl.startsWith('data:image/') || fotoUrl.length > 2_500_000)) {
    response.status(400).json({ message: 'A foto deve ser uma imagem de até 2 MB.' })
    return
  }

  const usuario = await Usuario.findByPk(request.auth!.sub)
  if (!usuario || !usuario.ativo) {
    response.status(404).json({ message: 'Usuário não encontrado.' })
    return
  }

  usuario.nome = nome
  usuario.telefone = telefone || null
  if (request.body?.fotoUrl !== undefined) usuario.fotoUrl = fotoUrl || null
  await usuario.save()
  response.json({ user: usuarioPublico(usuario), message: 'Perfil atualizado com sucesso.' })
}))

router.get('/me', requireAuth, asyncHandler(async (request, response) => {
  const usuario = await Usuario.findByPk(request.auth!.sub)
  if (!usuario || !usuario.ativo) {
    response.status(401).json({ message: 'Usuário não encontrado.' })
    return
  }

  const companies = await carregarEmpresas(usuario.id)
  const activeCompany = request.auth!.empresaId
    ? companies.find(company => company.id === request.auth!.empresaId) ?? null
    : null

  response.json({ user: usuarioPublico(usuario), companies, activeCompany })
}))

router.post('/refresh', asyncHandler(async (request, response) => {
  const refreshToken = String(request.body?.refreshToken ?? '')
  if (!refreshToken) {
    response.status(400).json({ message: 'Refresh token não informado.' })
    return
  }

  try {
    const payload = verifyToken(refreshToken, 'refresh')
    const usuario = await Usuario.findByPk(payload.sub)
    const base = {
      sub: payload.sub,
      email: payload.email,
      nome: payload.nome,
      superadmin: !!usuario?.superadmin,
      empresaId: payload.empresaId,
      papel: payload.papel,
    }
    response.json({
      accessToken: signAccessToken(base),
      refreshToken: signRefreshToken(base),
    })
  } catch {
    response.status(401).json({ message: 'Sessão expirada. Faça login novamente.' })
  }
}))

router.post('/logout', (_request, response) => {
  response.json({ message: 'Sessão encerrada.' })
})

router.post('/forgot-password', asyncHandler(async (request, response) => {
  const email = normalizeEmail(request.body?.email)
  if (!email) {
    response.status(400).json({ message: 'Informe o e-mail cadastrado.' })
    return
  }

  const usuario = await Usuario.findOne({ where: { email } })
  let devToken: string | undefined

  if (usuario && usuario.ativo) {
    const { token } = await createOneTimeToken(usuario.id, 'RESET')
    const link = buildPasswordLink(token)
    await sendMail({
      to: usuario.email,
      subject: 'Redefinição de senha - Infinity Code',
      html: resetEmailHtml(usuario.nome, link),
    })
    if (process.env.NODE_ENV !== 'production') devToken = token
  }

  response.json({
    message: 'Se o e-mail estiver cadastrado, enviaremos as instruções para redefinir a senha.',
    devToken,
  })
}))

router.post('/reset-password', asyncHandler(async (request, response) => {
  const token = String(request.body?.token ?? '').trim()
  const senha = String(request.body?.senha ?? '')

  if (!token) {
    response.status(400).json({ message: 'Informe o código de redefinição.' })
    return
  }

  if (senha.length < 8) {
    response.status(400).json({ message: 'A senha deve ter no mínimo 8 caracteres.' })
    return
  }

  const registro = await TokenSenha.findOne({
    where: { tokenHash: hashToken(token), usadoEm: null },
    order: [['id', 'DESC']],
  })

  if (!registro) {
    response.status(400).json({ message: 'Código de redefinição inválido.' })
    return
  }

  if (registro.expiraEm.getTime() < Date.now()) {
    response.status(400).json({ message: 'Código de redefinição expirado. Solicite um novo.' })
    return
  }

  const usuario = await Usuario.findByPk(registro.usuarioId)
  if (!usuario) {
    response.status(400).json({ message: 'Usuário não encontrado.' })
    return
  }

  usuario.senhaHash = await bcrypt.hash(senha, 10)
  await usuario.save()

  registro.usadoEm = new Date()
  await registro.save()

  await EmpresaUsuario.update(
    { status: 'ATIVO' },
    { where: { usuarioId: usuario.id, status: 'CONVIDADO' } },
  )

  response.json({ message: 'Senha redefinida com sucesso. Você já pode entrar.' })
}))

router.get('/config', (_request, response) => {
  response.json({ tokenExpiresInMinutes: env.passwordTokenExpiresMinutes })
})

export default router
