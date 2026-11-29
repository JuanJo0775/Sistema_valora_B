# Anexo 1 — Ampliación del Corte 3: qué se aplicó y cómo está aplicado

**Proyecto Nuclear VI — Valora · Ingeniería de Software, periodo VI (II-2026)**
**Estado verificado al 29-nov-2026** contra los repositorios `Sistema_valora_B` (rama `dev`, commit `6646d03`), `Sistema_valora_F` (rama `dev`, commit `d6b8436`) y las páginas de Notion del proyecto. La sección de B2 se verificó después, el mismo día, contra `Sistema_valora_B` `dev` en `eb8d4fe`.

> Redactado con apoyo de IA (Claude Code), de acuerdo con la declaración de uso de IA de la guía (§12). El equipo debe revisarlo, explicarlo y defenderlo. Donde un dato no se pudo comprobar en el repositorio o en Notion se marca **PENDIENTE (equipo)**; no se inventa ninguna cifra, fecha ni resultado.

## 1. Qué pide el Anexo 1 (resumen)

El Anexo 1 de la guía introduce un segundo cambio de alcance, más pequeño que el módulo comercial, para el Corte 3. Cada equipo elige **una opción del bloque A** (funcionalidades del producto: A1 Canasta comparada, A2 Historial y tendencia, A3 Validación comunitaria, A4 Registro sin conexión) y **una del bloque B** (cloud native, DevOps y arquitectura empresarial: B1 Observabilidad con SLO, B2 Entrega continua con controles, B3 Integración con comercios y fuentes externas).

Reglas que importan para documentar (Anexo, §3 y §7):

- El **mínimo exigible** de cada opción pesa más que cualquier extensión. Si no se alcanza, se documenta lo logrado, la causa y la decisión que se tomaría de nuevo (§3.4).
- Antes del primer commit de implementación debe existir en el repositorio el análisis de impacto, la estimación de esfuerzo, los ADR y los escenarios refinados (§3.2).
- No hay entregables nuevos: los productos se integran en AS-E5, AS-E6, MC-E5, MC-E6, el documento resumen (DR-1) y la sustentación.

## 2. Resumen de lo aplicado

El equipo trabajó **A1, A4, B2 y B3**. **Decisión del equipo (29-nov-2026):** declara **A1, A4 y B2** como sus opciones del Anexo (dos del bloque A y una del bloque B); **B3 se intentó, pero no se logró por bloqueos externos** (sección 6) y se presenta como trabajo adicional. El Anexo pide una por bloque, así que una de las dos del bloque A excede lo exigido. La tabla resume cuánto del mínimo exigible tiene evidencia.

| Opción | Mínimo exigible | Lo que hay | Brechas principales |
| --- | --- | --- | --- |
| **A1 Canasta comparada** | Cumple los 5 puntos | Canasta, total por tienda, reparto en 1, 2 o 3 tiendas, listas guardadas, pruebas por propiedades | Anexo-EC-07 (200 usuarios, p95 ≤ 3 s) no está medido; el análisis previo a la implementación no se puede demostrar con fechas |
| **A4 Registro sin conexión** | Cumple | PWA instalable, cola en IndexedDB con `Idempotency-Key`, aviso de pendientes, prueba E2E de 50 reportes | Se construyó en el Corte 2 como parte del núcleo, no como ampliación; sincronización en segundo plano en iPhone sin probar; la consulta sin conexión está fuera de alcance (ADR-010) |
| **B2 Entrega continua con controles** | Cumple el mínimo (29-nov) | CI con quality gate y escaneo de la imagen (Trivy), staging con despliegue automático y prueba de humo, aprobación manual a producción, reversa documentada, ADR-046, EC-12: bloqueo 2 de 2 | Una sola medición de cada tiempo; la reversa, solo en staging |
| **B3 Integración con comercios y fuentes** | No alcanza el mínimo | Carga de precios oficiales por archivo (ADR-027), referencia SIPSA aparte (RF-014), integración con VTEX evaluada y cerrada (ADR-041) | No hay API gateway ni credenciales por comercio ni límite de peticiones propio de integración; no hay cliente de punto de venta de prueba; no hay ingesta programada de SIPSA con capa anticorrupción ni Circuit Breaker; no hay vista ArchiMate |

