import { TIPOS_VEHICULO } from "./crear-vehiculo.dto.js"

export class ListarVehiculosDto {
    constructor({ tipo }) {
        this.tipo = tipo
    }

    // tipo es opcional; si viene, se compara tal cual (con acento y mayúsculas)
    static create(query = {}) {
        const { tipo } = query
        if (tipo === undefined) return [undefined, new ListarVehiculosDto({ tipo: null })]
        if (!TIPOS_VEHICULO.includes(tipo)) return ["El tipo de vehículo no es válido"]
        return [undefined, new ListarVehiculosDto({ tipo })]
    }
}
