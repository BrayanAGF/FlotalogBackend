import { ViajesRepository } from "../../domain/repositories/index.js"

export class ViajesRepositoryImpl extends ViajesRepository {
    constructor(datasource) {
        super()
        this.datasource = datasource
    }

    listar(idEmpresa, paginacion) { return this.datasource.listar(idEmpresa, paginacion) }
    crear(idEmpresa, dto) { return this.datasource.crear(idEmpresa, dto) }
}
