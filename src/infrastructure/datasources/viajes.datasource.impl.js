import { prisma } from "../../data/postgres/index.js"
import { ViajesDatasource } from "../../domain/datasources/index.js"
import { ViajeEntity } from "../../domain/entities/index.js"
import { CustomError } from "../../domain/errors/custom.error.js"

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

    // Valida chofer y vehículo dentro de la transacción; cualquier error revierte las tres filas
    async crear(idEmpresa, dto) {
        const row = await prisma.$transaction(async (tx) => {
            const chofer = await tx.chofer.findFirst({
                where: { id: dto.id_chofer, id_empresa: idEmpresa, activo: true },
                select: { id: true }
            })
            if (!chofer) throw CustomError.badRequest("El chofer no es válido", "chofer_invalido")

            const vehiculo = await tx.vehiculos.findFirst({
                where: { id: dto.id_vehiculo, id_empresa: idEmpresa },
                select: { id: true }
            })
            if (!vehiculo) throw CustomError.badRequest("El vehículo no es válido", "vehiculo_invalido")

            // id_empresa explícito: el default empresa_actual() no aplica en la conexión de Prisma
            return tx.viajes.create({
                data: {
                    id_empresa: idEmpresa,
                    origen: dto.origen,
                    destino: dto.destino,
                    contenedor: dto.contenedor,
                    cliente: dto.cliente,
                    fecha_inicio: new Date(dto.fecha_inicio),
                    observaciones: dto.observaciones,
                    viajes_asignados: { create: { id_chofer: dto.id_chofer, id_vehiculo: dto.id_vehiculo } },
                    costos: { create: { importe: dto.importe, iva: dto.iva, tipo_pago: dto.tipo_pago } }
                },
                include: INCLUDE
            })
        })
        return ViajeEntity.fromObject(row)
    }
}
