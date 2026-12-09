export class ListarViajes {
    constructor(viajesRepository, authRepository) {
        this.viajesRepository = viajesRepository
        this.authRepository = authRepository
    }

    // La empresa sale siempre de la fila de usuario, nunca de la petición
    async execute(idUsuario, dto) {
        const usuario = await this.authRepository.getById(idUsuario)
        return this.viajesRepository.listar(usuario.id_empresa, dto)
    }
}
