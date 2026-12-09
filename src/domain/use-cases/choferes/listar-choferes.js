export class ListarChoferes {
    constructor(choferesRepository, authRepository) {
        this.choferesRepository = choferesRepository
        this.authRepository = authRepository
    }

    // La empresa sale siempre de la fila de usuario, nunca de la petición
    async execute(idUsuario) {
        const usuario = await this.authRepository.getById(idUsuario)
        return this.choferesRepository.listar(usuario.id_empresa)
    }
}
