# DR-1 — Documento resumen tipo artículo

> Copia del repositorio de la página «DR-1» de Notion (Entregables). Estado al 29-nov-2026: borrador completo, pendiente de revisión del equipo. Redactado con apoyo de IA generativa (Claude Code); el equipo debe revisarlo, explicarlo y defenderlo. Cada cifra enlaza a su fuente (MC-E5, AS-E5, AS-E6, `anexo-1-ampliacion-corte3.md`). Si Notion y este archivo difieren, manda Notion y se corrige este archivo.

## Valora: precios colaborativos de consumo masivo con un monolito modular, una PWA con cola sin conexión y evidencia de calidad medida

**Autores:** equipo del Proyecto Nuclear VI. PENDIENTE (equipo): nombres completos, afiliación y fecha de entrega.

### Resumen

Valora es una plataforma colaborativa para comparar precios de productos de consumo masivo en Armenia y el Quindío. Las personas registran precios y los comercios voluntarios publican precios oficiales; ambas fuentes tienen distinta confiabilidad y deben mostrarse de forma actualizada y neutral. Este artículo resume las decisiones arquitectónicas más relevantes (monolito modular, contrato OpenAPI primero, precio vigente, orden neutral, cola sin conexión, despliegue gratuito en tres proveedores y módulo comercial), las evalúa frente a escenarios de calidad medibles (EC-01 a EC-09) y describe la ampliación del Corte 3 (Anexo 1: canasta comparada, registro sin conexión, entrega continua e integración con fuentes externas). Los resultados se presentan como salieron: la fiabilidad del registro sin conexión se cumplió (50 de 50 reportes, 0 duplicados, p95 de 0,8 s), y la carga con 500 usuarios, la medición de tiempo de usuarios y la integración con comercios quedaron por debajo de la meta o sin medir. La contribución es un caso documentado con sus decisiones, su evidencia y sus brechas.

**Palabras clave:** arquitectura de software, ADR, atributos de calidad, ISO/IEC 25010, PWA, comparación de precios.

### Abstract

Valora is a collaborative platform for comparing prices of everyday consumer goods in Armenia and the Quindío region (Colombia). Users report prices and voluntary merchants publish official ones, so sources of different reliability must be shown as current and neutral information. This paper summarizes the main architectural decisions (modular monolith, contract-first OpenAPI, current-price rule, neutral ranking, offline queue, three-provider free-tier deployment, and the merchant module), evaluates them against measurable quality scenarios (EC-01 to EC-09), and describes the Cut-3 extension (Annex 1: basket comparison, offline reporting, continuous delivery and external integration). Results are reported as obtained: offline reliability was met (50 of 50 reports, no duplicates, p95 0.8 s), while the 500-user load test, the user timing study and the merchant integration fell short or were not measured. The contribution is a documented case with its decisions, evidence and gaps.

**Keywords:** software architecture, ADR, quality attributes, ISO/IEC 25010, PWA, price comparison.

### 1. Introducción

Un mismo producto de consumo masivo puede tener precios muy distintos entre tiendas de barrio, minimercados y supermercados, y el consumidor casi nunca tiene información para compararlos antes de comprar. El problema es una asimetría de información: quien vende conoce los precios del mercado y quien compra no. Valora responde con una plataforma en la que los usuarios registran precios y los comercios voluntarios publican precios oficiales y promociones [1].

El reto técnico central es que la información proviene de fuentes con distinta confiabilidad (comunidad, comercio, referencia mayorista) y debe presentarse de forma confiable, actualizada y neutral. Esto convierte la confiabilidad del dato, la vigencia del precio y la neutralidad del orden en requisitos de arquitectura y no solo de interfaz. El equipo documentó cada decisión con registros de decisión arquitectónica (ADR) [7] y verificó los atributos de calidad con escenarios medibles basados en ISO/IEC 25010 y 25012 [8], [9].

El artículo se organiza así: la sección 2 presenta la arquitectura y sus decisiones, la sección 3 la evaluación frente a los escenarios de calidad, la sección 4 la ampliación del Corte 3 (Anexo 1), la sección 5 la calidad del proceso y la sección 6 las conclusiones.

### 2. Arquitectura y decisiones relevantes

**Vista general.** Valora es un monolito modular (NestJS sobre Express, TypeScript) con contrato REST/OpenAPI bajo `/v1`, base PostgreSQL con PostGIS en Neon, acceso con Drizzle y un despacho de eventos por bandeja de salida (outbox, ADR-015). El cliente es una PWA React con Vite, instalable, con cola en IndexedDB. El despliegue usa Vercel (cliente), Render (API) y Neon (base), con Supabase Storage para imágenes y SonarQube/SonarCloud, k6 y GitHub Actions para calidad y entrega [2], [3], [4]. La Figura 1 (contenedores C4, `docs/diagramas/02-c4-contenedores`) y la Figura 2 (componentes, `03-c4-componentes`) están en AS-E5 y se incluyen en la versión impresa del artículo [5].

