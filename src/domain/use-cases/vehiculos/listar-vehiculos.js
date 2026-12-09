export class ListarVehiculos {
    constructor(vehiculosRepository, authRepository) {
        this.vehiculosRepository = vehiculosRepository
        this.authRepository = authRepository
    }

    // La empresa sale siempre de la fila de usuario, nunca de la petición
    async execute(idUsuario, dto) {
        const usuario = await this.authRepository.getById(idUsuario)
        return this.vehiculosRepository.listar(usuario.id_empresa, { tipo: dto.tipo })
    }
}
