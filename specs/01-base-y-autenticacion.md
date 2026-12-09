# SPEC 01 — Base del backend y autenticación por cookie httpOnly

> **Estado:** Aprobado
> **Depende de:** — (modifica lo implementado en `flotalog/specs/07-sesion-con-supabase.md`)
> **Fecha:** 2026-12-09
> **Objetivo:** Crear el backend `flotalogBackend` (Express 5 + Prisma 7 sobre el Postgres de Supabase, con la arquitectura de `BACKEND_TEMPLATE_JS.md`) con login, consulta de sesión y logout por cookie httpOnly validados contra Supabase Auth, y hacer que el frontend `flotalog` use ese backend en lugar de `supabase-js`.

---

## Por qué existe esta spec

Hoy el frontend habla directo con Supabase (`src/config/supabase.js`): el token vive en `localStorage` y es legible desde JavaScript. Esta spec crea el backend del proyecto y mueve la sesión a una cookie httpOnly emitida por él, así el token deja de estar al alcance del navegador.

La arquitectura sale de `C:\Users\bgodinez\Claude Code\TranportesJGL-main\BACKEND_TEMPLATE_JS.md` (capas `config` / `data` / `domain` / `infrastructure` / `presentation`, DTOs con tupla `[error, dto]`, casos de uso, inyección manual en cada `routes.js`). Esta spec se aparta de la plantilla en cinco puntos, explicados en **Decisiones**:

- Las credenciales las valida Supabase Auth, no una tabla con bcrypt.
- El token viaja en una cookie, no en `Authorization: Bearer`.
- Se usa Prisma 7 en lugar de Prisma 6.
- No hay CORS.
- El estilo es pnpm y sin punto y coma.

Los usuarios ya existen en Supabase Auth (`auth.users`) y su perfil en la tabla `usuario` (es el nombre que usa el código actual; la SPEC 07 del frontend dice `usuarios`, pero manda lo implementado).

Esta spec reemplaza parte de la SPEC 07 del frontend: el login, la verificación al recargar y el cierre de sesión pasan por el backend, y cambia la detección de cierre de sesión en otra pestaña (ver **Decisiones**).

---

## Alcance

**Entra:**

- Carpeta `C:\Users\bgodinez\Claude Code\Flota\flotalogBackend` con un proyecto Node.js ≥ 24 en ESM, gestionado con pnpm y sin punto y coma.
- Estructura de capas de la plantilla, solo con lo que usa el módulo de auth (sin `multer`, `bcrypt`, `file.service` ni `public/`).
- `envs.js` que valida las variables obligatorias al arrancar.
- Prisma 7 conectado al Postgres de Supabase con `@prisma/adapter-pg`; esquema obtenido con `prisma db pull`, sin migraciones.
- Comprobación de la conexión a la base al arrancar (`SELECT 1`): si falla, el proceso termina con un mensaje claro.
- Cliente de `supabase-js` del lado del servidor, usado **solo** para `auth.signInWithPassword`.
- Endpoints `POST /api/auth/login`, `GET /api/auth/me` y `POST /api/auth/logout`.
- JWT propio (8 h) en la cookie httpOnly `flotalog_session`, con `SameSite=Strict` y `Secure` en producción.
- Middleware de auth que lee la cookie y deja `req.user = { id }`; todo `/api` salvo `/api/auth/login` y `/api/auth/logout` queda protegido.
- Router raíz `/api` vacío, listo para los módulos de las siguientes specs.
- Errores con forma `{ message }`, más `codigo` en los errores de autenticación.
- Frontend `flotalog`:
  - Proxy de Vite `/api` → `http://localhost:3000`.
  - Wrapper de `fetch` en `src/config/api.js`.
  - `Login.service.js` y `auth.store.js` reescritos sobre el backend.
  - Detección de 401 en peticiones autenticadas.
  - Eliminación de `supabase-js`.
  - `AGENTS.md` y `CLAUDE.md` actualizados.

**Fuera de alcance (para specs futuras):**

