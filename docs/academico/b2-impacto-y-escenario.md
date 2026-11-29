# B2 — Análisis de impacto y escenario EC-12

Registrado el 29-nov-2026, **antes** de implementar lo que faltaba de la opción B2 (Anexo 1, §3.2 y §7). La parte que ya existía (CI, despliegue a producción, reversa) no tiene estimación previa y no se reconstruye.

## Escenario EC-12 (plantilla 8.2)

| Parte | Descripción |
|---|---|
| Fuente del estímulo | Integrante del equipo. |
| Estímulo | Propone un cambio que rompe una prueba o introduce un hallazgo crítico; o propone un cambio válido. |
| Artefacto | Pipeline (`ci.yml`, `staging.yml`), protección de las ramas `dev` y `main`, entorno de staging. |
| Entorno | Planes gratuitos de GitHub Actions, Render y Neon. En este repositorio la rama de integración es `dev`. |
| Respuesta | El pipeline impide mezclar el cambio defectuoso; el válido se despliega solo en staging y pasa la prueba de humo. |
| Medida de la respuesta | 100 % de los cambios defectuosos bloqueados; el válido está en staging en 15 minutos o menos desde el push a `dev`, sin pasos manuales. |

## Análisis de impacto (plantilla 8.3)

Las horas estimadas son una propuesta redactada con apoyo de IA: `PENDIENTE (equipo)`, confirmarlas. Las reales se llenan al cierre.

| Componente | Tipo de cambio | Esfuerzo estimado (h) | Esfuerzo real (h) | Observaciones |
|---|---|---|---|---|
| `ci.yml`: job `Imagen` | modificado | 1 | | Puede exigir ajustar el `Dockerfile` |
| `Dockerfile` | modificado si hay hallazgos | 1 | | Solo la imagen; sin cambios de la aplicación |
| `staging.yml` y `.github/scripts/` | nuevo | 2 | | La espera y la prueba de humo salen de `deploy.yml` |
| `deploy.yml` | modificado | 0,5 | | Usa los scripts compartidos; mismo comportamiento |
| `render.yaml` | modificado | 0,5 | | Servicio `valora-api-staging` |
| `infra/neon/` | modificado | 1 | | Rama, cómputo y base de staging |
| Pasos manuales (Render, GitHub, Neon) | nuevo | 1 | | Los hace una persona |
| Documentación, ADR-046 y evidencia EC-12 | nuevo | 3 | | |
| Código de la aplicación (`src/`) | sin cambio | 0 | | |
| **Total** | | **10** | | |

## Cierre (29-nov-2026)

EC-12 cumplido: 2 de 2 cambios defectuosos bloqueados, staging en 63 s y reversa en 24 s ([EC-12.md](../evidencia/EC-12.md)). `PENDIENTE (equipo)`: anotar el esfuerzo real por componente.

Redactado con apoyo de IA (Claude Code); el equipo debe revisarlo y poder defenderlo.
