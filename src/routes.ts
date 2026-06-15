import type { FastifyInstance, FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import type { AdminService } from './service.js';
import { verifySuspendSchema, refundSchema, cancelOrderSchema } from './schemas.js';
import { AppError } from './errors.js';

function handleError(err: unknown, reply: FastifyReply) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send({
      success: false,
      error: { type: err.name, title: err.message, status: err.statusCode },
    });
  }
  if (err instanceof ZodError) {
    return reply.status(400).send({
      success: false,
      error: { type: 'validation_error', title: 'Validation error', status: 400, detail: err.flatten().fieldErrors },
    });
  }
  console.error(err);
  return reply.status(500).send({ success: false, error: { type: 'internal_error', title: 'Internal server error', status: 500 } });
}

function adminKey(request: { headers: Record<string, string | string[] | undefined> }): string | undefined {
  return request.headers['x-admin-key'] as string | undefined;
}

export function registerAdminRoutes(app: FastifyInstance, service: AdminService) {

  // ── Dashboard ─────────────────────────────────────────────────────────────

  app.get('/v1/admin/stats', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const stats = await service.getStats();
      return reply.send({ success: true, data: stats });
    } catch (err) { return handleError(err, reply); }
  });

  // ── Sellers ───────────────────────────────────────────────────────────────

  app.get('/v1/admin/sellers', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { verified } = request.query as { verified?: string };
      const data = await service.listSellers(verified != null ? verified === 'true' : undefined);
      return reply.send({ success: true, data });
    } catch (err) { return handleError(err, reply); }
  });

  app.get('/v1/admin/sellers/:id', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { id } = request.params as { id: string };
      return reply.send({ success: true, data: await service.getSeller(id) });
    } catch (err) { return handleError(err, reply); }
  });

  app.post('/v1/admin/sellers/:id/verify', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { id } = request.params as { id: string };
      verifySuspendSchema.parse(request.body);
      return reply.send({ success: true, data: await service.verifySeller(id) });
    } catch (err) { return handleError(err, reply); }
  });

  app.post('/v1/admin/sellers/:id/suspend', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { id } = request.params as { id: string };
      return reply.send({ success: true, data: await service.suspendSeller(id) });
    } catch (err) { return handleError(err, reply); }
  });

  // ── Products ──────────────────────────────────────────────────────────────

  app.get('/v1/admin/products', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { status } = request.query as { status?: string };
      return reply.send({ success: true, data: await service.listProducts(status) });
    } catch (err) { return handleError(err, reply); }
  });

  app.post('/v1/admin/products/:id/verify', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { id } = request.params as { id: string };
      return reply.send({ success: true, data: await service.verifyProduct(id) });
    } catch (err) { return handleError(err, reply); }
  });

  app.post('/v1/admin/products/:id/reject', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { id } = request.params as { id: string };
      return reply.send({ success: true, data: await service.rejectProduct(id) });
    } catch (err) { return handleError(err, reply); }
  });

  // ── Orders ────────────────────────────────────────────────────────────────

  app.get('/v1/admin/orders', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { status } = request.query as { status?: string };
      return reply.send({ success: true, data: await service.listOrders(status) });
    } catch (err) { return handleError(err, reply); }
  });

  app.post('/v1/admin/orders/:id/cancel', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { id } = request.params as { id: string };
      const body = cancelOrderSchema.parse(request.body);
      return reply.send({ success: true, data: await service.cancelOrder(id, body.reason) });
    } catch (err) { return handleError(err, reply); }
  });

  // ── Payments ──────────────────────────────────────────────────────────────

  app.post('/v1/admin/payments/:paymentId/refund', async (request, reply) => {
    try {
      service.validateAdminKey(adminKey(request));
      const { paymentId } = request.params as { paymentId: string };
      const body = refundSchema.parse(request.body);
      return reply.send({ success: true, data: await service.refundPayment(paymentId, body.reason) });
    } catch (err) { return handleError(err, reply); }
  });
}
