export class CustomError extends Error {
    constructor(statusCode, message, codigo) {
        super(message)
        this.statusCode = statusCode
        this.codigo = codigo
    }

    static badRequest(msg, codigo) { return new CustomError(400, msg, codigo) }
    static unauthorized(msg = "No autorizado", codigo) { return new CustomError(401, msg, codigo) }
    static forbidden(msg = "Acceso denegado", codigo) { return new CustomError(403, msg, codigo) }
    static notFound(msg = "No encontrado", codigo) { return new CustomError(404, msg, codigo) }
    static conflict(msg = "Conflicto", codigo) { return new CustomError(409, msg, codigo) }
}
