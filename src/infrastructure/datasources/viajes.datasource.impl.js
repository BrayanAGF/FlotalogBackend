import { prisma } from "../../data/postgres/index.js"
import { ViajesDatasource } from "../../domain/datasources/index.js"
import { ViajeEntity } from "../../domain/entities/index.js"

// Mismo include para el listado y el alta: solo las columnas que expone ViajeEntity
const INCLUDE = {
    viajes_asignados: {
        select: {
            chofer: { select: { id: true, nombre: true } },
            vehiculos: { select: { id: true, marca: true, modelo: true, placa: true } }
        }
    },
    costos: {
        select: { importe: true, iva: true, total: true, tipo_pago: true, fecha_pago: true, pagado: true }
    }
}

export class ViajesDatasourceImpl extends ViajesDatasource {
    async listar(idEmpresa, { limit, offset }) {
        const where = { id_empresa: idEmpresa }
        // En la misma transacción para que total y la página sean coherentes
        const [rows, total] = await prisma.$transaction([
            prisma.viajes.findMany({
                where,
                orderBy: [{ fecha_inicio: "desc" }, { id: "desc" }],
                take: limit,
                skip: offset,
                include: INCLUDE
            }),
            prisma.viajes.count({ where })
        ])
        return { viajes: rows.map(ViajeEntity.fromObject), total }
    }
}
