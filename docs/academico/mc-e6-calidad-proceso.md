# MC-E6 — Calidad del proceso y plan de mejora

> **Aprobado por el equipo el 29-nov-2026.** Copia del repositorio de la página «MC-E6» de Notion (Entregables), tomada ese día. Si Notion y este archivo difieren, manda Notion y se corrige este archivo. Redactado con apoyo de IA (Claude Code) a partir de datos del repositorio y de los entregables. Las cifras son verificables; las lecturas y prioridades las debe revisar, corregir y poder defender el equipo. **Responsable de todas las mejoras: el equipo. Fecha límite: 11-dic-2026** (fecha de la sustentación en el calendario, sin confirmar).

**Objetivo (guía):** reflexión sobre el proceso seguido con referencia conceptual a ISO/IEC 330xx o CMMI, y plan de mejora del producto y del proceso.

## 1. Datos del proceso (del 3 al 29-nov-2026, corte de la mañana del 29-nov)

| Dato | Backend | Frontend |
| --- | --- | --- |
| Commits sin fusión en `dev` | 1.653 | 862 |
| Commits `test` / `feat` / `refactor` | 680 / 587 / 47 | 342 / 340 / 22 |
| Commits `fix` | 31 | 78 |
| Pull requests mezclados | 205 | 190 |
| Versiones etiquetadas | 19 (última v0.13.0) | 24 (última v0.21.1) |
| Reparto de commits por identidad de autor | 1.521 / 94 / 36 / 2 (una identidad, el 92 %) | 674 / 175 / 12 / 1 (una identidad, el 78 %) |

Al cierre del 29-nov el backend tiene 1.688 y el frontend 864 commits sin fusión, con el mismo patrón de reparto.

**Ritmo del backend (commits por día):** picos del 11 al 15-nov (193, 184, 216 y 199) y del 21 al 22-nov (192 y 145), con días de 6 a 20 commits entre ellos. Coinciden con el cierre del Corte 2 y con el arranque del módulo comercial.

**Otros hechos:** 46 ADR, todos Aceptados al 29-nov-2026, con fecha de aceptación y evidencia en cada ficha; contrato OpenAPI primero; CI con Pruebas, Calidad y SonarQube obligatorios para mezclar en `dev` y `main` desde el 11-nov; 10 incidencias registradas en MC-E5, 8 cerradas.

## 2. Referencia conceptual: CMMI V3.0, con la escala de ISO/IEC 33020

Se usa CMMI V3.0 por sus áreas de práctica y la escala de capacidad de ISO/IEC 33020 (niveles 0 a 5) solo como lenguaje. **No es una evaluación formal (SCAMPI ni ISO/IEC 33002):** es una lectura conceptual, como pide la guía.

| Área de práctica (CMMI V3.0) | Lo que muestra la evidencia | Lectura (33020) |
| --- | --- | --- |
| Gestión de la configuración (CM) | Ramas por tarea, PR hacia `dev`, `main` solo por release, etiquetas, merge commit sin squash, reglas de protección | Gestionado (nivel 2): definido por escrito y aplicado en casi 400 PR |
| Verificación y validación (VV) | TDD con commits rojo y verde separados (1.022 `test`), cobertura con umbral, pruebas de contrato y de extremo a extremo, prueba de humo | Gestionado, en camino a establecido; hubo pruebas inestables (3 incidencias) |
| Análisis de decisiones (DAR) | 46 ADR con alternativas, consecuencias, fecha de aceptación y evidencia; enmiendas cuando el código cambió una decisión (ADR-024) | Establecido (nivel 3) |
| Desarrollo y gestión de requisitos (RDM) | RF, RNF y EC-01 a EC-09 en Notion; contrato primero | Gestionado: hubo desfases entre Notion y el repositorio |
| Aseguramiento de la calidad del proceso (PQA) | Reglas verificadas por la CI (lint, `depcheck`, sin pruebas saltadas) | Gestionado: lo que la CI verifica se cumple; la revisión entre pares es opcional |
| Revisión entre pares (PR) | La revisión de otro integrante es opcional | Realizado (nivel 1) |
| Estimación (EST) | Sin estimación registrada antes del primer commit del módulo comercial (EC-05) | Incompleto (nivel 0) para el cambio más importante |
| Monitoreo y control (MC) | Trabajo en picos; mediciones de usuarios sin cronómetro (EC-01); una carga contra producción provocó una suspensión | Realizado (nivel 1) |
| Gestión de la medición (MPM) | Escenarios con umbrales y archivos de evidencia con fecha; un resultado reportado sin archivo fue desmentido después | Gestionado con brechas |

