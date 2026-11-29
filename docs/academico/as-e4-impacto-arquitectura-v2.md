# AS-E4 · Análisis de impacto y arquitectura v2 — enlace y brechas

> **Entregable 4 de Arquitectura de Software II · Corte 2.** Efecto del módulo comercial sobre la arquitectura, componentes afectados, **estimación de esfuerzo antes de modificar**, arquitectura actualizada y ADR nuevos o reemplazados (Guía §8 Fase 4, §9 Corte 2). Base del escenario EC-05.
>
> **El contenido vive en Notion** (página `41339c4a-833b-8110-b2ca-e6b0dbe5ab2c`, preanálisis del 16-nov redactado por Sara Valentina Sánchez Estrada; secciones 5 y 6 propuestas el 16-nov). Este archivo **no copia ni reescribe** esas secciones. **No contiene cifras de esfuerzo**: se dejan a propósito sin llenar (decisión de JuanJo del 16-nov).
>
> Redactado con apoyo de IA (Claude Code); el equipo debe revisarlo y poder defenderlo.

## 1. Qué hay y qué falta

- **Hecho (Notion, secciones 1 a 3):** preanálisis con el código actual: lo que el núcleo ya tiene listo para `commerce` (regla de la CI, outbox, `promotions`, `source`, rol `comercio`) y los componentes que se verían afectados, con sus riesgos.
- **Propuesto, pendiente de revisión del equipo (Notion, secciones 5 y 6):** existe una **propuesta de arquitectura v2** y **ADR-023 a ADR-028 en estado «Propuesto»**. El equipo debe revisarlos, aceptarlos o descartarlos; ninguno está aceptado.
- **En blanco a propósito (Notion, sección 4):** la tabla de horas. El equipo la estima el **23-nov**, después de la presentación del docente y antes del primer commit del módulo, para que EC-05 mida la estimación frente al esfuerzo real. **La estimación sigue pendiente.**

