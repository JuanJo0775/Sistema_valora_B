# Staging: puesta en marcha y pasos de una persona (ADR-046)

El repositorio ya trae el pipeline (`staging.yml`), el servicio en `render.yaml` y la rama de Neon en `infra/neon/staging.tf`. Faltan estos pasos, una sola vez. Ningún valor secreto va al repositorio, a un chat ni a una captura.

## Estado al 29-nov-2026

| Paso | Estado |
|---|---|
| 1. Rama `staging` (solo esquema) y base `valora_staging` en Neon | Hecho |
| 2. Servicio `valora-api-staging` en Render (plan Free, repositorio público, auto-deploy apagado) | Hecho |
| 3. Entorno `staging` en GitHub con sus dos secretos y `API_URL` | Hecho |
| 4. Check requerido `Imagen` | Hecho |
| 5. Revisor obligatorio en `produccion` | Hecho |
| 6. Medir la reversa | Hecho: 24 s ([evidencia/EC-12.md](evidencia/EC-12.md)) |
| Contraseña propia para `valora_owner` en la rama `staging` | `PENDIENTE (equipo)`: confirmar |
| Importar los recursos de staging en Terraform | `PENDIENTE (equipo)` |

Lo que sigue sirve para reconstruirlo desde cero.

## 1. Base de staging en Neon

Elige **una** vía.

**Vía A, Terraform** (necesita Terraform, la clave de Neon y el `terraform.tfstate` que se usó para crear el proyecto):

```bash
cd infra/neon
export NEON_API_KEY=...          # no la escribas en ningún archivo
terraform init
terraform plan                   # debe proponer 3 recursos nuevos y ningún cambio ni borrado
terraform apply
```

Si `plan` propone cambiar o reemplazar `neon_project.valora`, **no apliques**: el estado no coincide con lo que hay en Neon.

**Vía B, consola de Neon** (sin instalar nada):

1. Proyecto `valora`, «Branches», «Create branch»: nombre `staging`, «Auto-delete» en «Never», desde `main`, opción **«Branch schema only»** (sin datos).
2. En la rama `staging`, «Databases», «New database»: nombre `valora_staging`, dueño `valora_owner`.
3. Para que Terraform la reconozca después: `terraform import neon_branch.staging ...`, `neon_endpoint.staging` y `neon_database.staging`.

En las dos vías, la cadena de conexión es la de la rama **`staging`** y la base **`valora_staging`** («Connect», eligiendo rama y base; o `terraform output -raw staging_database_url`). Nunca la base `valora`.

## 2. Servicio en Render

Cuando `render.yaml` llegue a `main`, el Blueprint se sincroniza solo y propone crear `valora-api-staging`. Para tenerlo **antes** de ese release: «New», «Web Service», repositorio `Sistema_valora_B`, nombre `valora-api-staging`, rama `dev`, runtime Docker, plan Free, región Virginia, «Auto-Deploy» **Off**, health check `/v1/health`. El Blueprint lo adopta después por el nombre.

Variables (las demás vienen de `render.yaml`; si creas el servicio a mano, cópialas todas de ahí):

| Variable | Valor |
|---|---|
| `DATABASE_URL` | La cadena del paso 1 |
| `DATABASE_URL_TEST` | La misma cadena |
| `MEDIA_PUBLIC_URL` | `https://<dirección de staging>/media` |
| `SESSION_SECRET`, `REPORTER_KEY_SECRET` | Aleatorios propios, distintos de producción («Generate») |

No pongas variables de correo, Google, Supabase ni avisos push: staging no debe escribir a personas reales.

Copia la dirección pública del servicio y el **Deploy Hook** («Settings», «Deploy Hook»).

## 3. Entorno `staging` en GitHub

«Settings», «Environments», «New environment»: `staging`. **Sin** revisores obligatorios. En «Deployment branches», solo `dev`.

| Tipo | Nombre | Valor |
|---|---|---|
| Secreto | `NEON_DATABASE_URL_STAGING` | La cadena del paso 1 |
| Secreto | `RENDER_DEPLOY_HOOK_URL_STAGING` | El Deploy Hook del paso 2 |
| Variable | `API_URL` | La dirección de staging, sin barra final |

Con `gh`, que pide cada secreto por teclado y no lo deja en el historial:

```bash
R=JuanJo0775/Sistema_valora_B
gh secret set NEON_DATABASE_URL_STAGING --env staging --repo $R
gh secret set RENDER_DEPLOY_HOOK_URL_STAGING --env staging --repo $R
gh variable set API_URL --env staging --repo $R --body "https://<dirección de staging>"
```

Después: Actions, «Staging», «Run workflow» sobre `dev`.

## 4. Check requerido `Imagen`

Después de que el job `Imagen` esté en `dev`: «Settings», «Rules», «Rulesets», «Proteger dev y main», «Require status checks to pass», «Add checks», `Imagen`, guardar. La regla exige la rama al día, así que los pull requests abiertos deben traer `dev` antes de mezclarse.

## 5. Aprobación manual de producción (no está activa)

`docs/despliegue.md` pide revisores obligatorios en `produccion`, pero al 29-nov-2026 el entorno solo restringe la rama a `main`: el despliegue de v0.13.1 corrió sin aprobación. «Settings», «Environments», `produccion`, marcar «Required reviewers», elegir quién aprueba y guardar.

## 6. Medir la reversa

Con staging activo y al menos dos despliegues: Render, `valora-api-staging`, «Deploys», «Rollback» al anterior; anotar la hora del clic y la hora en que `/v1/health` muestra el commit anterior. El resultado va en `docs/despliegue.md` y en `docs/evidencia/EC-12.md`.