Lectura honesta: **A1 y A4 son las opciones con evidencia sólida.** B2 cumple el mínimo desde el 29-nov, con EC-12 medido, y B3 no llega al mínimo. Conforme al Anexo (§3.4 y §9, «mínimo antes que extensión»), lo correcto es documentar esa situación tal cual, con su causa y la decisión que se tomaría de nuevo (sección 7), y no presentar B3 como cumplida.

## 3. A1 — Canasta comparada

**Qué hace el sistema.** La persona arma su lista, y Valora le indica en qué tienda o combinación de tiendas le sale más barata la compra y qué productos no tienen precio vigente. Es informativa: no genera pedidos ni se envía a ningún comercio (alcance de la guía, §4.3; ADR-034 mantiene la frase «Valora no hace pedidos ni domicilios»).

### 3.1 Mínimo exigible frente a evidencia

| Mínimo del Anexo | Evidencia | Estado |
| --- | --- | --- |
| Crear una canasta de hasta 20 productos, con o sin cuenta | La canasta vive en el dispositivo (`localStorage`, clave `valora:canasta`), sin cuenta (`features/basket/BasketProvider.tsx`). «Hasta 20» es una capacidad, no un límite que haya que imponer: el código no pone tope a los productos de la canasta (solo a las listas guardadas, `MAX_PLANS` = 20), así que admite 20 y más; el diseño ya cuenta una canasta de 20 productos como 20 consultas (ADR-035). El equipo informa que se probó con 20 productos y funciona; en el repositorio no hay una prueba automatizada con 20 productos en la canasta (las pruebas de 20 son de listas guardadas: `savedPlan.spec.ts` y `canasta-pantallas.e2e.ts`); PENDIENTE (equipo): enlazar la evidencia de esa prueba manual (captura o archivo). | Cumple |
| Total por establecimiento con precios normalizados por unidad de medida | `features/basket/totals.ts` y `useStoreTotals.ts` suman el precio de cada presentación por su cantidad; el reparto (`features/plan/split.ts`) usa solo precios vigentes y la presentación exacta, sin mezclar presentaciones | Cumple (normaliza comparando la misma presentación) |
| Señalar los productos sin precio vigente sin sumarlos como cero | Los productos sin precio vigente cerca se listan aparte y no entran al total (ADR-034, `split.ts`, `planText.ts`); la consulta usa `onlyCurrent=true` | Cumple |
| Ordenar con criterios declarados al usuario | Orden declarado y visible: productos que faltan, total, distancia extra e identificadores; nada comercial entra al orden (EC-06, ADR-009, ADR-034). Una prueba verifica que cambiar el orden de entrada no cambia el resultado | Cumple |
| Reglas de cálculo con TDD | `split.spec.ts` (14 casos), `recommend.spec.ts` (19, con propiedades frente a búsqueda exhaustiva), `totals.spec.ts` (4), `savedPlan.spec.ts` (45); el primer commit de `features/plan` es una prueba o su código en el mismo ciclo (`fbfe3ec`, 17-nov) | Cumple |

**Extensión opcional del Anexo (combinación de dos tiendas que minimiza el costo):** aplicada y ampliada. `bestSplits` es exacto hasta 40 tiendas y recomienda la opción más barata en 1, 2 o 3 tiendas, la mejor en una sola tienda, la más cercana y la más barata de todo el municipio (ADR-034).

### 3.2 Cómo está aplicada (decisiones de diseño)

