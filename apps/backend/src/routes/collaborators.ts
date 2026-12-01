import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { Cargo, Empresa, EmpresaUsuario, Usuario } from '../models/index.js'
import type { Papel } from '../models/EmpresaUsuario.js'
import { requireAuth, requireCompany, requireRole } from '../auth/middleware.js'
import { buildPasswordLink, createOneTimeToken } from '../services/token-senha.js'
import { inviteEmailHtml, sendMail } from '../services/mailer.js'
import { asyncHandler } from '../utils/async-handler.js'

const router = Router()
const papeis: Papel[] = ['ADMIN', 'GESTOR', 'INSTRUTOR', 'COLABORADOR']
function podeGerenciarPapel(request: any, papel: Papel) { return !!request.auth?.superadmin || papel !== 'ADMIN' }

function normalizeEmail(value: unknown) {
  return String(value ?? '').trim().toLowerCase()
}

router.get(
  '/',
  requireAuth,
  asyncHandler(async (request, response) => {
    const isSuperadmin = !!request.auth?.superadmin
    const empresaIdParam = String(request.query?.empresaId ?? '').trim()
    let empresaId: bigint | undefined
    if (isSuperadmin) {
      if (/^\d+$/.test(empresaIdParam)) empresaId = BigInt(empresaIdParam)
    } else {
      if (!request.auth?.empresaId) { response.status(400).json({ message: 'Selecione uma empresa para continuar.' }); return }
      if (!request.auth?.papel || !['ADMIN', 'GESTOR'].includes(request.auth.papel)) { response.status(403).json({ message: 'Sem permissão.' }); return }
      empresaId = BigInt(request.auth.empresaId)
    }
    const vinculos = await EmpresaUsuario.findAll({
      where: { ...(empresaId ? { empresaId } : {}), status: ['ATIVO', 'CONVIDADO'] },
      include: [
        { model: Usuario, as: 'usuario', attributes: ['id', 'nome', 'email', 'telefone', 'fotoUrl'] },
        { model: Cargo, as: 'cargo', attributes: ['id', 'nome'] },
      ],
      order: [['criadoEm', 'DESC']],
    })

    response.json(vinculos.map(vinculo => {
      const usuario = vinculo.get('usuario') as Usuario
      const cargo = vinculo.get('cargo') as Cargo | null
      return {
        id: String(vinculo.id),
        usuarioId: String(usuario.id),
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone,
        fotoUrl: usuario.fotoUrl,
        cargo: cargo?.nome ?? null,
        papel: vinculo.papel,
        status: vinculo.status,
        dataEntrada: vinculo.dataEntrada,
      }
    }))
  }),
)

