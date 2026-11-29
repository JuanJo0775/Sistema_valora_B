# AS-E6 · Evaluación de la arquitectura y documento final

> **Entregable 6 de Arquitectura de Software II · Corte 3 (40 %).** Evaluación basada en escenarios, inspirada en ATAM, con riesgos, puntos de sensibilidad y trade-offs; análisis de cómo respondió la arquitectura al cambio (EC-05) comparando esfuerzo estimado y real; decisiones que el equipo cambiaría y por qué; documento de arquitectura final y registro completo de ADR (Guía §9, «Corte 3», y §8 Fase 5).
>
> **Estado al 29-nov-2026.** Cada veredicto cita su evidencia. Donde no hay medición, se dice «pendiente» o «no medido»; no se completa con estimaciones. La sección 6 lista candidatos: **la elección de qué cambiaría es del equipo**. Notion: página «AS-E6 — Evaluación de arquitectura y documento final».
>
> Redactado con apoyo de IA (Claude Code); el equipo debe revisarlo y poder defenderlo.

## 1. Alcance y criterio de valoración

- La guía valora la calidad de la justificación y la coherencia entre escenarios, decisiones y evidencia, no la tecnología elegida; una decisión inadecuada que el equipo identificó, documentó y corrigió se valora positivamente (Guía §10).
- Esta evaluación no sustituye el informe de calidad de Modelos de Calidad (MC-E5, ISO/IEC 25040 y 25012). Usa sus mediciones como evidencia de los escenarios.
- Sistema evaluado: backend `v0.13.0` (`main` `dd901bf`) y frontend `v0.21.0` (`main` `9eb1771`), desplegados el 29-nov-2026 en Render, Neon y Vercel (ADR-012).

## 2. Árbol de utilidad y veredicto por escenario

Medidas y umbrales tomados de la base de escenarios de Notion. «Cumple» solo cuando hay una medición que lo muestra.

