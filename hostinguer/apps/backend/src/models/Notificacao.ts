import { CreationOptional, DataTypes, InferAttributes, InferCreationAttributes, Model } from 'sequelize'
import { sequelize } from '../database/sequelize.js'

export class Notificacao extends Model<InferAttributes<Notificacao>, InferCreationAttributes<Notificacao>> {
  declare id: CreationOptional<bigint>
  declare empresaId: bigint
  declare titulo: string
  declare mensagem: string
  declare criadoEm: CreationOptional<Date>
}

Notificacao.init({
  id: { type: DataTypes.BIGINT.UNSIGNED, autoIncrement: true, primaryKey: true },
  empresaId: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false, field: 'empresa_id' },
  titulo: { type: DataTypes.STRING(160), allowNull: false },
  mensagem: { type: DataTypes.STRING(500), allowNull: false },
  criadoEm: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: 'criado_em' },
}, { sequelize, tableName: 'notificacao', timestamps: false, indexes: [{ name: 'idx_notificacao_empresa_data', fields: ['empresa_id', 'criado_em'] }] })
