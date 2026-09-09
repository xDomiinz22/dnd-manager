# D&D Manager

App web para gestionar grupos de **Dungeons & Dragons 5e** (sistema Foundry `dnd5e`): grupos, fichas de personaje importadas del export `.md` de Foundry, diarios (journals), mapas de campaña con pines, música ambiente y un chat en vivo con tiradas de dados 3D.

- **Producción:** https://dnd-manager-web.vercel.app
- **Repo:** privado en `github.com/xDomiinz22/dnd-manager`
- **Estado:** desplegado y operativo.
- **¿Buscas cómo usar la web (no cómo está hecha)?** Mira la [guía de uso](USE_GUIDE.md) — qué puede hacer un Master y qué puede hacer un jugador, sin detalles técnicos. Este README, en cambio, cubre arquitectura, stack y decisiones de implementación.

---

## Arquitectura

![Arquitectura de D&D Manager](docs/architecture.svg)

### Flujos

| Flujo                                            | Diagrama                                                         |
| ------------------------------------------------ | ---------------------------------------------------------------- |
| Autenticación (email/contraseña y Google)        | [docs/flow-auth.svg](docs/flow-auth.svg)                         |
| Importar / actualizar ficha de personaje (`.md`) | [docs/flow-character-import.svg](docs/flow-character-import.svg) |
| Importar journal (`.zip` de Obsidian)            | [docs/flow-journal-import.svg](docs/flow-journal-import.svg)     |
| Chat en vivo + tiradas de dados 3D               | [docs/flow-chat-dice.svg](docs/flow-chat-dice.svg)               |
| Música ambiente por grupo                        | [docs/flow-music.svg](docs/flow-music.svg)                       |
| Combate (iniciativa, turnos, efectos)            | [docs/flow-combat.svg](docs/flow-combat.svg)                     |
| Mapa de campaña (pines y mapas enlazados)        | [docs/flow-map.svg](docs/flow-map.svg)                           |

## Stack

Monorepo **pnpm** desplegado como **un solo proyecto en Vercel** (frontend estático + backend serverless bajo el mismo dominio).

| Capa            | Tecnología                                                                                                                                 |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Frontend        | React 19 + Vite 8 + TypeScript 6 + Tailwind CSS 4 + TanStack Query + React Router 7                                                        |
| Backend         | Express 5 (montado como **una** función serverless en `api/index.ts`), `helmet` (cabeceras de seguridad), rate limiting en `/auth/*`       |
| ORM / DB        | Prisma 7 (cliente con driver adapter `@prisma/adapter-neon`) + **PostgreSQL en Neon** (pooled `DATABASE_URL` en runtime y CLI/migraciones) |
| Auth            | JWT (access en memoria + refresh en cookie `httpOnly`), passwords con `argon2`, login con Google (Google Identity Services)                |
| Validación      | `zod` 4 (schemas compartidos en `shared/`)                                                                                                 |
| Tests           | Vitest 4                                                                                                                                   |
| Parsing fichas  | `js-yaml` (bloque `Actor` del `.md` de Foundry)                                                                                            |
| Parsing journal | `jszip` + `js-yaml` (frontmatter) + `marked` + `dompurify` (todo en el navegador)                                                          |
| Imágenes        | `sharp` (valida el formato real y convierte a webp en la subida), `compression` (gzip/brotli en las respuestas de la API)                  |
| Dados 3D        | `@3d-dice/dice-box` (física real con BabylonJS+Ammo.js) para las tiradas del chat de grupo                                                 |
| Mapa            | `react-zoom-pan-pinch` (pan/zoom del mapa de campaña)                                                                                      |

### Estructura del repo

