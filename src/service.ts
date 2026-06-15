import type { UserSvcPort, CatalogSvcPort, OrderSvcPort, PaymentSvcPort } from './ports.js';
import type { AdminStats } from './types.js';
import { UnauthorizedError } from './errors.js';

const ADMIN_KEY = process.env['ADMIN_KEY'] ?? 'hc-admin-dev-key';

export class AdminService {
  constructor(
    private userSvc:    UserSvcPort,
    private catalogSvc: CatalogSvcPort,
    private orderSvc:   OrderSvcPort,
    private paymentSvc: PaymentSvcPort,
  ) {}

  validateAdminKey(key: string | undefined): void {
    if (key !== ADMIN_KEY) throw new UnauthorizedError('Invalid admin key');
  }

  // ── Sellers ───────────────────────────────────────────────────────────────

  async listSellers(verified?: boolean)  { return this.userSvc.listSellers(verified); }
  async getSeller(id: string)            { return this.userSvc.getSeller(id); }
  async verifySeller(id: string)         { return this.userSvc.verifySeller(id); }
  async suspendSeller(id: string)        { return this.userSvc.suspendSeller(id); }

  // ── Products ──────────────────────────────────────────────────────────────

  async listProducts(status?: string)    { return this.catalogSvc.listProducts(status); }
  async verifyProduct(id: string)        { return this.catalogSvc.verifyProduct(id); }
  async rejectProduct(id: string)        { return this.catalogSvc.rejectProduct(id); }

  // ── Orders ────────────────────────────────────────────────────────────────

  async listOrders(status?: string)                        { return this.orderSvc.listOrders(status); }
  async cancelOrder(id: string, reason: string)            { return this.orderSvc.cancelOrder(id, reason); }

  // ── Payments ──────────────────────────────────────────────────────────────

  async refundPayment(paymentId: string, reason: string)   { return this.paymentSvc.refundPayment(paymentId, reason); }

  // ── Dashboard Stats ───────────────────────────────────────────────────────

  async getStats(): Promise<AdminStats> {
    const today = new Date().toISOString().slice(0, 10);

    const [allSellers, allProducts, allOrders] = await Promise.all([
      this.userSvc.listSellers(),
      this.catalogSvc.listProducts(),
      this.orderSvc.listOrders(),
    ]);

    const sellers  = allSellers  as Array<{ verified: boolean }>;
    const products = allProducts as Array<{ status: string }>;
    const orders   = allOrders   as Array<{ createdAt: string; total: number; status: string }>;

    const ordersToday   = orders.filter(o => o.createdAt?.startsWith(today) && o.status !== 'cancelled');
    const revenueToday  = ordersToday.reduce((s, o) => s + (o.total ?? 0), 0);

    return {
      totalSellers:        sellers.length,
      pendingVerification: sellers.filter(s => !s.verified).length,
      totalProducts:       products.length,
      activeProducts:      products.filter(p => p.status === 'active').length,
      totalOrders:         orders.length,
      ordersToday:         ordersToday.length,
      revenueToday,
    };
  }
}
