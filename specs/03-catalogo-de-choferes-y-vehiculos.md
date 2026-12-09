# SPEC 03 — Consulta y alta de choferes y vehículos de la empresa del usuario

> **Estado:** Aprobado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-09
> **Objetivo:** Agregar al backend `GET`/`POST /api/choferes` y `GET`/`POST /api/vehiculos` para listar y registrar los choferes y vehículos de la empresa del usuario autenticado.

---

## Por qué existe esta spec

La SPEC 02 crea viajes con `id_chofer` e `id_vehiculo`, pero no hay forma de consultar qué choferes y vehículos tiene la empresa ni de registrar nuevos. Esta spec agrega esos dos catálogos, que la SPEC 02 dejó fuera de alcance.

Se aplican las mismas reglas que en la SPEC 02:

- La empresa sale de la fila de `usuario` (`AuthRepository.getById`); ningún dato de la petición la decide.
- `chofer.id_empresa` y `vehiculos.id_empresa` tienen default `empresa_actual()`, que no funciona en la conexión de Prisma. El backend escribe `id_empresa` de forma explícita.
- La base no tiene `CHECK` sobre `vehiculos.tipo`; el backend valida los valores.

---

## Alcance

**Entra:**

- `GET /api/choferes`: choferes **activos** de la empresa del usuario, sin paginar, ordenados por `nombre` asc e `id` asc.
- `POST /api/choferes`: alta de un chofer (siempre `activo: true`).
- `GET /api/vehiculos`: todos los vehículos de la empresa del usuario, sin paginar, ordenados por `placa` asc.
- `POST /api/vehiculos`: alta de un vehículo con todos sus campos; placa normalizada a mayúsculas y única por empresa (409 `placa_duplicada`).
- `ChoferEntity`, `VehiculoEntity`, `CrearChoferDto`, `CrearVehiculoDto`, contratos, casos de uso, implementaciones, controladores y rutas, siguiendo las capas de la SPEC 01.
- `CustomError.conflict(msg, codigo)` (409).
- Mover los validadores privados de `crear-viaje.dto.js` a un módulo compartido y la conversión de fechas de `viaje.entity.js` a otro, sin cambiar el comportamiento de viajes.
- Cualquier usuario autenticado con perfil puede listar y crear, siempre dentro de su empresa.

**Fuera de alcance (para specs futuras):**

- Conectar el frontend (`flotalog`), incluidos los selects de chofer y vehículo de `RegistrarViajeModal`.
- Consultar choferes inactivos.
- Detalle (`GET /:id`), edición, baja o reactivación de choferes y vehículos.
- Paginación, filtros y búsqueda.
- Vehículos asignados a viajes (`viajes_asignados`) o disponibilidad.
- Servicios de vehículos (`servicios`) y alertas de vencimiento de póliza.
- Evitar choferes con el mismo nombre.
- Uso de la columna `permisos` y validación de `empresa.activa`.
- Pruebas automatizadas.

---

## Modelo de datos

No se cambian tablas. Se usan las que ya genera `prisma db pull`:

- `chofer`: `id`, `id_empresa`, `nombre` (150), `dea` (50, null), `activo` (default `true`).
- `vehiculos`: `id`, `id_empresa`, `marca` (60), `modelo` (60), `placa` (15), `tipo` (40), `dec` (50, null), `tarjeta_circulacion` (50, null), `poliza_seguro` (50, null), `inicio_poliza` (date, null), `fin_poliza` (date, null). Índice único `(id_empresa, placa)`.

### `ChoferEntity` (`src/domain/entities/chofer.entity.js`)

```js
{
  id: 3,
  nombre: "Jaime Godínez",
  dea: "DEA-1234",   // o null
  activo: true
}
```

### `VehiculoEntity` (`src/domain/entities/vehiculo.entity.js`)

```js
{
  id: 5,
  marca: "International",
  modelo: "Prostar",
  placa: "JN12345",
  tipo: "Tractocamión",
  dec: null,
  tarjeta_circulacion: "TC-998877",
  poliza_seguro: "POL-5566",
  inicio_poliza: "2026-01-01",   // string YYYY-MM-DD o null
  fin_poliza: "2026-12-31"       // string YYYY-MM-DD o null
}
```

