# SPEC 02 — Consulta y alta de viajes de la empresa del usuario

> **Estado:** Implementado
> **Depende de:** SPEC 01
> **Fecha:** 2026-12-09
> **Objetivo:** Agregar al backend `GET /api/viajes` (listado paginado de los viajes de la empresa del usuario, con chofer, vehículo y costos) y `POST /api/viajes` (alta de un viaje con su asignación y sus costos en una sola transacción).

---

## Por qué existe esta spec

Es el primer módulo de negocio sobre la base de la SPEC 01. El usuario autenticado solo trae `req.user = { id }`; la empresa sale de su fila en `usuario`. Ningún dato de la petición decide la empresa.

Las tablas `viajes`, `chofer` y `vehiculos` tienen `id_empresa` con default `empresa_actual()`. Esa función depende de la sesión de Supabase, que no existe en la conexión de Prisma. Por eso el backend escribe `id_empresa` de forma explícita.

Las tablas de negocio no tienen `CHECK`, así que `tipo_pago` y `estatus` son texto libre en la base. El backend valida los valores.

---

## Alcance

**Entra:**

- `GET /api/viajes?limit=&offset=`: viajes de la empresa del usuario, ordenados por `fecha_inicio` desc y `id` desc, con `total`.
- `POST /api/viajes`: crea en una transacción la fila de `viajes`, la de `viajes_asignados` y la de `costos`.
- Validación de que el chofer y el vehículo pertenecen a la empresa del usuario y de que el chofer está activo.
- `ViajeEntity`, `ListarViajesDto`, `CrearViajeDto`, contratos, casos de uso, implementaciones, controlador y rutas, siguiendo las capas de la SPEC 01.
- Cualquier usuario autenticado con perfil puede listar y crear, siempre dentro de su empresa.

**Fuera de alcance (para specs futuras):**

- Conectar el frontend (`flotalog`): `viajes.data.js`, `viajes.store.js` y Monitor siguen con datos simulados.
- Detalle de un viaje (`GET /api/viajes/:id`), edición, cambio de estatus, cierre (`fecha_fin`) y borrado.
- Marcar un viaje como pagado o registrar `fecha_pago`.
- Gastos, rendimiento y cotizaciones.
- Filtros por estatus, fechas, cliente o chofer, y búsqueda.
- Evitar que un chofer o vehículo esté en dos viajes `en_curso` a la vez.
- Uso de la columna `permisos`.
- Validar `empresa.activa`.
- Endpoints de catálogo de choferes y vehículos.
- Pruebas automatizadas.

---

## Modelo de datos

No se cambian tablas. Se usan las que ya genera `prisma db pull`:

- `viajes`: `origen` (100), `destino` (100), `contenedor` (30), `cliente` (150), `estatus` (20, default `"en_curso"`), `fecha_inicio` (date), `fecha_fin` (date, null), `observaciones` (500, null), `id_empresa`.
- `viajes_asignados`: `id_viaje` (único), `id_chofer`, `id_vehiculo`.
- `costos`: `id_viaje` (único), `importe` (12,2), `iva` (12,2, default 0), `total` (columna generada `importe + iva`), `tipo_pago` (20), `fecha_pago` (date, null), `pagado` (default false).
- `chofer`: `id`, `id_empresa`, `nombre`, `activo`.
- `vehiculos`: `id`, `id_empresa`, `marca`, `modelo`, `placa`.

### `ViajeEntity` (`src/domain/entities/viaje.entity.js`)

```js
{
  id: 222,
  origen: "Manzanillo",
  destino: "Puebla",
  contenedor: "WHSU8528069",
  cliente: "Martín Corona",
  estatus: "en_curso",
  fecha_inicio: "2026-11-11",   // string YYYY-MM-DD
  fecha_fin: null,
  observaciones: null,
  chofer: { id: 3, nombre: "Jaime Godínez" },                          // o null
  vehiculo: { id: 5, marca: "International", modelo: "Prostar", placa: "JN12345" }, // o null
  costos: { importe: 52000, iva: 8320, total: 60320, tipo_pago: "transferencia", fecha_pago: null, pagado: false } // o null
}
```