```
/
├─ web/                 → app React (Vite). Alias @dnd-manager/shared → ../shared/src en dev
│  └─ src/features/journal/  → parser del .zip (zipImport.ts), render markdown (render.ts), api/hooks
│  └─ src/features/dice/     → overlay de dados 3D (DiceOverlay.tsx, @3d-dice/dice-box)
│  └─ src/features/chat/     → chat de grupo en vivo (polling, ChatDockPanel.tsx, CharacterRollMenu.tsx)
│  └─ src/features/map/      → api/hooks del mapa de campaña (web/src/pages/GroupMapPage.tsx es la página)
├─ api/index.ts         → función serverless: monta la app Express (todas las rutas /api/*)
├─ server/              → Express: routes / controllers / services / middlewares
├─ lib/                 → prisma (singleton), auth (jwt+argon2), dnd5e-derive, storage, imageConversion (webp)
├─ shared/              → paquete @dnd-manager/shared: schemas zod + tipos (COMPILA a dist/)
├─ prisma/              → schema.prisma, migraciones, seed.ts, backfillWebp.ts (script one-off)
├─ fixtures/            → XxAlbertoPro01xX.md (ficha real de ejemplo para tests)
├─ vercel.json          → rewrites (/api/* → función, resto → SPA) + maxDuration + regions
├─ PRODUCT.md/DESIGN.md → brief y sistema de diseño ("Tomo del Jugador", ver skill impeccable)
└─ docker-compose.yml   → SOLO Postgres local para desarrollo (no se despliega)
```

---

## Desarrollo local

Requisitos: Node 20+, pnpm, y una base Postgres (Docker local o tu Neon).

```bash
pnpm install
cp .env.example .env        # rellena DATABASE_URL, DIRECT_URL, JWT_* (ver abajo)
pnpm run db:generate        # genera el cliente Prisma
pnpm run db:migrate         # aplica migraciones
pnpm run db:seed            # usuario+grupo demo (opcional)
```

Levantar en local (dos procesos): el server Express y el frontend Vite (Vite proxya `/api` → `localhost:3001`).

```bash
pnpm run dev:server         # Express en :3001 (compila shared primero)
pnpm --filter @dnd-manager/web dev   # Vite en :5173
```

### Scripts útiles

| Script                          | Qué hace                                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run typecheck`            | tsc en shared, web y raíz                                                                                                              |
| `pnpm run lint`                 | ESLint en todo el repo                                                                                                                 |
| `pnpm run test`                 | Vitest (24 tests: dnd5e-derive + foundryParser contra el fixture real y casos multiclase sintéticos)                                   |
| `pnpm run build`                | `prisma generate` + `prisma migrate deploy` + build de shared + build de web (lo que corre Vercel)                                     |
| `pnpm run db:studio`            | Prisma Studio                                                                                                                          |
| `pnpm run images:backfill-webp` | Convierte a webp in-place los `Asset` de tipo `IMAGE` que se subieron antes de que la conversión automática existiera (script one-off) |

### Variables de entorno (`.env`)

```
DATABASE_URL   # Neon pooled (endpoint con -pooler)
DIRECT_URL     # Neon directo (para migraciones)
JWT_ACCESS_SECRET
JWT_REFRESH_SECRET
BLOB_READ_WRITE_TOKEN   # vacío por ahora (ver "Assets")
GOOGLE_CLIENT_ID        # login con Google — ver sección de abajo
VITE_GOOGLE_CLIENT_ID   # mismo valor, lo usa el frontend
```

En Vercel estas variables están configuradas en Production+Preview (Settings → Environment Variables).

`VITE_GOOGLE_CLIENT_ID` solo lo lee Vite si está en el entorno del proceso o en un `.env` **dentro de `web/`** (Vite no mira el `.env` de la raíz para variables de cliente). Para desarrollo local hay un `web/.env` con ese único valor (gitignorado); en Vercel basta con configurar la variable en el dashboard, Vite la recoge de `process.env` en build sin necesitar ningún archivo.

### Login con Google

Usa **Google Identity Services** (el botón oficial de Google, sin redirect): el frontend inicializa `window.google.accounts.id` con `VITE_GOOGLE_CLIENT_ID` y manda el ID token resultante a `POST /api/auth/google`, que lo verifica con `google-auth-library` (audience = `GOOGLE_CLIENT_ID`) y hace login/registro:

- Si ya existe un usuario con ese `googleId`, entra directamente.
- Si no, busca por email: si existe una cuenta con contraseña con ese email, la vincula (le añade `googleId`, sin tocar la contraseña).
- Si no existe ninguna, crea una cuenta nueva sin contraseña (`passwordHash` nulo) con un username generado a partir del nombre de Google.

**Para configurar un Client ID propio** (Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID → Web application):

1. En **Authorized JavaScript origins** añade tu dominio de producción (`https://<tu-proyecto>.vercel.app`) y tu origen de desarrollo local (`http://localhost:5173`, el puerto de Vite).
2. Copia el Client ID (es público, no hace falta guardarlo como secreto) y ponlo en `GOOGLE_CLIENT_ID` + `VITE_GOOGLE_CLIENT_ID` (mismo valor en ambas) tanto en tu `.env`/`web/.env` local como en Vercel.
3. Sin `GOOGLE_CLIENT_ID` configurado en el servidor, `POST /api/auth/google` responde `503 GOOGLE_AUTH_DISABLED` en vez de crashear; el resto de la app (login/registro por contraseña) funciona igual.