- Ninguna entidad incluye `id_empresa`.
- Las fechas `@db.Date` se devuelven como `"YYYY-MM-DD"` con la misma conversión que `ViajeEntity` (ver **Código compartido**).

### `CrearChoferDto` (`src/domain/dtos/choferes/crear-chofer.dto.js`)

`CrearChoferDto.create(body)` devuelve `[error]` o `[undefined, dto]`. Primer error en el orden de la tabla. Los textos se normalizan con `trim()`.

| Campo | Regla | Error (400) |
| --- | --- | --- |
| `nombre` | string requerido, 1–150 tras `trim` | "El nombre es requerido" · "El nombre no puede exceder 150 caracteres" |
| `dea` | opcional; string ≤ 50; vacío tras `trim` → `null` | "El DEA no es válido" (no es string) · "El DEA no puede exceder 50 caracteres" |

Cualquier otro campo se ignora, en particular `id_empresa` y `activo`. El chofer se crea con `activo: true`. Se permiten choferes con el mismo nombre.

### `CrearVehiculoDto` (`src/domain/dtos/vehiculos/crear-vehiculo.dto.js`)

`CrearVehiculoDto.create(body)` devuelve `[error]` o `[undefined, dto]`. Primer error en el orden de la tabla. Los textos se normalizan con `trim()`.

| Campo | Regla | Error (400) |
| --- | --- | --- |
| `marca` | string requerido, 1–60 | "La marca es requerida" · "La marca no puede exceder 60 caracteres" |
| `modelo` | string requerido, 1–60 | "El modelo es requerido" · "El modelo no puede exceder 60 caracteres" |
| `placa` | string requerido, 1–15 tras `trim`; se guarda en mayúsculas (`toUpperCase()`) | "La placa es requerida" · "La placa no puede exceder 15 caracteres" |
| `tipo` | exactamente `"Tractocamión"` o `"Chasis Portacontenedor"` | "El tipo de vehículo no es válido" |
| `dec` | opcional; string ≤ 50; vacío → `null` | "El DEC no es válido" · "El DEC no puede exceder 50 caracteres" |
| `tarjeta_circulacion` | opcional; string ≤ 50; vacío → `null` | "La tarjeta de circulación no es válida" · "La tarjeta de circulación no puede exceder 50 caracteres" |
| `poliza_seguro` | opcional; string ≤ 50; vacío → `null` | "La póliza de seguro no es válida" · "La póliza de seguro no puede exceder 50 caracteres" |
| `inicio_poliza` | opcional (`undefined`/`null` → `null`); string `YYYY-MM-DD` y fecha real | "La fecha de inicio de póliza no es válida" |
| `fin_poliza` | opcional; string `YYYY-MM-DD` y fecha real; si también hay `inicio_poliza`, `fin_poliza ≥ inicio_poliza` | "La fecha de fin de póliza no es válida" · "La fecha de fin de póliza no puede ser anterior a la de inicio" |

`tipo` se compara tal cual (con acento y mayúsculas), sin normalizar. Cualquier otro campo se ignora, en particular `id_empresa`.

### Código compartido

- `src/domain/dtos/validaciones.js`: exporta `faltante`, `leerTexto`, `leerTextoOpcional` y `esFechaValida`. `crear-viaje.dto.js` deja de definirlos y los importa; sus mensajes y reglas no cambian. `leerTextoOpcional(valor, max, invalido, excede)` devuelve `[undefined, null]` si el valor falta o queda vacío tras `trim`, `[invalido]` si no es string y `[excede]` si supera `max` (la misma regla que hoy aplica a `observaciones`).
- `src/domain/entities/conversiones.js`: exporta `aFecha`. `viaje.entity.js` la importa en lugar de definirla.

### `CustomError`

Se agrega `static conflict(msg, codigo)` → `new CustomError(409, msg, codigo)`. `error.middleware.js` no cambia: ya responde `{ message, codigo }` para cualquier `CustomError`.

### Contratos de dominio

