# ADR-024: Precio oficial frente al reportado: regla pura, mediana corroborada y aplicada al leer

- **Estado:** Aceptado
- **Fecha:** 2026-11-26 (grill del 21-nov-2026 y precisiones al construir B4 y B9 el 22-nov; ajustado al código)
- **Fecha de aceptación:** 2026-11-29
- **Responsables:** equipo de backend; la aceptación la decide el equipo. No hay constancia en el repositorio de la validación con el docente del 23-nov.
- **Escenarios relacionados:** EC-02, EC-03, EC-05, EC-06
- **Requisitos relacionados:** RF-018 (RN1 a RN5), RF-015 (RN5). Completa ADR-008.

## Contexto

ADR-008 decide la regla de fondo: el precio oficial es la referencia; hay discrepancia con una diferencia mayor al 5 % sostenida por reportes independientes, recientes y de confiabilidad suficiente. No decide dónde vive la regla, quién la aplica, con qué datos ni qué precio entra al orden cuando hay discrepancia. `comparison` solo guarda un reporte por tienda en `price_current`, pero la regla necesita varios reportes por cuenta con su confiabilidad, que están en `reliability`.

## Alternativas consideradas

| Alternativa | Ventajas | Desventajas |
|---|---|---|
| A. Calcular al escribir y guardarlo en `comparison` | Lectura rápida | La confiabilidad y la actualidad cambian con el tiempo: lo guardado se pondría viejo |
| B. Que `reliability` conozca el oficial y marque las discrepancias | Un solo dueño de la confiabilidad | Recibiría datos comerciales y dependería conceptualmente de `commerce` |
| C. Que `commerce` calcule y publique la integración | Cerca de quien avisa | El orden y lo mostrado dependerían del módulo con interés comercial: difícil de defender ante EC-06 |
| D. Función pura en `domain`, aplicada por `comparison` al leer con datos de `reliability` por su interfaz pública | Una sola regla probada con TDD, sin estado guardado, neutral | Una consulta más por cada tienda con oficial (EC-04) |

## Decisión

Se adopta la D. Decisiones del grill (D1) y sus precisiones al construir:

1. **Qué precio entra al orden con discrepancia:** el que corrobora la comunidad, no el oficial. El oficial se muestra al lado, con aviso, fuente y fecha. Vale igual si el reporte es más caro o más barato.
2. **Qué valor:** la **mediana** de los reportes que corroboran; con un número par, el menor de los dos centrales. Un reporte extremo no la mueve.
3. **Qué es «reciente»:** dentro de la vigencia de la categoría (ADR-005) **y posterior a la última actualización del oficial**.
4. **Cuándo hay discrepancia:** solo con **2 o más** reportes del mismo lado (todos más caros o todos más baratos, a más de 5 %) y que sean **más** que los reportes recientes que coinciden con el oficial. Un reporte más caro y otro más barato no corroboran lo mismo.
5. **«Última actualización» del oficial:** cuando el comercio **cambia el precio**; reconfirmar no reinicia la cuenta.
6. **Dónde vive:** `src/domain/official-vs-reported.ts` (`officialVsReported`, parámetros en `DISCREPANCY_PARAMS = { threshold: 0.05, minReports: 2 }`). Un reporte cuenta como confiable si su nivel no es `baja`.
7. **Quién la aplica:** `comparison`, al leer (`resolveOfficial`), con los reportes de la tienda que le entrega `reliability` por su interfaz pública (un reporte por persona, con su nivel, sin claves). La misma regla alimenta la comparación, los precios por tienda y, por una puerta de entrada pública de `comparison` (`OfficialDiscrepancies`), los avisos al comercio (B9). `commerce` importa del núcleo, nunca al revés.

**Diferencias con el borrador de AS-E4**, por si alguien lo compara: no existe `ReportedEvidence` ni una vigilancia que escuche `PriceAssessed`; las discrepancias se calculan al leer (también en los avisos, que llegan con hasta una hora de retraso, ADR-044). El motivo `discrepancia_oficial` estaba en el contrato de la cola de moderación sin que ningún código lo produjera; se retiró el 28-nov-2026 (ver «Enmienda del 28-nov-2026»).