- Registro, recuperación y cambio de contraseña (los usuarios se siguen creando en el dashboard de Supabase).
- Refresh tokens, renovación deslizante y revocación de JWT en el servidor (lista negra).
- Uso de `permisos` (middleware `requirePermiso`, ocultar rutas u opciones).
- Módulos de negocio (camiones, viajes, gastos, choferes, clientes) y migrar los datos simulados de viajes.
- Migraciones de Prisma o cualquier cambio de tablas o políticas RLS en Supabase.
- Despliegue a producción: hosting, dominio y servir la SPA desde el backend.
- CORS, `helmet`, rate limiting propio y `trust proxy`.
- Aviso instantáneo de cierre de sesión entre pestañas (`BroadcastChannel`).
- Pruebas automatizadas y linter en el backend.
- Subida de archivos (Supabase Storage).

---

## Modelo de datos

### Variables de entorno (`flotalogBackend/.env`, fuera de git; `.env.example` dentro)

```env
PORT=3000
NODE_ENV=development
# Postgres de Supabase. DATABASE_URL la usa la app (adapter-pg); DIRECT_URL, el CLI de Prisma (db pull).
DATABASE_URL="postgresql://postgres.<ref>:<pass>@<host>:5432/postgres"
DIRECT_URL="postgresql://postgres.<ref>:<pass>@<host>:5432/postgres"
JWT_SECRET="secreto-largo-y-aleatorio"
SUPABASE_URL="https://<ref>.supabase.co"
SUPABASE_ANON_KEY="<anon key>"
```

`envs.js` exige `DATABASE_URL`, `JWT_SECRET`, `SUPABASE_URL` y `SUPABASE_ANON_KEY`. `PORT` vale 3000 por defecto y `NODE_ENV`, `development`. `DIRECT_URL` solo la lee `prisma.config.js`.

### Tabla `usuario` (existente en Supabase, solo lectura)

`prisma db pull` genera el modelo. Se usan estas columnas:

```js
{
  id: "6f1c…",      // uuid = auth.users.id
  id_empresa: …,    // se devuelve tal como llega (BigInt se convierte a Number)
  nombre: "Ana López",
  permisos: …       // se devuelve sin interpretarlo
}
```

### `UsuarioEntity` (`src/domain/entities/usuario.entity.js`)

Tiene `id`, `id_empresa`, `nombre` y `permisos`, la misma forma que el store del frontend ya usa. `fromObject` exige `id` y convierte cualquier `BigInt` a `Number`, porque `res.json` no serializa `BigInt`.

### `LoginDto` (`src/domain/dtos/auth/login.dto.js`)

`LoginDto.create(body)` devuelve `[error]` o `[undefined, dto]`:

| Campo      | Regla                                        | Error (400)                       |
| ---------- | -------------------------------------------- | --------------------------------- |
| `correo`   | string requerido, formato de email, máx. 150 | "El correo es requerido" · "El correo no es válido" |
| `password` | string requerido, máx. 150                   | "La contraseña es requerida"      |

El correo se normaliza con `trim()` y `toLowerCase()`. No se exige un mínimo de 8 en la contraseña para no rechazar contraseñas de usuarios que ya existen.

### `CustomError` (`src/domain/errors/custom.error.js`)

Es el de la plantilla más un tercer argumento opcional `codigo`: `new CustomError(statusCode, message, codigo)`. Las fábricas aceptan `codigo` como segundo parámetro, por ejemplo `CustomError.unauthorized(msg, codigo)`.

### Contrato HTTP

Las respuestas de error tienen la forma `{ message }`, con `codigo` cuando aplica.

| Petición | Respuesta |
| --- | --- |
| `POST /api/auth/login` body `{ correo, password }` | **200** `{ usuario }` + `Set-Cookie: flotalog_session=…` |
| — DTO inválido | **400** `{ message }` |
| — Supabase `invalid_credentials` | **401** `{ message: "Credenciales inválidas", codigo: "credenciales_invalidas" }` |
| — Supabase `email_not_confirmed` | **403** `{ message, codigo: "correo_no_confirmado" }` |
| — sin fila en `usuario` | **403** `{ message, codigo: "sin_perfil" }` (no se emite cookie) |
| — otro error de Supabase Auth | **502** `{ message: "No se pudo contactar el servicio de autenticación" }` |
| `GET /api/auth/me` | **200** `{ usuario }` (lee la fila de `usuario` en cada llamada) |
| — sin cookie | **401** `{ message, codigo: "sin_sesion" }` |
| — JWT inválido o vencido | **401** `{ message, codigo: "sesion_expirada" }` y borra la cookie |
| — sin fila en `usuario` | **401** `{ message, codigo: "sin_perfil" }` y borra la cookie |
| `POST /api/auth/logout` (con o sin cookie) | **204** y borra la cookie |
| Cualquier otra ruta `/api/*` sin cookie válida | **401** con `sin_sesion` o `sesion_expirada` |
| JSON mal formado en el body | **400** `{ message: "Petición inválida" }` |
| Error no controlado | **500** `{ message: "Error interno del servidor" }` (se registra con `console.error`) |

