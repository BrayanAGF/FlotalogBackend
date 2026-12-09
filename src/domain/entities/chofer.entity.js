export class ChoferEntity {
    constructor({ id, nombre, dea, activo }) {
        this.id = id
        this.nombre = nombre
        this.dea = dea ?? null
        this.activo = activo
    }

    static fromObject(obj) {
        if (!obj?.id) throw new Error("ChoferEntity: id requerido")
        return new ChoferEntity(obj)
    }
}
