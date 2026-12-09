// res.json no serializa BigInt
const normalizar = (valor) => (typeof valor === "bigint" ? Number(valor) : valor)

export class UsuarioEntity {
    constructor({ id, id_empresa, nombre, permisos }) {
        this.id = id
        this.id_empresa = normalizar(id_empresa)
        this.nombre = nombre
        this.permisos = normalizar(permisos)
    }

    static fromObject(obj) {
        if (!obj?.id) throw new Error("UsuarioEntity: id requerido")
        return new UsuarioEntity(obj)
    }
}
