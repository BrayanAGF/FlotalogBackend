export class GetUsuario {
    constructor(repository) { this.repository = repository }
    execute(id) { return this.repository.getById(id) }
}
