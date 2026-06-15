# admin-svc Implementation Guide

## Overview
Thin proxy service that provides a single secured admin interface over all HarvestConnect microservices. No persistent state of its own — all reads and writes are forwarded to downstream services. Runs on **port 3009**.

---

## Stack
| Item | Version |
|------|---------|
| Fastify | ^5.8.5 |
| Zod | ^4.4.3 |
| TypeScript | ^6.0.3 |

---

## Architecture

```
routes.ts  →  service.ts  →  ports.ts
                              ├── UserSvcPort    (user-svc :3002)
                              ├── CatalogSvcPort (catalog-svc :3003)
                              ├── OrderSvcPort   (order-svc :3004)
                              └── PaymentSvcPort (payment-svc :3005)
```

No repository — admin-svc has no persistent state.

---

## Key Design Decisions

### Admin Key Auth
Every route calls `service.validateAdminKey(request.headers['x-admin-key'])` first. Invalid or missing key → `401 Unauthorized`. Dev key: `hc-admin-dev-key`. Override via `ADMIN_KEY` env var.

### Thin Proxy
`service.ts` methods are direct delegations to port methods. Business logic lives in downstream services. admin-svc adds only:
- Authentication gate
- Response envelope normalization
- Dashboard stats aggregation

### Dashboard Stats Fan-Out
`getStats()` calls `listSellers()`, `listProducts()`, and `listOrders()` in parallel via `Promise.all()`. Stats derived in-process from the returned arrays (no extra network calls). Fields: `totalSellers`, `pendingVerification`, `totalProducts`, `activeProducts`, `totalOrders`, `ordersToday`, `revenueToday` (paise).

### Fake Port Data
All `Fake*Port` implementations carry realistic seed data so admin-svc can run standalone in dev:
- `FakeUserSvcPort`: 3 verified sellers + 1 unverified `seller-NEW`
- `FakeCatalogSvcPort`: empty product list (returns `[]`)
- `FakeOrderSvcPort`: empty order list
- `FakePaymentSvcPort`: returns mocked refund response

---

## API Routes

| Method | Path | Description |
|--------|------|-------------|
| GET | `/v1/admin/stats` | Dashboard stats (fan-out to all services) |
| GET | `/v1/admin/sellers` | List all sellers (filter: `?verified=true/false`) |
| GET | `/v1/admin/sellers/:id` | Get seller detail |
| POST | `/v1/admin/sellers/:id/verify` | Verify a seller |
| POST | `/v1/admin/sellers/:id/suspend` | Suspend a seller |
| GET | `/v1/admin/products` | List all products (filter: `?status=`) |
| POST | `/v1/admin/products/:id/verify` | Verify a product |
| POST | `/v1/admin/products/:id/reject` | Reject + archive a product |
| GET | `/v1/admin/orders` | List all orders (filter: `?status=`) |
| POST | `/v1/admin/orders/:id/cancel` | Force-cancel an order |
| POST | `/v1/admin/payments/:paymentId/refund` | Trigger refund |

---

## Environment Variables

| Var | Default | Effect |
|-----|---------|--------|
| `ADMIN_KEY` | `hc-admin-dev-key` | Admin auth key for `X-Admin-Key` header |
| `USER_SVC_URL` | _(unset)_ | When set, switches to `HttpUserSvcPort` |
| `CATALOG_SVC_URL` | _(unset)_ | When set, switches to `HttpCatalogSvcPort` |
| `ORDER_SVC_URL` | _(unset)_ | When set, switches to `HttpOrderSvcPort` |
| `PAYMENT_SVC_URL` | _(unset)_ | When set, switches to `HttpPaymentSvcPort` |
| `PORT` | `3009` | Listening port |

---

## Files & Responsibilities

| File | Responsibility |
|------|----------------|
| `src/types.ts` | `AdminStats` interface |
| `src/schemas.ts` | Zod schemas: verifySuspend, refund, cancelOrder |
| `src/errors.ts` | `AppError` hierarchy |
| `src/ports.ts` | `UserSvcPort`, `CatalogSvcPort`, `OrderSvcPort`, `PaymentSvcPort` + Fake/Http impls |
| `src/service.ts` | `AdminService` — auth validation, delegation, stats fan-out |
| `src/routes.ts` | Route registration + `handleError` |
| `src/server.ts` | Dependency wiring, port 3009 |

---

## Changes Required When Real Services Are Available

### Any downstream service available
| Env Var | Unlocks |
|---------|---------|
| `USER_SVC_URL=http://localhost:3002` | Real seller management via user-svc |
| `CATALOG_SVC_URL=http://localhost:3003` | Real product management via catalog-svc |
| `ORDER_SVC_URL=http://localhost:3004` | Real order management via order-svc |
| `PAYMENT_SVC_URL=http://localhost:3005` | Real refunds via payment-svc |

No code changes required — set the env var and restart.

### Auth Upgrade (JWT-based admin auth)
| File | Change |
|------|--------|
| `src/service.ts` | Replace `validateAdminKey` with a JWT verify call to auth-svc |
| `src/ports.ts` | Add `AuthSvcPort` with `verifyToken(token)` |
| `src/server.ts` | Wire `AUTH_SVC_URL` env var |
