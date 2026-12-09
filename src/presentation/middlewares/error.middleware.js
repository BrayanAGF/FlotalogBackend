import { CustomError } from "../../domain/errors/custom.error.js"

// Express identifica el error handler por tener 4 parámetros
export const errorMiddleware = (err, req, res, next) => {
    if (err instanceof CustomError) {
        const body = { message: err.message }
        if (err.codigo) body.codigo = err.codigo
        return res.status(err.statusCode).json(body)
    }
    // Errores del body (JSON mal formado, etc.) que lanza express.json con status 4xx
    if (err?.status >= 400 && err.status < 500) {
        return res.status(400).json({ message: "Petición inválida" })
    }
    console.error(err)
    res.status(500).json({ message: "Error interno del servidor" })
}
