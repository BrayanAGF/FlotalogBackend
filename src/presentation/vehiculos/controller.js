import { CrearVehiculoDto, ListarVehiculosDto } from "../../domain/dtos/index.js"
import { CrearVehiculo, ListarVehiculos } from "../../domain/use-cases/index.js"

export class VehiculosController {
    constructor(vehiculosRepository, authRepository) {
        this.vehiculosRepository = vehiculosRepository
        this.authRepository = authRepository
    }

    listar = async (req, res) => {
        const [error, dto] = ListarVehiculosDto.create(req.query)
        if (error) return res.status(400).json({ message: error })

        const vehiculos = await new ListarVehiculos(this.vehiculosRepository, this.authRepository).execute(req.user.id, dto)
        res.json({ vehiculos })
    }

    crear = async (req, res) => {
        const [error, dto] = CrearVehiculoDto.create(req.body)
        if (error) return res.status(400).json({ message: error })

        const vehiculo = await new CrearVehiculo(this.vehiculosRepository, this.authRepository).execute(req.user.id, dto)
        res.status(201).json({ vehiculo })
    }
}
