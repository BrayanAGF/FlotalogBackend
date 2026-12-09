import { leerTexto, leerTextoOpcional } from "../validaciones.js"

export class CrearChoferDto {
    constructor(props) {
        Object.assign(this, props)
    }

    static create(body = {}) {
        const [errorNombre, nombre] = leerTexto(
            body.nombre, 150, "El nombre es requerido", "El nombre no puede exceder 150 caracteres"
        )
        if (errorNombre) return [errorNombre]

        const [errorDea, dea] = leerTextoOpcional(
            body.dea, 50, "El DEA no es válido", "El DEA no puede exceder 50 caracteres"
        )
        if (errorDea) return [errorDea]

        // Solo se copian los campos permitidos: id_empresa y activo del body se ignoran
        return [undefined, new CrearChoferDto({ nombre, dea })]
    }
}
