import { envs } from "./config/envs.js"
import { prisma } from "./data/postgres/index.js"
import { AppRoutes } from "./presentation/routes.js"
import { Server } from "./presentation/server.js"

try {
    await prisma.$queryRaw`SELECT 1`
    console.log("Base de datos conectada")
} catch (error) {
    console.error("No se pudo conectar a la base de datos:", error.message)
    process.exit(1)
}

const server = new Server({ port: envs.PORT, routes: AppRoutes.routes })
server.start()
