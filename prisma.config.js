import { existsSync } from "node:fs"
import { defineConfig, env } from "prisma/config"

// El CLI de Prisma 7 no lee .env por su cuenta
if (existsSync(".env")) process.loadEnvFile()

export default defineConfig({
    schema: "prisma/schema.prisma",
    datasource: {
        url: env("DIRECT_URL")
    }
})
