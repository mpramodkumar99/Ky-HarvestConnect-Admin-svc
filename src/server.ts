import Fastify from 'fastify';
import cors from '@fastify/cors';
import {
  FakeUserSvcPort,    HttpUserSvcPort,
  FakeCatalogSvcPort, HttpCatalogSvcPort,
  FakeOrderSvcPort,   HttpOrderSvcPort,
  FakePaymentSvcPort, HttpPaymentSvcPort,
} from './ports.js';
import { AdminService } from './service.js';
import { registerAdminRoutes } from './routes.js';

async function start() {
  const app = Fastify({ logger: true });
  await app.register(cors, { origin: true });

  // ── Dependency wiring ─────────────────────────────────────────────────────
  // Each env var enables the real HTTP port; omit it for fake (dev standalone mode)
  const userSvc    = process.env['USER_SVC_URL']    ? new HttpUserSvcPort(process.env['USER_SVC_URL'])       : new FakeUserSvcPort();
  const catalogSvc = process.env['CATALOG_SVC_URL'] ? new HttpCatalogSvcPort(process.env['CATALOG_SVC_URL']) : new FakeCatalogSvcPort();
  const orderSvc   = process.env['ORDER_SVC_URL']   ? new HttpOrderSvcPort(process.env['ORDER_SVC_URL'])     : new FakeOrderSvcPort();
  const paymentSvc = process.env['PAYMENT_SVC_URL'] ? new HttpPaymentSvcPort(process.env['PAYMENT_SVC_URL']) : new FakePaymentSvcPort();

  const service = new AdminService(userSvc, catalogSvc, orderSvc, paymentSvc);
  registerAdminRoutes(app, service);

  app.get('/health', async () => ({ status: 'ok', service: 'admin-svc' }));

  const PORT = 3009;
  await app.listen({ port: PORT, host: '0.0.0.0' });
  console.log(`admin-svc running on http://localhost:${PORT}`);
}

start().catch((err) => { console.error(err); process.exit(1); });