router.post(
  '/',
  requireAuth,
  requireCompany,
  requireRole(['ADMIN', 'GESTOR']),
  asyncHandler(async (request, response) => {
    const nome = String(request.body?.nome ?? '').trim()
    const email = normalizeEmail(request.body?.email)
    const telefone = String(request.body?.telefone ?? '').trim() || null
    const cargoNome = String(request.body?.cargo ?? '').trim()
    const papel = String(request.body?.papel ?? 'COLABORADOR').toUpperCase() as Papel
    const empresaId = BigInt(request.auth!.empresaId!)

    if (!nome || !email) {
      response.status(400).json({ message: 'Informe nome e e-mail do colaborador.' })
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      response.status(400).json({ message: 'Informe um e-mail válido.' })
      return
    }

    if (!papeis.includes(papel)) {
      response.status(400).json({ message: 'Permissão inválida.' })
      return
    }

    const empresa = await Empresa.findByPk(empresaId)
    if (!empresa) {
      response.status(404).json({ message: 'Empresa não encontrada.' })
      return
    }

    let usuario = await Usuario.findOne({ where: { email } })
    const usuarioCriado = !usuario

    if (!usuario) {
      usuario = await Usuario.create({
        nome,
        email,
        telefone,
        senhaHash: await bcrypt.hash(randomUUID(), 10),
        ativo: true,
      })
    } else if (telefone && !usuario.telefone) {
      usuario.telefone = telefone
      await usuario.save()
    }

    const vinculoExistente = await EmpresaUsuario.findOne({
      where: { empresaId, usuarioId: usuario.id },
    })

    if (vinculoExistente) {
      response.status(409).json({
        message: 'Este e-mail já está vinculado a esta empresa.',
        alreadyLinked: true,
      })
      return
    }

    let cargoId: bigint | null = null
    if (cargoNome) {
      const [cargo] = await Cargo.findOrCreate({
        where: { empresaId, nome: cargoNome },
        defaults: { empresaId, nome: cargoNome, descricao: null },
      })
      cargoId = cargo.id
    }

    const vinculo = await EmpresaUsuario.create({
      empresaId,
      usuarioId: usuario.id,
      cargoId,
      papel,
      status: usuarioCriado ? 'CONVIDADO' : 'ATIVO',
      dataEntrada: new Date(),
    })

    let devInviteToken: string | undefined
    if (usuarioCriado) {
      const { token } = await createOneTimeToken(usuario.id, 'CONVITE')
      await sendMail({
        to: usuario.email,
        subject: `Convite para acessar ${empresa.nomeFantasia}`,
        html: inviteEmailHtml(usuario.nome, empresa.nomeFantasia, buildPasswordLink(token)),
      })
      if (process.env.NODE_ENV !== 'production') devInviteToken = token
    }

    response.status(201).json({
      message: usuarioCriado
        ? 'Colaborador criado e convite enviado por e-mail.'
        : 'Colaborador já possuía cadastro e foi vinculado à empresa.',
      createdUser: usuarioCriado,
      inviteToken: devInviteToken,
      collaborator: {
        id: String(vinculo.id),
        usuarioId: String(usuario.id),
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone,
        cargo: cargoNome || null,
        papel: vinculo.papel,
        status: vinculo.status,
      },
    })
  }),
)

router.put(
  '/:id',
  requireAuth,
  requireCompany,
  requireRole(['ADMIN', 'GESTOR']),
  asyncHandler(async (request, response) => {
    const vinculoId = typeof request.params.id === 'string' ? request.params.id : ''
    if (!/^\d+$/.test(vinculoId)) {
      response.status(400).json({ message: 'Identificador de colaborador inválido.' })
      return
    }

    const empresaId = BigInt(request.auth!.empresaId!)
    const vinculo = await EmpresaUsuario.findOne({
      where: { id: BigInt(vinculoId), empresaId },
      include: [{ model: Usuario, as: 'usuario' }],
    })
    if (!vinculo) {
      response.status(404).json({ message: 'Colaborador não encontrado.' })
      return
    }

    const nome = String(request.body?.nome ?? '').trim()
    const telefone = String(request.body?.telefone ?? '').trim() || null
    const cargoNome = String(request.body?.cargo ?? '').trim()
    const papel = String(request.body?.papel ?? '').toUpperCase() as Papel
    if (!nome) {
      response.status(400).json({ message: 'Informe o nome do colaborador.' })
      return
    }
    if (!papeis.includes(papel)) {
      response.status(400).json({ message: 'Permissão inválida.' })
      return
    }

    const usuario = vinculo.get('usuario') as Usuario
    let cargoId: bigint | null = null
    if (cargoNome) {
      const [cargo] = await Cargo.findOrCreate({
        where: { empresaId, nome: cargoNome },
        defaults: { empresaId, nome: cargoNome, descricao: null },
      })
      cargoId = cargo.id
    }

    await usuario.update({ nome, telefone })
    if (!podeGerenciarPapel(request, papel)) {
      response.status(403).json({ message: 'Apenas superadmin pode atribuir papel ADMIN.' })
      return
    }
    await vinculo.update({ cargoId, papel })

    response.json({
      message: 'Colaborador atualizado com sucesso.',
      collaborator: {
        id: String(vinculo.id),
        usuarioId: String(usuario.id),
        nome: usuario.nome,
        email: usuario.email,
        telefone: usuario.telefone,
        fotoUrl: usuario.fotoUrl,
        cargo: cargoNome || null,
        papel: vinculo.papel,
        status: vinculo.status,
        dataEntrada: vinculo.dataEntrada,
      },
    })
  }),
)

export default router