**Tabla 1. Decisiones más relevantes y su efecto** (estado según la base ADRs al 29-nov-2026; el artículo no lo cambia).

| Decisión (ADR) | Problema que resuelve | Atributo de calidad |
| --- | --- | --- |
| Monolito modular con reglas de dependencia verificadas en CI (ADR del estilo arquitectónico; número por confirmar en la base ADRs) | Cambiar sin romper; el módulo comercial entró con 0 dependencias del núcleo hacia él | Mantenibilidad |
| Contrato OpenAPI primero | Cliente y servidor evolucionan sin desfases | Compatibilidad |
| Precio vigente y reporte tardío que no reemplaza a uno más reciente (ADR-010, RNF-002) | Mostrar un precio actualizado y no uno caducado | Exactitud y vigencia del dato (25012) |
| Orden neutral: nada comercial entra al orden (ADR-009, EC-06) | Neutralidad frente a comercios | Confiabilidad de la información |
| PWA con cola sin conexión e Idempotency-Key (ADR-010, ADR-017) | Registrar sin señal sin pérdidas ni duplicados | Fiabilidad |
| Despliegue gratuito en tres proveedores y reversa documentada (ADR-012) | Costo cero y recuperación rápida | Instalabilidad, disponibilidad |
| Ahorro de ancho de banda: compresión y caché pública corta (ADR-031) | La API se suspendió el 17-nov por superar 5 GB de salida | Eficiencia de desempeño, costo |
| Módulo comercial con avisos y verificación (ADR-023 a ADR-027, ADR-043 a ADR-045) | Precios oficiales y discrepancias | Funcionalidad, confianza |

Al 29-nov-2026 la base de ADR tiene 46 registros, todos Aceptados, cada uno con su fecha de aceptación. Notion y el repositorio coinciden desde ese día: ADR-037 a ADR-040 se aceptan con su evidencia de implementación y pruebas, y ADR-023, ADR-024 y ADR-046 se aceptaron el 29-nov con la evidencia registrada en cada ADR (con los límites que cada uno declara).

### 3. Evaluación frente a los escenarios de calidad

**Tabla 2. Resultados medidos**

| Escenario | Resultado | Fuente |
| --- | --- | --- |
| EC-04 (carga de comparación) | 200 usuarios en local: p95 de 122 ms, 0 % de errores. Con 500 usuarios en local: p95 de 4,8 s. Contra Render: 71 % de errores y suspensión por ancho de banda | MC-E5, MC-E6, `docs/evidencia/EC-04-local.md` |
| EC-07 (registro sin conexión) | 50 de 50 reportes recibidos, 0 duplicados, p95 de 0,8 s (corrida de CI 44059706146, 17-nov); cinco corridas locales entre 0,8 y 1,8 s | `docs/evidencia/EC-07.md` (Frontend) |
| EC-01 (tiempo de registro con usuarios) | Sin medida principal: la prueba con 8 personas se hizo sin cronómetro | MC-E4, MC-E6 |
| EC-05 (estimación frente a real) | No medible para el módulo comercial: sin estimación previa | AS-E5, AS-E6 |
| Humo de producción | 22 de 22 pasos (en local), incluida la idempotencia (reintento devuelve 200 sin duplicar) y el 409 por reporte repetido; 7 de 7 de solo lectura en producción | AS-E5 (29-nov) |

Dos hallazgos de método importan tanto como las cifras: un resultado reportado sin archivo («la carga local aprobó») fue desmentido por una medición posterior, y una carga lanzada contra producción contribuyó a la suspensión del servicio. De ahí la regla «sin archivo no cuenta» y la prohibición de medir contra producción (MC-E6, Q2 y Q3).

### 4. Ampliación del Corte 3 (Anexo 1)

El Anexo 1 pidió elegir una opción por bloque y aplicarla con su mínimo exigible. El equipo trabajó cuatro (A1, A4, B2, B3) y declara como suyas **A1, A4 y B2** (dos del bloque A y una del B; el Anexo pide una por bloque); el detalle y las brechas están en `anexo-1-ampliacion-corte3.md`.

**Tabla 3. Opciones aplicadas y estado frente al mínimo**

