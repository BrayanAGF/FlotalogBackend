export class ViajesDatasource {
    /** @returns {Promise<{ viajes: import("../entities/index.js").ViajeEntity[], total: number }>} */
    listar(idEmpresa, { limit, offset }) { throw new Error("Not implemented") }
    /** @returns {Promise<import("../entities/index.js").ViajeEntity>} */
    crear(idEmpresa, dto) { throw new Error("Not implemented") }
}
