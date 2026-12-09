import { Router } from "express"
import { ViajesRoutes } from "./viajes/routes.js"

export class AppRoutes {
    static get routes() {
        const router = Router()
        router.use("/viajes", ViajesRoutes.routes)
        return router
    }
}
