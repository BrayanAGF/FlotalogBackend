import { prisma } from "../../data/postgres/index.js"
import { ChoferesDatasource } from "../../domain/datasources/index.js"
import { ChoferEntity } from "../../domain/entities/index.js"

// Solo las columnas que expone ChoferEntity; nunca id_empresa
const SELECT = { id: true, nombre: true, dea: true, activo: true }

export class ChoferesDatasourceImpl extends ChoferesDatasource {
    async listar(idEmpresa) {
        const rows = await prisma.chofer.findMany({
            where: { id_empresa: idEmpresa, activo: true },
            orderBy: [{ nombre: "asc" }, { id: "asc" }],
            select: SELECT
        })
        return rows.map(ChoferEntity.fromObject)
    }

    // id_empresa explícito: el default empresa_actual() no aplica en la conexión de Prisma
    async crear(idEmpresa, dto) {
        const row = await prisma.chofer.create({
            data: { id_empresa: idEmpresa, nombre: dto.nombre, dea: dto.dea, activo: true },
            select: SELECT
        })
        return ChoferEntity.fromObject(row)
    }
}