### Sesión (`src/config/sesion.js`)

```js
export const SESION_HORAS = 8
export const COOKIE_SESION = "flotalog_session"
// cookieOptions: { httpOnly: true, sameSite: "strict", secure: envs.NODE_ENV === "production", path: "/", maxAge: SESION_HORAS * 3600 * 1000 }
```

El payload del JWT es `{ id }` (uuid del usuario), firmado con `JWT_SECRET` y con `expiresIn: "8h"`. El JWT y la cookie salen de la misma constante.

### Frontend — `src/config/api.js`

```js
api(ruta, { method = "GET", body } = {})
// fetch("/api" + ruta, { method, headers: JSON si hay body, body: JSON.stringify(body) })
// 2xx → JSON parseado (null si 204)
// error HTTP → lanza Error con { status, codigo, message } del body
// error de red → lanza el error tal cual (sin status)
// 401 en una ruta que no empieza por "/auth/" → llama al manejador registrado
registrarManejador401(fn)
```

### Frontend — store (`src/stores/auth.store.js`)

La API pública no cambia (`estado`, `usuario`, `motivoSalida`, `inicializar`, `iniciarSesion`, `cerrarSesion`). Cambia por dentro:

- `inicializar`:
  - registra el manejador de 401 (una sola vez);
  - `GET /auth/me` con 200 → `Authenticated`;
  - 401 `sin_sesion` → `Not_Authenticated` sin motivo;
  - 401 `sesion_expirada` → motivo `"expirada"`;
  - cualquier otro fallo (incluidos `sin_perfil` y la red) → motivo `"no_verificada"`.
- `iniciarSesion`: `POST /auth/login`. Si `codigo` es `credenciales_invalidas`, `correo_no_confirmado` o `sin_perfil`, lo relanza tal cual; cualquier otro caso lanza `desconocido`. `LoginForm` no cambia.
- `cerrarSesion`: limpia el estado y luego hace `POST /auth/logout`, ignorando los errores.
- Manejador de 401: si `estado === "Authenticated"`, pasa a `Not_Authenticated`, `usuario: null` y `motivoSalida: "expirada"`.

---

## Archivos

Backend (todos nuevos, en `flotalogBackend/`):

```text
package.json, pnpm-lock.yaml, .gitignore, .env.example, .env (lo llena el usuario)
prisma.config.js
prisma/schema.prisma
src/generated/prisma/            (generado por `prisma generate`, en .gitignore)
src/app.js
src/config/envs.js
src/config/jwt.adapter.js
src/config/sesion.js
src/data/postgres/index.js
src/data/supabase/index.js
src/domain/entities/usuario.entity.js, index.js
src/domain/dtos/auth/login.dto.js, src/domain/dtos/index.js
src/domain/datasources/auth.datasource.js, index.js
src/domain/repositories/auth.repository.js, index.js
src/domain/use-cases/auth/login-usuario.js, get-usuario.js, src/domain/use-cases/index.js
src/domain/errors/custom.error.js
src/infrastructure/datasources/auth.datasource.impl.js, index.js
src/infrastructure/repositories/auth.repository.impl.js, index.js
src/presentation/server.js
src/presentation/routes.js
src/presentation/middlewares/auth.middleware.js
src/presentation/middlewares/error.middleware.js
src/presentation/auth/controller.js
src/presentation/auth/routes.js
specs/01-base-y-autenticacion.md, specs/.spec-config.yml
```

Frontend (`flotalog/`):

