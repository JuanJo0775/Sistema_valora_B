# Despliegue de Valora (ADR-012)

Neon guarda la base, Render corre la API y Vercel sirve la PWA y reenvía `/v1/*` a Render. Todo lo que se puede describir está en archivos del repositorio:

| Pieza | Archivo | Qué hace |
|---|---|---|
| Base de datos | `infra/neon/` (Terraform) | Proyecto, base y rol en Neon |
| API | `Dockerfile` y `render.yaml` | Imagen y servicio `valora-api` en Render |
| PWA y reenvío | `vercel.json` (repo del frontend) | Reenvía `/v1/*` a Render; el resto cae en `index.html` |
| Migraciones y despliegue | `.github/workflows/deploy.yml` | Migra Neon y dispara Render |
| Validación de Terraform | `.github/workflows/infra.yml` | `fmt`, `init` y `validate` en cada cambio |
| Escaneo de la imagen | `.github/workflows/ci.yml`, job `Imagen` | Construye el `Dockerfile` y lo analiza con Trivy |
| Staging | `.github/workflows/staging.yml`, `infra/neon/staging.tf` y `render.yaml` | Despliega `dev` en `valora-api-staging` |

Lo manual es crear las cuentas, generar las claves y pegar los secretos. Ningún secreto va en Git (RN2).

## Antes de empezar

- Cuentas en Neon, Render y Vercel, y permiso de administración en los dos repositorios de GitHub.
- Terraform 1.6 o posterior en tu equipo (`terraform version`).
- Una clave de API de Neon (consola de Neon, «Account settings» y «API keys»).

## Pasos

### 1. Crear la base en Neon (Terraform)

```bash
cd infra/neon
export NEON_API_KEY=...        # no la escribas en ningún archivo
terraform init
terraform plan
terraform apply
terraform output -raw database_url    # la cadena de conexión: es un secreto
```

El estado queda en `terraform.tfstate` dentro de esa carpeta. Contiene la contraseña de la base: está en `.gitignore` y no se sube. Si lo pierdes, `terraform import` o recrea el proyecto. `SUPUESTO:` más adelante conviene un backend remoto cifrado; hoy el equipo es pequeño y aplica a mano.

### 2. Configurar GitHub (repositorio del backend)

En «Settings», «Environments», crea el entorno **`produccion`** con revisores obligatorios (aprobación manual de cada despliegue). En él:

| Tipo | Nombre | Valor |
|---|---|---|
| Secreto | `NEON_DATABASE_URL` | La cadena del paso 1 |
| Secreto | `RENDER_DEPLOY_HOOK_URL` | Se obtiene en el paso 4 |
| Variable | `API_URL` | La dirección pública de Render, sin barra final (paso 4) |

Sin los tres valores el workflow «Despliegue» falla en el primer paso (`url: ''`: la cadena de Neon llega vacía) y no llega a Render. Se pueden cargar desde la consola de GitHub o con `gh`, sin pegar secretos en el chat (la cadena sale del estado de Terraform y el hook se copia del panel de Render al portapapeles):

```bash
R=<dueño>/Sistema_valora_B
(cd infra/neon && terraform output -raw database_url) | gh secret set NEON_DATABASE_URL --env produccion --repo $R
gh variable set API_URL --env produccion --repo $R --body "https://<servicio>.onrender.com"
# Deploy Hook: Render, servicio, Settings, Deploy Hook, «Copy»; después:
gh secret set RENDER_DEPLOY_HOOK_URL --env produccion --repo $R < <(powershell -c "Get-Clipboard")
# Revisores obligatorios del entorno (una persona aprueba cada despliegue):
gh api -X PUT repos/$R/environments/produccion -F "reviewers[][type]=User" -F "reviewers[][id]=$(gh api users/<usuario> --jq .id)"
```

La aprobación de cada despliegue la da una persona: es el control de liberación y no se automatiza. Se aprueba en Actions, en la corrida en espera, con «Review deployments».

### 3. Migraciones y semilla (en este orden)

