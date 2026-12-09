import { Router } from "express"
import { AuthDatasourceImpl, ViajesDatasourceImpl } from "../../infrastructure/datasources/index.js"
import { AuthRepositoryImpl, ViajesRepositoryImpl } from "../../infrastructure/repositories/index.js"
import { ViajesController } from "./controller.js"

export class ViajesRoutes {
    static get routes() {
        const router = Router()

        const viajesRepository = new ViajesRepositoryImpl(new ViajesDatasourceImpl())
        const authRepository = new AuthRepositoryImpl(new AuthDatasourceImpl())
        const controller = new ViajesController(viajesRepository, authRepository)

        router.get("/", controller.listar)
        router.post("/", controller.crear)

        return router
    }
}
