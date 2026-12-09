import { Router } from "express"
import { ChoferesRoutes } from "./choferes/routes.js"
import { VehiculosRoutes } from "./vehiculos/routes.js"
import { ViajesRoutes } from "./viajes/routes.js"

export class AppRoutes {
    static get routes() {
        const router = Router()
        router.use("/viajes", ViajesRoutes.routes)
        router.use("/choferes", ChoferesRoutes.routes)
        router.use("/vehiculos", VehiculosRoutes.routes)
        return router
    }
}
