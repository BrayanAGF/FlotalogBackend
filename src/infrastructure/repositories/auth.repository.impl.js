import { AuthRepository } from "../../domain/repositories/index.js"

export class AuthRepositoryImpl extends AuthRepository {
    constructor(datasource) {
        super()
        this.datasource = datasource
    }

    login(dto) { return this.datasource.login(dto) }
    getById(id) { return this.datasource.getById(id) }
}
