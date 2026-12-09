const FECHA = /^\d{4}-\d{2}-\d{2}$/

export const faltante = (valor) => valor === undefined || valor === null

// [error] o [undefined, texto normalizado]
export const leerTexto = (valor, max, requerido, excede) => {
    if (typeof valor !== "string" || !valor.trim()) return [requerido]
    const texto = valor.trim()
    if (texto.length > max) return [excede]
    return [undefined, texto]
}

// [error] o [undefined, texto normalizado o null si falta o queda vacío]
export const leerTextoOpcional = (valor, max, invalido, excede) => {
    if (faltante(valor)) return [undefined, null]
    if (typeof valor !== "string") return [invalido]
    const texto = valor.trim()
    if (texto.length > max) return [excede]
    return [undefined, texto || null]
}

// "YYYY-MM-DD" y fecha real: new Date la interpreta como medianoche UTC y no debe desbordar (2026-02-30)
export const esFechaValida = (valor) => {
    if (typeof valor !== "string" || !FECHA.test(valor)) return false
    const fecha = new Date(valor)
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor
}