- No incluye `id_empresa`.
- `chofer`, `vehiculo` y `costos` son `null` cuando el viaje no tiene esas filas (viajes cargados antes de esta spec).
- Los `Decimal` de Prisma se convierten a `Number`.
- Las fechas `@db.Date` se devuelven como `"YYYY-MM-DD"` (`toISOString().slice(0, 10)`).

### `ListarViajesDto` (`src/domain/dtos/viajes/listar-viajes.dto.js`)

`ListarViajesDto.create(query)` devuelve `[error]` o `[undefined, dto]`:

| Parámetro | Regla | Error (400) |
| --- | --- | --- |
| `limit` | entero 1–100, por defecto 50 | "El parámetro limit no es válido" |
| `offset` | entero ≥ 0, por defecto 0 | "El parámetro offset no es válido" |

Llegan como string en la query. Se aceptan solo dígitos (`"10"` sí; `"10.5"`, `"-1"` o `"abc"` no).

### `CrearViajeDto` (`src/domain/dtos/viajes/crear-viaje.dto.js`)

`CrearViajeDto.create(body)` devuelve `[error]` o `[undefined, dto]`. Se devuelve el primer error en el orden de la tabla. Los textos se normalizan con `trim()`.

| Campo | Regla | Error (400) |
| --- | --- | --- |
| `origen` | string requerido, 1–100 tras `trim` | "El origen es requerido" · "El origen no puede exceder 100 caracteres" |
| `destino` | string requerido, 1–100 | "El destino es requerido" · "El destino no puede exceder 100 caracteres" |
| `contenedor` | string requerido, 1–30 | "El contenedor es requerido" · "El contenedor no puede exceder 30 caracteres" |
| `cliente` | string requerido, 1–150 | "El cliente es requerido" · "El cliente no puede exceder 150 caracteres" |
| `fecha_inicio` | string `YYYY-MM-DD` y fecha real del calendario | "La fecha de inicio es requerida" · "La fecha de inicio no es válida" |
| `observaciones` | opcional; string ≤ 500; vacío tras `trim` → `null` | "Las observaciones no son válidas" (no es string) · "Las observaciones no pueden exceder 500 caracteres" |
| `id_chofer` | entero positivo (number JSON) | "El chofer es requerido" |
| `id_vehiculo` | entero positivo (number JSON) | "El vehículo es requerido" |
| `importe` | number > 0, ≤ 9999999999.99, máximo 2 decimales | "El importe es requerido" · "El importe no es válido" |
| `iva` | opcional, por defecto 0; number ≥ 0, ≤ 9999999999.99, máximo 2 decimales | "El IVA no es válido" |
| `tipo_pago` | `"efectivo"` o `"transferencia"` | "El tipo de pago no es válido" |

Cualquier otro campo del body se ignora, en particular `id_empresa`, `estatus`, `fecha_fin`, `pagado` y `fecha_pago`. Al crear, `estatus` queda en `"en_curso"`, `fecha_fin` y `fecha_pago` en `null` y `pagado` en `false`.

### Contratos de dominio

```js
// src/domain/repositories/viajes.repository.js (y el datasource con la misma forma)
listar(idEmpresa, { limit, offset })  // → { viajes: ViajeEntity[], total: number }
crear(idEmpresa, crearViajeDto)       // → ViajeEntity
```

Casos de uso (`src/domain/use-cases/viajes/`): `ListarViajes` y `CrearViaje`. Reciben `ViajesRepository` y `AuthRepository`. `execute(idUsuario, dto)` obtiene el usuario con `authRepository.getById(idUsuario)` (sin fila → 401 `sin_perfil`, igual que `/me`) y llama al repositorio de viajes con su `id_empresa`.

### Contrato HTTP

Ambas rutas pasan por el `authMiddleware` del router `/api` (SPEC 01).

| Petición | Respuesta |
| --- | --- |
| `GET /api/viajes` | **200** `{ viajes: ViajeEntity[], total }` (`total` = viajes de la empresa, sin paginar) |
| — `limit` u `offset` inválido | **400** `{ message }` |
| `POST /api/viajes` body válido | **201** `{ viaje: ViajeEntity }` |
| — DTO inválido | **400** `{ message }` |
| — chofer inexistente, de otra empresa o inactivo | **400** `{ message: "El chofer no es válido", codigo: "chofer_invalido" }` |
| — vehículo inexistente o de otra empresa | **400** `{ message: "El vehículo no es válido", codigo: "vehiculo_invalido" }` |
| Ambas, sin cookie o con cookie inválida | **401** `sin_sesion` / `sesion_expirada` (SPEC 01) |
| Ambas, usuario sin fila en `usuario` | **401** `{ message, codigo: "sin_perfil" }` |

