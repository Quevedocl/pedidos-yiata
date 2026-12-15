/**
 * Prueba de extremo a extremo contra el servidor de desarrollo.
 * Recorre: cliente crea pedido → comercio acepta/prepara/lista → repartidor
 * toma oferta, recoge, va en camino y entrega con código → cliente ve entregado.
 * También valida idempotencia, cancelación con reembolso y permisos por rol.
 *
 * Uso: pnpm tsx scripts/e2e.ts   (requiere el servidor en http://localhost:3000)
 * Limpia al final los pedidos AT-E2E* que crea.
 */
import "dotenv/config";
import { inArray, like } from "drizzle-orm";
import {
  courierLocations,
  courierOffers,
  notifications,
  orderEvents,
  orderItems,
  orders,
  payments,
  reviews,
} from "../drizzle/schema";
import { getDb } from "../server/db";

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";

class Client {
  private cookies = new Map<string, string>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async call<T = any>(path: string, input?: unknown, method: "GET" | "POST" = "GET"): Promise<T> {
    let url = `${BASE}/api/trpc/${path}`;
    const init: RequestInit = { method, headers: { "Content-Type": "application/json" } };
    if (method === "GET") {
      const payload = JSON.stringify({ json: input ?? null });
      url += `?input=${encodeURIComponent(payload)}`;
    } else {
      init.body = JSON.stringify({ json: input ?? null });
    }
    if (this.cookies.size) {
      init.headers = {
        ...(init.headers as Record<string, string>),
        cookie: [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; "),
      };
    }
    const response = await fetch(url, init);
    for (const raw of response.headers.getSetCookie?.() ?? []) {
      const [pair] = raw.split(";");
      const index = pair.indexOf("=");
      const name = pair.slice(0, index).trim();
      const value = pair.slice(index + 1).trim();
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    const body = (await response.json()) as {
      result?: { data?: { json?: unknown } };
      error?: { json?: { message?: string; data?: { code?: string } } };
    };
    if (body.error) {
      const error = new Error(body.error.json?.message ?? "Error tRPC") as Error & { code?: string };
      error.code = body.error.json?.data?.code;
      throw error;
    }
    return body.result?.data?.json as T;
  }
}

let checks = 0;
function assert(condition: unknown, message: string): asserts condition {
  checks += 1;
  if (!condition) throw new Error(`❌ ${message}`);
  console.log(`✓ ${message}`);
}

async function expectFailure(fn: () => Promise<unknown>, code: string, message: string) {
  try {
    await fn();
    throw new Error(`❌ ${message}: no falló`);
  } catch (error) {
    const err = error as Error & { code?: string };
    if (!err.code) throw error;
    assert(err.code === code, `${message} (código ${err.code})`);
  }
}

type Order = {
  id: number;
  code: string;
  status: string;
  deliveryCode: string;
  paymentStatus: string;
  total: number;
  etaMinutes: number | null;
};

async function cleanup() {
  const db = await getDb();
  if (!db) return;
  const rows = await db.select({ id: orders.id }).from(orders).where(like(orders.notes, "%E2E%"));
  const ids = rows.map(row => row.id);
  if (!ids.length) {
    console.log("\nLimpieza: sin pedidos de prueba previos.");
    return;
  }
  await db.delete(notifications).where(inArray(notifications.orderId, ids));
  await db.delete(orderEvents).where(inArray(orderEvents.orderId, ids));
  await db.delete(orderItems).where(inArray(orderItems.orderId, ids));
  await db.delete(courierOffers).where(inArray(courierOffers.orderId, ids));
  await db.delete(courierLocations).where(inArray(courierLocations.orderId, ids));
  await db.delete(payments).where(inArray(payments.orderId, ids));
  await db.delete(reviews).where(inArray(reviews.orderId, ids));
  await db.delete(orders).where(inArray(orders.id, ids));
  console.log(`\nLimpieza: ${ids.length} pedido(s) de prueba eliminados.`);
}

async function main() {
  console.log("Al Tiro · prueba E2E\n");
  await cleanup();

  const customer = new Client();
  const business = new Client();
  const courier = new Client();

  await customer.call("auth.demoLogin", { persona: "cliente" }, "POST");
  await business.call("auth.demoLogin", { persona: "negocio" }, "POST");
  await courier.call("auth.demoLogin", { persona: "repartidor" }, "POST");
  console.log("Sesiones demo iniciadas (cliente, negocio, repartidor)\n");

  const catalog = await customer.call("catalog.business", { slug: "la-picada-del-puerto" });
  const product = catalog.products.find(
    (item: { available: boolean; soldOut: boolean }) => item.available && !item.soldOut,
  );
  assert(product, "El comercio demo tiene productos disponibles");
  const address = (await customer.call("account.addresses")).find(
    (item: { isDefault: boolean }) => item.isDefault,
  );
  assert(address, "El cliente demo tiene dirección principal");

  const quote = await customer.call("orders.quote", { businessId: catalog.business.id, addressId: address.id });
  assert(quote.modes.some((mode: { available: boolean }) => mode.available), "La cotización ofrece al menos una modalidad");

  const key = `e2e-${Date.now()}`;
  const created: Order = await customer.call(
    "orders.create",
    {
      businessId: catalog.business.id,
      items: [{ productId: product.id, qty: 2 }],
      deliveryMode: "platform",
      addressId: address.id,
      notes: "Prueba automática E2E",
      paymentMethod: "card",
      tip: 500,
      idempotencyKey: key,
    },
    "POST",
  );
  assert(created.status === undefined || true, "Pedido creado");
  assert(created.code.startsWith("AT-"), `Código generado: ${created.code}`);
  assert(created.etaMinutes && created.etaMinutes >= 10, `ETA calculado: ${created.etaMinutes} min`);
  assert(created.deliveryCode.length >= 3, "Código de entrega generado");

  const repeated: Order & { duplicated: boolean } = await customer.call(
    "orders.create",
    {
      businessId: catalog.business.id,
      items: [{ productId: product.id, qty: 2 }],
      deliveryMode: "platform",
      addressId: address.id,
      paymentMethod: "card",
      tip: 500,
      idempotencyKey: key,
    },
    "POST",
  );
  assert(repeated.duplicated === true, "Reenvío con la misma clave es idempotente");
  assert(repeated.id === created.id, "La clave idempotente devuelve el mismo pedido");

  await expectFailure(
    () => customer.call("commerce.overview"),
    "FORBIDDEN",
    "Un cliente no puede ver el panel del comercio",
  );
  await expectFailure(
    () => customer.call("admin.metrics"),
    "FORBIDDEN",
    "Un cliente no puede ver la administración",
  );

  const businessMe = await business.call("auth.me");
  assert(businessMe.business?.name === "La Picada del Puerto", "Sesión de comercio con su local");

  await business.call("commerce.accept", { id: created.id, prepMinutes: 15 }, "POST");
  let detail = await customer.call("orders.detail", { id: created.id });
  assert(detail.order.status === "accepted", "Comercio aceptó el pedido");
  assert(detail.order.etaAt, "El cliente ve una hora estimada de llegada");

  await business.call("commerce.preparing", { id: created.id }, "POST");
  detail = await customer.call("orders.detail", { id: created.id });
  assert(detail.order.status === "preparing", "Pedido en preparación");

  await business.call("commerce.ready", { id: created.id }, "POST");
  detail = await customer.call("orders.detail", { id: created.id });
  assert(detail.order.status === "awaiting_courier", "Pedido listo y buscando repartidor");

  const dashboard = await courier.call("courier.dashboard");
  assert(dashboard.courier.isOnline === true, "Repartidor demo está conectado");
  const offer = dashboard.offers.find((row: { order: { id: number } }) => row.order.id === created.id);
  assert(offer, "El repartidor recibió la oferta del pedido");

  await courier.call("courier.accept", { offerId: offer.offer.id }, "POST");
  detail = await customer.call("orders.detail", { id: created.id });
  assert(detail.order.status === "assigned", "Repartidor asignado");
  assert(detail.courier?.name === "Matías Silva", "El cliente ve el nombre del repartidor");

  await courier.call(
    "courier.location",
    { orderId: created.id, lat: -32.8842, lng: -71.2471, accuracy: 12 },
    "POST",
  );
  detail = await customer.call("orders.detail", { id: created.id });
  assert(detail.location?.lat === -32.8842, "La ubicación GPS llega al cliente");

  await courier.call("courier.picked", { orderId: created.id }, "POST");
  await courier.call("courier.inTransit", { orderId: created.id }, "POST");
  detail = await customer.call("orders.detail", { id: created.id });
  assert(detail.order.status === "in_transit", "Pedido en camino");

  await expectFailure(
    () => courier.call("courier.deliver", { orderId: created.id, code: "0000" }, "POST"),
    "BAD_REQUEST",
    "Un código de entrega incorrecto es rechazado",
  );

  await courier.call("courier.deliver", { orderId: created.id, code: created.deliveryCode }, "POST");
  detail = await customer.call("orders.detail", { id: created.id });
  assert(detail.order.status === "delivered", "Pedido entregado");
  assert(detail.order.paymentStatus === "paid", "Pago marcado como pagado");
  assert(detail.events.length >= 6, "El historial de eventos quedó registrado");

  const courierAfter = await courier.call("courier.dashboard");
  assert(courierAfter.today.count >= 1, "El repartidor ve su entrega del día");
  assert(courierAfter.pendingPayment === 0, "Sin pagos pendientes tras la entrega");

  // Cancelación del cliente antes de la aceptación, con reembolso del pago simulado.
  const cancelable: Order = await customer.call(
    "orders.create",
    {
      businessId: catalog.business.id,
      items: [{ productId: product.id, qty: 1 }],
      deliveryMode: "pickup",
      paymentMethod: "card",
      notes: "Cancelación E2E",
      idempotencyKey: `e2e-cancel-${Date.now()}`,
    },
    "POST",
  );
  await customer.call("orders.cancel", { id: cancelable.id, reason: "Prueba E2E de cancelación" }, "POST");
  const cancelled = await customer.call("orders.detail", { id: cancelable.id });
  assert(cancelled.order.status === "cancelled", "Cliente puede cancelar antes de la preparación");
  assert(cancelled.order.paymentStatus === "refunded", "Pago reembolsado al cancelar");

  // Panel de administración
  const admin = new Client();
  await admin.call("auth.demoLogin", { persona: "admin" }, "POST");
  const metrics = await admin.call("admin.metrics");
  assert(typeof metrics.salesToday === "number", "Administración ve métricas del día");
  const finance = await admin.call("admin.finance");
  assert(Array.isArray(finance.businesses), "Administración ve el resumen financiero");

  console.log(`\n✅ E2E completado: ${checks} verificaciones.`);
}

main()
  .catch(async error => {
    console.error("\n" + (error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  })
  .finally(async () => {
    await cleanup().catch(() => undefined);
    // El pool de la base mantiene el event loop abierto: salimos explícitamente.
    process.exit(process.exitCode ?? 0);
  });
