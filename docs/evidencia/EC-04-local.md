# Evidencia EC-04 / RNF-004: carga escalonada en local

**Fecha:** 29 de noviembre de 2026 · **Issue:** #35 · **Datos:** [`ec-04-local-2026-11-29.json`](ec-04-local-2026-11-29.json) · **Script:** `test/load/comparison.k6.js` (el mismo de la corrida del 17-nov)

Es el paso 1 del plan de [`EC-04.md`](EC-04.md): medir la capacidad por escalones para encontrar el punto de quiebre. Se corrió en local y no contra producción, como pide ADR-031: la corrida de 500 usuarios del 17-nov contribuyó a que Render suspendiera la API por ancho de banda.

## Entorno

- **API:** `pnpm dev` (NestJS en modo vigilancia, sin compilar para producción), rama `dev` entre `8830ceb` y `6646d03`; entre ambos solo cambian cabeceras HTTP (B#309).
- **Base:** PostgreSQL 17 con PostGIS local (`valora_dev`, con la semilla).
- **Generador de carga:** k6 0.54.0 en Docker (`grafana/k6`), **en el mismo equipo** que la API y la base (12 hilos, 8 GB de RAM). Compiten por la CPU, así que las cifras son conservadoras.
- **Escenario:** el mismo de la corrida del 17-nov: cada usuario consulta `GET /v1/products/{id}/comparison?municipality=…` sin ubicación y piensa de 1 a 3 s. Calentamiento de 30 s con 5 usuarios, que no cuenta.
- **Meta:** p95 ≤ 2 s y tasa de error < 1 %.

## Resultado

| Usuarios | Sostenido | Peticiones | Por segundo | p50 | p95 | p99 | Errores | ¿Cumple? |
|---|---|---|---|---|---|---|---|---|
| 50 | 2 min | 3.923 | 20 | 10 ms | 30 ms | — | 0 % | Sí |
| 100 | 2 min | 7.819 | 40 | 10 ms | 49 ms | — | 0 % | Sí |
| 200 | 2 min | 15.247 | 78 | 12 ms | 122 ms | — | 0 % | Sí |
| 500 | 10 min | 88.738 | 131 | 923 ms | **4.785 ms** | 6.266 ms | **0 %** | **No** (p95) |

Los p99 de 50 a 200 usuarios están en el JSON.

**EC-04 tampoco se cumple en local con 500 usuarios:** no hay errores, pero el p95 es de 4,8 s, más del doble de la meta. Hasta 200 usuarios sobra margen.

## Qué muestra

- **El sistema no falla, se encola.** Con 500 usuarios no hubo ningún error (en Render hubo 71 %): la API responde todo, pero tarde. El cuello de botella aparece entre 200 y 500 usuarios, con unas 80 a 130 consultas por segundo.
- **El límite de Render es más bajo que el del diseño.** El mismo código sostiene 200 usuarios con un p95 de 122 ms en este equipo; en Render, con unas 114 consultas por segundo, devolvía 5xx. La instancia gratuita pone el primer techo.
- **La comparación sin caché pesa.** Cada consulta va a la base aunque se repitan los mismos productos. Es el paso 2 del plan de `EC-04.md`.
- **Corrige un dato reportado.** El equipo había informado que la prueba de 500 usuarios «aprobó completa» en local, sin archivo de evidencia. Esta corrida, con archivo, no la aprueba por el p95.

## Límites de la medición

- La API corría en modo de desarrollo y compartía el equipo con k6 y la base; una imagen de producción en una máquina aparte puede dar mejores cifras.
- No se midió la base por separado.

Registrado con apoyo de IA (Claude Code); el equipo debe revisarlo.
