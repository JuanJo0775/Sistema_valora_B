import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import { writeFileSync } from 'node:fs';
import request from 'supertest';
import { PUSH_SENDER } from '../../src/modules/notifications';
import type { PushSender } from '../../src/modules/notifications/application/push-sender';
import type { Database } from '../../src/shared/database/database.module';
import { createEvent } from '../../src/shared/events';
import { signIn } from '../support/sign-in';

const NOTICES = 50;
// EC-09: al menos el 95 % de los avisos llega al servicio de push en 60 s o menos.
const EC_09_P95_MAX_MS = 60 * 1000;
// Intervalo real del repartidor en producción (render.yaml, .env.example).
const PRODUCTION_POLL_MS = '5000';

class TimedSender implements PushSender {
  sentAt: number[] = [];

  send(): Promise<'sent' | 'gone'> {
    this.sentAt.push(Date.now());
    return Promise.resolve('sent');
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ADR-044 (EC-09): 50 casos nuevos de moderación con el repartidor del outbox encendido a su intervalo
// real. Para cada uno se mide cuánto pasa desde que el hecho queda confirmado hasta que el módulo
// entrega el aviso al emisor de push. El emisor es de prueba: no incluye lo que tarda Google o Apple en
// aceptar el mensaje (eso lo mide el registro de producción).
describe('EC-09: latencia de 50 avisos a moderación (ADR-044)', () => {
  let app: INestApplication;
  let db: Database;
  let publish: (type: string) => Promise<void>;
  const sender = new TimedSender();
  const previousPollInterval = process.env['OUTBOX_POLL_INTERVAL_MS'];

  beforeAll(async () => {
    // El repartidor automático solo corre en esta prueba; las demás lo llaman a mano (issue #69).
    process.env['OUTBOX_POLL_INTERVAL_MS'] = PRODUCTION_POLL_MS;
    const { AppModule } = await import('../../src/app.module');
    const { configureApp } = await import('../../src/app.setup');
    const { DATABASE } = await import('../../src/shared/database/database.module');
    const { OutboxPublisher } = await import('../../src/shared/events');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PUSH_SENDER)
      .useValue(sender)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    db = app.get<Database>(DATABASE);
    publish = (type) =>
      db.transaction(async (tx) => {
        await app.get(OutboxPublisher).publish(tx, createEvent(type, 1, {}));
      });
    await db.execute(
      sql`truncate identity.email_verifications, identity.password_resets, identity.sessions, identity.accounts, notifications.push_subscriptions, notifications.sent_notices, shared.outbox, shared.processed_events`,
    );
    const moderator = await signIn(server, db, 'ec09-moderadora@correo.com', 'moderador');
    await request(server)
      .post('/v1/notifications/subscriptions')
      .set('Cookie', moderator.cookie)
      .set('X-CSRF-Token', moderator.csrfToken)
      .send({
        endpoint: 'https://push.example.net/ec09',
        keys: { p256dh: 'B' + 'A'.repeat(86), auth: 'a'.repeat(22) },
      })
      .expect(204);
  }, 60_000);

  afterAll(async () => {
    await app.close();
    if (previousPollInterval === undefined) delete process.env['OUTBOX_POLL_INTERVAL_MS'];
    else process.env['OUTBOX_POLL_INTERVAL_MS'] = previousPollInterval;
  });

  it('el p95 desde el hecho confirmado hasta el envío es de 60 s como máximo', async () => {
    const latencies: number[] = [];
    for (let i = 0; i < NOTICES; i += 1) {
      // El límite de un aviso por cola cada 5 minutos no es lo que se mide: se limpia entre casos.
      await db.execute(sql`truncate notifications.sent_notices`);
      // Llegada en un momento cualquiera del ciclo del repartidor.
      await sleep(Math.floor(Math.random() * Number(PRODUCTION_POLL_MS)));
      const before = sender.sentAt.length;
      await publish('StoreProposed');
      const committedAt = Date.now();
      while (sender.sentAt.length === before) {
        expect(Date.now() - committedAt).toBeLessThan(EC_09_P95_MAX_MS);
        await sleep(50);
      }
      latencies.push((sender.sentAt[before] ?? 0) - committedAt);
    }

    const sorted = [...latencies].sort((a, b) => a - b);
    const percentile = (p: number) => sorted[Math.ceil(sorted.length * p) - 1] ?? 0;
    const result = {
      notices: latencies.length,
      pollIntervalMs: Number(PRODUCTION_POLL_MS),
      minMs: sorted[0],
      p50Ms: percentile(0.5),
      p95Ms: percentile(0.95),
      maxMs: sorted.at(-1),
      latenciesMs: latencies,
    };
    const output = process.env['EC09_EVIDENCIA'];
    if (output) writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`);

    expect(latencies).toHaveLength(NOTICES);
    expect(result.p95Ms).toBeLessThanOrEqual(EC_09_P95_MAX_MS);
  }, 600_000);
});
