export class CrearChofer {
    constructor(choferesRepository, authRepository) {
        this.choferesRepository = choferesRepository
        this.authRepository = authRepository
    }

    // La empresa sale siempre de la fila de usuario, nunca del body
    async execute(idUsuario, dto) {
        const usuario = await this.authRepository.getById(idUsuario)
        return this.choferesRepository.crear(usuario.id_empresa, dto)
    }
}
