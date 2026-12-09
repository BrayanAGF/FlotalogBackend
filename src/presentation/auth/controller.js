import { JwtAdapter } from "../../config/jwt.adapter.js"
import { COOKIE_SESION, clearCookieOptions, cookieOptions } from "../../config/sesion.js"
import { LoginDto } from "../../domain/dtos/index.js"
import { GetUsuario, LoginUsuario } from "../../domain/use-cases/index.js"

export class AuthController {
    constructor(repository) { this.repository = repository }

    login = async (req, res) => {
        const [error, dto] = LoginDto.create(req.body)
        if (error) return res.status(400).json({ message: error })

        const usuario = await new LoginUsuario(this.repository).execute(dto)
        const token = JwtAdapter.generateToken({ id: usuario.id })
        res.cookie(COOKIE_SESION, token, cookieOptions)
        res.json({ usuario })
    }

    me = async (req, res) => {
        try {
            const usuario = await new GetUsuario(this.repository).execute(req.user.id)
            res.json({ usuario })
        } catch (error) {
            if (error?.codigo === "sin_perfil") res.clearCookie(COOKIE_SESION, clearCookieOptions)
            throw error
        }
    }

    logout = (req, res) => {
        res.clearCookie(COOKIE_SESION, clearCookieOptions)
        res.status(204).end()
    }
}
