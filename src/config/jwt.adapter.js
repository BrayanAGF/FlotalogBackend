import jwt from "jsonwebtoken"
import { envs } from "./envs.js"
import { SESION_HORAS } from "./sesion.js"

export class JwtAdapter {
    static generateToken(payload, expiresIn = `${SESION_HORAS}h`) {
        return jwt.sign(payload, envs.JWT_SECRET, { expiresIn })
    }

    static verifyToken(token) {
        try { return jwt.verify(token, envs.JWT_SECRET) }
        catch { return null }
    }
}