**Actualización del 26 de noviembre de 2026 (B#210).** Los ADR-023 a ADR-028 ya están en `docs/adr/` como «Propuesto», redactados según el código construido y las decisiones del grill (`docs/decisiones/epic-8-modulo-comercial/grill.md`). Dos se apartan del borrador de este análisis: **ADR-023** (el precio oficial llega por el outbox diferido, no «en la misma transacción») y **ADR-028** (el contrato no usa `oneOf` ni `discriminator`); además, ADR-024 calcula las discrepancias al leer y ADR-027 identifica los productos por código de barras. Cada ADR lo dice y deja anotado lo que falta verificar. El equipo debe aceptarlos o descartarlos. Se actualizaron las fuentes `.mmd` de los diagramas 02, 03, 06, 08, 12 y 13; sus imágenes `.png`, junto con la del 04, se regeneraron el 28-nov-2026 con `@mermaid-js/mermaid-cli` (README de `docs/diagramas/`), PR #298.

## 2. Resumen de la propuesta v2 (el detalle está en Notion)

- `commerce` entra como módulo del monolito (ADR-001) con esquema propio (ADR-021); depende del núcleo solo por `index.ts` y el núcleo no lo importa (regla `nucleo-no-conoce-commerce`, medida en la CI).
- El núcleo se entera de lo comercial solo por eventos versionados (`OfficialPricePublished`, `PromotionPublished`, `PromotionWithdrawn`, `MerchantVerified`, `OfficialPriceWithdrawn`); ningún evento existente cambia de versión.
- Componentes modificados: `comparison` (tablas de lectura nuevas, receptores, tres casos de uso y contrato de respuesta), `reliability` (motivo `discrepancia_oficial` y dos exportaciones), `identity` (un receptor), posiblemente `establishments` (decisión del equipo), el bus de eventos (entrega en la transacción) y `docs/openapi.yaml`. `pricing`, `catalog` e `imports` no cambian.
- Ningún ADR existente se reemplaza; unos se mantienen y otros se ajustan (004, 005, 013, 015, 016, y 022 solo si la evidencia es un archivo).
- ADR propuestos: 023 (entrega del precio oficial en la misma transacción), 024 (regla oficial frente a reportado como función pura), 025 (verificación de comercios y rol por evento), 026 (promociones y vencimiento por fecha), 027 (carga CSV), 028 (contrato de comparación con fuente oficial).

## 3. Decisiones del equipo que quedan abiertas

Sin respuesta en las fuentes; se listan con sus opciones en la sección 6 de la página de Notion:

1. Qué precio entra al orden cuando hay discrepancia corroborada (ADR-024).
2. Cómo se prueba que alguien es dueño de un comercio (ADR-025).
3. Una cuenta, un rol (ADR-025); cuántas tiendas por cuenta; qué pasa con precios y promociones si se revoca un perfil.
4. Periodo de reconfirmación del precio oficial (ADR-005).
5. Bucket privado para evidencias (ADR-022 / ADR-012) y si una corrección aprobada cambia datos de la tienda por sí sola (`establishments`).
6. Promociones: precio especial sin oficial, promoción con precio desactualizado, contenido de `conditions` (ADR-026).
7. Límite de filas del CSV y paso de `202` a `200` (ADR-027).
8. Si los oficiales entran al historial de 30 días.

Cerrar las decisiones 1 y 2 antes de estimar evita que la estimación dependa de decisiones abiertas.

## 4. Estado verificable en el repositorio

| Elemento | Verificado | Fuente |
|---|---|---|
| Rutas `/commerce/*` | 4 rutas declaradas con `x-corte: 3`, sin código en `src/modules/commerce` (la carpeta no existe) | `docs/openapi.yaml` |
| Reserva en el núcleo | `promotions: []` aparte de `results` y `source` por resultado | `src/modules/comparison/application/compare-product.ts` |
| Diagramas desactualizados con la v2 | `13-evolucion` (dice «SIN CAMBIOS» en `reliability` e `identity`), `08-sec-oficial` (llamada directa), `02-c4-contenedores` (proxy Caddy), `03-c4-componentes` (`ScoreActualizado`): **fuentes `.mmd` actualizadas el 26-nov-2026 (también 06 y 12); `.png` regenerados el 28-nov-2026 (PR #298)** | `docs/diagramas/` |
| ADR relacionados | ADR-004, ADR-006, ADR-007, ADR-008, ADR-009, ADR-013, ADR-016 y ADR-019 constan Aceptados en Notion y en sus fichas del repositorio; ADR-023 y ADR-024 siguen Propuestos | Base ADRs de Notion y `docs/adr/` |

## 5. Honestidad de EC-05

Las rutas comerciales **ya están en el contrato** (corte 3), pero no hay código del módulo. Si el equipo estima el 23-nov y empieza a modificar después, la estimación es anterior a la modificación. `PENDIENTE (equipo)`: dejar constancia de la fecha de la estimación y de que no se ha iniciado código del módulo, para que no se lea como estimación hecha a posteriori.

## 6. Pendientes y riesgos

- Estimación de esfuerzo: `PENDIENTE (equipo)`, método y cifras del 23-nov. Este archivo no propone ninguna.
- Revisar ADR-023 y ADR-024, que siguen Propuestos en Notion. ADR-004, ADR-006, ADR-007, ADR-008, ADR-009, ADR-013, ADR-016 y ADR-019 ya están Aceptados; no requieren una nueva aceptación.
- ~~Regenerar los diagramas 02, 03, 08 y 13~~: hecho el 28-nov-2026 (PR #298). Sigue pendiente actualizar `docs/ARCHITECTURE.md` (reglas 8 a 11): al 28-nov solo tiene la regla 8, la de `notifications`.
- Los RF comerciales RF-015 a RF-018 están «Por definir» en Notion; el requerimiento del docente (23-nov) puede cambiar esta propuesta.
- Riesgos de la evolución (R1 a R12) y lo no determinable con la información disponible: secciones 6.4 y 6.5 de la página de Notion.

## 7. Fuentes de referencia

- Notion: AS-E4 `41339c4a-833b-8110-b2ca-e6b0dbe5ab2c`; RF y escenarios EC-05 y EC-06.
- Repo: `docs/openapi.yaml`, `docs/diagramas/`, `docs/adr/`, `docs/academico/as-e5-sistema-integrado.md`, `docs/academico/as-e6-evaluacion-final.md`, `docs/academico/guia/Guia_Proyecto_Nuclear_VI_II-2026.md`.


## Nota de cierre posterior — 28-nov-2026

Este entregable conserva la fotografía histórica del análisis y de las propuestas del 16–26 de noviembre; sus frases «pendiente de revisión» no representan el estado vigente. Tras la reunión con el docente confirmada por el equipo (sin fecha exacta informada y sin cambios a lo planeado) y la revisión de `main`, ADR-025, ADR-026, ADR-027 y ADR-028 quedaron aceptados en Notion el 28-nov-2026. ADR-023 y ADR-024 permanecen propuestos: falta la prueba de 50 cambios de RNF-002 para ADR-023; ADR-024 aún no produce el motivo `discrepancia_oficial` y carece de prueba de contrato para `discrepancy`. Las fechas originales de las fichas se conservan. Esta nota no completa la estimación de esfuerzo ni afirma que las brechas de calidad estén resueltas.


## Seguimiento de H2-05 y EC-05 — 28-nov-2026

H2-05 tenía fecha límite 23-nov-2026. La evidencia del repositorio no permite confirmar que el docente haya realizado la presentación del módulo comercial: el grill de EPIC-B08 del 21-nov-2026 mantiene las decisiones como propuestas del equipo «por validar el 23-nov-2026», y no se encontró acta, minuta o registro de la presentación. Por tanto, no se infiere que H2-05 se haya realizado por el hecho de que el módulo comercial se implementó después.

El primer commit de `commerce` es anterior al 23-nov-2026; por ello no existe una estimación previa registrada conforme a EC-05. La tabla de esfuerzo no se rellena retroactivamente ni se inventan horas. El equipo debe confirmar si la presentación ocurrió y, si ocurrió, aportar fecha y evidencia. Hasta entonces H2-05 permanece «Sin iniciar» en el calendario y la estimación previa de EC-05 queda como brecha documental. La reunión con el docente que el equipo confirmó el 28-nov no modificó lo planeado, pero no se toma como evidencia sustitutiva de H2-05.