---

## Despliegue

La app está desplegada en Vercel como **un solo proyecto** (frontend estático + función serverless bajo el mismo dominio). Checklist para desplegarla desde cero:

1. **Base de datos**: crear un proyecto en [Neon](https://neon.tech) (o cualquier Postgres). Copiar el endpoint **pooled** (con `-pooler`, va en `DATABASE_URL`) y el endpoint **directo** (sin pooler, va en `DIRECT_URL`, lo usan las migraciones).
2. **Repo en GitHub**: importar el repo en Vercel (New Project → Import Git Repository).
3. **Configuración del proyecto en Vercel**:
   - **Root Directory**: vacío (raíz del repo). No hay que tocarlo ni poner overrides manuales de Output Directory — todo lo define `vercel.json` (`buildCommand`, `installCommand`, `outputDirectory: web/dist`, rewrites de `/api/*`).
   - **Install Command** / **Build Command**: los que trae `vercel.json` (`pnpm install` / `pnpm run build`). No hace falta cambiarlos en el dashboard.
   - **Región de la función** (`vercel.json` → `regions`): fijada a `["fra1"]` porque la Neon de este proyecto está en `eu-central-1` (Fráncfort) — si tu Postgres está en otra región, cambia este valor a la región de Vercel más cercana a la tuya, si no cada query paga la latencia de ida y vuelta entre continentes.
4. **Variables de entorno** (Settings → Environment Variables, en **Production** y **Preview**):
   ```
   DATABASE_URL             # Neon pooled
   DIRECT_URL                # Neon directo
   JWT_ACCESS_SECRET         # secreto largo y aleatorio
   JWT_REFRESH_SECRET        # secreto largo y aleatorio, distinto del de acceso
   BLOB_READ_WRITE_TOKEN     # vacío (Vercel Blob está en pausa, ver más abajo)
   GOOGLE_CLIENT_ID          # Client ID de Google Cloud Console (ver "Login con Google")
   VITE_GOOGLE_CLIENT_ID     # mismo valor que GOOGLE_CLIENT_ID
   ```
5. **Primer deploy**: al hacer push a `main` (o el deploy inicial), `pnpm run build` corre `prisma generate` → **`prisma migrate deploy`** (aplica automáticamente las migraciones pendientes contra `DIRECT_URL`) → build de `shared` → build de `web`. No hace falta correr migraciones a mano; si el schema no tiene migraciones pendientes, el paso es un no-op.
6. **Seed inicial (opcional)**: `pnpm run db:seed` desde local (apuntando el `.env` a la Neon de producción) crea un usuario demo (`master@demo.local` / `demo1234`) y un grupo de ejemplo. Es idempotente (usa `upsert`), se puede correr más de una vez sin duplicar datos.
7. **Verificar**: `https://<tu-proyecto>.vercel.app/api/health` debe responder OK, y la SPA debe cargar en `/`.

### Cambios de schema después del primer deploy

Al añadir un modelo o campo nuevo: `pnpm run db:migrate` en local genera la migración (contra tu Neon o un Postgres local) y la deja en `prisma/migrations/`. Al commitear y pushear, el siguiente deploy en Vercel la aplica solo — **no hay que correr `prisma migrate deploy` a mano**, ya está en el `build` (ver script `build` en `package.json`).

---

## Decisiones de arquitectura relevantes

- **Assets (imágenes/PDF) se guardan como bytes en Postgres**, no en Vercel Blob. Columna `Asset.data Bytes`. Subida en una sola petición `POST /api/assets?kind=IMAGE&name=...` (bytes en el body), y se sirven públicamente en `GET /api/assets/:id/raw`. Vercel Blob quedó **pausado** ("por si acaso"): `lib/storage.ts` conserva la implementación pero no se usa. Si algún archivo individual supera ~4 MB, habría que reactivar Blob.
- **Fichas**: se importan del `.md` export de Foundry (`server/services/foundryParser.ts`, extrae el bloque ` ```Actor `). Los stats derivados (mods, PB, salvaciones, CA, PG…) se calculan en `lib/dnd5e-derive.ts` (funciones puras con tests). Fixture de referencia: `fixtures/XxAlbertoPro01xX.md` (Hechicero nivel 4; CA 14 sale de un active-effect homebrew que suma +2).
- **Permisos de ficha** FULL / LIMITED / NONE en `server/services/authorization.ts`: el Master del grupo o el dueño ven la ficha completa; el resto de miembros solo nombre+foto. **Excepción confirmada**: borrar la ficha (`DELETE /characters/:id`) es más estricto que el resto — solo el Master, ni siquiera el dueño puede borrar su propio personaje (`requireCharacterMaster`, no `requireCharacterMasterOrOwner`).
- **Master sin personaje**: regla de negocio; al importar sin `ownerId` explícito, el fallback es asignar al Master (decisión confirmada).
- **Preferir el dato real del sistema origen sobre una fórmula propia, siempre que esté presente**: aplicado ya dos veces (CA con `armorClass.needsOverride`, PG máximo con `hp.max` de Foundry) — cuando Foundry ya calculó algo correctamente internamente (multiclase, active effects, homebrew) pero nuestra fórmula de derivación no lo modela, hay que leer el valor real del `.md` cuando venga relleno y usar la fórmula solo como fallback para cuando no venga. Si se añaden más stats derivados, revisar primero si Foundry ya trae el valor real en `rawSystem` antes de reinventar el cálculo.
- **Journals**: el `.zip` de Obsidian se parsea **entero en el navegador** (JSZip), nunca pasa por la API — evita el límite de body serverless. Los wiki-links `[[Título]]` se dejan tal cual en el `bodyMarkdown` (no se resuelven a `tempId` en el cliente); el servidor los resuelve a `JournalPageLink` por título **después** de insertar todas las páginas de una importación, y también los recalcula en cada edición manual de página (así los backlinks nunca quedan desactualizados). Los embeds `![[archivo]]` sí se resuelven en el cliente a un marcador estable `![[asset:ID]]` tras subir el asset.
- **Wiki-links renderizados como fragmento, no esquema custom**: el link interno se genera como `#journal-page:ID` (URI relativa estándar) en vez de `journal-page:ID` (esquema propio), porque DOMPurify descarta silenciosamente el `href` de esquemas de URI que no reconoce.

---

## ⚠️ Gotchas de despliegue en Vercel (ya resueltos — no volver a introducir)

El deploy costó porque hubo **cuatro** causas encadenadas. Si algo se rompe de nuevo, revisar en este orden:

1. **NO poner `"type": "module"` en el `package.json` raíz.** Hace que `@vercel/node` compile la función con resolución ESM estricta y exija extensiones `.js` en todos los imports → el build de la función falla.
2. **`shared/` debe compilar a JavaScript.** Compila a `shared/dist/` vía `tsconfig.build.json`, y `main`/`exports` apuntan a `dist`. Exponer TS crudo hace crashear la función en runtime (`Cannot find module .../shared/src/index.ts`). En dev, vite y vitest usan un alias → `shared/src` para no tener que precompilar.
3. **Prisma**: usar la ubicación de salida **por defecto** (`@prisma/client`, sin `output` custom). Y ejecutar `prisma generate` dentro del script `build` (el postinstall automático se salta cuando Vercel cachea `node_modules` → error runtime `@prisma/client did not initialize yet`). _(Desde Prisma 7 — ver más abajo — el cliente usa un driver adapter en vez del engine binario nativo, así que `binaryTargets`/`rhel-openssl-3.0.x` ya no aplica; se deja el generator tal cual por si acaso, es inofensivo aunque no se use.)_
4. **Enrutado `/api/*`**: el catch-all `api/[...path].ts` solo enrutaba 1 segmento en Vercel (`/api/health` OK, `/api/auth/register` → NOT_FOUND). Solución: función única en `api/index.ts` + rewrite `"/api/(.*)" → "/api"` (Express recibe la URL original y enruta internamente). El SPA fallback usa negative-lookahead: `"/((?!api/).*)" → "/index.html"` para no capturar la API.

Además: en el dashboard de Vercel, **Root Directory** debe estar vacío (raíz del repo) y sin overrides manuales de Output Directory (se usa `vercel.json`).

**NO poner `envDir` en `web/vite.config.ts`** apuntando a la raíz del monorepo para compartir el `.env` con el server: por alguna razón (no investigada a fondo — posiblemente afecta cómo esbuild/Vite resuelve el `mode`/target al ver un `.env` fuera del root por defecto) el bundle de producción pasó de ~557 kB a ~821 kB con el mismo código, reproducible incluso con la caché de Vite limpia. `web/.env` (gitignorado) con las variables `VITE_*` es la alternativa segura; en Vercel no hace falta ni eso, ya que Vite recoge `VITE_*` de `process.env` en build sin importar el `envDir`.

**Región de la función vs. región de Neon** (no rompe el deploy, pero lo deja lento en silencio): por defecto Vercel construye/ejecuta en `iad1` (Virginia); si tu Postgres está en otra región (esta Neon está en `eu-central-1`, Fráncfort), cada query paga la ida y vuelta transatlántica. Fijar `regions` en `vercel.json` a la región de Vercel más cercana a tu DB. Descubierto 2026-07-11 mientras se buscaban formas de mejorar los tiempos de respuesta — hasta entonces llevaba así desde el primer deploy sin que nada avisara.

**Cambiar de cuenta en la Vercel CLI local rompe el auto-deploy por push a GitHub** (pasó dos veces en 2026-07-11): tras `vercel logout`/`vercel login` con otra cuenta, los pushes a `main` dejan de disparar deploys automáticos aunque el repo siga bien conectado — hay que lanzar `vercel --prod` a mano (con `vercel whoami` y `.vercel/project.json` ya apuntando a la cuenta/proyecto correctos) hasta que se revise/reconecte la integración de GitHub desde el dashboard de Vercel.

**Prisma 7 quitó `url`/`directUrl` de `schema.prisma` por completo** (2026-07-15): la connection string para los comandos de CLI (`migrate`, `db seed`...) ahora vive en `prisma.config.ts` (raíz del repo), y el cliente en runtime (`lib/prisma.ts`) exige un driver adapter explícito — ya no admite construirse solo con una connection string. Se usa `@prisma/adapter-neon` (driver serverless de Neon por WebSocket, mejor encaje con funciones serverless que el engine binario por TCP de antes). **Detalle importante, comprobado a mano**: tanto `prisma.config.ts` como `lib/prisma.ts` usan `DATABASE_URL` (con pooler) — `DIRECT_URL` da timeout adquiriendo el advisory lock que necesita `migrate deploy` (`pg_advisory_lock`) en este entorno concreto. Si se reintroduce `DIRECT_URL` en algún sitio, probarlo primero contra la DB real antes de asumir que es "más correcto" por evitar el pooler.
