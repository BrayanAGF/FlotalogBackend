import { esFechaValida, faltante, leerTexto, leerTextoOpcional } from "../validaciones.js"

// Valores exactos, con acento y mayúsculas: la base no tiene CHECK
export const TIPOS_VEHICULO = ["Tractocamión", "Chasis Portacontenedor"]

// [error] o [undefined, "YYYY-MM-DD" o null si falta]
const leerFechaOpcional = (valor, invalida) => {
    if (faltante(valor)) return [undefined, null]
    if (!esFechaValida(valor)) return [invalida]
    return [undefined, valor]
}

export class CrearVehiculoDto {
    constructor(props) {
        Object.assign(this, props)
    }

    static create(body = {}) {
        const requeridos = [
            ["marca", 60, "La marca es requerida", "La marca no puede exceder 60 caracteres"],
            ["modelo", 60, "El modelo es requerido", "El modelo no puede exceder 60 caracteres"],
            ["placa", 15, "La placa es requerida", "La placa no puede exceder 15 caracteres"]
        ]
        const textos = {}
        for (const [campo, max, requerido, excede] of requeridos) {
            const [error, texto] = leerTexto(body[campo], max, requerido, excede)
            if (error) return [error]
            textos[campo] = texto
        }
        textos.placa = textos.placa.toUpperCase()

        if (!TIPOS_VEHICULO.includes(body.tipo)) return ["El tipo de vehículo no es válido"]

        const opcionales = [
            ["dec", "El DEC no es válido", "El DEC no puede exceder 50 caracteres"],
            ["tarjeta_circulacion", "La tarjeta de circulación no es válida", "La tarjeta de circulación no puede exceder 50 caracteres"],
            ["poliza_seguro", "La póliza de seguro no es válida", "La póliza de seguro no puede exceder 50 caracteres"]
        ]
        for (const [campo, invalido, excede] of opcionales) {
            const [error, texto] = leerTextoOpcional(body[campo], 50, invalido, excede)
            if (error) return [error]
            textos[campo] = texto
        }

        const [errorInicio, inicio_poliza] = leerFechaOpcional(body.inicio_poliza, "La fecha de inicio de póliza no es válida")
        if (errorInicio) return [errorInicio]
        const [errorFin, fin_poliza] = leerFechaOpcional(body.fin_poliza, "La fecha de fin de póliza no es válida")
        if (errorFin) return [errorFin]
        // "YYYY-MM-DD" se compara bien como texto
        if (inicio_poliza && fin_poliza && fin_poliza < inicio_poliza) {
            return ["La fecha de fin de póliza no puede ser anterior a la de inicio"]
        }

        // Solo se copian los campos permitidos: id_empresa del body se ignora
        return [undefined, new CrearVehiculoDto({ ...textos, tipo: body.tipo, inicio_poliza, fin_poliza })]
    }
}
