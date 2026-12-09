import { CrearChoferDto } from "../../domain/dtos/index.js"
import { CrearChofer, ListarChoferes } from "../../domain/use-cases/index.js"

export class ChoferesController {
    constructor(choferesRepository, authRepository) {
        this.choferesRepository = choferesRepository
        this.authRepository = authRepository
    }

    listar = async (req, res) => {
        const choferes = await new ListarChoferes(this.choferesRepository, this.authRepository).execute(req.user.id)
        res.json({ choferes })
    }

    crear = async (req, res) => {
        const [error, dto] = CrearChoferDto.create(req.body)
        if (error) return res.status(400).json({ message: error })

        const chofer = await new CrearChofer(this.choferesRepository, this.authRepository).execute(req.user.id, dto)
        res.status(201).json({ chofer })
    }
}
