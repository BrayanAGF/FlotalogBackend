import { ChoferesRepository } from "../../domain/repositories/index.js"

export class ChoferesRepositoryImpl extends ChoferesRepository {
    constructor(datasource) {
        super()
        this.datasource = datasource
    }

    listar(idEmpresa) { return this.datasource.listar(idEmpresa) }
    crear(idEmpresa, dto) { return this.datasource.crear(idEmpresa, dto) }
}
