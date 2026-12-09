export class LoginUsuario {
    constructor(repository) { this.repository = repository }
    execute(dto) { return this.repository.login(dto) }
}
