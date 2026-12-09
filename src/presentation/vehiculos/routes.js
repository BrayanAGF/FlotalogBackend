import { Router } from "express"
import { AuthDatasourceImpl, VehiculosDatasourceImpl } from "../../infrastructure/datasources/index.js"
import { AuthRepositoryImpl, VehiculosRepositoryImpl } from "../../infrastructure/repositories/index.js"
import { VehiculosController } from "./controller.js"

export class VehiculosRoutes {
    static get routes() {
        const router = Router()

        const vehiculosRepository = new VehiculosRepositoryImpl(new VehiculosDatasourceImpl())
        const authRepository = new AuthRepositoryImpl(new AuthDatasourceImpl())
        const controller = new VehiculosController(vehiculosRepository, authRepository)

        router.get("/", controller.listar)
        router.post("/", controller.crear)

        return router
    }
}
