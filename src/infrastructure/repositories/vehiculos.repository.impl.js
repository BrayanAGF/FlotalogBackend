import { VehiculosRepository } from "../../domain/repositories/index.js"

export class VehiculosRepositoryImpl extends VehiculosRepository {
    constructor(datasource) {
        super()
        this.datasource = datasource
    }

    listar(idEmpresa, filtros) { return this.datasource.listar(idEmpresa, filtros) }
    crear(idEmpresa, dto) { return this.datasource.crear(idEmpresa, dto) }
}