La semilla (`seed/*.csv`, issue #51) tiene un solo camino de entrada a producción, para que nadie apunte a Neon desde su equipo por accidente:

1. **Preparar los datos (en desarrollo, con revisión humana).** Si faltan fotos de productos, `pnpm seed:imagenes` consulta Open Food Facts y escribe solo los enlaces nuevos en `seed/productos.csv`; se revisa el informe y se sube el CSV por pull request. Solo se cargan las filas verificadas (`verificar = no` y `responsable` lleno, `revisar = no` en tiendas).
2. **Probarla en local:** `pnpm db:migrate` y `pnpm db:seed` contra `valora_dev`.
3. **Cargarla en Neon:** pestaña Actions, «Despliegue», «Run workflow» con **«Cargar la semilla»** marcado. El workflow migra, carga la semilla (idempotente: actualiza por id fijo, no duplica y nunca borra) y despliega. Los despliegues normales, por push a `main`, migran pero **no** cargan la semilla.
4. Cuando cambien los CSV, repetir el paso 3 con la casilla marcada.

Si el workflow falla con filas inválidas, no se cargó nada («todo o nada»): se corrige el CSV y se repite. Las fotos que sube el moderador no vienen de la semilla: ver «Fotos» en los riesgos.

### 3 bis. Fotos: Supabase Storage (ADR-022)

Las fotos que sube el moderador no pueden quedar en el disco de Render (se borra en cada despliegue). Van a un bucket público de Supabase:

1. Crea un proyecto en Supabase (plan gratuito) y copia su dirección `https://<proyecto>.supabase.co` y la **clave secreta** (`sb_secret_...`, «Project Settings», «API Keys»). La clave nunca va en Git ni en el navegador.
2. Crea el bucket público: `SUPABASE_URL=... SUPABASE_SECRET_KEY=... sh infra/supabase/crear-bucket.sh` (se puede repetir). Deja el bucket `productos`, solo WebP, hasta 2 MB.
3. En GitHub, repositorio del backend: variable `SUPABASE_URL` y secreto `SUPABASE_SECRET_KEY`. El workflow `keepalive.yml` los usa cada 3 días para que el plan gratuito no pause el proyecto.
4. En Render (paso 4) se pegan las mismas dos variables.

**Copiar las fotos de la semilla a Supabase (`copiar_fotos`).** La semilla enlaza las fotos de Open Food Facts por URL externa. Para que vivan en el bucket `productos`, el workflow «Despliegue» tiene la casilla **«Copiar fotos»** (`copiar_fotos`, apagada por defecto): corre `pnpm seed:espejo-fotos` después de la semilla y antes de disparar Render. Antes hay que cargar en el **entorno `produccion`** de GitHub (no solo en el repositorio) la variable `SUPABASE_URL` y el secreto `SUPABASE_SECRET_KEY`:

```sh
R=<dueño>/<repositorio-backend>
gh variable set SUPABASE_URL --env produccion --repo $R --body "https://<proyecto>.supabase.co"
gh secret set SUPABASE_SECRET_KEY --env produccion --repo $R   # pide el valor por teclado
```

El valor del secreto lo escribe la persona al pedirlo `gh`: nunca va al repositorio, a un chat ni a un historial de comandos. El comando descarga cada foto externa (15 s de límite, máximo 5 MB, solo imágenes, 3 intentos con espera si Open Food Facts responde 429), la convierte a WebP, la sube con el hash del contenido y guarda la dirección de Supabase **conservando la fuente y la atribución** (CC BY-SA). Si una foto falla se queda con su URL original y se cuenta en el resumen (copiadas, ya estaban, fallidas); repetirlo es seguro. Sin esas dos variables sale con un mensaje claro y no toca nada. Para correrlo a mano: `DATABASE_URL=... SUPABASE_URL=... SUPABASE_SECRET_KEY=... pnpm seed:espejo-fotos`. Repetir la semilla no reemplaza una foto que ya está en Supabase.

Si Supabase pausa el proyecto (7 días sin actividad), las URL de las fotos subidas dejan de responder: se restaura desde el panel («Restore project»). Hay una ventana de tiempo para hacerlo; su duración no está confirmada (las fuentes dan entre 90 días y 1 año), así que no conviene dejarlo pausado.

### 3 ter. Correo de verificación (ADR-029)

Registrar precios exige el correo verificado, así que producción necesita enviar correo. El puerto `EmailSender` tiene dos adaptadores, elegidos con `EMAIL_PROVIDER`:

| Variable | Valor | Notas |
|---|---|---|
| `REQUIRE_VERIFIED_EMAIL` | `true` (por defecto) o `false` | Si registrar precios exige el correo verificado. **En producción, con `EMAIL_PROVIDER=console` y `true` la API no arranca** (nadie recibiría el enlace y se bloquearían todos los reportes). `render.yaml` la deja en `false`: se cambia a `true` al configurar el proveedor, el remitente y `APP_URL`. Con `false` el resto del flujo (registro, verificación, reenvío, `emailVerified`) sigue igual; solo `POST /reports` deja de exigir la verificación. |
| `EMAIL_PROVIDER` | `console` (por defecto) o `resend` | `console` no entrega ningún mensaje: solo sirve en desarrollo y pruebas. Escribe el enlace y el destinatario en el registro solo si `NODE_ENV` es exactamente `development` o `test`; con cualquier otro valor no escribe ninguno de los dos. |
| `EMAIL_API_KEY` | clave de Resend (`re_...`) | Obligatoria con `resend`. Solo en el panel de Render, nunca en Git. |
| `EMAIL_FROM` | `Valora <no-responder@valoora.app>` | Obligatoria con `resend`. Debe ser un remitente verificado en Resend: se agrega `valoora.app` en Resend y se crean en Name.com los registros DNS que indique (paso 5 bis). |
| `APP_URL` | `https://www.valoora.app` | Obligatoria con `resend`. Base del enlace `${APP_URL}/verificar-correo?token=...`; sin barra final. |

Si falta alguna con `resend`, la API no arranca y el mensaje nombra la variable. Proveedor elegido: **Resend** (21-nov-2026). `valoora.app` está verificado en Resend con tres registros en Name.com: `TXT resend._domainkey` (DKIM), `CNAME send` y `CNAME rsend` (envío y SPF, hacia `*.forge.rmta.net`); además hay un `TXT _dmarc` con `p=none`. La clave de la API se crea en Resend («API Keys») y va solo en Render. Los nombres que lee la API son los de esta tabla (`EMAIL_*`), no los de la documentación de Resend (`RESEND_API_KEY`). En local se usan las mismas con `APP_URL=http://localhost:5173`, para que el enlace abra la PWA local. `REQUIRE_VERIFIED_EMAIL` pasa a `true` en Render cuando se compruebe que el correo llega. Si el envío falla, el registro no falla: la persona puede pedir el reenvío desde su sesión (3 por hora). Las cuentas creadas antes de ADR-029 quedan sin verificar y piden su enlace al entrar.

### 4. Crear el servicio en Render

1. «New», «Blueprint», elige el repositorio del backend: Render lee `render.yaml` y crea `valora-api`.
2. Llena las variables marcadas `sync: false`:
   - `DATABASE_URL`: la cadena de Neon.
   - `DATABASE_URL_TEST`: la misma cadena (la validación la exige, en producción no se usa).
   - `REPORTER_KEY_SECRET`: un valor aleatorio propio (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). **No lo cambies una vez en uso**: las reputaciones quedan asociadas a esa clave.
   - `MEDIA_PUBLIC_URL`: `https://<dirección de Render>/media` (con Supabase no se usa, pero la validación la exige).
   - `SUPABASE_URL` y `SUPABASE_SECRET_KEY`: los del paso 3 bis. `SUPABASE_BUCKET` ya viene en `render.yaml`.
   - `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM` y `APP_URL`: los del paso 3 ter. `REQUIRE_VERIFIED_EMAIL` viene en `false` en `render.yaml`; cámbiala a `true` cuando el correo funcione.
3. Copia la dirección pública del servicio (por defecto `https://valora-api.onrender.com`) y el **Deploy Hook** («Settings», «Deploy Hook») a los secretos del paso 2.
4. `SESSION_SECRET` lo genera Render (`generateValue`). `TRUST_PROXY=2` ya viene en `render.yaml`.

### 4 bis. Variables de producción: dónde sacar cada una

`.env.production.example` lista todas las variables con comentarios. Se llenan en Render (servicio, «Environment», «Add from .env»), nunca en Git. Los secretos solo los copia una persona del equipo:

- `DATABASE_URL`: Neon, proyecto `valora`, botón «Connect», cadena «Pooled connection».
- `REPORTER_KEY_SECRET`: no cambia nunca (las reputaciones dependen de ella). Guárdala en el gestor de contraseñas del equipo.
- `SUPABASE_SECRET_KEY`: Supabase, «Project Settings», «API Keys», «Secret keys».
- Cambio de cuenta de Render: crear el servicio con el Blueprint `render.yaml` (rama `main`), pegar el `.env`, actualizar `vercel.json` del frontend, la variable `RENDER_DEPLOY_HOOK_URL` y el ping `keepalive-api.yml`.

### 5. Conectar Vercel (repositorio del frontend)

Importa el repositorio, preset **Vite**, rama de producción `main`. `vercel.json` ya reenvía `/v1/*`. Si la dirección de Render **no** es `https://valora-api.onrender.com`, cambia el `destination` en `vercel.json` y vuelve a desplegar (la URL queda escrita ahí).

### 5 bis. Dominio propio: `valoora.app`

La dirección pública de Valora es **`https://www.valoora.app`** (conectado el 20-nov-2026). Google exige un dominio propio verificado para publicar el inicio de sesión con Google (ADR-029, fase 2); también sirve para el remitente del correo y la vista previa al compartir. `sistema-valora-f.vercel.app` sigue funcionando.

| Pieza | Dónde | Estado |
|---|---|---|
| Registro del dominio | Name.com, con el pack de estudiantes de GitHub (gratis un año), a nombre de una integrante | `PENDIENTE (equipo)`: anotar la fecha de vencimiento y quién lo renueva |
| DNS | Panel DNS de Name.com | `A @ → 216.198.79.1` y `CNAME www → <destino que indica Vercel>` |
| Redirección | Vercel, proyecto `sistema-valora-f`, «Domains» | `valoora.app` redirige con 308 a `www.valoora.app` (producción) |
| Certificado HTTPS | Vercel | Automático; se renueva solo. Los `.app` solo abren con HTTPS |
| Propiedad del dominio | Google Search Console, propiedad tipo «Dominio», cuenta dueña del proyecto de Google Cloud | Verificado con un registro `TXT @ google-site-verification=…`. **No borrarlo:** sin él Google retira la verificación |
| Pantalla de consentimiento | Google Cloud, proyecto `valora`, «Google Auth Platform» | Dominio autorizado `valoora.app`, inicio `https://www.valoora.app`, privacidad `https://www.valoora.app/privacidad`, usuarios «External», publicada («In production») |
| Cliente OAuth web | Google Auth Platform, «Clients» | Origen `https://www.valoora.app`; redirección `https://www.valoora.app/v1/auth/google/callback` (más las de `localhost:5173` y `sistema-valora-f.vercel.app`) |

**Estado (26 de noviembre de 2026): el inicio con Google está activo en producción (#182).** Se hizo en este orden: (1) las variables en Render; (2) una versión `dev` → `main` en los dos repositorios; (3) prueba real en `https://www.valoora.app`, hecha por el equipo, y funciona; (4) desactivar en Google el secreto viejo, **pendiente de confirmar**. En Render: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI=https://www.valoora.app/v1/auth/google/callback` (las tres o ninguna; el secreto solo en el panel). En local: `GOOGLE_REDIRECT_URI=http://localhost:5173/v1/auth/google/callback`.

Para comprobar el DNS: `Resolve-DnsName valoora.app -Type TXT` (Windows) o `dig TXT valoora.app`. Quien no administre el dominio pide los registros nuevos a la persona dueña de la cuenta de Name.com (por ejemplo, los de SPF y DKIM del proveedor de correo, paso 3 ter).

### 6. Primer despliegue

Un merge a `main` del backend (o «Run workflow» en la pestaña Actions) lanza `Despliegue` (#23). La **única intervención humana es la aprobación** del entorno `produccion`; después el flujo, sin más pasos manuales:

1. aplica las migraciones en Neon;
2. dispara el Deploy Hook de Render;
3. espera a que `GET /v1/health` responda;
4. **espera a que Render sirva esta versión:** `/v1/health` informa el `commit` (7 caracteres, de `RENDER_GIT_COMMIT`) y el flujo lo compara con el de la ejecución. Hace falta porque mientras Render construye la imagen nueva sigue respondiendo la anterior, y el paso 3 se cumple igual con las dos. Espera hasta unos 14 minutos;
5. corre una **prueba de humo de solo lectura**: solo `GET`, sin cuenta y sin escribir nada, por la dirección de Render (`API_URL`) y por la pública, `https://www.valoora.app` (a través de Vercel, variable `PUBLIC_URL` opcional): `/v1/health` (200 y `"status":"ok"`), `/v1/categories` (200), `/v1/establishments/nearby` (200) y `/v1/auth/session` sin cookie (401, para ver que el control de acceso está activo).

Si el paso 4 o el 5 fallan, **el despliegue ya ocurrió**: la ejecución queda en rojo y alguien decide si hace la reversa (ver «Reversa»). Si el paso 4 se agota con «una versión que no informa su commit», revisa que `RENDER_GIT_COMMIT` exista en el servicio. El flujo tiene un límite de 30 minutos (la meta de RNF-009).

Con la semilla: «Run workflow» con `cargar_semilla` encendido. Se aprueba igual y es idempotente (ver el paso 3).

### 7. Antes de cada demostración

En el plan gratuito Render duerme el servicio. La primera petición tarda cerca de un minuto y Vercel puede cortar la espera con un error. Despiértalo antes (el workflow `keepalive-api.yml` ya lo hace cada 10 minutos entre las 07:00 y las 23:00 de Colombia; fuera de ese horario o si Render lo suspendió, hazlo a mano):

```bash
curl https://www.valoora.app/v1/health
```

### 8. Verificar `trust proxy` antes de abrir el sistema

Es el riesgo más serio del reenvío (ADR-012): con `TRUST_PROXY` mal puesto, todos los usuarios compartirían la IP del proxy y los límites de inicio de sesión y registro (#16, 20 intentos por IP en 15 minutos) bloquearían a todos a la vez.

1. Desde un equipo, haz 21 intentos de inicio de sesión fallidos con correos distintos a `/v1/auth/login`: el 21 debe responder 429.
2. Mientras tanto, desde otra red (por ejemplo, un celular con datos), inicia sesión con una cuenta de prueba: debe entrar (no 429).
3. Si el celular también recibe 429, la API ve la IP del proxy: cambia `TRUST_PROXY` (prueba 1 o 3) y repite. `SUPUESTO:` 2 es el valor correcto (Vercel y Render); la prueba `src/app.setup.spec.ts` demuestra el comportamiento con esa cadena, pero solo este paso lo confirma contra la infraestructura real.

## Evidencia de los despliegues (#23)

Criterio de #23: 3 despliegues consecutivos correctos, sin pasos manuales aparte de la aprobación. Los tres últimos con un merge de `dev` a `main`, todos con éxito (la columna «Trabajo» es de la aprobación al fin del trabajo; la espera de la aprobación depende de la persona):

| # | Versión | Merge a `main` | Ejecución | Creada (UTC) | Trabajo | Del merge al fin | Resultado |
|---|---|---|---|---|---|---|---|
| 1 | v0.9.0 | PR #253, `01d2b20` | [45540456765](https://github.com/JuanJo0775/Sistema_valora_B/actions/runs/45540456765) | 2026-11-25 03:30:33 | 40 s | 46 s | éxito |
| 2 | v0.10.0 | PR #273, `f3b2adf` | [45866679636](https://github.com/JuanJo0775/Sistema_valora_B/actions/runs/45866679636) | 2026-11-26 17:18:57 | 13 s | 19 s | éxito; migraciones 0051 y 0052 |
| 3 | v0.11.0 | PR #284, `fc1c31a` | [46013711669](https://github.com/JuanJo0775/Sistema_valora_B/actions/runs/46013711669) | 2026-11-27 14:11:47 | 31 s | 36 s | éxito; migración 0053 |

Entre medias hubo ejecuciones manuales («Run workflow»): la 45868031170 (26-nov, éxito) y la 46015106809 (27-nov, éxito, unos 8 minutos, la de la carga de la semilla). La 46015029837 (27-nov 14:20) terminó en `failure` sin dejar registro; no se conoce la causa (suele ocurrir cuando se rechaza o se cancela la aprobación) y no fue el despliegue de un release.

**Lo que esta evidencia no mide, y por qué.** Hasta v0.11.0 el flujo daba el despliegue por terminado en cuanto `/v1/health` respondía, y en ese momento Render atendía todavía la versión **anterior**: la imagen nueva se construye después, unos minutos más. Por eso los 13 a 40 segundos de la tabla son la duración de migrar, disparar y ver un health, **no** del tiempo hasta tener el código nuevo activo. Los pasos «Esperar a que Render sirva esta versión» y «Prueba de humo de solo lectura» entran con v0.12.0; el primer despliegue con ellos mide por fin el tiempo completo, que debe ser de 30 minutos o menos.

**Prueba de humo manual del 27-nov-2026** (después del despliegue de v0.11.0, mismas comprobaciones que el flujo): 8 de 8 correctas, por `valora-api-faau.onrender.com` y por `www.valoora.app`. Además, `GET /v1/commerce/me/dispute` (una ruta que solo existe desde v0.11.0) respondió 401 y una ruta inventada 404, lo que confirmó que la versión nueva estaba en producción.

## Escaneo de la imagen (ADR-046)

El job **`Imagen`** de la CI corre en cada pull request y en cada push a `dev` y `main`: hace `docker build` del `Dockerfile` y lo analiza con Trivy. **Falla con cualquier hallazgo `CRITICAL` o `HIGH` que ya tenga corrección publicada** (`ignore-unfixed`). La acción va fijada por SHA.

Si falla, la tabla del registro dice el paquete y la versión que lo corrige: se actualiza la dependencia o la imagen base. Si el hallazgo no aplica, se justifica en un archivo `.trivyignore` con el identificador y el motivo, por pull request.

**Cómo marcarlo requerido** (una persona con permiso de administración, cuando el job ya esté en `dev`): «Settings», «Rules», «Rulesets», «Proteger dev y main», «Require status checks to pass», «Add checks», escribir `Imagen`, guardar. Los checks requeridos quedan en `Calidad`, `Pruebas`, `SonarQube` e `Imagen`. Para comprobarlo: `gh api repos/JuanJo0775/Sistema_valora_B/rules/branches/dev`.

## Staging (ADR-046)

Cada push a `dev` ejecuta `Staging` (`staging.yml`), sin aprobación:

1. comprueba que estén los dos secretos y la variable, y que la cadena apunte a la base `valora_staging`;
2. aplica las migraciones en esa base;
3. dispara el Deploy Hook de `valora-api-staging` con el commit de la corrida;
4. espera a que `/v1/health` sirva ese commit;
5. corre la misma prueba de humo de solo lectura que producción.

El límite es de **15 minutos** (EC-12): si se pasa, la corrida falla. La espera y la prueba de humo viven en `.github/scripts/esperar-version.sh` y `prueba-humo.sh`, que también usa `deploy.yml`.

| Pieza | Staging | Producción |
|---|---|---|
| Rama | `dev` | `main` |
| Entorno de GitHub | `staging`, sin aprobación | `produccion` |
| Servicio de Render | `valora-api-staging` | `valora-api` |
| Base de Neon | rama `staging` (copia de solo el esquema, sin datos), base `valora_staging` (solo migraciones) | rama `main`, base `valora` |
| Dirección pública | `https://valora-api-staging-9vz6.onrender.com` | `https://www.valoora.app` (Vercel) |
| Correo, Google, Supabase, push | Apagados | Según las variables de Render |
| PWA | Vista previa de `dev`: `https://sistema-valora-f-git-dev-martha1987mmm-7761s-projects.vercel.app` (pide iniciar sesión en Vercel) | `https://www.valoora.app` |
| Semilla | A pedido: «Staging», «Run workflow», «Cargar la semilla» | «Despliegue», «Cargar la semilla» |
| «Modo prueba de usabilidad» | Disponible | No existe |

**Límites:** la prueba de humo llama a la API de staging directo, sin Vercel; staging no tiene ping y duerme tras 15 minutos sin tráfico; comparte las 750 horas de instancia y el ancho de banda de la cuenta de Render (ADR-031) y la cuota de cómputo de Neon. La puesta en marcha tuvo pasos manuales (29-nov-2026): [despliegue-staging-pendientes.md](despliegue-staging-pendientes.md). Evidencia: [evidencia/EC-12.md](evidencia/EC-12.md).

**Aprobación de producción:** el entorno `produccion` tiene revisor obligatorio desde el 29-nov-2026. Antes solo restringía la rama a `main`: los despliegues anteriores no tuvieron esa regla.

## Versionado al pasar de dev a main

Cada vez que `dev` se lleva a `main` (pull request con merge commit) es una versión nueva, en los dos repositorios:

1. Antes del merge, decidir el número con SemVer: cambio de contrato o ruptura sube la mayor, funcionalidad nueva la menor, corrección la de parche (la última se consulta con `gh release list`).
2. Hacer el merge de `dev` a `main`. El push dispara `Despliegue`, que pide aprobación en el entorno `produccion`.
3. Cuando el despliegue termine bien y `GET /v1/health` responda, crear la etiqueta y la publicación sobre ese commit de `main`: `gh release create vX.Y.Z --target main --generate-notes --title "vX.Y.Z — resumen corto"`.
4. En el frontend se hace lo mismo con su propia numeración.

## Reversa

- **API:** Render, «Deploys», «Rollback» al despliegue anterior. Las migraciones deben ser compatibles hacia atrás: mientras Render construye, la versión vieja atiende contra el esquema ya migrado. Una migración que borra o renombra columnas necesita dos despliegues.
- **Frontend:** Vercel, «Deployments», «Instant Rollback».
- **Base:** Neon conserva 6 horas de historial en el plan gratuito (`history_retention_seconds`): se puede restaurar una rama a un instante anterior desde la consola.
- **Infraestructura:** `terraform apply` con el cambio revertido en Git. `terraform destroy` borra el proyecto y los datos: no lo corras sin copia.

**Pasos para revertir la API:** (1) Render, `valora-api`, «Deploys», elegir el último despliegue correcto y «Rollback»; (2) comprobar que `/v1/health` muestra el commit anterior; (3) correr `bash .github/scripts/prueba-humo.sh <dirección de la API> https://www.valoora.app`; (4) revertir el cambio en `main` por pull request, para que el siguiente despliegue no lo vuelva a poner.

**Tiempo de reversa:** **24 segundos** desde el clic en «Rollback» hasta que `/v1/health` sirvió la versión anterior, sin respuestas fallidas (medido sobre staging el 29-nov-2026, [evidencia/EC-12.md](evidencia/EC-12.md)). En producción no se ha medido. El «Rollback» de Render también restaura las variables de entorno que cambiaron entre los dos despliegues: revísalas después.

## Riesgos conocidos (ADR-012)

- **Fotos:** Render borra el disco en cada despliegue; por eso las fotos subidas van a Supabase Storage (ADR-022, aceptado el 17-nov-2026). Riesgos: la pausa del plan gratuito tras 7 días sin actividad (mitigada con `keepalive.yml`, `SUPUESTO:` que el ping cuenta como actividad) y una clave secreta más que custodiar. `PENDIENTE (equipo)`: subir una foto real en el despliegue y comprobar que sigue visible tras un redespliegue.
- **Latencia:** cada petición pasa por Vercel antes de Render; suma tiempo al p95 de EC-04. Se mide en la prueba de carga.
- **Una sola instancia:** el outbox corre dentro del proceso (ADR-015). No subas `numInstances`.
- **Límites en memoria:** se reinician con cada despliegue o cuando Render duerme el servicio.
- **Render sigue siendo público:** se puede llamar directo. Sesión, CSRF y permisos se validan en la API, pero **los límites por IP (#16) sí se pueden evadir**: con `TRUST_PROXY=2`, quien llame directo a Render puede enviar un `X-Forwarded-For` falso y la API tomará esa dirección como su IP (Render solo añade la real al final). Por Vercel no es falsificable. El límite por correo (5 fallos) no depende de la IP y sigue valiendo, así que un ataque a una cuenta concreta sigue acotado; lo que se debilita es el límite contra relleno de credenciales y registros masivos. Bajar a `TRUST_PROXY=1` no lo arregla: todos los usuarios compartirían la IP de Vercel. `PENDIENTE (equipo)`, seguimiento: que la API acepte la IP reenviada solo si la petición trae un secreto compartido que ponga Vercel (por ejemplo con un middleware de Vercel; no se pudo probar aquí) o bloquear el acceso directo a Render.
- **Estado de Terraform local:** sin backend remoto no hay bloqueo ni respaldo del estado.
- **Orquestación para RDA3:** resuelto el 23-nov-2026: Render y Terraform para Neon cuentan, sin nada pendiente con el docente; si más adelante se exige otra herramienta, un ADR nuevo reemplaza esa parte.
