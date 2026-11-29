# ADR-036: Correo de bienvenida

- **Estado:** Aceptado (confirmación del equipo: 2026-11-28; revisión sin cambios, fecha de reunión no informada)
- **Fecha:** 2026-11-23
- **Fecha de aceptación:** 2026-11-25 (fecha de la decisión registrada en la base ADRs de Notion)
- **Responsables:** integrante que dirige el backend; revisión del equipo confirmada, sin cambios a la decisión (fecha de reunión no informada).
- **Escenarios relacionados:** EC-08 (privacidad)
- **Requisitos relacionados:** Ley 1581 de 2012, ADR-013 (privacidad por diseño), ADR-029 (verificación de correo y `EmailSender`), ADR-033 (restablecer contraseña)

## Contexto

La persona que crea su cuenta no recibe ningún mensaje que le explique qué es Valora ni cómo empezar. Ya existe el puerto `EmailSender` (ADR-029) con los adaptadores `console` y `resend`.

## Decisión

1. **Cuándo.** Un correo informativo por cuenta, en el momento en que su correo queda verificado por primera vez: al abrir el enlace de verificación, al crearse una cuenta con Google (llega verificada), al vincular Google a una cuenta sin verificar y al restablecer la contraseña de una cuenta sin verificar (ADR-033).
2. **Una sola vez.** Columna `identity.accounts.welcome_email_sent_at` (migración 0044). `SendWelcomeEmail` la marca con un solo `UPDATE ... WHERE welcome_email_sent_at IS NULL AND email_verified_at IS NOT NULL RETURNING email, display_name` ANTES de enviar: dos verificaciones simultáneas envían una sola vez, y un segundo enlace o un restablecimiento posterior no reenvían.
3. **No bloquea.** Los casos de uso no esperan el envío (`sendWelcomeInBackground`); verificar, registrar con Google y restablecer tardan lo mismo con o sin éxito y nunca fallan por el correo.
4. **Cuentas anteriores.** La migración pone la fecha de ese momento en todas las cuentas que ya existen: solo las cuentas nuevas lo reciben.
5. **Si el envío falla, la marca se queda puesta y no se reintenta.** Es un mensaje informativo, no transaccional: preferimos perder una bienvenida a enviarla dos veces o a reintentar sin fin. El aviso del servidor no lleva correo ni nombre. Alternativa descartada: desmarcar ante un error definitivo del proveedor; añade un estado y un posible reenvío tardío, sin beneficio para un correo opcional.
6. **Contenido.** Asunto «Te damos la bienvenida a Valora»; saludo con el primer nombre (sin nombre, «Hola»); qué es Valora; tres pasos; botón «Abrir Valora» (`APP_URL`); párrafo de privacidad con enlace a `/privacidad`; despedida con el nombre del remitente de `EMAIL_FROM`. HTML con tablas y estilos en línea, ancho máximo de 560 px, y texto plano equivalente. El nombre se escapa. Con el logo de Valora como única imagen (servido desde `APP_URL`, sin seguimiento), sin enlaces de baja ni de seguimiento: no es marketing. Como la política de datos aún no publica un correo de contacto (`docs/privacidad.md`, pendiente 1), el aviso final remite a `APP_URL/privacidad`.
7. **Base legal.** Ejecución del servicio que la persona solicitó al crear la cuenta; no se usa para promoción. El proveedor de correo ya es un encargado declarado (ADR-029).

## Consecuencias y riesgos

- Una columna nueva con una fecha; nunca sale en una respuesta pública (lo verifican `privacy-schema.spec.ts` y `welcome-email-http.spec.ts`). La purga de cuenta (ADR-032) borra la fila completa, columna incluida.
- Las cuentas que existen hoy no reciben la bienvenida, tampoco las que sigan sin verificar al migrar.
- Con el proveedor caído la persona no la recibe y no hay segundo intento.
- Una bienvenida puede salir a una cuenta con la eliminación pendiente si verificó justo antes de pedirla; es inocuo.


## Aceptación y evidencia — 28-nov-2026

La decisión se conserva tras la revisión del equipo confirmada por el usuario; la fecha exacta de la reunión no fue informada. Se mantiene la fecha original del ADR (23-nov-2026).

La implementación está en `src/modules/identity/application/welcome-email.ts` y `SendWelcomeEmail`; las pruebas unitarias están en `welcome-email.spec.ts` y las pruebas HTTP de integración en `test/integration/welcome-email-http.spec.ts`. Estas cubren el envío una sola vez al verificar el correo, el contenido y que los datos de bienvenida no se filtran en la sesión. La actualización de `main` incluye el ajuste del contenido HTML/texto y sus pruebas.

**Conciliación de identificadores:** este ADR-036 del backend es «Correo de bienvenida». ADR-036 en la base oficial de Notion identifica el plan de compra; ese plan se conserva como ADR-034/ADR-035 en el backend. No son la misma decisión.
