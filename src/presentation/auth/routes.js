import { Router } from "express"
import { AuthDatasourceImpl } from "../../infrastructure/datasources/index.js"
import { AuthRepositoryImpl } from "../../infrastructure/repositories/index.js"
import { authMiddleware } from "../middlewares/auth.middleware.js"
import { AuthController } from "./controller.js"

export class AuthRoutes {
    static get routes() {
        const router = Router()

        const datasource = new AuthDatasourceImpl()
        const repository = new AuthRepositoryImpl(datasource)
        const controller = new AuthController(repository)

        router.post("/login", controller.login)
        router.get("/me", authMiddleware, controller.me)
        router.post("/logout", controller.logout)

        return router
    }
}
