import { Router } from "express"
import { AuthDatasourceImpl, ChoferesDatasourceImpl } from "../../infrastructure/datasources/index.js"
import { AuthRepositoryImpl, ChoferesRepositoryImpl } from "../../infrastructure/repositories/index.js"
import { ChoferesController } from "./controller.js"

export class ChoferesRoutes {
    static get routes() {
        const router = Router()

        const choferesRepository = new ChoferesRepositoryImpl(new ChoferesDatasourceImpl())
        const authRepository = new AuthRepositoryImpl(new AuthDatasourceImpl())
        const controller = new ChoferesController(choferesRepository, authRepository)

        router.get("/", controller.listar)
        router.post("/", controller.crear)

        return router
    }
}
