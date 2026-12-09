import { CrearViajeDto, ListarViajesDto } from "../../domain/dtos/index.js"
import { CrearViaje, ListarViajes } from "../../domain/use-cases/index.js"

export class ViajesController {
    constructor(viajesRepository, authRepository) {
        this.viajesRepository = viajesRepository
        this.authRepository = authRepository
    }

    listar = async (req, res) => {
        const [error, dto] = ListarViajesDto.create(req.query)
        if (error) return res.status(400).json({ message: error })

        const { viajes, total } = await new ListarViajes(this.viajesRepository, this.authRepository).execute(req.user.id, dto)
        res.json({ viajes, total })
    }

    crear = async (req, res) => {
        const [error, dto] = CrearViajeDto.create(req.body)
        if (error) return res.status(400).json({ message: error })

        const viaje = await new CrearViaje(this.viajesRepository, this.authRepository).execute(req.user.id, dto)
        res.status(201).json({ viaje })
    }
}
