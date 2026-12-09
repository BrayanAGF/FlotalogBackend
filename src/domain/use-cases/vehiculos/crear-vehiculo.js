export class CrearVehiculo {
    constructor(vehiculosRepository, authRepository) {
        this.vehiculosRepository = vehiculosRepository
        this.authRepository = authRepository
    }

    // La empresa sale siempre de la fila de usuario, nunca del body
    async execute(idUsuario, dto) {
        const usuario = await this.authRepository.getById(idUsuario)
        return this.vehiculosRepository.crear(usuario.id_empresa, dto)
    }
}
