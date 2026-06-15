// admin-svc is a thin proxy — all state lives in downstream services.
// Each port wraps one downstream service. Fake implementations return
// realistic in-memory data for dev without real services running.

// ── USER-SVC PORT ─────────────────────────────────────────────────────────────

export interface UserSvcPort {
  listSellers(verified?: boolean): Promise<unknown[]>;
  getSeller(id: string): Promise<unknown>;
  verifySeller(id: string): Promise<unknown>;
  suspendSeller(id: string): Promise<unknown>;
}

export class FakeUserSvcPort implements UserSvcPort {
  private sellers = [
    { id: 'seller-112', name: 'Desi Dairy Armoor', type: 'dairy', verified: true,   phone: '+919000000112' },
    { id: 'seller-113', name: 'Amma Kitchen',       type: 'homefood', verified: true, phone: '+919000000113' },
    { id: 'seller-105', name: 'Spice Route Nizamabad', type: 'farmer', verified: true, phone: '+919000000105' },
    { id: 'seller-NEW', name: 'New Vendor',         type: 'artisan', verified: false, phone: '+919000000999' },
  ];

  async listSellers(verified?: boolean) {
    return verified == null ? this.sellers : this.sellers.filter(s => s.verified === verified);
  }
  async getSeller(id: string) { return this.sellers.find(s => s.id === id) ?? null; }
  async verifySeller(id: string) {
    const s = this.sellers.find(s => s.id === id);
    if (s) s.verified = true;
    return s;
  }
  async suspendSeller(id: string) {
    const s = this.sellers.find(s => s.id === id);
    if (s) s.verified = false;
    return s;
  }
}

export class HttpUserSvcPort implements UserSvcPort {
  constructor(private baseUrl: string) {}

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const res  = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'hc-admin-dev-key', ...(init?.headers ?? {}) },
    });
    const body = await res.json() as { success: boolean; data: T };
    if (!body.success) throw new Error(`user-svc error on ${path}`);
    return body.data;
  }

  async listSellers(verified?: boolean) {
    const qs = verified != null ? `?verified=${verified}` : '';
    return this.call<unknown[]>(`/v1/sellers${qs}`);
  }
  async getSeller(id: string) { return this.call<unknown>(`/v1/sellers/${id}`); }
  async verifySeller(id: string)  { return this.call<unknown>(`/v1/sellers/${id}/verify`, { method: 'PATCH', body: '{}' }); }
  async suspendSeller(id: string) { return this.call<unknown>(`/v1/sellers/${id}`, { method: 'PATCH', body: JSON.stringify({ verified: false }) }); }
}

// ── CATALOG-SVC PORT ──────────────────────────────────────────────────────────

export interface CatalogSvcPort {
  listProducts(status?: string): Promise<unknown[]>;
  verifyProduct(id: string): Promise<unknown>;
  rejectProduct(id: string): Promise<unknown>;
}

export class FakeCatalogSvcPort implements CatalogSvcPort {
  async listProducts()            { return []; }
  async verifyProduct(id: string) { return { id, isVerified: true }; }
  async rejectProduct(id: string) { return { id, isVerified: false, status: 'archived' }; }
}

export class HttpCatalogSvcPort implements CatalogSvcPort {
  constructor(private baseUrl: string) {}

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const res  = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
    const body = await res.json() as { success: boolean; data: T };
    return body.data;
  }

  async listProducts(status?: string) {
    const qs = status ? `?status=${status}` : '';
    return this.call<unknown[]>(`/v1/products${qs}`);
  }
  async verifyProduct(id: string) {
    return this.call<unknown>(`/v1/products/${id}`, { method: 'PATCH', body: JSON.stringify({ isVerified: true }) });
  }
  async rejectProduct(id: string) {
    return this.call<unknown>(`/v1/products/${id}`, { method: 'PATCH', body: JSON.stringify({ isVerified: false, status: 'archived' }) });
  }
}

// ── ORDER-SVC PORT ────────────────────────────────────────────────────────────

export interface OrderSvcPort {
  listOrders(status?: string): Promise<unknown[]>;
  cancelOrder(id: string, reason: string): Promise<unknown>;
}

export class FakeOrderSvcPort implements OrderSvcPort {
  async listOrders() { return []; }
  async cancelOrder(id: string) { return { id, status: 'cancelled' }; }
}

export class HttpOrderSvcPort implements OrderSvcPort {
  constructor(private baseUrl: string) {}

  private async call<T>(path: string, init?: RequestInit): Promise<T> {
    const res  = await fetch(`${this.baseUrl}${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
    const body = await res.json() as { success: boolean; data: T };
    return body.data;
  }

  async listOrders(status?: string) {
    const qs = status ? `?status=${status}` : '';
    return this.call<unknown[]>(`/v1/orders${qs}`);
  }
  async cancelOrder(id: string, reason: string) {
    return this.call<unknown>(`/v1/orders/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
  }
}

// ── PAYMENT-SVC PORT ──────────────────────────────────────────────────────────

export interface PaymentSvcPort {
  refundPayment(paymentId: string, reason: string): Promise<unknown>;
}

export class FakePaymentSvcPort implements PaymentSvcPort {
  async refundPayment(paymentId: string) { return { id: paymentId, status: 'refunded' }; }
}

export class HttpPaymentSvcPort implements PaymentSvcPort {
  constructor(private baseUrl: string) {}

  async refundPayment(paymentId: string, reason: string): Promise<unknown> {
    const res  = await fetch(`${this.baseUrl}/v1/payments/${paymentId}/refund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason }),
    });
    const body = await res.json() as { success: boolean; data: unknown };
    return body.data;
  }
}