| Pregunta de diseño del Anexo | Cómo se resolvió | Dónde está |
| --- | --- | --- |
| ¿Cómo se compara una canasta si una tienda no tiene precio vigente de un producto? | Se lista aparte como «sin precio vigente» y no suma cero; una combinación que no cubre toda la lista se rotula «La que más cubre» y nunca «la más barata» | ADR-034, `recommend.ts` |
| ¿El total se calcula en cada consulta o se precalcula? ¿Qué implica frente a EC-02 y EC-07? | Se calcula en el cliente en cada consulta, sobre una consulta por producto por municipio con URL idéntica para todas las personas, que aprovecha la caché pública de 60 s (ADR-031). Un precio oficial publicado llega a la lectura en segundos (ADR-023), así que el total refleja el precio vigente al calcular | ADR-034, ADR-035, ADR-031 |
| ¿Cómo se aplican las promociones «pague X lleve Y» a las cantidades? | **No se aplican al total.** Las promociones van aparte del orden y del cálculo (ADR-009, ADR-026); la canasta usa precios vigentes, no promociones | ADR-026 |

Decisiones relacionadas: ADR-035 (consulta por municipio y cercanía calculada en el dispositivo; la ubicación no sale del teléfono, EC-08). Páginas de diseño: «Plan de compra en una, dos o tres tiendas» y «Canasta integrada: dónde comprar y listas guardadas», hoy organizadas bajo la página del Anexo en Notion.

### 3.3 Pantallas y pruebas

- **Frontend:** `features/basket/` (canasta, «Dónde comprar», listas guardadas con nombre) y `features/plan/` (reparto, recomendaciones, traslado estimado, plan guardado en `localStorage`, clave `valora:planes`, compartir, descargar e imprimir).
- **Pruebas de extremo a extremo:** `canasta-pantallas`, `plan-pantallas`, `plan-guardado`, `listas-guardadas`, `presencia-listas`, `sin-conexion` (carpeta `e2e/`).
- **Backend:** sin cambios de contrato OpenAPI (decisión de ADR-034, alternativa A).

### 3.4 Escenario de referencia del Anexo (Anexo-EC-07): no medido

Medida del Anexo: p95 ≤ 3 s con 200 usuarios concurrentes consultando canastas de 20 productos, y productos sin precio vigente señalados en el 100 % de los casos. **No hay una prueba de carga de canastas.** Lo que existe: carga de la comparación por producto (EC-04, `docs/evidencia/EC-04-local.md`: con 200 usuarios, p95 de 122 ms y 0 % de errores en local) y la señalización de productos sin precio, cubierta por pruebas unitarias. Una canasta de 20 productos genera hasta 20 consultas de comparación (una por producto), de modo que la medida del Anexo se puede estimar a partir de EC-04, pero **no se debe declarar medida**. PENDIENTE (equipo): correr un k6 de canasta o documentar la equivalencia.

## 4. A4 — Registro de precios sin conexión

**Qué hace el sistema.** El reportante registra precios sin señal; quedan en el dispositivo y se sincronizan solos al volver la conexión, sin pérdidas ni duplicados.

### 4.1 Mínimo exigible frente a evidencia