- Nuevo: `src/config/api.js`.
- Modificados:
  - `vite.config.js`
  - `src/services/Login.service.js`
  - `src/services/index.js`
  - `src/stores/auth.store.js`
  - `package.json` y `pnpm-lock.yaml` (sin `@supabase/supabase-js`)
  - `.env.local` (sin `VITE_SUPABASE_*`)
  - `AGENTS.md`
  - `CLAUDE.md`
- Eliminado: `src/config/supabase.js`.

---

## Plan de implementación

1. **Esqueleto del backend.**
   - Crear `flotalogBackend/` con `package.json` (`"type": "module"`, `"engines": { "node": ">=24" }`) y estos scripts:
     - `dev`: `node --watch --env-file=.env src/app.js`
     - `start`: `node --env-file-if-exists=.env src/app.js`
     - `db:pull`: `prisma db pull`
     - `postinstall`: `prisma generate`
   - Instalar con pnpm `express@5`, `cookie-parser` y `jsonwebtoken`.
   - Crear `.gitignore` (`node_modules/`, `.env`, `*.log`, `src/generated/`) y `.env.example`.
   - Crear `envs.js`, `custom.error.js` (con `codigo`), `error.middleware.js` (agrega `codigo` si existe, responde 400 a los errores de body con `status` 4xx y no maneja códigos de Prisma), `routes.js` con el router vacío, `server.js` (`express.json`, `cookie-parser`, `/api` con el router y el error middleware al final) y `app.js`.
   - Prueba: `pnpm dev` levanta en el puerto 3000. Sin `JWT_SECRET` en `.env`, el proceso termina con "Falta la variable de entorno JWT_SECRET".
2. **Prisma 7 y conexión a la base.**
   - Instalar `prisma` (dev), `@prisma/client` y `@prisma/adapter-pg`.
   - `prisma/schema.prisma`: generador `prisma-client` con `output = "../src/generated/prisma"` y `moduleFormat = "esm"`; `datasource` `postgresql`, sin url.
   - `prisma.config.js`: carga `.env` con `process.loadEnvFile()` si existe y usa `DIRECT_URL` para el CLI.
   - Correr `pnpm db:pull` y `prisma generate`.
   - `src/data/postgres/index.js`: instancia única de `PrismaClient` con `new PrismaPg({ connectionString: envs.DATABASE_URL })`.
   - `app.js` hace `prisma.$queryRaw\`SELECT 1\`` antes de `listen`: si va bien, imprime "Base de datos conectada"; si falla, imprime el error y sale con código 1.
   - Si el cliente generado no carga en Node con JS puro, **detenerse y consultar al usuario** antes de cambiar de enfoque (ver Riesgos).
   - Prueba: con un `DATABASE_URL` válido arranca y muestra "Base de datos conectada"; con uno inválido termina con código 1.
3. **Dominio de auth.**
   - Crear `UsuarioEntity`, `LoginDto`, los contratos `AuthDatasource` y `AuthRepository` (`login(dto)` y `getById(id)`) y los casos de uso `LoginUsuario` y `GetUsuario`, cada uno con su `index.js`.
   - Ningún archivo de `domain/` importa Express, Prisma ni Supabase.
4. **Infraestructura.**
   - Instalar `@supabase/supabase-js`. Crear `src/data/supabase/index.js` con `createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } })`.
   - `AuthDatasourceImpl.login`: llama a `signInWithPassword`, mapea los errores según el contrato, busca `prisma.usuario.findUnique({ where: { id: data.user.id } })` (sin fila → 403 `sin_perfil`) y devuelve `UsuarioEntity`. La sesión de Supabase se descarta: nunca sale del servidor.
   - `AuthDatasourceImpl.getById`: sin fila → 401 `sin_perfil`.
   - `AuthRepositoryImpl` delega en el datasource.