| EC | Atributo | Medida y umbral | Evidencia | Resultado | Veredicto |
|---|---|---|---|---|---|
| EC-01 | Usabilidad del registro | ≤ 15 s en ≥ 80 % de los intentos, ≥ 8 participantes, 3 intentos | MC-E4 | Prueba con 8 personas y cuestionario SUS; el tiempo **no se midió** (no se activó el modo de prueba) | **Pendiente** |
| EC-02 | Frescura del precio oficial | Retraso ≤ 5 min en el 100 % de 50 cambios | `docs/evidencia/EC-02.md` (B#300, 28-nov) | 50 de 50; máximo 4,9 s, p95 4,9 s, p50 4,8 s | **Cumple** |
| EC-03 | Confiabilidad de datos colaborativos | Detección ≥ 80 % sobre 100 reportes (30 anómalos) | `docs/calidad/deteccion-anomalos.md` (14-nov) | 28 de 30 (93 %); 1 falso positivo de 70 honestos | **Cumple**, con límite conocido |
| EC-04 | Rendimiento bajo carga | p95 ≤ 2 s y errores < 1 % con 500 usuarios, 10 min | `docs/evidencia/EC-04.md` (17-nov) | Render (17-nov): p95 12,6 s y 71,1 % de errores 5xx. Local (29-nov, `EC-04-local.md`): hasta 200 usuarios p95 ≤ 122 ms sin errores; con 500, 0 % de errores y p95 4,8 s | **No cumple** |
| EC-05 | Modificabilidad | Desviación de esfuerzo ≤ 30 %; 0 dependencias del núcleo hacia `commerce`; límites del núcleo sin cambios | `pnpm depcheck`; AS-E4 §4 y §6.3.1 | 0 violaciones; 38 h reales; **sin estimación previa** | **Cumple en dependencias; desviación no calculable** |
| EC-06 | Neutralidad del orden | 100 % de casos con orden idéntico con y sin promociones; promociones aparte y etiquetadas | `compare-product.spec.ts` («los resultados son idénticos con y sin promociones (ADR-009)»); `neutral-ranking.spec.ts` | Pruebas en verde en la CI; demostración en producción, AS-E5 captura 2 | **Cumple** |
| EC-07 | Sincronización sin conexión | 100 % de 50 registros, 0 duplicados, p95 ≤ 60 s | `docs/calidad/sincronizacion-ec07.md` (15-nov) | 50 de 50; 0 duplicados; p95 entre 0,8 y 1,8 s | **Cumple** |
| EC-08 | Seguridad y privacidad | 100 % de accesos no autorizados rechazados (≥ 20 por rol); 0 datos personales públicos; 0 coordenadas; 0 hallazgos críticos o altos sin tratar | `matriz-autorizacion.md` (85 casos); `privacidad-ec08.md`; escaneo de la sección 2.1 | 85 de 85 casos; 0 datos personales; 0 coordenadas; dependencias de producción sin vulnerabilidades; ZAP sin hallazgos críticos, altos ni medios (4 bajos) | **Cumple** (ver 2.1) |

**Resumen:** 5 cumplen (EC-02, 03, 06, 07 y 08), 1 cumple en parte (EC-05), 1 no cumple (EC-04) y 1 está pendiente (EC-01).

### 2.1 Escaneo de seguridad (EC-08, 29-nov-2026)

**Dependencias (`pnpm audit`).**

| Repositorio | Dependencias de producción | Todas (incluye desarrollo) |
|---|---|---|
| Backend | 0 vulnerabilidades | 6 moderadas: `esbuild` (vía `drizzle-kit`), `glob` y `minimatch` (vía `@nestjs/cli` y `jest`) |
| Frontend | 0 vulnerabilidades | 2 moderadas: `glob` (vía `workbox-build`) y `minimatch` (vía `@typescript-eslint`) |

Las 8 moderadas están en herramientas de desarrollo y compilación, que no van en la imagen de producción. Ninguna es crítica ni alta. Tratamiento: actualizar esas herramientas cuando sus versiones lo permitan; no bloquean el despliegue.

**Escaneo dinámico (OWASP ZAP, 29-nov-2026).** `zap-api-scan.py` (imagen `ghcr.io/zaproxy/zaproxy:stable`) con `docs/openapi.yaml` contra la API **local** (rama `dev`), no contra producción, para no cargar el plan gratuito de Render. Resultado: **0 fallos, 116 reglas aprobadas y 4 avisos de riesgo bajo**; ningún hallazgo crítico, alto ni medio en Valora.

| Aviso (riesgo) | Rutas | Tratamiento |
|---|---|---|
| Falta `X-Content-Type-Options: nosniff` (bajo) | Lecturas públicas, por ejemplo `/v1/categories` y `/v1/health` | Agregar la cabecera en la API |
| `X-Powered-By: Express` revela el servidor (bajo) | Todas; también sale en producción (comprobado en `https://www.valoora.app/v1/featured-products`) | Quitarla en la API |
| Falta `Cross-Origin-Resource-Policy` (bajo) | Lecturas públicas | Agregarla en la API |
| Tipo de contenido inesperado (bajo) | `GET /v1/auth/google/start` | Es la redirección a Google, esperada; sin cambio |

Los avisos de riesgo medio del informe (CSP, integridad de subrecursos) son de `accounts.google.com`, al que ZAP llegó siguiendo esa redirección; no son de Valora y quedan fuera del alcance. Comando, con la API en `http://localhost:3000` y desde la raíz del backend:

```bash
docker run --rm -v "$PWD/docs:/zap/wrk" ghcr.io/zaproxy/zaproxy:stable \
  zap-api-scan.py -t /zap/wrk/openapi.yaml -f openapi -O http://host.docker.internal:3000 -r zap-informe.html
```

## 3. Riesgos, puntos de sensibilidad y trade-offs

### 3.1 Riesgos

| # | Riesgo | EC | Estado al 29-nov | Fuente |
|---|---|---|---|---|
| R1 | La instancia gratuita de Render no sostiene 500 usuarios; además se suspendió por ancho de banda el 17-nov | EC-04, RNF-011 | **Materializado**: EC-04 no cumple | `EC-04.md`; ADR-012; ADR-031 |
| R2 | No hubo estimación de esfuerzo antes del primer commit de `commerce` (21-nov) | EC-05 | **Materializado**: la desviación no se puede calcular | AS-E4 §4; sección 4 |
| R3 | El tiempo de registro no se midió con usuarios | EC-01 | Abierto | MC-E4 |
| R4 | Sincronización en segundo plano en iPhone no probada: el envío puede ocurrir solo al abrir la app | EC-07, EC-01 | Abierto | Notion «Arquitectura y stack» §15 |
| R5 | Grupos de reportes falsos espaciados en el tiempo no se detectan por coordinación | EC-03 | Aceptado y documentado | `deteccion-anomalos.md` |
| R6 | `src/moderation` suma colas del núcleo y de `commerce`; si se lee como parte del núcleo, violaría EC-05 | EC-05 | Mitigado: vive fuera de `src/modules` como capa de composición y solo la importa `AppModule` (regla 10 de `docs/ARCHITECTURE.md`); falta la confirmación del equipo | AS-E4 §1.1 |
| R7 | Datos de prueba visibles en producción («Tienda Prueba QA Comerciante») | EC-03 | Justificado | AS-E5 |

Riesgos que ya no aplican: el despliegue sin decidir (ADR-012 aceptado y desplegado), «sin Docker» en el diagrama 12 (regenerado en B#298), imágenes en disco efímero (Supabase Storage, ADR-022), contrato preliminar (`openapi.yaml` 0.13.0).

### 3.2 Puntos de sensibilidad

| Parámetro | Afecta | Por qué es sensible |
|---|---|---|
| Umbral de anomalía (40 %), 3 cuentas, 60 min, 1 km | EC-03 | Bajarlo sube la detección y los falsos positivos; subirlo hace lo contrario. Valores provisionales sin datos de comerciantes (ADR-005) |
| TTL de vigencia (7 y 14 días) | EC-03, EC-06 | Define qué precio se muestra como vigente y cuál va al final |
| Intervalo del repartidor del outbox (5 s) | EC-02 | Fija casi todo el retraso medido (≈ 4,9 s); el margen frente a 5 min es grande |
| Corroboración del precio oficial (mediana, mínimo 2 reportes, 5 %) | EC-02, EC-03 | Decide cuándo un oficial y un reportado discrepan (ADR-024) |
| Criterios del orden: precio por unidad, distancia, actualidad | EC-06 | Cualquier criterio nuevo compromete la neutralidad (ADR-009) |
| Capacidad de la instancia de la API | EC-04 | Con el mismo código, el resultado de carga depende del plan contratado |

### 3.3 Trade-offs

| Decisión | Se gana | Se paga | EC |
|---|---|---|---|
| Monolito modular (ADR-001) | Un despliegue, bajo costo operativo, transacciones locales | Los límites se cuidan con reglas de la CI (`depcheck`), no con la red | EC-05 |
| Lectura precalculada `price_current` (ADR-004) | Consultas rápidas y simples | Consistencia eventual de segundos | EC-04, EC-02 |
| Outbox en la misma base, sin broker (ADR-015) | Sin infraestructura extra; entrega al menos una vez | Retraso de hasta un ciclo del repartidor; receptores idempotentes | EC-02, EC-05 |
| Cookie de sesión + CSRF, mismo origen (ADR-014) | Sin tokens en el navegador; sin CORS | Exige el proxy de Vercel hacia Render | EC-08 |
| Sin conexión solo para el registro (ADR-010) | Alcance pequeño y probado | La consulta necesita red | EC-07 |
| Planes gratuitos (ADR-012) | Costo cero | No alcanza la carga de EC-04 | EC-04 |
| REST frente a GraphQL (ADR-002) | Contrato simple, caché HTTP | Algunas vistas piden más de una consulta | EC-04 |

## 4. Escenarios con evidencia: qué mostró la arquitectura

- **EC-02 y el outbox:** la decisión de no entregar en la misma transacción (ADR-023, que se apartó del borrador de AS-E4) quedó validada: 4,9 s frente a 5 min.
- **EC-04 y el hosting:** el p50 de 199 ms con 71 % de errores apunta a la capacidad de la instancia y no al diseño de la consulta. No se repitió la carga contra producción para no provocar otra suspensión por ancho de banda (ADR-031).
- **EC-05 y los límites:** el módulo comercial entró sin que el núcleo lo importe. Cambiaron `comparison` (lecturas del oficial y de promociones), `reliability` (consultas públicas) e `identity` (receptor del rol), solo por `index.ts` y eventos.
- **EC-06:** las promociones van en su propio arreglo y no tocan el orden; lo comprueba una prueba explícita.

## 5. EC-05: esfuerzo estimado frente a real

| Dato | Valor | Fuente |
|---|---|---|
| Estimación previa fechada | **No existe.** El primer commit de `commerce` (21-nov) es anterior a la fecha prevista de estimación (23-nov) | AS-E4 §4; historial Git |
| Esfuerzo real | 38 horas en las siete tareas del preanálisis | AS-E4 §4 (registradas por Sara el 28-nov-2026) |
| Dependencias del núcleo hacia `commerce` | 0 | `pnpm depcheck`, regla `nucleo-no-conoce-commerce` |
| Componentes no previstos | `notifications` (ADR-044) y `src/moderation` | AS-E4 §6.3.1 |
| Desviación = (real − estimado) / estimado | **No calculable** | — |

No se reconstruye una estimación después de los hechos: no serviría como evidencia, porque EC-05 exige que quede registrada antes del primer commit. La brecha es de proceso, no de arquitectura: el criterio estructural de EC-05 (0 dependencias) se cumple.

## 6. Decisiones que se cambiarían

`PENDIENTE (equipo)`: el equipo elige cuáles y escribe el porqué. Candidatos con su evidencia:

1. **Estimar antes de abrir la rama del cambio.** Evidencia: R2 y sección 5. Sin esa fecha EC-05 pierde la mitad de su medida.
2. **Hosting para la medición de carga (ADR-012).** Evidencia: EC-04. Opciones: un plan pequeño de pago solo durante la medición, o caché en la comparación por municipio.
3. **Medir el tiempo de registro al probar con usuarios.** Evidencia: EC-01 sin tiempo. El modo de prueba existía y no se activó.
4. **Declarar `src/moderation` en la regla de dependencias desde el principio.** Evidencia: R6. La duda se resolvió leyendo el código, no con una regla de la CI.

## 7. Documento de arquitectura final

| Pieza | Dónde | Estado |
|---|---|---|
| Estilo, módulos y reglas de dependencia | `docs/ARCHITECTURE.md` | Al día: reglas 1 a 10, con `nucleo-no-conoce-commerce` (9) y `src/moderation` como capa de composición (10), agregadas el 29-nov-2026 |
| C4 (contexto, contenedores, componentes), secuencias, despliegue, evolución | `docs/diagramas/` | Fuentes v2 al 26-nov; imágenes regeneradas el 28-nov (B#298) |
| Contrato REST | `docs/openapi.yaml` | Versión 0.13.0, sin la marca «preliminar» (B#304) |
| Registro de ADR | Base ADRs de Notion (fuente del estado) y `docs/adr/` | 45 ADR: 39 aceptados y 6 propuestos (023, 024 y 037 a 040) al 28-nov |
| Escenarios y evidencia | Sección 2 de este archivo; `docs/evidencia/`, `docs/calidad/` | Al 29-nov |

`PENDIENTE (equipo)`: decidir si aceptan ADR-023 y ADR-024 (sus brechas ya se cerraron: EC-02 medido y la enmienda de RF-018) y ADR-037 a ADR-040.

## 8. Lista de verificación del entregable

- [x] Árbol de utilidad EC-01 a EC-08 con medidas de la base de escenarios.
- [x] Evaluación por escenarios con evidencia real (sección 2; EC-01 pendiente).
- [x] Riesgos, puntos de sensibilidad y trade-offs, al día.
- [x] Comparación de esfuerzo estimado y real (EC-05), con la brecha documentada.
- [ ] Decisiones que se cambiarían y por qué: el equipo elige (sección 6).
- [ ] Arquitectura final y ADR completos: falta la decisión sobre los 6 ADR propuestos.
- [ ] Revisión y aprobación del equipo.

## 9. Fuentes de referencia

- Guía: `docs/academico/guia/Guia_Proyecto_Nuclear_VI_II-2026.md` (§8 Fase 5, §9 Corte 3, §10).
- Evidencia: `docs/evidencia/EC-02.md`, `docs/evidencia/EC-04.md`, `docs/calidad/`.
- Entregables hermanos: `as-e4-impacto-arquitectura-v2.md`, `as-e5-sistema-integrado.md`.
- Repo: `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/adr/`, `docs/diagramas/`, `docs/openapi.yaml`.
