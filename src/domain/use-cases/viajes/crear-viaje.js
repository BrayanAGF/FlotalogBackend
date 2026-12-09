export class CrearViaje {
    constructor(viajesRepository, authRepository) {
        this.viajesRepository = viajesRepository
        this.authRepository = authRepository
    }

    // La empresa sale siempre de la fila de usuario, nunca del body
    async execute(idUsuario, dto) {
        const usuario = await this.authRepository.getById(idUsuario)
        return this.viajesRepository.crear(usuario.id_empresa, dto)
    }
}