5. **Presentación: cookie, middleware y endpoints.**
   - Crear `jwt.adapter.js` (como la plantilla, con `expiresIn` desde `SESION_HORAS`) y `sesion.js`.
   - `auth.middleware.js`:
     - sin cookie → 401 `sin_sesion`;
     - token inválido o vencido → borra la cookie y responde 401 `sesion_expirada`;
     - token válido → `req.user = { id }`.
   - `AuthController`:
     - `login`: DTO → caso de uso → firma el JWT → `res.cookie` → `{ usuario }`;
     - `me`: caso de uso `GetUsuario(req.user.id)`; si falla con `sin_perfil`, borra la cookie;
     - `logout`: `clearCookie` y 204.
   - `auth/routes.js` monta `POST /login`, `GET /me` (con el middleware) y `POST /logout`. `server.js` monta `/api/auth` antes de `/api` + `authMiddleware` + router raíz.
   - Prueba con `curl -c/-b` (ver criterios).
6. **Frontend: proxy, cliente y servicio.**
   - En `vite.config.js`, agregar `server.proxy: { "/api": "http://localhost:3000" }`.
   - Crear `src/config/api.js` según el modelo de datos.
   - Reescribir `Login.service.js`:
     - `iniciarSesion({ correo, password })` → `usuario`;
     - `obtenerSesion()` → `usuario`;
     - `cerrarSesion()`.
   - Quitar `obtenerUsuario` y `escucharCierreSesion` y actualizar `src/services/index.js`.
7. **Frontend: store y fin de `supabase-js`.**
   - Reescribir `auth.store.js` según el modelo de datos.
   - Borrar `src/config/supabase.js`, desinstalar `@supabase/supabase-js` y quitar `VITE_SUPABASE_*` de `.env.local`.
   - `Login.jsx`, `LoginForm.jsx`, `ProtectedRoute`, `AppLayout` y `main.jsx` no cambian.
   - Prueba manual con el backend corriendo: entrar, recargar y salir.
8. **Documentación.**
   - `CLAUDE.md` del frontend: la sección Backend explica que el backend es `flotalogBackend`, que se llega por `/api` con el proxy de Vite, que la sesión es una cookie httpOnly y que los servicios usan `src/config/api.js`. Quitar las menciones a `supabase.js` y `VITE_SUPABASE_*`.
   - `AGENTS.md` (secciones de `src/config` y de servicios): reemplazar la instancia de Supabase por `src/config/api.js`.

---

## Criterios de aceptación

Backend:

- [ ] `flotalogBackend/package.json` tiene `"type": "module"` y todos los imports relativos de `src/` terminan en `.js`.
- [ ] Ningún archivo de `src/` termina sentencias con punto y coma.
- [ ] `pnpm install` en una copia limpia genera el cliente en `src/generated/prisma` sin pasos manuales.
- [ ] `.env` y `src/generated/` están en `.gitignore`; `.env.example` lista las 7 variables.
- [ ] Sin `JWT_SECRET`, `pnpm dev` termina al arrancar con "Falta la variable de entorno JWT_SECRET".
- [ ] Con un `DATABASE_URL` válido, `pnpm dev` imprime "Base de datos conectada" y escucha en el puerto 3000. Con uno inválido, termina con código 1.
- [ ] `prisma/schema.prisma` tiene el modelo `usuario` y no existe la carpeta `prisma/migrations`.
- [ ] `grep -rE "express|@prisma|supabase|generated" src/domain` no devuelve resultados.
- [ ] `POST /api/auth/login` con credenciales válidas responde 200 `{ usuario: { id, id_empresa, nombre, permisos } }`, sin token en el body.
- [ ] La respuesta del login lleva `Set-Cookie: flotalog_session=…; Max-Age=28800; Path=/; HttpOnly; SameSite=Strict` (sin `Secure` en desarrollo).
- [ ] Con `NODE_ENV=production`, la cookie incluye `Secure`.
- [ ] Contraseña incorrecta → 401 con `codigo: "credenciales_invalidas"` y sin `Set-Cookie`.
- [ ] Body `{}` → 400 `{ message: "El correo es requerido" }`.
- [ ] Body con JSON mal formado → 400 `{ message: "Petición inválida" }`.
- [ ] Un usuario de Auth sin fila en `usuario` → 403 `codigo: "sin_perfil"` y sin `Set-Cookie`.
- [ ] `GET /api/auth/me` con la cookie del login → 200 `{ usuario }`.
- [ ] `GET /api/auth/me` sin cookie → 401 `codigo: "sin_sesion"`.
- [ ] `GET /api/auth/me` con la cookie alterada (un carácter cambiado) → 401 `codigo: "sesion_expirada"` y un `Set-Cookie` que la borra.
- [ ] `POST /api/auth/logout` → 204 y un `Set-Cookie` que borra `flotalog_session`; la siguiente llamada a `/me` con ese cookie jar → 401 `sin_sesion`.
- [ ] `GET /api/cualquier-cosa` sin cookie → 401 `sin_sesion`.
- [ ] Ninguna respuesta incluye el campo `password` ni tokens de Supabase.

