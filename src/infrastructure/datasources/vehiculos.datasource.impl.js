import { prisma } from "../../data/postgres/index.js"
import { VehiculosDatasource } from "../../domain/datasources/index.js"
import { VehiculoEntity } from "../../domain/entities/index.js"
import { CustomError } from "../../domain/errors/custom.error.js"

// Solo las columnas que expone VehiculoEntity; nunca id_empresa
const SELECT = {
    id: true,
    marca: true,
    modelo: true,
    placa: true,
    tipo: true,
    dec: true,
    tarjeta_circulacion: true,
    poliza_seguro: true,
    inicio_poliza: true,
    fin_poliza: true
}

// "YYYY-MM-DD" a Date a medianoche UTC, para columnas @db.Date
const aDate = (valor) => (valor ? new Date(valor) : null)

export class VehiculosDatasourceImpl extends VehiculosDatasource {
    async listar(idEmpresa, { tipo }) {
        const rows = await prisma.vehiculos.findMany({
            where: { id_empresa: idEmpresa, ...(tipo && { tipo }) },
            orderBy: { placa: "asc" },
            select: SELECT
        })
        return rows.map(VehiculoEntity.fromObject)
    }

    // id_empresa explícito: el default empresa_actual() no aplica en la conexión de Prisma
    async crear(idEmpresa, dto) {
        try {
            const row = await prisma.vehiculos.create({
                data: {
                    id_empresa: idEmpresa,
                    marca: dto.marca,
                    modelo: dto.modelo,
                    placa: dto.placa,
                    tipo: dto.tipo,
                    dec: dto.dec,
                    tarjeta_circulacion: dto.tarjeta_circulacion,
                    poliza_seguro: dto.poliza_seguro,
                    inicio_poliza: aDate(dto.inicio_poliza),
                    fin_poliza: aDate(dto.fin_poliza)
                },
                select: SELECT
            })
            return VehiculoEntity.fromObject(row)
        } catch (err) {
            // P2002: el único índice único de vehiculos (además de id) es (id_empresa, placa)
            if (err?.code === "P2002") throw CustomError.conflict("La placa ya está registrada", "placa_duplicada")
            throw err
        }
    }
}
