# ADR-046: Entrega continua con escaneo de la imagen y staging automático

- **Estado:** Aceptado (29-nov-2026, con la evidencia de `docs/evidencia/EC-12.md`). Registrado en la base ADRs de Notion.
- **Fecha:** 2026-11-29
- **Fecha de aceptación:** 2026-11-29
- **Responsables:** integrante que dirige el despliegue, quien lo aceptó el 29-nov-2026.
- **Escenarios relacionados:** EC-12 del Anexo 1 (bloqueo del pipeline y llegada a staging)
- **Requisitos relacionados:** RNF-009; ADR-012 (despliegue en Render, Neon y Vercel), ADR-031 (ancho de banda)

## Contexto

La opción B2 del Anexo 1 exige un pipeline como código con construcción, pruebas, quality gate y **escaneo de la imagen**; un **staging con despliegue automático** y prueba de humo; promoción manual a producción con reversa; y secretos fuera del repositorio.

Al 29-nov-2026 había CI (calidad, pruebas, SonarQube) y despliegue a producción desde `main`. Faltaban el escaneo y el staging. Restricciones: planes gratuitos (Render, Neon, GitHub), una sola instancia por el outbox (ADR-015), Render ya suspendió la API una vez por ancho de banda (ADR-031) y la base de producción tiene datos personales (Ley 1581, ADR-013).

## Alternativas consideradas

**Escaneo de la imagen**

| Alternativa | Ventajas | Desventajas |
|---|---|---|
| A. Trivy en la CI, sobre la imagen construida del `Dockerfile` | Gratis, sin cuenta, bloquea antes de mezclar | La base de vulnerabilidades cambia: un cambio válido puede quedar bloqueado por un hallazgo nuevo |
| B. Solo `pnpm audit` | Simple y rápido | No mira el sistema operativo ni lo que trae la imagen base |
| C. Escaneo del registro (Docker Hub, Render) | Sin job propio | No hay registro propio; llega después de mezclar |

**Base de staging**

| Alternativa | Ventajas | Desventajas |
|---|---|---|
| D. Rama de Neon `staging` con una base propia y vacía `valora_staging` | Mismo proyecto y mismo Terraform; staging nunca lee datos personales; se reconstruye con las migraciones | Comparte la cuota de cómputo; la rama debe crearse copiando solo el esquema para no llevar datos de producción |
| E. Rama de Neon usando la copia de la base de producción | Datos realistas | Trata datos personales en un entorno de prueba; podría enviar avisos a personas reales |
| F. Proyecto de Neon aparte | Aislamiento completo, sin copia | Otro proyecto que administrar y otro bloque de Terraform |

**Servicio de staging**

| Alternativa | Ventajas | Desventajas |
|---|---|---|
| G. Segundo servicio gratuito en Render (`valora-api-staging`, rama `dev`) | Igual a producción: mismo `Dockerfile` | Comparte las 750 horas de instancia y el ancho de banda de la cuenta |
| H. Contenedor efímero dentro de GitHub Actions | Sin infraestructura nueva | No es un entorno desplegado: no cumple el mínimo del Anexo |

## Decisión

Se adoptan **A, D y G**.

La rama `staging` se creó el 29-nov-2026 desde la consola de Neon con «Branch schema only».

1. La CI tiene el job `Imagen`: construye el `Dockerfile` y lo analiza con Trivy. Falla con cualquier hallazgo **CRITICAL o HIGH con corrección disponible**. Las acciones van fijadas por SHA. Debe ser un check requerido en `dev` y `main`.
2. Cada push a `dev` ejecuta `staging.yml`: migra `valora_staging`, dispara el Deploy Hook de Render con el commit de la corrida, espera a que `/v1/health` sirva ese commit y corre la prueba de humo de solo lectura. El entorno `staging` de GitHub no pide aprobación.
3. Producción sigue en `deploy.yml`, solo desde `main`, con aprobación manual en el entorno `produccion`.
4. La prueba de humo y la espera de versión son un solo código (`.github/scripts/`) para staging y producción.

Fuera de alcance: canary o blue-green, orquestador, datos de prueba en staging, un frontend de staging y k6 contra staging (el Anexo lo cita como ejemplo; la prueba de humo usa `curl` y no gasta ancho de banda).

## Respuestas a las preguntas de diseño del Anexo

**¿Qué umbrales tiene el quality gate y cómo se relacionan con el plan de calidad?**

| Control | Umbral que bloquea la mezcla | Dónde |
|---|---|---|
| `Calidad` | Cualquier error de tipos, lint, formato, reglas de dependencia o compilación | `ci.yml` |
| `Pruebas` | Una prueba que falle | `ci.yml` |
| `SonarQube` | La regla de calidad del proyecto en SonarQube Cloud no se cumple (`qualitygate.wait=true`). Sus condiciones se definen en SonarQube, no en el repositorio | `ci.yml` |
| `Imagen` | Un hallazgo CRITICAL o HIGH con corrección publicada | `ci.yml` |

`PENDIENTE (equipo)`: contrastar las condiciones vigentes de la regla de SonarQube con los umbrales del plan de aseguramiento de calidad (Modelos de Calidad) y anotarlas aquí.

**¿Cómo se revierte un despliegue defectuoso y en cuánto tiempo?** Con «Rollback» en Render (API) y «Instant Rollback» en Vercel (frontend); la base se restaura dentro de las 6 horas de historial de Neon. El procedimiento está en `docs/despliegue.md`. Medido el 29-nov-2026 sobre staging: **24 segundos** desde el clic hasta servir la versión anterior, sin respuestas fallidas. No se midió en producción ni en Vercel.

**¿Staging se reconstruye desde cero sin pasos manuales?** **No del todo.** Son automáticos el esquema de la base (migraciones sobre una base vacía) y cada despliegue. Son manuales, una sola vez: aplicar Terraform, crear el servicio en Render, cargar los secretos y variables del entorno `staging` y marcar `Imagen` como requerido. Ver `docs/despliegue-staging-pendientes.md`.

## Consecuencias

- Positivas: un cambio con una prueba rota o un hallazgo grave de la imagen no se puede mezclar; los errores de migración o de arranque aparecen en staging antes de producción.
- Negativas / riesgos: un hallazgo nuevo en la imagen base puede bloquear cambios sin relación hasta actualizarla; staging comparte horas, ancho de banda y cómputo con producción; staging no tiene Vercel, así que no prueba el reenvío ni la caché pública.
- Trade-offs aceptados: no se bloquea por hallazgos sin corrección publicada ni por severidad media o baja.

## Verificación

`docs/evidencia/EC-12.md` (29-nov-2026): #314 (prueba rota) y #315 (vulnerabilidad crítica en la imagen) quedaron con la mezcla bloqueada, 2 de 2; un cambio válido llegó a staging en **63 segundos** (meta: 15 minutos o menos); la reversa tardó **24 segundos**.

## Referencias

- Anexo 1 de la guía, opción B2 y escenario EC-12.
- `docs/despliegue.md`, `.github/workflows/ci.yml`, `.github/workflows/staging.yml`, `infra/neon/staging.tf`.
- Redactado con apoyo de IA (Claude Code); el equipo debe revisarlo y poder defenderlo.
