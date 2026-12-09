const MAX = 150
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export class LoginDto {
    constructor({ correo, password }) {
        this.correo = correo
        this.password = password
    }

    static create(props = {}) {
        const { correo, password } = props
        if (typeof correo !== "string" || !correo.trim()) return ["El correo es requerido"]
        const correoNormalizado = correo.trim().toLowerCase()
        if (correoNormalizado.length > MAX || !EMAIL.test(correoNormalizado)) return ["El correo no es válido"]
        if (typeof password !== "string" || !password) return ["La contraseña es requerida"]
        if (password.length > MAX) return ["La contraseña no puede tener más de 150 caracteres"]
        return [undefined, new LoginDto({ correo: correoNormalizado, password })]
    }
}
