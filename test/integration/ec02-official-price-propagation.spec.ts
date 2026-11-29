import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { sql } from 'drizzle-orm';
import { writeFileSync } from 'node:fs';
import request from 'supertest';
import { ImportCatalog } from '../../src/modules/catalog';
import { ImportEstablishments } from '../../src/modules/establishments';
import type { Database } from '../../src/shared/database/database.module';
import { seedReferencePrices } from '../support/reference-prices';
import { type SignedIn, signIn } from '../support/sign-in';

// Datos de prueba: solo existen dentro de esta prueba.
const storeId = 'c5555555-5555-4555-8555-555555555555';
const STORE = { lat: 4.5339, lng: -75.6811 };
const PRODUCTS = 10;
const ROUNDS = 5;
const REFERENCE_PRICE = 2600;
// RNF-002: el precio oficial anterior deja de verse como vigente en 5 minutos como máximo.
const RNF_002_MAX_MS = 5 * 60 * 1000;
// Intervalo real del repartidor en producción (render.yaml, .env.example).
const PRODUCTION_POLL_MS = '5000';
const productId = (i: number) => `c5666666-6666-4666-8666-00000000000${String(i)}`;
const presentationId = (i: number) => `c5777777-7777-4777-8777-00000000000${String(i)}`;

type Offer = { establishment: { id: string }; priceCop: number; source: string };

