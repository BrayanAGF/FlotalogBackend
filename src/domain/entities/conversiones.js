// Fechas @db.Date: llegan como Date a medianoche UTC y se devuelven como "YYYY-MM-DD"
export const aFecha = (valor) => (valor ? valor.toISOString().slice(0, 10) : null)