## 3. Reflexión sobre el proceso

**Lo que funcionó:**

- **Disciplina de cambios.** Cada cambio pasó por rama, PR y CI; permitió corregir regresiones (pruebas de foco, carrera en el restablecimiento de contraseña) sin tocar producción.
- **TDD visible.** La proporción de commits `test` frente a `feat` (1,16 en backend y 1,01 en frontend) muestra que la prueba iba primero de forma sostenida.
- **Decisiones documentadas y revisables.** Los ADR permitieron cambiar de rumbo con trazabilidad (el retiro del motivo `discrepancia_oficial` quedó como enmienda de ADR-024 y de RF-018).
- **La arquitectura aguantó el cambio.** El módulo comercial entró con 0 dependencias del núcleo hacia él, comprobado por una regla de la CI.

**Lo que no funcionó:**

- **Estimar antes de construir.** El módulo comercial empezó el 21-nov sin estimación previa, así que EC-05 no puede medir su desviación. Es la brecha con más efecto en la evaluación.
- **Medir con personas.** La prueba con 8 usuarios se hizo sin activar el cronómetro y EC-01 quedó sin su medida principal.
- **Afirmar sin archivo.** «La carga local de 500 aprobó» se reportó sin evidencia; al medirlo el 29-nov, el p95 fue de 4,8 s. Regla aprendida: sin archivo no cuenta.
- **Probar contra producción.** La carga del 17-nov contra Render contribuyó a la suspensión por ancho de banda y quedaron datos de prueba visibles (el reporte de $150).
- **Concentración del trabajo.** El reparto de commits (una identidad con el 92 % y el 78 %) concentra el conocimiento y el riesgo. El equipo debe explicarlo en la sustentación (Guía §10), por ejemplo si hubo programación en pareja o un solo equipo de trabajo, y revisar el historial de cada integrante.
- **Revisión entre pares opcional.** Con la CI como única barrera obligatoria, los errores que ella no ve llegaron sin una segunda mirada.

## 4. Plan de mejora del producto

| # | Mejora | Evidencia que la origina | Indicador de éxito | Prioridad |
| --- | --- | --- | --- | --- |
| P1 | Caché corta con `ETag` en la comparación por municipio y una medición con una instancia mayor | EC-04: p95 4,8 s con 500 usuarios en local y 71 % de errores en Render | p95 ≤ 2 s y errores < 1 % con 500 usuarios | Alta |
| P2 | Ronda cronometrada de EC-01 con el modo de prueba y luego retirar ese modo | EC-01 sin tiempo medido (MC-E4) | 15 s o menos en ≥ 80 % de los intentos, con ≥ 8 personas | Alta |
| P3 | Muestra de campo de exactitud de precios | ISO/IEC 25012: exactitud sin medir; el 99,6 % de los precios viene de la siembra | Diferencia media registrada frente a la tienda | Media |
| P4 | Atraer reportes reales para reemplazar la siembra | Solo 3 precios de la comunidad en Armenia | Porcentaje de precios de la comunidad u oficiales | Media |
| P5 | Dirección en las sedes de cadena | 4,1 % de los precios con dirección de tienda | Porcentaje de precios con dirección | Baja |
| P6 | Prueba con lector de pantalla real (NVDA o TalkBack) en el registro de un precio | F#28: axe no reemplaza a una persona | Registro completo sin ayuda visual | Media |
| P7 | Publicar las cabeceras de seguridad de B#309 con el próximo release y actualizar las 8 dependencias de desarrollo con avisos moderados | Escaneo del 29-nov | ZAP sin avisos propios; `pnpm audit` en 0 | Baja |

