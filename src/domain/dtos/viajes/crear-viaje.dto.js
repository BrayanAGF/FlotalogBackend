const MONTO_MAX = 9999999999.99
const FECHA = /^\d{4}-\d{2}-\d{2}$/
const TIPOS_PAGO = ["efectivo", "transferencia"]

const faltante = (valor) => valor === undefined || valor === null

// [error] o [undefined, texto normalizado]
const leerTexto = (valor, max, requerido, excede) => {
    if (typeof valor !== "string" || !valor.trim()) return [requerido]
    const texto = valor.trim()
    if (texto.length > max) return [excede]
    return [undefined, texto]
}

// "YYYY-MM-DD" y fecha real: new Date la interpreta como medianoche UTC y no debe desbordar (2026-02-30)
const esFechaValida = (valor) => {
    if (!FECHA.test(valor)) return false
    const fecha = new Date(valor)
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor
}

const esEnteroPositivo = (valor) => Number.isSafeInteger(valor) && valor > 0

// number JSON con máximo 2 decimales, dentro de Decimal(12, 2)
const esMonto = (valor) =>
    typeof valor === "number" && Number.isFinite(valor) && valor <= MONTO_MAX && Number(valor.toFixed(2)) === valor

export class CrearViajeDto {
    constructor(props) {
        Object.assign(this, props)
    }

    static create(body = {}) {
        const campos = [
            ["origen", 100, "El origen es requerido", "El origen no puede exceder 100 caracteres"],
            ["destino", 100, "El destino es requerido", "El destino no puede exceder 100 caracteres"],
            ["contenedor", 30, "El contenedor es requerido", "El contenedor no puede exceder 30 caracteres"],
            ["cliente", 150, "El cliente es requerido", "El cliente no puede exceder 150 caracteres"]
        ]
        const textos = {}
        for (const [campo, max, requerido, excede] of campos) {
            const [error, texto] = leerTexto(body[campo], max, requerido, excede)
            if (error) return [error]
            textos[campo] = texto
        }

        const { fecha_inicio, observaciones, id_chofer, id_vehiculo, importe, iva = 0, tipo_pago } = body

        if (faltante(fecha_inicio) || fecha_inicio === "") return ["La fecha de inicio es requerida"]
        if (typeof fecha_inicio !== "string" || !esFechaValida(fecha_inicio)) return ["La fecha de inicio no es válida"]

        let observacionesNormalizadas = null
        if (!faltante(observaciones)) {
            if (typeof observaciones !== "string") return ["Las observaciones no son válidas"]
            if (observaciones.trim().length > 500) return ["Las observaciones no pueden exceder 500 caracteres"]
            observacionesNormalizadas = observaciones.trim() || null
        }

        if (!esEnteroPositivo(id_chofer)) return ["El chofer es requerido"]
        if (!esEnteroPositivo(id_vehiculo)) return ["El vehículo es requerido"]

        if (faltante(importe)) return ["El importe es requerido"]
        if (!esMonto(importe) || importe <= 0) return ["El importe no es válido"]
        if (!esMonto(iva) || iva < 0) return ["El IVA no es válido"]

        if (!TIPOS_PAGO.includes(tipo_pago)) return ["El tipo de pago no es válido"]

        // Solo se copian los campos permitidos: id_empresa, estatus, pagado, etc. del body se ignoran
        return [undefined, new CrearViajeDto({
            ...textos,
            fecha_inicio,
            observaciones: observacionesNormalizadas,
            id_chofer,
            id_vehiculo,
            importe,
            iva,
            tipo_pago
        })]
    }
}