Frontend:

- [ ] `pnpm lint` y `pnpm build` terminan sin errores.
- [ ] `@supabase/supabase-js` no aparece en `package.json` y `src/config/supabase.js` no existe.
- [ ] `grep -rE "supabase|VITE_SUPABASE" src AGENTS.md CLAUDE.md` no devuelve resultados.
- [ ] Solo `src/config/api.js` llama a `fetch`.
- [ ] Login con un usuario válido entra a `/monitor` y el avatar muestra las iniciales de `usuario.nombre`.
- [ ] Después del login, `localStorage` no tiene claves `sb-*` y `document.cookie` no muestra `flotalog_session`.
- [ ] Contraseña incorrecta muestra "Correo o contraseña incorrectos"; usuario sin perfil muestra "Tu cuenta no tiene un perfil asignado. Contacta a tu administrador.".
- [ ] Con el backend apagado, el login muestra "No se pudo conectar con el servidor. Intenta de nuevo.".
- [ ] Con sesión iniciada, recargar `/monitor/3` termina en `/monitor/3` tras la pantalla de carga.
- [ ] Sin sesión, abrir `/monitor/3` redirige a `/login`; tras entrar, termina en `/monitor/3`.
- [ ] Borrar la cookie `flotalog_session` (DevTools) y recargar `/monitor` termina en `/login` sin mensaje.
- [ ] Con una cookie alterada, recargar termina en `/login` con "Tu sesión expiró. Inicia sesión de nuevo.".
- [ ] Pulsar "Salir" manda a `/login` sin mensaje y la cookie desaparece.
- [ ] Con dos pestañas, pulsar "Salir" en una y recargar la otra lleva esta a `/login`.

---

## Decisiones

- **Sí:** Supabase Auth valida las credenciales y el backend emite su propio JWT. Reutiliza los usuarios existentes y el backend no guarda contraseñas.
- **No:** tabla propia con bcrypt (plantilla). Obligaría a migrar los usuarios y a dejar Supabase Auth.
- **No:** guardar los tokens de Supabase en cookies. Requiere dos cookies y renovar contra Supabase.
- **Sí:** el `supabase-js` del servidor solo hace `signInWithPassword`, con `persistSession: false`. La sesión de Supabase se descarta y nunca sale del servidor.
- **No:** revocar en Supabase la sesión creada en cada login. Haría falta la service key; esos refresh tokens nunca salen del servidor.
- **Sí:** la cookie httpOnly `flotalog_session` reemplaza al header `Authorization: Bearer`. Es el objetivo de la spec: JavaScript del navegador no puede leer el token.
- **Sí:** una sola cookie de 8 h, sin refresh. Cubre una jornada; al vencer se vuelve a entrar.
- **No:** renovación deslizante ni access + refresh. Agregan código en ambos lados sin una necesidad actual.
- **Sí:** `SESION_HORAS` es una constante en código, no la variable `JWT_EXPIRES_IN` de la plantilla. JWT y cookie deben durar lo mismo y salir de un solo valor.
- **Sí:** `GET /api/auth/me` lee la fila de `usuario` en cada llamada. Verifica que el perfil sigue existiendo y devuelve datos al día.
- **No:** endpoint `register` ni `renew` de la plantilla. El registro está fuera de alcance y no hay renovación.
- **Sí:** proxy de Vite y mismo origen, con `SameSite=Strict`. Sin CORS, la cookie viaja sola y Strict bloquea peticiones cruzadas (CSRF).
- **No:** CORS con credentials ni servir la SPA desde el backend. Esto se decide con el despliegue, en otra spec.
- **Sí:** Prisma 7 con `@prisma/adapter-pg` y `prisma.config.js`. Decisión del usuario: es la versión vigente, aunque se aparta de la plantilla.
- **Sí:** `prisma db pull` sin migraciones. Las tablas ya existen en Supabase y esta spec no las cambia.
- **Sí:** el error middleware no maneja `P2025`/`P2002`. En esta spec no hay escrituras; se agrega con el primer CRUD.
- **Sí:** `codigo` en los errores de auth. El frontend conserva su traducción a mensajes en español.
- **Sí:** el backend lee la tabla `usuario`, la que usa el código actual, aunque la SPEC 07 diga `usuarios`.
- **Sí:** variables `SUPABASE_URL`/`SUPABASE_ANON_KEY` en lugar de `PROJECT_URL`/`PROJECT_KEY`. El nombre dice qué es cada una.
- **Sí:** pnpm y sin punto y coma. Es la misma convención que el frontend.
- **Sí:** `fetch` en `src/config/api.js` y se quita `supabase-js` del frontend. No agrega dependencias y solo el login usaba Supabase.
- **No:** Axios. Sería una dependencia para un wrapper de pocas líneas.
- **Sí:** el 401 se detecta en `api.js` mediante un manejador que registra el store. `src/config` no importa stores, así no hay un ciclo de imports.
- **Sí:** una pestaña se entera del "Salir" de otra en su siguiente petición o al recargar. Esto cambia el criterio de dos pestañas de la SPEC 07, que avisaba al instante.
- **No:** `BroadcastChannel`. Se deja para otra spec si hace falta.
- **Sí:** el frontend entra en esta spec. Decisión del usuario, aunque la spec toque dos proyectos.
- **Sí:** sin pruebas automatizadas ni linter en el backend. Se verifica con `curl` y manualmente, igual que el frontend (que solo tiene lint).

