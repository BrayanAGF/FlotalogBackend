const LIMIT_DEFECTO = 50
const LIMIT_MAX = 100
const DIGITOS = /^\d+$/

// Los parámetros de la query llegan como string; solo se aceptan dígitos
const leerEntero = (valor, defecto) => {
    if (valor === undefined) return defecto
    if (typeof valor !== "string" || !DIGITOS.test(valor)) return NaN
    return Number(valor)
}

export class ListarViajesDto {
    constructor({ limit, offset }) {
        this.limit = limit
        this.offset = offset
    }

    static create(query = {}) {
        const limit = leerEntero(query.limit, LIMIT_DEFECTO)
        if (!Number.isSafeInteger(limit) || limit < 1 || limit > LIMIT_MAX) return ["El parámetro limit no es válido"]
        const offset = leerEntero(query.offset, 0)
        if (!Number.isSafeInteger(offset) || offset < 0) return ["El parámetro offset no es válido"]
        return [undefined, new ListarViajesDto({ limit, offset })]
    }
}
