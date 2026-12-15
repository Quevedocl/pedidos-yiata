# Progreso Al Tiro (app delivery Quillota)

Proyecto: /home/ubuntu/altiro (webdev, server+database MySQL gestionada). Preview puerto 3000. Comando dev `pnpm dev`.
Env para terminal: `source /var/lib/manus/addon-projects/fbcb0986d37aff790499bdff68932c8d92d57aaf04d63df87b0f2651029a48f8.env`.
Semilla: `pnpm tsx server/seed.ts` (falta agregar script "seed" a package.json y ejecutarla).

## Imágenes generadas (rutas públicas, usar tal cual)
- hero: /manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-1.webp
- picada: .../8r7WKCPUZwPgmDGoKPBk8F/image-2.webp
- pizzeria: .../image-3.webp
- sushi: .../image-4.webp
- panaderia: .../image-5.webp
- almacen: /manus-storage/public/async-images/ayzGwCJhCoujWIzNsMvSZV/image-1.webp
- petshop: .../ayzGwCJhCoujWIzNsMvSZV/image-2.webp
- completo: .../image-3.webp
- cafe: .../image-4.webp
- empanada: .../image-5.webp

## Hecho
- docs: requirements.md, architecture.md (diseño: editorial cálido, morado #5A23D6, naranja #FF7A1A, Sora+Inter).
- drizzle/schema.ts (20 tablas) + migración 0001 aplicada.
- server: _core/session.ts, context.ts (sesión propia altiro_session + Manus), trpc.ts (business/courier/admin procedures), services/geo.ts, notify.ts, orders.ts, seed.ts, routers/{auth,catalog,orders,commerce,courier,admin,account}.ts, routers.ts.
- client base: index.html (fonts/PWA), index.css tema, lib/format.ts, sound.ts, cart.tsx, hooks/useSession.ts.
- componentes: Bits (Logo, StatusPill, Stat, EmptyState, PageHeader...), ClientShell (nav + notificaciones), BusinessCard, MapView (Leaflet OSM), OrderParts (timeline/items/totals), ProductSheet, CartSheet/CartBar.
- páginas: client/Login, Home, Search, Business, Checkout, OrderTracking, Orders, Favorites.

## Falta
1. client pages: Account, Join, NotFound ok; business/{BusinessApp,BusinessMenu,BusinessSales,BusinessSettings}; courier/{CourierApp,CourierHistory,CourierEarnings,CourierProfile}; admin/{AdminLayout,AdminOverview,AdminOrders,AdminBusinesses,AdminCouriers,AdminCustomers,AdminMap,AdminFinance,AdminMarketing,AdminSupport,AdminSecurity}.
2. App.tsx rutas lazy + main.tsx (unauthorized → /login, CartProvider).
3. useAuth.ts/_core hooks: adaptar a {user,...}; borrar DashboardLayout.tsx, ManusDialog.tsx, ComponentShowcase.tsx si estorban; client/src/pages/Home.tsx del starter sobra.
4. public/: manifest.webmanifest, icons 192/512, sw.js, offline.html, manus-routes.json.
5. app.config.ts logoUrl; pwa manifestMode application_owned.
6. pnpm check, tests (vitest) para reglas de pedido, seed, dev server, checkpoint, publish.

## Decisiones
- Login: Manus OAuth (startLogin) + demoLogin por persona (cliente/negocio/repartidor/admin, openIds demo:*).
- Pago en línea simulado (no tarjetas reales). Delivery plataforma solo si hay repartidor online y cobertura.
- Polling 5-15s en pantallas activas. Mapa solo con GPS real.