## 5. Plan de mejora del proceso

| # | Mejora | Problema que ataca | Cómo se verifica | Área CMMI |
| --- | --- | --- | --- | --- |
| Q1 | Estimar en la issue antes de abrir la rama de un cambio grande, con fecha y sin editar después | EC-05 sin estimación | La issue tiene la estimación con fecha anterior al primer commit | EST |
| Q2 | Lista de verificación antes de medir con personas o con carga: modo de prueba activado, entorno correcto (nunca producción), archivo de salida definido | EC-01 sin cronómetro; carga contra producción | Cada medición deja un archivo con fecha, entorno y commit | MC, MPM |
| Q3 | Regla «sin archivo no cuenta»: ningún resultado entra a un entregable sin su archivo de evidencia en el repositorio | Carga local reportada sin evidencia | Cada cifra de los entregables cita un archivo | MPM |
| Q4 | Revisión de otro integrante obligatoria en cambios de dominio, contrato o arquitectura | Revisión entre pares opcional | Regla de protección con una aprobación en esas rutas | PR, PQA |
| Q5 | Rotar o emparejar el trabajo por módulo, y planear por semanas con límites de trabajo en curso | Picos de trabajo y concentración de autoría | Commits por integrante y por semana más parejos | MC |
| Q6 | Una sola fuente por dato: el estado vive en Notion y el detalle técnico en el repositorio, con un enlace entre ambos; revisión semanal de desfases | Contradicciones entre Notion y el repositorio | Registro de contradicciones sin entradas abiertas | RDM |
| Q7 | Pruebas inestables: se corrigen en el día o se marcan con una issue, nunca se reintentan en silencio | 3 incidencias de pruebas inestables | Cero reintentos manuales de la CI por pruebas inestables | VV |
| Q8 | Datos de prueba solo en cuentas y tiendas marcadas como de prueba, y retirados al terminar | Reporte de $150 visible en producción | Producción sin datos de prueba visibles | PQA |
| Q9 | Elegir una opción por bloque con su mínimo como lista de verificación antes del primer commit, y registrar análisis de impacto y estimación | Cuatro frentes abiertos (A1, A4, B2, B3): B3 bajo el mínimo y B2 completada solo el 29-nov; sin tabla de esfuerzo de A1 | Cada ampliación tiene lista de mínimos y estimación con fecha anterior al primer commit | EST, MC |

## 6. Efecto de la ampliación del Anexo 1 en la calidad del proceso (29-nov-2026)

Se trabajaron cuatro opciones (A1, A4, B2, B3) cuando el Anexo pedía una por bloque. La **estimación (EST)** vuelve a quedar incompleta: no hay análisis de impacto ni estimación previos al primer commit de A1 (17-nov; su tabla de esfuerzo es retrospectiva), B3 no tiene estimación y B2 solo la registró el 29-nov para lo que faltaba. La **verificación (VV)** se fortalece en A1 y A4 (pruebas por propiedades; 50 de 50 reportes en EC-07). En **monitoreo y control (MC)**, abrir cuatro frentes dejó B3 bajo el mínimo y retrasó B2 hasta el 29-nov (completada con análisis de impacto y escenario EC-12 registrados antes de implementar, `docs/academico/b2-impacto-y-escenario.md`); B3 además fue bloqueada por causas externas (términos legales de las fuentes y ausencia de API pública, ADR-041) y la carga de A1 en producción por límites de los planes gratuitos (ADR-031). Detalle en `anexo-1-ampliacion-corte3.md`.