### Creación (`ViajesDatasourceImpl.crear`)

Dentro de `prisma.$transaction(async (tx) => …)`:

1. `tx.chofer.findFirst({ where: { id: id_chofer, id_empresa, activo: true } })`; si no hay fila → 400 `chofer_invalido`.
2. `tx.vehiculos.findFirst({ where: { id: id_vehiculo, id_empresa } })`; si no hay fila → 400 `vehiculo_invalido`.
3. `tx.viajes.create` con `id_empresa` explícito y creación anidada de `viajes_asignados` y `costos`, con el mismo `include` que el listado.

Un error en cualquier paso revierte todo; no quedan viajes sin asignación ni costos.

---

## Archivos

Nuevos (en `flotalogBackend/`):

```text
src/domain/entities/viaje.entity.js
src/domain/dtos/viajes/listar-viajes.dto.js
src/domain/dtos/viajes/crear-viaje.dto.js
src/domain/datasources/viajes.datasource.js
src/domain/repositories/viajes.repository.js
src/domain/use-cases/viajes/listar-viajes.js
src/domain/use-cases/viajes/crear-viaje.js
src/infrastructure/datasources/viajes.datasource.impl.js
src/infrastructure/repositories/viajes.repository.impl.js
src/presentation/viajes/controller.js
src/presentation/viajes/routes.js
specs/02-consulta-y-alta-de-viajes.md
```

Modificados:

- `src/domain/entities/index.js`, `src/domain/dtos/index.js`, `src/domain/datasources/index.js`, `src/domain/repositories/index.js`, `src/domain/use-cases/index.js`: exportan lo nuevo.
- `src/infrastructure/datasources/index.js`, `src/infrastructure/repositories/index.js`: exportan las implementaciones.
- `src/presentation/routes.js`: monta `router.use("/viajes", ViajesRoutes.routes)`.

No cambian `server.js`, `auth.middleware.js` ni `error.middleware.js`.

---

## Plan de implementación

1. **Entidad y listado en dominio.**
   - Crear `ViajeEntity` con `fromObject` (acepta la fila de Prisma con `viajes_asignados` → `chofer`/`vehiculos` y `costos`, y aplica las conversiones del modelo de datos).
   - Crear `ListarViajesDto`, los contratos `ViajesDatasource` y `ViajesRepository` (`listar` y `crear`) y el caso de uso `ListarViajes`.
   - Exportar todo en los `index.js` de `domain/`.
   - Prueba: `pnpm dev` arranca igual que antes.
2. **Infraestructura del listado.**
   - `ViajesDatasourceImpl.listar`: `prisma.$transaction([findMany, count])` con `where: { id_empresa }`, `orderBy: [{ fecha_inicio: "desc" }, { id: "desc" }]`, `take: limit`, `skip: offset` e `include` de `viajes_asignados` (con `chofer` y `vehiculos`, solo las columnas del modelo) y `costos`.
   - `ViajesRepositoryImpl` delega en el datasource.
3. **Endpoint `GET /api/viajes`.**
   - `ViajesController.listar`: DTO desde `req.query` → `ListarViajes(req.user.id, dto)` → 200 `{ viajes, total }`.
   - `viajes/routes.js` inyecta datasource, repositorios (incluido `AuthRepositoryImpl`) y controlador. Montarlo en `presentation/routes.js`.
   - Prueba: `curl -b cookies.txt "localhost:3000/api/viajes?limit=2"`.
4. **Alta en dominio.**
   - Crear `CrearViajeDto` y el caso de uso `CrearViaje`. Exportarlos.
5. **Infraestructura del alta.**
   - `ViajesDatasourceImpl.crear` según la sección **Creación**.
