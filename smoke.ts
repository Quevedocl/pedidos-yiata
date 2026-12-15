/**
 * Smoke test de consultas por rol contra el servidor de desarrollo.
 * Uso: pnpm tsx scripts/smoke.ts
 */
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:3000";

type Persona = "public" | "cliente" | "negocio" | "repartidor" | "admin";

const cookies: Record<Persona, string> = {
  public: "",
  cliente: "",
  negocio: "",
  repartidor: "",
  admin: "",
};

async function login(persona: Persona) {
  if (persona === "public") return;
  const response = await fetch(`${BASE}/api/trpc/auth.demoLogin`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ json: { persona } }),
  });
  const setCookies = response.headers.getSetCookie?.() ?? [];
  cookies[persona] = setCookies.map(raw => raw.split(";")[0]).join("; ");
}

async function query(persona: Persona, path: string, input: unknown = null) {
  const url = `${BASE}/api/trpc/${path}?input=${encodeURIComponent(JSON.stringify({ json: input }))}`;
  const response = await fetch(url, {
    headers: cookies[persona] ? { cookie: cookies[persona] } : {},
  });
  const body = await response.text();
  let ok = response.ok;
  let message = "";
  try {
    const parsed = JSON.parse(body);
    if (parsed.error) {
      ok = false;
      message = parsed.error.json?.message ?? "error";
    }
  } catch {
    ok = false;
    message = "respuesta no JSON";
  }
  console.log(`${ok ? "✓" : "✗"} ${persona.padEnd(10)} ${path} ${ok ? "" : `→ ${message.slice(0, 160)}`}`);
  return ok;
}

async function main() {
  for (const persona of Object.keys(cookies) as Persona[]) await login(persona);

  const checks: Array<[Persona, string, unknown?]> = [
    ["public", "catalog.home", {}],
    ["public", "catalog.business", { slug: "la-picada-del-puerto" }],
    ["public", "catalog.search", { q: "pizza" }],
    ["public", "catalog.zones"],
    ["public", "catalog.categories"],
    ["public", "catalog.publicCoupons"],
    ["cliente", "orders.mine"],
    ["cliente", "orders.active"],
    ["cliente", "account.addresses"],
    ["cliente", "account.tickets"],
    ["cliente", "catalog.favorites"],
    ["cliente", "auth.notifications"],
    ["negocio", "commerce.overview"],
    ["negocio", "commerce.orders", { includeClosed: true }],
    ["negocio", "commerce.menu"],
    ["negocio", "commerce.sales"],
    ["negocio", "commerce.recentCounts"],
    ["repartidor", "courier.dashboard"],
    ["repartidor", "courier.history"],
    ["repartidor", "courier.earnings"],
    ["admin", "admin.metrics"],
    ["admin", "admin.orders", { status: "all", limit: 10 }],
    ["admin", "admin.businesses", { status: "all" }],
    ["admin", "admin.couriers"],
    ["admin", "admin.customers"],
    ["admin", "admin.map"],
    ["admin", "admin.finance"],
    ["admin", "admin.coupons"],
    ["admin", "admin.support"],
    ["admin", "admin.audit"],
    ["admin", "admin.activity"],
    ["admin", "admin.counts"],
  ];

  let failures = 0;
  for (const [persona, path, input] of checks) {
    const ok = await query(persona, path, input);
    if (!ok) failures += 1;
  }
  console.log(`\n${checks.length - failures}/${checks.length} consultas OK`);
  process.exit(failures ? 1 : 0);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