---

## Riesgos

| Riesgo | Mitigación |
| ------ | ---------- |
| El cliente que genera Prisma 7 (`prisma-client`) emite TypeScript y Node no lo carga desde JS puro | Node 24 ejecuta `.ts` con type stripping. El paso 2 lo comprueba antes de seguir; si falla, se detiene la implementación y se consulta al usuario (opciones: `generatedFileExtension`, el generador `prisma-client-js` o volver a Prisma 6). |
| pnpm bloquea los scripts de instalación de las dependencias de Prisma | Autorizar esas dependencias en `package.json` (`pnpm.onlyBuiltDependencies`) si `pnpm install` avisa. |
| `id_empresa` u otra columna es `BigInt` y rompe `res.json` | `UsuarioEntity.fromObject` convierte `BigInt` a `Number`. |
| El pooler de Supabase en modo transacción (puerto 6543) da problemas con `adapter-pg` | Usar en `DATABASE_URL` la conexión de sesión (5432), como en `.env.example`. |
| El JWT sigue siendo válido hasta que vence, aunque se haga logout o se borre el usuario en Auth | El logout borra la cookie del navegador. `/me` y los futuros endpoints consultan `usuario`, así que borrar la fila corta el acceso. La revocación real queda fuera de alcance. |
| Fuerza bruta en el login | Supabase Auth aplica su propio rate limit. El rate limit propio queda fuera de alcance. |
| `SameSite=Strict` no sirve si en producción el frontend y el backend quedan en sitios distintos | El despliegue va en otra spec, que decidirá el origen y, si hace falta, cambiará a `Lax` o `None; Secure` con CORS. |
| Un `JWT_SECRET` débil permite falsificar sesiones | `.env.example` lo marca como secreto largo y aleatorio. |
| Credenciales de la base en `.env` | `.env` está en `.gitignore`; solo `.env.example` (sin valores reales) va al repo. |

---

## Lo que **no** entra en esta spec

- Registro, recuperación y cambio de contraseña.
- Refresh tokens, sesión deslizante y revocación de JWT.
- Uso de `permisos`.
- Módulos de negocio y migración de los viajes simulados.
- Migraciones o cambios de tablas y RLS.
- Despliegue, CORS, `helmet`, rate limiting propio y servir la SPA.
- Aviso instantáneo entre pestañas.
- Pruebas automatizadas y linter del backend.
- Subida de archivos.

Cada uno de estos, si llega, va en su propia spec.