// ADR-023 (EC-02, RNF-002): 50 cambios de precio oficial con el repartidor del outbox encendido a su
// intervalo real. Para cada cambio se mide cuánto pasa desde la respuesta 200 del comercio hasta que
// la comparación muestra el precio nuevo. No incluye la caché del CDN de producción (ADR-031).
describe('EC-02: propagación de 50 cambios de precio oficial (ADR-023, RNF-002)', () => {
  let app: INestApplication;
  let server: Parameters<typeof request>[0];
  let db: Database;
  let merchant: SignedIn;
  const previousPollInterval = process.env['OUTBOX_POLL_INTERVAL_MS'];

  beforeAll(async () => {
    // El repartidor automático solo corre en esta prueba; las demás lo llaman a mano (issue #69).
    process.env['OUTBOX_POLL_INTERVAL_MS'] = PRODUCTION_POLL_MS;
    const { AppModule } = await import('../../src/app.module');
    const { configureApp } = await import('../../src/app.setup');
    const { DATABASE } = await import('../../src/shared/database/database.module');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Parameters<typeof request>[0];
    db = app.get<Database>(DATABASE);
    await db.execute(
      sql`truncate identity.email_verifications, identity.password_resets, identity.sessions, identity.role_changes, identity.accounts, commerce.merchant_claims, commerce.official_prices, comparison.official_prices, comparison.price_current, pricing.reports, reliability.observations, reliability.reputations, reliability.reputation_events, shared.outbox, shared.processed_events, establishments.establishments, catalog.presentations, catalog.products, catalog.product_aliases, catalog.wholesale_references`,
    );
    await app.get(ImportEstablishments).save({
      id: storeId,
      name: 'Tienda de la medición EC-02',
      type: 'barrio',
      ...STORE,
    });
    for (let i = 0; i < PRODUCTS; i += 1) {
      await app.get(ImportCatalog).save({
        id: productId(i),
        name: `Producto de la medición EC-02 ${String(i)}`,
        brand: 'Marca de prueba',
        categoryCode: 'grains-groceries',
        aliases: [],
        presentations: [{ id: presentationId(i), quantity: 500, unit: 'g', packCount: 1 }],
      });
    }
    // ADR-037: el precio oficial se compara con otras tres tiendas del municipio.
    await seedReferencePrices(app, {
      idPrefix: 'c5000001',
      presentationIds: Array.from({ length: PRODUCTS }, (_, i) => presentationId(i)),
      priceCop: REFERENCE_PRICE,
      near: STORE,
    });
    merchant = await signIn(server, db, 'comercio-ec02@correo.com');
    await request(server)
      .post('/v1/commerce/claims')
      .set('Cookie', merchant.cookie)
      .set('X-CSRF-Token', merchant.csrfToken)
      .send({
        establishmentId: storeId,
        responsibleName: 'Rosa Gómez',
        phone: '3001234567',
        acceptedTermsVersion: '2026-11',
        location: { lat: STORE.lat + 0.00018, lng: STORE.lng },
      })
      .expect(201);
  });

  afterAll(async () => {
    await app.close();
    if (previousPollInterval === undefined) delete process.env['OUTBOX_POLL_INTERVAL_MS'];
    else process.env['OUTBOX_POLL_INTERVAL_MS'] = previousPollInterval;
  });

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const publish = (i: number, priceCop: number) =>
    request(server)
      .put('/v1/commerce/prices')
      .set('Cookie', merchant.cookie)
      .set('X-CSRF-Token', merchant.csrfToken)
      .send({ presentationId: presentationId(i), priceCop });
  const showsOfficial = async (i: number, priceCop: number): Promise<boolean> => {
    const response = await request(server)
      .get(`/v1/products/${productId(i)}/comparison`)
      .query({ lat: String(STORE.lat), lng: String(STORE.lng) })
      .expect(200);
    const results = (response.body as { results: Offer[] }).results;
    return results.some(
      (offer) =>
        offer.establishment.id === storeId &&
        offer.source === 'oficial' &&
        offer.priceCop === priceCop,
    );
  };
  // Espera a que cada cambio se vea y devuelve, por cambio, los milisegundos desde su respuesta 200.
  const waitVisible = async (
    changes: { i: number; priceCop: number; publishedAt: number }[],
  ): Promise<number[]> => {
    const latencies = new Map<number, number>();
    const startedAt = Math.min(...changes.map((change) => change.publishedAt));
    while (latencies.size < changes.length) {
      for (const change of changes) {
        if (latencies.has(change.i)) continue;
        if (await showsOfficial(change.i, change.priceCop)) {
          latencies.set(change.i, performance.now() - change.publishedAt);
        }
      }
      if (performance.now() - startedAt > RNF_002_MAX_MS) break;
      await sleep(100);
    }
    return changes.map((change) => latencies.get(change.i) ?? Number.POSITIVE_INFINITY);
  };

  it('los 50 cambios se ven en la comparación antes de 5 minutos', async () => {
    // El rol «comercio» llega por el evento MerchantVerified, que entrega el propio repartidor.
    let firstPublish = await publish(0, REFERENCE_PRICE);
    while (firstPublish.status === 403) {
      await sleep(250);
      firstPublish = await publish(0, REFERENCE_PRICE);
    }
    expect(firstPublish.status).toBe(200);
    // Precio inicial de cada producto: no se mide, solo deja un oficial vigente para cambiarlo.
    const baseline = [{ i: 0, priceCop: REFERENCE_PRICE, publishedAt: performance.now() }];
    for (let i = 1; i < PRODUCTS; i += 1) {
      await publish(i, REFERENCE_PRICE).expect(200);
      baseline.push({ i, priceCop: REFERENCE_PRICE, publishedAt: performance.now() });
    }
    await waitVisible(baseline);

    const latencies: number[] = [];
    for (let round = 1; round <= ROUNDS; round += 1) {
      const changes: { i: number; priceCop: number; publishedAt: number }[] = [];
      for (let i = 0; i < PRODUCTS; i += 1) {
        const priceCop = REFERENCE_PRICE + round * 20 + i;
        await publish(i, priceCop).expect(200);
        changes.push({ i, priceCop, publishedAt: performance.now() });
      }
      latencies.push(...(await waitVisible(changes)));
    }

    const sorted = [...latencies].sort((a, b) => a - b);
    // Percentil por el método del rango más cercano.
    const percentile = (p: number) =>
      sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)] ?? Number.POSITIVE_INFINITY;
    const p95 = percentile(0.95);
    const max = percentile(1);
    const evidencePath = process.env['EC02_EVIDENCIA'];
    if (evidencePath) {
      writeFileSync(
        evidencePath,
        `${JSON.stringify(
          {
            measuredAt: new Date().toISOString(),
            changes: latencies.length,
            outboxPollIntervalMs: Number(PRODUCTION_POLL_MS),
            minMs: Math.round(percentile(0)),
            p50Ms: Math.round(percentile(0.5)),
            p95Ms: Math.round(p95),
            maxMs: Math.round(max),
            latenciesMs: latencies.map((ms) => Math.round(ms)),
          },
          null,
          2,
        )}\n`,
      );
    }

    expect(latencies).toHaveLength(PRODUCTS * ROUNDS);
    expect(max).toBeLessThanOrEqual(RNF_002_MAX_MS);
  }, 180_000);
});