```js
// src/domain/repositories/choferes.repository.js (y el datasource con la misma forma)
listar(idEmpresa)                 // → ChoferEntity[] (solo activos)
crear(idEmpresa, crearChoferDto)  // → ChoferEntity

// src/domain/repositories/vehiculos.repository.js (y el datasource con la misma forma)
listar(idEmpresa)                   // → VehiculoEntity[]
crear(idEmpresa, crearVehiculoDto)  // → VehiculoEntity
```

Casos de uso:

- `src/domain/use-cases/choferes/`: `ListarChoferes` y `CrearChofer`.
- `src/domain/use-cases/vehiculos/`: `ListarVehiculos` y `CrearVehiculo`.

Reciben su repositorio y `AuthRepository`. `execute(idUsuario[, dto])` obtiene el usuario con `authRepository.getById(idUsuario)` (sin fila → 401 `sin_perfil`) y llama al repositorio con su `id_empresa`, igual que en la SPEC 02.

### Contrato HTTP

Todas las rutas pasan por el `authMiddleware` del router `/api` (SPEC 01).

| Petición | Respuesta |
| --- | --- |
| `GET /api/choferes` | **200** `{ choferes: ChoferEntity[] }` (solo `activo = true`) |
| `POST /api/choferes` body válido | **201** `{ chofer: ChoferEntity }` |
| — DTO inválido | **400** `{ message }` |
| `GET /api/vehiculos` | **200** `{ vehiculos: VehiculoEntity[] }` |
| `POST /api/vehiculos` body válido | **201** `{ vehiculo: VehiculoEntity }` |
| — DTO inválido | **400** `{ message }` |
| — placa ya registrada en la empresa | **409** `{ message: "La placa ya está registrada", codigo: "placa_duplicada" }` |
| Todas, sin cookie o con cookie inválida | **401** `sin_sesion` / `sesion_expirada` (SPEC 01) |
| Todas, usuario sin fila en `usuario` | **401** `{ message, codigo: "sin_perfil" }` |

### Consultas (`*DatasourceImpl`)

- `ChoferesDatasourceImpl.listar`: `prisma.chofer.findMany({ where: { id_empresa, activo: true }, orderBy: [{ nombre: "asc" }, { id: "asc" }], select })`.
- `ChoferesDatasourceImpl.crear`: `prisma.chofer.create({ data: { id_empresa, nombre, dea, activo: true }, select })`.
- `VehiculosDatasourceImpl.listar`: `prisma.vehiculos.findMany({ where: { id_empresa }, orderBy: { placa: "asc" }, select })`.
- `VehiculosDatasourceImpl.crear`: `prisma.vehiculos.create({ data: { id_empresa, ...dto }, select })`, con las fechas convertidas con `new Date("YYYY-MM-DD")`. Si Prisma lanza `P2002` (índice `(id_empresa, placa)`), se lanza `CustomError.conflict("La placa ya está registrada", "placa_duplicada")`; cualquier otro error se relanza.

`select` contiene solo las columnas de la entidad; nunca `id_empresa`.

---

## Archivos

Nuevos (en `flotalogBackend/`):

```text
src/domain/entities/chofer.entity.js
src/domain/entities/vehiculo.entity.js
src/domain/entities/conversiones.js
src/domain/dtos/validaciones.js
src/domain/dtos/choferes/crear-chofer.dto.js
src/domain/dtos/vehiculos/crear-vehiculo.dto.js
src/domain/datasources/choferes.datasource.js
src/domain/datasources/vehiculos.datasource.js
src/domain/repositories/choferes.repository.js
src/domain/repositories/vehiculos.repository.js
src/domain/use-cases/choferes/listar-choferes.js
src/domain/use-cases/choferes/crear-chofer.js
src/domain/use-cases/vehiculos/listar-vehiculos.js
src/domain/use-cases/vehiculos/crear-vehiculo.js
src/infrastructure/datasources/choferes.datasource.impl.js
src/infrastructure/datasources/vehiculos.datasource.impl.js
src/infrastructure/repositories/choferes.repository.impl.js
src/infrastructure/repositories/vehiculos.repository.impl.js
src/presentation/choferes/controller.js
src/presentation/choferes/routes.js
src/presentation/vehiculos/controller.js
src/presentation/vehiculos/routes.js
specs/03-catalogo-de-choferes-y-vehiculos.md
```

Modificados:

- `src/domain/errors/custom.error.js`: agrega `conflict`.
- `src/domain/dtos/viajes/crear-viaje.dto.js`: importa los validadores de `validaciones.js`.
- `src/domain/entities/viaje.entity.js`: importa `aFecha` de `conversiones.js`.
- `src/domain/entities/index.js`, `src/domain/dtos/index.js`, `src/domain/datasources/index.js`, `src/domain/repositories/index.js`, `src/domain/use-cases/index.js`: exportan lo nuevo.
- `src/infrastructure/datasources/index.js`, `src/infrastructure/repositories/index.js`: exportan las implementaciones.
- `src/presentation/routes.js`: monta `router.use("/choferes", ChoferesRoutes.routes)` y `router.use("/vehiculos", VehiculosRoutes.routes)`.

No cambian `server.js`, `auth.middleware.js` ni `error.middleware.js`.

---

## Plan de implementación

1. **Código compartido.**
   - Crear `src/domain/dtos/validaciones.js` (`faltante`, `leerTexto`, `leerTextoOpcional`, `esFechaValida`) y `src/domain/entities/conversiones.js` (`aFecha`).
   - `crear-viaje.dto.js` y `viaje.entity.js` los importan y borran sus copias locales.
   - Agregar `CustomError.conflict`.
   - Prueba: `pnpm dev` arranca; `GET /api/viajes` responde igual y `POST /api/viajes` con `fecha_inicio: "2026-02-30"` sigue respondiendo 400 "La fecha de inicio no es válida".
2. **Dominio de choferes.**
   - Crear `ChoferEntity` (`fromObject`), `CrearChoferDto`, los contratos `ChoferesDatasource` y `ChoferesRepository` y los casos de uso `ListarChoferes` y `CrearChofer`. Exportarlos en los `index.js` de `domain/`.
3. **Infraestructura y endpoints de choferes.**
   - `ChoferesDatasourceImpl` según **Consultas**; `ChoferesRepositoryImpl` delega en él.
   - `ChoferesController.listar` → 200 `{ choferes }`; `ChoferesController.crear`: DTO desde `req.body` → 201 `{ chofer }`.
   - `choferes/routes.js` inyecta datasource, repositorios (incluido `AuthRepositoryImpl`) y controlador; montarlo en `presentation/routes.js`.
   - Prueba: `curl -b cookies.txt localhost:3000/api/choferes` y `curl -b cookies.txt -H "Content-Type: application/json" -d '{"nombre":"Prueba"}' localhost:3000/api/choferes`.
4. **Dominio de vehículos.**
   - Crear `VehiculoEntity` (`fromObject`, con `aFecha`), `CrearVehiculoDto`, los contratos `VehiculosDatasource` y `VehiculosRepository` y los casos de uso `ListarVehiculos` y `CrearVehiculo`. Exportarlos.
5. **Infraestructura y endpoints de vehículos.**
   - `VehiculosDatasourceImpl` según **Consultas**, con la traducción de `P2002` a 409; `VehiculosRepositoryImpl` delega en él.
   - `VehiculosController.listar` → 200 `{ vehiculos }`; `VehiculosController.crear` → 201 `{ vehiculo }`.
   - `vehiculos/routes.js` y montaje en `presentation/routes.js`.
   - Prueba: `curl` de `GET` y `POST /api/vehiculos`, repitiendo la misma placa para ver el 409.

---

## Criterios de aceptación

Preparación: un usuario A de la empresa 1 con sesión (`cookies.txt`); en la empresa 1, al menos un chofer activo, uno inactivo y un vehículo; en otra empresa, un chofer y un vehículo con placa `OTRA123`.

Choferes:

- [ ] `GET /api/choferes` sin cookie → 401 `codigo: "sin_sesion"`.
- [ ] `GET /api/choferes` con sesión → 200 `{ choferes }`; todos son de la empresa del usuario y tienen `activo: true` (se comprueba contra la base); el chofer inactivo no aparece.
- [ ] La cantidad es igual a `SELECT count(*) FROM chofer WHERE id_empresa = <empresa> AND activo`.
- [ ] Vienen ordenados por `nombre` ascendente y, en empate, por `id` ascendente; ninguno trae `id_empresa`.
- [ ] `POST /api/choferes` con `{ "nombre": "  Juan Pérez  " }` → 201 `{ chofer: { id, nombre: "Juan Pérez", dea: null, activo: true } }` y la fila tiene `id_empresa` = empresa del usuario.
- [ ] El chofer creado aparece en `GET /api/choferes`.
- [ ] Un body con `activo: false` e `id_empresa` de otra empresa crea el chofer activo y en la empresa del usuario.
- [ ] Crear dos choferes con el mismo nombre → ambos 201.
- [ ] Body `{}` → 400 "El nombre es requerido"; `nombre` de 151 caracteres → 400 "El nombre no puede exceder 150 caracteres".
- [ ] `dea: 123` → 400 "El DEA no es válido"; `dea` de 51 caracteres → 400 "El DEA no puede exceder 50 caracteres"; `dea: "  "` → 201 con `dea: null`.
- [ ] `POST /api/choferes` sin cookie → 401 `sin_sesion`.

Vehículos:

- [ ] `GET /api/vehiculos` sin cookie → 401 `codigo: "sin_sesion"`.
- [ ] `GET /api/vehiculos` con sesión → 200 `{ vehiculos }`; todos son de la empresa del usuario, ordenados por `placa` ascendente, sin `id_empresa`; la cantidad coincide con `SELECT count(*) FROM vehiculos WHERE id_empresa = <empresa>`.
- [ ] `inicio_poliza` y `fin_poliza` llegan como `"YYYY-MM-DD"` o `null`.
- [ ] `POST /api/vehiculos` con `marca`, `modelo`, `placa: " jn 999a "`, `tipo: "Tractocamión"` → 201 con `placa: "JN 999A"`, opcionales en `null` y la fila con `id_empresa` = empresa del usuario.
- [ ] `POST` con todos los campos (incluidas `inicio_poliza: "2026-01-01"` y `fin_poliza: "2026-12-31"`) → 201 y la respuesta devuelve las mismas fechas.
- [ ] El vehículo creado aparece en `GET /api/vehiculos`.
- [ ] Repetir la placa (en minúsculas) → 409 `codigo: "placa_duplicada"` y no se crea fila.
- [ ] Crear un vehículo con placa `OTRA123` (existe solo en otra empresa) → 201.
- [ ] Un body con `id_empresa` de otra empresa crea el vehículo en la empresa del usuario.
- [ ] Body `{}` → 400 "La marca es requerida"; `placa` de 16 caracteres → 400 "La placa no puede exceder 15 caracteres".
- [ ] `tipo: "tractocamion"`, `tipo: "Camión"` o sin `tipo` → 400 "El tipo de vehículo no es válido"; `tipo: "Chasis Portacontenedor"` → 201.
- [ ] `inicio_poliza: "2026-02-30"` → 400 "La fecha de inicio de póliza no es válida".
- [ ] `inicio_poliza: "2026-06-01"` y `fin_poliza: "2026-01-01"` → 400 "La fecha de fin de póliza no puede ser anterior a la de inicio".
- [ ] `tarjeta_circulacion: 5` → 400 "La tarjeta de circulación no es válida".
- [ ] `POST /api/vehiculos` sin cookie → 401 `sin_sesion`.

Regresión y código:

- [ ] `GET /api/viajes` y `POST /api/viajes` siguen cumpliendo los criterios de la SPEC 02 (al menos: alta válida → 201, `fecha_inicio` inválida → 400, `observaciones: "  "` → `null`).
- [ ] `crear-viaje.dto.js` y `viaje.entity.js` ya no definen `leerTexto`, `esFechaValida` ni `aFecha`.
- [ ] `grep -rE "express|@prisma|supabase|generated" src/domain` no devuelve resultados.
- [ ] Ningún archivo nuevo termina sentencias con punto y coma y todos los imports relativos terminan en `.js`.
- [ ] `grep -rn "id_empresa" src/presentation/choferes src/presentation/vehiculos` no devuelve resultados.

---

## Decisiones