6. **Endpoint `POST /api/viajes`.**
   - `ViajesController.crear`: DTO desde `req.body` → `CrearViaje(req.user.id, dto)` → 201 `{ viaje }`.
   - Montar `POST /` en `viajes/routes.js`.
   - Prueba: `curl -b cookies.txt -H "Content-Type: application/json" -d '{…}' localhost:3000/api/viajes`.

---

## Criterios de aceptación

Preparación: un usuario A de la empresa 1 con sesión (`cookies.txt`), un chofer activo y un vehículo de la empresa 1, un chofer inactivo de la empresa 1, y un chofer y un vehículo de otra empresa.

Listado:

- [ ] `GET /api/viajes` sin cookie → 401 `codigo: "sin_sesion"`.
- [ ] `GET /api/viajes` con sesión → 200 `{ viajes, total }`; todos los viajes son de la empresa del usuario (se comprueba contra la base) y ninguno trae `id_empresa`.
- [ ] Sin parámetros, devuelve como máximo 50 viajes.
- [ ] `?limit=2` devuelve 2 viajes; `?limit=2&offset=2` devuelve los 2 siguientes sin repetir ninguno.
- [ ] Los viajes vienen ordenados por `fecha_inicio` descendente y, en empate, por `id` descendente.
- [ ] `total` es igual a `SELECT count(*) FROM viajes WHERE id_empresa = <empresa del usuario>`.
- [ ] `?limit=0`, `?limit=101`, `?limit=abc` y `?offset=-1` → 400 con el mensaje de la tabla.
- [ ] `fecha_inicio` llega como `"YYYY-MM-DD"` e `importe`, `iva` y `total` llegan como números JSON, no strings.
- [ ] Un viaje sin fila en `viajes_asignados` o `costos` llega con `chofer`, `vehiculo` o `costos` en `null`, sin error.

Alta:

- [ ] `POST /api/viajes` con un body válido → 201 `{ viaje }` con `estatus: "en_curso"`, `fecha_fin: null`, el `chofer` y `vehiculo` enviados y `costos.total = importe + iva`.
- [ ] Tras el alta, la base tiene exactamente una fila nueva en `viajes` (con `id_empresa` = empresa del usuario), una en `viajes_asignados` y una en `costos`.
- [ ] El viaje creado aparece primero en `GET /api/viajes` si su `fecha_inicio` es la más reciente.
- [ ] Sin `iva` en el body, el viaje se crea con `iva: 0`.
- [ ] Un body con `id_empresa` de otra empresa crea el viaje en la empresa del usuario.
- [ ] Un body con `estatus: "cerrado"` y `pagado: true` crea el viaje con `estatus: "en_curso"` y `pagado: false`.
- [ ] Body `{}` → 400 `{ message: "El origen es requerido" }`.
- [ ] `fecha_inicio: "2026-02-30"` → 400 "La fecha de inicio no es válida".
- [ ] Sin `importe` → 400 "El importe es requerido"; `importe: 0`, `importe: "100"` e `importe: 10.555` → 400 "El importe no es válido".
- [ ] `tipo_pago: "tarjeta"` → 400 "El tipo de pago no es válido".
- [ ] `contenedor` de 31 caracteres → 400 "El contenedor no puede exceder 30 caracteres".
- [ ] Chofer de otra empresa, chofer inactivo o chofer inexistente → 400 `codigo: "chofer_invalido"` y no se crea ninguna fila.
- [ ] Vehículo de otra empresa o inexistente → 400 `codigo: "vehiculo_invalido"` y no se crea ninguna fila.
- [ ] `POST /api/viajes` sin cookie → 401 `sin_sesion`.

Código:

- [ ] `grep -rE "express|@prisma|supabase|generated" src/domain` no devuelve resultados.
- [ ] Ningún archivo nuevo termina sentencias con punto y coma y todos los imports relativos terminan en `.js`.
- [ ] `id_empresa` solo se lee de la fila de `usuario`; `grep -n "id_empresa" src/presentation/viajes` no devuelve resultados.

---

## Decisiones

