import express from "express"
import cookieParser from "cookie-parser"
import { AuthRoutes } from "./auth/routes.js"
import { authMiddleware } from "./middlewares/auth.middleware.js"
import { errorMiddleware } from "./middlewares/error.middleware.js"

export class Server {
    app = express()
    #port
    #routes

    constructor({ port, routes }) {
        this.#port = port
        this.#routes = routes
        this.#configure()
    }

    #configure() {
        this.app.use(express.json())
        this.app.use(cookieParser())

        // Rutas públicas (dentro, /me se protege con su propio middleware)
        this.app.use("/api/auth", AuthRoutes.routes)
        // Rutas protegidas
        this.app.use("/api", authMiddleware, this.#routes)

        // Siempre al final
        this.app.use(errorMiddleware)
    }

    start() {
        this.app.listen(this.#port, (error) => {
            if (error) {
                console.error(error)
                process.exit(1)
            }
            console.log(`Server running on port ${this.#port}`)
        })
    }
}