- **Sí:** una sola spec para choferes y vehículos. Decisión del usuario: mismo patrón y mismo tamaño que la SPEC 02.
- **Sí:** "vehículos de la empresa" son los de `vehiculos.id_empresa`, no los asignados a viajes. Decisión del usuario.
- **Sí:** listados sin paginar. Decisión del usuario: una flotilla tiene pocas decenas de registros y el frontend los usará en selects.
- **No:** `limit`/`offset` como en viajes. Se agrega si el catálogo crece.
- **Sí:** `GET /api/choferes` devuelve solo activos. Decisión del usuario; coincide con la regla del alta de viajes (chofer activo).
- **No:** consultar inactivos o filtro `?activo`. Queda para la spec de edición y baja de choferes.
- **Sí:** el alta de chofer siempre crea `activo: true`. Crear un chofer inactivo no tiene uso sin edición.
- **Sí:** se permiten choferes con el mismo nombre. Decisión del usuario; la base no tiene índice único y existen homónimos.
- **Sí:** el alta de vehículo acepta todos los campos de la tabla. Decisión del usuario; sin endpoint de edición no habría forma de completarlos.
- **Sí:** `tipo` ∈ {`"Tractocamión"`, `"Chasis Portacontenedor"`}, guardado tal cual con acento. Decisión del usuario. Se aparta de las claves snake_case de viajes (`tipo_pago`, `estatus`).
- **Sí:** placa con `trim()` y `toUpperCase()`. Decisión del usuario: evita que `jn123` y `JN123` sean placas distintas. Los espacios internos se conservan.
- **Sí:** placa duplicada → 409 `placa_duplicada` traduciendo `P2002` en el datasource. El índice `(id_empresa, placa)` es la fuente de verdad y no hay condición de carrera entre una consulta previa y el insert.
- **No:** consultar la placa antes de insertar. Duplica lo que ya garantiza el índice.
- **No:** manejar `P2002` en `error.middleware.js`. Solo el datasource sabe qué índice falló y qué mensaje dar.
- **Sí:** `fin_poliza ≥ inicio_poliza` cuando vienen ambas. Evita una póliza imposible sin agregar más reglas.
- **Sí:** mover los validadores de `crear-viaje.dto.js` a `validaciones.js` y `aFecha` a `conversiones.js`. Tres DTOs y dos entidades usan las mismas reglas; copiarlas haría que diverjan.
- **Sí:** `CustomError.conflict`. Primer 409 del backend; sigue el patrón de las otras fábricas.
- **Sí:** los casos de uso reutilizan `AuthRepository.getById`, igual que la SPEC 02.
- **Sí:** solo backend. Decisión del usuario; conectar el frontend va en su propia spec.
- **Sí:** cualquier usuario autenticado puede listar y crear. `permisos` sigue fuera de alcance.

---

## Riesgos

| Riesgo | Mitigación |
| ------ | ---------- |
| `empresa_actual()` se evalúa si se omite `id_empresa` y falla o pone `NULL` | Los datasources siempre pasan `id_empresa`; hay criterios que revisan la fila en la base. |
| Mover los validadores rompe el alta de viajes | El paso 1 se prueba contra `/api/viajes` antes de seguir y hay criterios de regresión. |
| Un `P2002` de otro índice se traduce como placa duplicada | El único índice único de `vehiculos` además de `id` es `(id_empresa, placa)`; si se agrega otro, el datasource debe revisar `err.meta.target`. |
| El frontend envía `tipo` sin acento o con otra capitalización | El DTO responde 400 con un mensaje claro; la spec del frontend debe usar los dos valores exactos. |
| Las fechas de póliza se desplazan un día por zona horaria | Entrada con `new Date("YYYY-MM-DD")` (medianoche UTC) y salida con `aFecha` (`toISOString().slice(0, 10)`), igual que viajes. |
| Un chofer inactivo deja de verse y no hay forma de reactivarlo por la API | Aceptado: la reactivación queda para la spec de edición de choferes. |

---

## Lo que **no** entra en esta spec

- Conectar el frontend a estos endpoints.
- Consulta de choferes inactivos.
- Detalle, edición, baja y reactivación de choferes y vehículos.
- Paginación, filtros y búsqueda.
- Disponibilidad o asignación de vehículos y choferes a viajes.
- Servicios de vehículos y alertas de póliza.
- Uso de `permisos` y validación de `empresa.activa`.
- Pruebas automatizadas.

Cada uno de estos, si llega, va en su propia spec.