- **Sí:** solo backend. El frontend usa otra forma de datos (`fechaViaje`, `tipoPago`, `timbrado`…) y conectarlo merece su propia spec.
- **Sí:** el alta guarda `viajes`, `viajes_asignados` y `costos`. Decisión del usuario: un viaje nace completo.
- **Sí:** asignación y costos obligatorios. Sin endpoint de edición, no habría forma de completarlos después.
- **Sí:** una transacción interactiva con la validación de chofer y vehículo dentro. Si algo falla, no quedan viajes a medias.
- **No:** validar con la FK y traducir `P2003`. La FK no sabe de empresas ni de `activo`; la validación explícita sí.
- **Sí:** `id_empresa` explícito, leído de `usuario`. El default `empresa_actual()` depende de la sesión de Supabase, que Prisma no tiene, y el cliente nunca decide la empresa.
- **Sí:** los casos de uso reutilizan `AuthRepository.getById`. Da el mismo 401 `sin_perfil` que `/me` y no duplica la consulta de `usuario`.
- **No:** guardar `id_empresa` en el JWT. Cambiaría la SPEC 01 y quedaría desactualizado si el usuario cambia de empresa.
- **Sí:** chofer de la misma empresa y activo; vehículo de la misma empresa. Evita asignar recursos ajenos o dados de baja.
- **No:** bloquear choferes o vehículos con otro viaje `en_curso`. Más reglas sin una necesidad confirmada; queda para otra spec.
- **Sí:** `tipo_pago` ∈ {`efectivo`, `transferencia`}, los valores que ya usa el frontend. La base no tiene `CHECK`.
- **Sí:** `estatus`, `fecha_fin`, `pagado` y `fecha_pago` no se aceptan al crear. Cambiarlos es parte de specs futuras de cierre y pago.
- **Sí:** paginación `limit`/`offset` (50 por defecto, 100 máximo) con `total`. Existe el índice `viajes_empresa_fecha_idx` y el listado crece con los años.
- **Sí:** `id` desc como desempate del orden. Sin él, la paginación puede repetir u omitir viajes con la misma fecha.
- **No:** paginación por cursor. `offset` basta para el volumen de una flotilla.
- **No:** filtros. Se agregan cuando el frontend los necesite.
- **Sí:** el listado incluye chofer, vehículo y costos. Es lo que mostrará el Monitor y evita un endpoint de detalle por ahora.
- **Sí:** `Decimal` a `Number`. Con 12,2 los valores caben sin pérdida en un `Number` y el frontend ya los trata como números.
- **Sí:** montos como number JSON, no strings. El DTO rechaza `"100"` para no tener dos formatos de entrada.
- **Sí:** cualquier usuario autenticado puede listar y crear. `permisos` sigue fuera de alcance, como en la SPEC 01.
- **Sí:** `error.middleware.js` no cambia. Los errores esperados salen como `CustomError` desde el datasource.

---

## Riesgos

| Riesgo | Mitigación |
| ------ | ---------- |
| `empresa_actual()` se evalúa si se omite `id_empresa` y falla o pone `NULL` | El datasource siempre pasa `id_empresa`; un criterio de aceptación revisa la fila en la base. |
| Un chofer se desactiva o se borra entre la validación y el insert | La validación corre dentro de la misma transacción. Si aun así falla la FK, la transacción se revierte y responde 500. |
| Las fechas `@db.Date` se desplazan un día por zona horaria | La entrada `"YYYY-MM-DD"` se convierte con `new Date(str)` (medianoche UTC) y la salida con `toISOString().slice(0, 10)`; nunca se usa la hora local. |
| `count` y `findMany` ven datos distintos si se crea un viaje entre ambas consultas | Se ejecutan en el mismo `prisma.$transaction([...])`. |
| Viajes antiguos sin `costos` o sin asignación | La entidad devuelve `null` en esos campos; hay un criterio de aceptación para ello. |
| Un usuario manda `id_empresa` en el body para crear en otra empresa | El DTO ignora el campo y el datasource usa la empresa del usuario; hay un criterio de aceptación para ello. |

---

## Lo que **no** entra en esta spec

- Conectar el frontend a estos endpoints.
- Detalle, edición, cambio de estatus, cierre y borrado de viajes.
- Registro de pagos.
- Gastos, rendimiento y cotizaciones.
- Filtros y búsqueda.
- Control de doble asignación de choferes y vehículos.
- Uso de `permisos` y validación de `empresa.activa`.
- Catálogos de choferes y vehículos.
- Pruebas automatizadas.

Cada uno de estos, si llega, va en su propia spec.