## Consecuencias

- Positivas: una sola regla, probada, para mostrar y para avisar; `reliability` no aprende nada comercial; sin datos guardados que se pongan viejos.
- Negativas / riesgos: una consulta más a `reliability` por cada oficial al construir la comparación; el aviso de discrepancia no es inmediato.
- Trade-offs aceptados: más lectura a cambio de una regla sin estado y neutral.

## Enmienda del 28-nov-2026: el reporte aislado no va a la cola de moderación

RF-018 RN4 decía que un reporte aislado, o de reputación baja, que contradice al oficial «se envía a revisión», y el contrato declaraba el motivo `discrepancia_oficial` para eso. Ningún código lo producía. Construirlo tal cual rompía esta misma regla: `reliability` solo entrega a `officialVsReported` los reportes confiables, así que un primer reporte enviado a revisión dejaría de contar y el segundo nunca encontraría con quién corroborar (punto 4).

**Decisión del equipo:**

1. Se retira `discrepancia_oficial` de los motivos de `GET /v1/moderation/queue` en `docs/openapi.yaml`.
2. RF-018 RN4 queda así: «Un reporte aislado, o de reputación baja, no puede desplazar un precio oficial: el oficial se sigue mostrando y el reporte sigue contando para una corroboración posterior. Si el reporte es atípico frente a la mediana o la referencia, lo detecta la regla de anomalías (ADR-006, ADR-030) como cualquier otro reporte».
3. La protección del comercio la dan esta regla, que exige 2 o más reportes del mismo lado (punto 4), y la detección de anomalías, que ya manda a la cola (motivo `desviacion`) los precios atípicos.

**Alternativa descartada:** un aviso en la cola que no deje el reporte «en revisión» y se cierre solo al corroborarse o al cambiar el oficial. Cumplía la redacción original de RN4, pero exigía una tabla, un evento y decisiones de moderación nuevas (tres PR) para un caso que la regla y la detección de anomalías ya cubren.

## Verificación

- `src/domain/official-vs-reported.spec.ts`: mediana (par, impar, extremo), recientes y posteriores, umbral de 5 %, mismo lado.
- `src/modules/comparison/application/compare-product.spec.ts`: la comparación con oficial y con discrepancia, y «los resultados son idénticos con y sin promociones» (ADR-009, EC-06).
- El objeto `discrepancy` (`PriceDiscrepancy` en `docs/openapi.yaml`) sí se valida contra el contrato: `test/integration/comparison-official-http.spec.ts` publica un oficial, registra dos reportes que lo contradicen y pasa la respuesta con `discrepancy` por `contractErrors` (corrección del 28-nov-2026: este ADR decía que ninguna prueba lo ejercitaba).

## Referencias

- Notion: AS-E4 (sección 6.2, borrador de ADR-024).
- Código: `src/modules/comparison/application/official-resolution.ts`, `official-discrepancies.ts`.
- Documentos: `docs/decisiones/epic-8-modulo-comercial/grill.md` (D1). ADR-005, ADR-008, ADR-009.
- Issues / PRs: B#204 (comparación con oficial), B#209 (avisos), B#210 (este registro).

## Aceptación y evidencia — 29-nov-2026

Aceptado el 29-nov-2026 por decisión del equipo (a petición de Juan), con esta evidencia:

- **Construido:** la regla vive en `src/domain/official-vs-reported.ts` y `comparison` la aplica al leer.
- **Verificado:** el objeto `discrepancy` se valida contra el contrato en modo estricto (`test/integration/comparison-official-http.spec.ts`).
- **Enmienda del 28-nov-2026** (PR B#301 y F#244): se retiró `discrepancia_oficial` de los motivos de la cola y se ajustó RF-018 RN4.
- Sin límites añadidos a los ya descritos en las consecuencias.
