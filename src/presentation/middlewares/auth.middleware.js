import { JwtAdapter } from "../../config/jwt.adapter.js"
import { COOKIE_SESION, clearCookieOptions } from "../../config/sesion.js"
import { CustomError } from "../../domain/errors/custom.error.js"

export const authMiddleware = (req, res, next) => {
    const token = req.cookies?.[COOKIE_SESION]
    if (!token) throw CustomError.unauthorized("Sesión requerida", "sin_sesion")

    const payload = JwtAdapter.verifyToken(token)
    if (!payload?.id) {
        res.clearCookie(COOKIE_SESION, clearCookieOptions)
        throw CustomError.unauthorized("Sesión inválida o expirada", "sesion_expirada")
    }

    req.user = { id: payload.id }
    next()
}