| Opción | Estado | Evidencia principal | Brecha principal |
| --- | --- | --- | --- |
| A1 Canasta comparada | Cumple el mínimo | ADR-034 y ADR-035; reparto exacto en 1, 2 o 3 tiendas; al menos 82 pruebas unitarias en cuatro archivos de `features/plan` y `basket` | Anexo-EC-07 sin medir en producción por los límites de los planes gratuitos de Render y Vercel (ADR-031) |
| A4 Registro sin conexión | Cumple | EC-07 de Valora: 50 de 50, 0 duplicados, p95 0,8 s | Construida en el Corte 2; segundo plano en iPhone sin probar |
| B2 Entrega continua | Cumple el mínimo (29-nov) | CI con quality gate y escaneo de la imagen (Trivy); staging automático con prueba de humo; aprobación manual a producción; reversa documentada; ADR-046; EC-12: 2 de 2 cambios defectuosos bloqueados y un cambio válido en staging en 63 s; reversa en 24 s | Una sola medida de cada tiempo; reversa de producción sin medir |
| B3 Integración externa | Intentada; no alcanza el mínimo por bloqueos externos | Carga oficial por archivo (ADR-027), SIPSA como referencia aparte, VTEX evaluada y cerrada (ADR-041) | Sin fuente externa autorizada (términos legales de los comercios, sin API pública; ADR-041) no hubo ingesta ni Circuit Breaker; tampoco gateway, credenciales por comercio ni vista ArchiMate |

**Decisión de diseño de A1.** El plan consulta la comparación por municipio, con una URL idéntica para todas las personas, y calcula la cercanía en el dispositivo (ADR-035). Así aprovecha la caché pública de 60 s definida tras la suspensión del 17-nov (ADR-031) y la ubicación nunca sale del teléfono (EC-08). Las promociones no entran al total (ADR-026).

**Lectura honesta.** A1 y A4 tienen evidencia sólida; B2 cumple su mínimo desde el 29-nov, con EC-12 medido, y B3 no llega al mínimo, de modo que hay una opción completa en cada bloque. Conforme al Anexo (mínimo antes que extensión), se documenta así. La decisión que se tomaría de nuevo es elegir una opción por bloque con su lista de verificación y registrar el análisis de impacto y la estimación antes del primer commit.


### 5. Calidad del proceso

Con referencia conceptual a CMMI V3.0 [11] (sin evaluación formal), el proceso muestra fortalezas en gestión de la configuración (ramas, PR, CI obligatoria), verificación con TDD visible [12] y análisis de decisiones con ADR; y brechas en estimación, medición planificada y revisión entre pares sistemática. El plan de mejora de 16 acciones (7 de producto y 9 de proceso, fecha límite 11-dic-2026) está en MC-E6.

### 6. Conclusiones

1. Las decisiones que más protegieron la calidad fueron el contrato primero, las reglas de dependencia verificadas en CI y la cola idempotente: el módulo comercial se integró sin dependencias inversas y el registro sin conexión cumplió su medida con holgura.
2. Las decisiones que hubo que corregir nacieron de operar el sistema: la suspensión por ancho de banda llevó a la compresión, la caché corta y el cálculo de cercanía en el dispositivo (ADR-031 y ADR-035).
3. Medir con archivo y fuera de producción es una decisión de proceso tan importante como una de arquitectura.
4. Quedaron brechas conocidas: carga con 500 usuarios, EC-01 con usuarios, estimación del módulo comercial e integración con comercios. Se declaran y tienen responsable y fecha en MC-E6.
5. Lección general: elegir menos alcance con su mínimo verificable antes de empezar vale más que abrir cuatro frentes.

### Reconocimientos

Opcional. PENDIENTE (equipo): agradecer al docente Rubén Darío Díaz Bautista y a las personas que participaron en las pruebas con usuarios, si lo desean.

### Declaración de uso de IA

Este artículo se redactó con apoyo de IA generativa (Claude Code) a partir de los entregables y del repositorio; las cifras se verificaron contra sus fuentes y el equipo es responsable de su contenido, de explicarlo y de defenderlo.

### Referencias

[1] Equipo Valora. Guía del Proyecto Nuclear VI, II-2026 (§2 y §4). Documento del curso.

[2] Bass, L., Clements, P., & Kazman, R. (2021). Software architecture in practice (4th ed.). Addison-Wesley Professional.

[3] Richards, M., & Ford, N. (2020). Fundamentals of software architecture: An engineering approach. O’Reilly Media.

[4] Kleppmann, M. (2017). Designing data-intensive applications. O’Reilly Media.

[5] Brown, S. (s. f.). The C4 model for visualising software architecture. https://c4model.com

[6] Cervantes, H., & Kazman, R. (2016). Designing software architectures: A practical approach. Addison-Wesley Professional.

[7] Nygard, M. (2011). Documenting architecture decisions. Cognitect.

[8] ISO/IEC 25010:2023. Systems and software engineering — SQuaRE — Product quality model. International Organization for Standardization.

[9] ISO/IEC 25012:2008. Software engineering — SQuaRE — Data quality model. International Organization for Standardization.

[10] ISO/IEC 25040:2024. Systems and software engineering — SQuaRE — Quality evaluation framework. International Organization for Standardization.

[11] CMMI Institute. (2023). CMMI V3.0: Model at a glance. CMMI Institute.

[12] Beck, K. (2003). Test-driven development: By example. Addison-Wesley.