| Mínimo del Anexo | Evidencia | Estado |
| --- | --- | --- |
| PWA instalable para el flujo de registro | React + Vite con `vite-plugin-pwa` (ADR-017); `src/pwa/install.ts`, `manifest.ts` y `InstallPrompt.tsx`, con pruebas; guía de instalación en `docs/INSTALAR_Y_COMPARTIR.md` | Cumple |
| Cola local de registros pendientes y sincronización automática | Cola en IndexedDB mediante `idb` (`src/pwa/reportQueue.ts`, 12 casos de prueba; ADR-010, PR F#42); envía sola al volver la red | Cumple |
| Identificador único por registro (sincronización idempotente) | `Idempotency-Key` por reporte; un reintento con la misma clave devuelve la misma respuesta (200) sin duplicar (la prueba de humo completa lo verifica: 22 de 22 pasos, 29-nov) | Cumple |
| Indicador visible del estado de cada registro | `PendingReports.tsx` muestra tienda, precio y estado de cada reporte guardado; `PendingBanner.tsx` avisa cuántos esperan | Cumple |

**Extensión opcional (consulta sin conexión de las últimas comparaciones):** **no aplicada como tal.** ADR-010 deja la consulta fuera del modo sin conexión; lo que sí funciona sin red es leer una lista o un plan que la persona guardó (ADR-034), con la fecha de cada precio a la vista.

### 4.2 Preguntas de diseño del Anexo

| Pregunta | Respuesta del sistema |
| --- | --- |
| ¿Qué fecha de vigencia tiene un precio registrado sin conexión? | La **hora real de observación**, separada de la de sincronización; un reporte tardío nunca reemplaza a uno más reciente del mismo producto y tienda (ADR-010, RNF-002) |
| ¿Qué pasa si el mismo precio se reporta en línea y desde la cola de otro dispositivo? | Se acepta un reporte por cuenta, producto y tienda por hora; el segundo recibe 409 (RF-012, verificado en la prueba de humo) |
| ¿Cuánto tiempo se conserva un registro no sincronizado antes de descartarlo? | **Regla vigente, verificada en el código del frontend:** no hay plazo ni purga automática. La cola (`src/pwa/reportQueue.ts`) solo agrega, lista, envía y descarta (`discard`) cuando la persona lo pide; un registro `pendiente` se reintenta con la misma `Idempotency-Key` hasta que se envía, y uno `requiere_atencion` (400, 409, 422, 429 o correo sin verificar) no se reenvía y espera a que la persona lo descarte. `docs/OFFLINE_FIRST.md` (repositorio del frontend) tampoco fija un plazo. **PENDIENTE (equipo):** decidir si se quiere un plazo máximo; hoy no existe |

### 4.3 Evidencia del escenario

El escenario del Anexo es EC-10 (5 precios sin señal, 10 minutos, 100 % sincronizado sin pérdidas ni duplicados). El proyecto lo midió con una variante más exigente, registrada como **EC-07 de Valora**: 50 reportes guardados sin señal, **50 de 50 recibidos, 0 duplicados, p95 de confirmación 0,8 s** (corrida de CI 44059706146, 17-nov-2026; `docs/evidencia/EC-07.md` y `ec-07-2026-11-17.json` en `Sistema_valora_F`). Otras cinco corridas locales dieron p95 entre 0,8 y 1,8 s (`docs/calidad/sincronizacion-ec07.md`). **Límite conocido:** la sincronización en segundo plano en iPhone no se probó (ADR-010, AS-E6).

### 4.4 Una precisión importante

A4 ya estaba construida en el Corte 2 como parte del núcleo (RF-007, ADR-010 y ADR-017, con commits desde el 16-nov en `src/pwa/`). Por eso **no es una ampliación nueva sobre el núcleo** y no genera un contraste de esfuerzo estimado frente a real. Su valor para el Anexo es la evidencia de fiabilidad (EC-07/EC-10). Si el equipo la declara como la opción del bloque A, debe decir esto en la sustentación.

## 5. B2 — Entrega continua con controles de calidad

**Estado: cumple el mínimo desde el 29-nov-2026** (PR #313 y #316; evidencia en `docs/evidencia/EC-12.md`; decisión en ADR-046, **Aceptado** el 29-nov).

| Mínimo del Anexo | Evidencia | Estado |
| --- | --- | --- |
| Pipeline como código con construcción, pruebas, quality gate de análisis estático y **escaneo de vulnerabilidades de la imagen** | `.github/workflows/ci.yml`: calidad, pruebas con cobertura, SonarQube (`qualitygate.wait=true`) y el job `Imagen`, que construye el Dockerfile y lo analiza con Trivy (falla con hallazgos CRITICAL o HIGH con corrección publicada) | Cumple |
| Despliegue automático a **staging** y prueba de humo | `staging.yml` en cada push a `dev`: migra `valora_staging` (rama `staging` de Neon), dispara el Deploy Hook de `valora-api-staging` en Render, espera a que `/v1/health` sirva el commit y corre la prueba de humo de solo lectura. Corrida de referencia 46290719098 (63 s desde el merge, humo 4 de 4) | Cumple |
| Promoción manual a producción y procedimiento de reversa | Entorno `produccion` con revisor obligatorio desde el 29-nov (antes solo restringía la rama a `main`, así que los despliegues anteriores no pasaron por esa regla); sección «Reversa» (Render Rollback, Vercel Instant Rollback, historial de 6 h de Neon). Reversa de la API medida en staging: 24 s | Cumple |
| Secretos fuera del repositorio | Secretos en GitHub, Render y Vercel; `.env*` fuera del control de versiones | Cumple |
| Infraestructura como código (apoyo) | `infra/` con Terraform para Neon (`infra.yml`); `Dockerfile`, `render.yaml`, `vercel.json` | Cumple |

**Evidencia de funcionamiento (§9 del Anexo, EC-12).** Se provocaron dos cambios defectuosos: el PR #314 (prueba rota) y el PR #315 (CVE-2021-44906 crítica en la imagen, job `Imagen` en rojo). **Ambos quedaron bloqueados para mezclar (2 de 2).** Un cambio válido llegó a staging sin pasos manuales en **63 segundos** (meta: 15 minutos o menos).

**Alcance de las medidas:** una sola de cada una; el cambio medido era de documentación, con la caché de construcción caliente, y la reversa de producción y de Vercel no se midió.

**Límites:** no se bloquean hallazgos sin corrección publicada ni de severidad media o baja; staging comparte horas, ancho de banda y cómputo con producción (ADR-031) y no pasa por Vercel; crear el servicio de Render, los secretos del entorno `staging` y marcar `Imagen` como check requerido son pasos manuales de una sola vez (`docs/despliegue-staging-pendientes.md`).

Instalabilidad del proyecto (RNF-009): «cumple en parte»; la meta es 3 despliegues desde cero en 30 minutos o menos sin pasos manuales, y no se midió desde cero.

## 6. B3 — Integración con comercios y fuentes externas

| Mínimo del Anexo | Evidencia | Estado |
| --- | --- | --- |
| API de integración para comercios detrás de un **API gateway**, con credenciales por comercio, límite de peticiones, versionado y documentación | La API del comercio existe (`/v1/commerce/*`, módulo `commerce`, contrato OpenAPI 0.13.0), pero con sesión de cuenta y rol, **sin gateway, sin credenciales por comercio y sin un límite de peticiones propio de integración**. Hay límite de frecuencia general en la API | No alcanza |
| Cliente de prueba que simule un punto de venta publicando precios por lote | No existe. Lo más cercano es la carga masiva por archivo CSV desde el portal (`POST /v1/commerce/prices/bulk`, ADR-027), con informe por fila | No alcanza |
| Ingesta **programada** de una fuente pública (SIPSA) con **capa anticorrupción** y **Circuit Breaker** | SIPSA entra como referencia mayorista en un bloque aparte (`wholesaleReference`, nunca entra al orden; RF-014, ADR-011) mediante la **semilla manual** (`seed/`), no por ingesta programada. No hay Circuit Breaker | No alcanza |
| Vista de arquitectura empresarial (ArchiMate o mapa de capacidades) | No existe | No alcanza |

**Extensión opcional (webhooks cuando se reporta un precio distinto del oficial):** **no aplicada**, pero hay un sustituto: avisos de discrepancia al comercio por campana y Web Push (RF-020, ADR-043, ADR-044, ADR-045; EPIC-B09).

**Lo que sí se hizo en la dirección de B3:** la carga masiva de precios oficiales (ADR-027), la referencia SIPSA separada del orden, el puerto de fuentes externas con el estudio y cierre de la integración con VTEX (ADR-041: no se automatiza la extracción de precios de terceros sin autorización escrita, por la Ley 155 de 1959, la Ley 1340 de 2009 y los términos de uso de la fuente) y el precio en línea como fuente aparte (ADR-042). Ese cierre es una **decisión documentada y razonada**, que el Anexo valora (§3.4), pero no sustituye el mínimo exigible.

**Trazabilidad de los intentos (por qué B3 no alcanzó el mínimo).**

| Intento | Qué pasó | Evidencia |
| --- | --- | --- |
| Precios en línea de Olímpica por VTEX (piloto del 23 y 24-nov, PR #241, #243, #248, #249) | Se retiró el 25-nov: sus términos prohíben acceder o monitorear el contenido con programas (cláusula 2.4.1) y solo cambian con contrato firmado (2.2); no hay API pública ni licencia | ADR-041, `docs/decisiones/olimpica-vtex/` |
| Ara | No se consulta: su `robots.txt` impide la lectura de precios | Página de diseño del plan de compra, anexo de la semilla |
| Fuente pública oficial (SIPSA) | Solo como referencia mayorista por carga manual verificada; no se pudo integrar una API programable de ingesta diaria | ADR-011, RF-014 |
| Cualquier fuente automatizada de un tercero | Sin autorización escrita no se escribe código | ADR-041, punto 3 |
| Precio en línea como fuente aparte | Modelo y endpoint listos pero apagados (`ONLINE_OFFERS_ENABLED` falso) hasta tener una fuente autorizada | ADR-042 |

El equipo **intentó** B3 y **no la logró por bloqueos externos**: sin una fuente autorizada no se pueden construir la ingesta programada con capa anticorrupción y Circuit Breaker ni el escenario de la fuente caída. El gateway, las credenciales por comercio y el cliente de punto de venta no dependen de una fuente externa: no se hicieron por plazo.

Escenario Anexo-EC-13 (500 precios por la API de integración con la fuente externa caída): **no medido**.

## 7. Decisión que se tomaría de nuevo y causa (Anexo §3.4)

Para las opciones que no alcanzan el mínimo (B3), el Anexo pide documentar lo logrado, la causa y la decisión que se tomaría de nuevo. Con lo que muestran el repositorio y Notion:

- **Causa probable (sin evidencia de la causa exacta; confirmar con el equipo):** el trabajo del Corte 3 se concentró en el módulo comercial (primer commit el 21-nov; 150 commits al 27-nov, AS-E5) y en las decisiones de moderación, avisos y verificación de comercios, y el plazo se agotó antes de abordar gateway y credenciales por comercio (el entorno de staging se completó el 29-nov, dentro de B2).
- **Decisión que se tomaría de nuevo (candidata, la elige el equipo):** elegir en una sola reunión, con el docente, **una** opción por bloque con su mínimo escrito como lista de verificación, y registrar el análisis de impacto y la estimación **antes** del primer commit (hallazgo ya reconocido para EC-05 en AS-E5 y AS-E6).

## 8. Cumplimiento del procedimiento del Anexo (§3.2 y §7)

| Exigencia | Estado |
| --- | --- |
| Análisis de impacto y estimación de esfuerzo de la ampliación, **antes del primer commit de implementación** | **Excepción declarada en A1:** no hubo estimación previa ni registro de horas (primer commit de `features/plan` el 17-nov a las 21:52; ADR-034 en el repositorio el 22-nov). La tabla 8.3 de abajo es **retrospectiva** y no permite contrastar estimado con real. B2 sí registró impacto y estimación antes de implementar lo que faltaba (`b2-impacto-y-escenario.md`) |
| ADR de la ampliación (plantilla 8.1) | A1: ADR-034 y ADR-035 (Aceptados); A4: ADR-010 y ADR-017 (Aceptados); B2: ADR-012, ADR-031 y ADR-046 (Aceptados); B3: ADR-027, ADR-041 y ADR-042 (Aceptados) |
| Escenarios del Anexo (plantilla 8.2) | **Decisión del equipo (29-nov):** los del Anexo se nombran con prefijo, **Anexo-EC-07 a Anexo-EC-13**; EC-07 a EC-09 sin prefijo siguen siendo los escenarios propios del proyecto. La correspondencia está abajo |
| Integración en los entregables 5 y 6 y en el documento resumen | Este documento alimenta AS-E5, AS-E6, MC-E5, MC-E6 y DR-1 (subsección de la ampliación) |

### Correspondencia de escenarios

| Escenario del Anexo | Opción | Equivalente en Valora | Estado |
| --- | --- | --- | --- |
| Anexo-EC-07 (canasta, 200 usuarios, p95 ≤ 3 s) | A1 | No hay equivalente registrado | Sin medir |
| Anexo-EC-10 (5 precios sin señal) | A4 | EC-07 de Valora (50 reportes, más exigente) | Cumple (50 de 50, 0 duplicados, p95 0,8 s) |
| Anexo-EC-12 (el pipeline bloquea un cambio roto) | B2 | Bloqueo 2 de 2 (PR #314 y #315) y staging en 63 s | Cumple |
| Anexo-EC-13 (500 precios por la API con SIPSA caída) | B3 | Ninguno | Sin medir |

### Esfuerzo de A1 (plantilla 8.3, retrospectiva)

No hubo estimación antes de construir ni se registraron horas. Lo que sigue se reconstruyó el 29-nov-2026 del historial de `Sistema_valora_F` (`main`, commits sin fusión desde el 17-nov). La columna «horas entre commits» suma el tiempo entre commits separados por 60 minutos o menos: es una **cota inferior aproximada**, no horas trabajadas (no cuenta el diseño, la lectura ni el trabajo antes del primer commit de cada sesión).

| Componente | Tipo de cambio | Esfuerzo estimado (h) | Esfuerzo real (h) | Commits, días y sesiones | Horas entre commits (aprox.) |
| --- | --- | --- | --- | --- | --- |
| Reglas de reparto y recomendación (`features/plan`) | nuevo | No hubo | No registrado | 7, 3 y 3 | 1,4 |
| Pantallas y plan guardado (`features/plan`, incluye las reglas) | nuevo | No hubo | No registrado | 22, 7 y 8 | 4,5 |
| Canasta (`features/basket`) | modificado | No hubo | No registrado | 22, 6 y 13 | 2,8 |
| Pruebas de extremo a extremo (canasta, plan y listas) | nuevo | No hubo | No registrado | 15, 5 y 8 | 2,1 |
| Backend | sin cambio (ADR-034) | No hubo | No registrado | — | — |
| **Total de A1 (sin repetir commits)** | | **No hubo** | **No registrado** | **45, 8 y 15** (17 al 27-nov) | **6,9** |

Las filas se solapan (un commit puede tocar varios componentes), así que no suman el total.

## 9. Decisiones tomadas y pendientes

**Decidido el 29-nov-2026:** opciones declaradas A1, A4 y B2; B3 intentada y no lograda por bloqueos externos; escenarios del Anexo con prefijo «Anexo-»; excepción de estimación en A1 con tabla retrospectiva; MC-E6 aprobado; ADR-046 aceptado.

**PENDIENTE (equipo):**

1. Enlazar la evidencia de la prueba manual de una canasta de 20 productos (A1): no hay prueba automatizada con 20 productos en la canasta.
2. Enlazar la evidencia o captura del límite de Vercel que impidió la prueba de carga de A1.
3. Decidir si A4 necesita un plazo máximo de conservación de un registro no sincronizado; hoy no existe (sección 4).
4. Opcional: correr un k6 de canasta en local (Anexo-EC-07) o declararlo sin medir.

## 10. Fuentes

- Guía del proyecto y Anexo 1 (archivos `Guia_Proyecto_Nuclear_VI_II-2026.md` y `Anexo1_Cambio_Alcance_Corte3_Seminario_Nuclear.md`).
- ADR-009, ADR-010, ADR-011, ADR-012, ADR-017, ADR-023, ADR-026, ADR-027, ADR-031, ADR-034, ADR-035, ADR-041, ADR-042, ADR-043, ADR-044, ADR-045 (base ADRs de Notion y `docs/adr/` del backend).
- `Sistema_valora_B/docs/despliegue.md`, `.github/workflows/` (ci, deploy, staging, infra, load), `docs/evidencia/EC-04.md`, `EC-04-local.md`, `EC-02.md`, `EC-12.md`; ADR-046.
- `Sistema_valora_F/docs/evidencia/EC-07.md`, `docs/OFFLINE_FIRST.md`, `src/features/basket/`, `src/features/plan/`, `src/pwa/`, `e2e/`.
- Notion: AS-E4, AS-E5, AS-E6, MC-E5 (estado al 29-nov-2026) y las páginas de diseño «Plan de compra en una, dos o tres tiendas» y «Canasta integrada».
