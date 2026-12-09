import { envs } from "./envs.js"

export const SESION_HORAS = 8
export const COOKIE_SESION = "flotalog_session"

// Sin maxAge: son las opciones que deben coincidir para poder borrar la cookie
const opcionesBase = {
    httpOnly: true,
    sameSite: "strict",
    secure: envs.NODE_ENV === "production",
    path: "/"
}

export const cookieOptions = { ...opcionesBase, maxAge: SESION_HORAS * 3600 * 1000 }
export const clearCookieOptions = opcionesBase
