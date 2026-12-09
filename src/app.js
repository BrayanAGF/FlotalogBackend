import { envs } from "./config/envs.js"
import { AppRoutes } from "./presentation/routes.js"
import { Server } from "./presentation/server.js"

const server = new Server({ port: envs.PORT, routes: AppRoutes.routes })
server.start()
