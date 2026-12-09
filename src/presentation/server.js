import express from "express"
import cookieParser from "cookie-parser"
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

        this.app.use("/api", this.#routes)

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
