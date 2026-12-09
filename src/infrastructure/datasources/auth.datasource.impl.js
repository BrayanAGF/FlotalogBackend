import { prisma } from "../../data/postgres/index.js"
import { supabase } from "../../data/supabase/index.js"
import { AuthDatasource } from "../../domain/datasources/index.js"
import { UsuarioEntity } from "../../domain/entities/index.js"
import { CustomError } from "../../domain/errors/custom.error.js"

const COLUMNAS = { id: true, id_empresa: true, nombre: true, permisos: true }

const ERRORES_SUPABASE = {
    invalid_credentials: () => CustomError.unauthorized("Credenciales inválidas", "credenciales_invalidas"),
    email_not_confirmed: () => CustomError.forbidden("El correo no está confirmado", "correo_no_confirmado")
}

const errorDeAutenticacion = () => new CustomError(502, "No se pudo contactar el servicio de autenticación")

export class AuthDatasourceImpl extends AuthDatasource {
    async login({ correo, password }) {
        let respuesta
        try {
            respuesta = await supabase.auth.signInWithPassword({ email: correo, password })
        } catch (error) {
            console.error(error)
            throw errorDeAutenticacion()
        }

        const { data, error } = respuesta
        if (error) {
            const mapear = ERRORES_SUPABASE[error.code]
            if (mapear) throw mapear()
            console.error(error)
            throw errorDeAutenticacion()
        }

        const row = await prisma.usuario.findUnique({ where: { id: data.user.id }, select: COLUMNAS })
        if (!row) throw CustomError.forbidden("El usuario no tiene un perfil asignado", "sin_perfil")
        return UsuarioEntity.fromObject(row)
    }

    async getById(id) {
        const row = await prisma.usuario.findUnique({ where: { id }, select: COLUMNAS })
        if (!row) throw CustomError.unauthorized("El usuario no tiene un perfil asignado", "sin_perfil")
        return UsuarioEntity.fromObject(row)
    }
}
