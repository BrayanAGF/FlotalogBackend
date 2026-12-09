// Fechas @db.Date: llegan como Date a medianoche UTC y se devuelven como "YYYY-MM-DD"
const aFecha = (valor) => (valor ? valor.toISOString().slice(0, 10) : null)

// Decimal de Prisma (y BigInt) a Number, porque res.json no los serializa como número
const aNumero = (valor) => (valor === null || valor === undefined ? null : Number(valor))

const aChofer = (chofer) => (chofer ? { id: chofer.id, nombre: chofer.nombre } : null)

const aVehiculo = (vehiculo) =>
    vehiculo ? { id: vehiculo.id, marca: vehiculo.marca, modelo: vehiculo.modelo, placa: vehiculo.placa } : null

const aCostos = (costos) =>
    costos
        ? {
            importe: aNumero(costos.importe),
            iva: aNumero(costos.iva),
            total: aNumero(costos.total),
            tipo_pago: costos.tipo_pago,
            fecha_pago: aFecha(costos.fecha_pago),
            pagado: costos.pagado
        }
        : null

export class ViajeEntity {
    constructor({ id, origen, destino, contenedor, cliente, estatus, fecha_inicio, fecha_fin, observaciones, chofer, vehiculo, costos }) {
        this.id = id
        this.origen = origen
        this.destino = destino
        this.contenedor = contenedor
        this.cliente = cliente
        this.estatus = estatus
        this.fecha_inicio = fecha_inicio
        this.fecha_fin = fecha_fin
        this.observaciones = observaciones
        this.chofer = chofer
        this.vehiculo = vehiculo
        this.costos = costos
    }

    // Recibe la fila de viajes con viajes_asignados (chofer, vehiculos) y costos incluidos
    static fromObject(obj) {
        if (!obj?.id) throw new Error("ViajeEntity: id requerido")
        const asignacion = obj.viajes_asignados ?? null
        return new ViajeEntity({
            id: obj.id,
            origen: obj.origen,
            destino: obj.destino,
            contenedor: obj.contenedor,
            cliente: obj.cliente,
            estatus: obj.estatus,
            fecha_inicio: aFecha(obj.fecha_inicio),
            fecha_fin: aFecha(obj.fecha_fin),
            observaciones: obj.observaciones ?? null,
            chofer: aChofer(asignacion?.chofer),
            vehiculo: aVehiculo(asignacion?.vehiculos),
            costos: aCostos(obj.costos)
        })
    }
}
