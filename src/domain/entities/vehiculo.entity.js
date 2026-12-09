import { aFecha } from "./conversiones.js"

export class VehiculoEntity {
    constructor({ id, marca, modelo, placa, tipo, dec, tarjeta_circulacion, poliza_seguro, inicio_poliza, fin_poliza }) {
        this.id = id
        this.marca = marca
        this.modelo = modelo
        this.placa = placa
        this.tipo = tipo
        this.dec = dec ?? null
        this.tarjeta_circulacion = tarjeta_circulacion ?? null
        this.poliza_seguro = poliza_seguro ?? null
        this.inicio_poliza = aFecha(inicio_poliza)
        this.fin_poliza = aFecha(fin_poliza)
    }

    static fromObject(obj) {
        if (!obj?.id) throw new Error("VehiculoEntity: id requerido")
        return new VehiculoEntity(obj)
    }
}
