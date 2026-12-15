# Al Tiro — Arquitectura

## Stack y estructura

- React 19 + Vite + Tailwind 4 + componentes shadcn/ui, enrutamiento con `wouter`.
- Express + tRPC 11 + Drizzle ORM sobre MySQL gestionado (`DATABASE_URL`).
- Autenticación: sesión JWT HS256 firmada con `MANUS_JWT_SECRET` en cookie `altiro_session` (`SameSite=None; Secure`), y sesión Manus (`webdev_app_session`) como identidad alternativa. Acceso de demostración crea sesiones reales de usuarios semilla.
- Tiempo real por consultas reactivas (refetch 5–15 s según pantalla) y alertas sonoras/visuales; no depende de WebSockets para funcionar.
- Mapas: Leaflet + teselas OpenStreetMap, solo cuando hay coordenadas GPS reales. Sin clave de API.
- PWA: manifest propio, iconos, service worker de respaldo y página offline. `pwa.manifestMode = application_owned`.

### Estructura de carpetas

```
drizzle/schema.ts          Tablas MySQL (users, businesses, products, orders, …)
server/_core/              Contexto, cookies, sesión, servidor Express
server/routers.ts          Router raíz tRPC
server/routers/*.ts        auth, catalog, orders, commerce, courier, admin, account
server/services/*.ts       Reglas de pedido, geo/ETA, notificaciones, auditoría, liquidaciones
server/seed.ts             Datos semilla idempotentes (Quillota)
client/src/pages/          cliente, negocio, repartidor, admin
client/src/components/     UI compartida, carrito, mapa, línea de tiempo
client/src/lib/            trpc, formato CLP/fechas, carrito (localStorage), sonido
```

### Módulos del servidor

- `catalog`: comercios, categorías, productos, búsqueda, favoritos, cupones y cobertura por distancia (haversine).
- `orders`: creación idempotente, revalidación de precio/stock/horario, máquina de estados, ofertas a repartidores, GPS, código de entrega, cancelaciones y reembolsos simulados.
- `commerce`: panel del comercio (pedidos, menú, ventas, entregas, perfil) con aislamiento por `ownerUserId`.
- `courier`: disponibilidad, ofertas, aceptación atómica, ubicación y ganancias.
- `admin`: supervisión, comercios, repartidores, clientes, tarifas, liquidaciones, marketing, soporte, auditoría.
- `account`: perfil, direcciones, notificaciones y solicitudes (comercio/repartidor).

## Sistema de diseño

Estilos considerados: "brutalismo cálido de barrio" (0,07), "editorial culinario de revista" (0,06), "vidrio líquido futurista" (0,04). **Elegido: editorial cálido y táctil**, una mezcla del dinamismo de las apps de comida con la claridad de una guía local.

**Movimiento de diseño:** diseño de producto neo-suizo cálido, con superficies tintadas, tipografía compacta de alto contraste y microdetalles de mapa de barrio.

**Principios:** (1) una acción principal por pantalla; (2) información crítica (precio, despacho, ETA, estado) siempre visible antes de confirmar; (3) densidad amable: tarjetas grandes, mucho aire y jerarquía tipográfica clara; (4) honestidad operativa: cada estado muestra quién lo hizo y cuándo.

**Filosofía de color:** morado intenso `#5A23D6` como identidad y acción (confianza, cercanía nocturna de barrio); naranja `#FF7A1A` solo para promociones y llamados; verde `#12A150` éxito, ámbar `#E8A20C` advertencia, rojo `#DC2626` error; fondo marfil `#FBFAF8` con texto azul tinta `#171A2B`. Los estados siempre llevan texto además de color.

**Paradigma de layout:** app-shell móvil con barra inferior de cinco destinos y "hoja" de carrito flotante; en escritorio, el cliente se centra en una columna de contenido con panel de carrito fijo a la derecha y el comercio en dos columnas (menú + carrito). El panel de administración cambia a barra lateral en ≥1024 px y a tarjetas apiladas en el teléfono.

**Elementos distintivos:** (1) el rayo "al tiro" dentro del logo y como marca de velocidad en ETA; (2) píldoras de estado con punto pulsante; (3) patrón sutil de calles del barrio en las portadas.

**Filosofía de interacción:** táctil y directa; cada toque da feedback inmediato (presión, carga optimista), las acciones destructivas piden confirmación con motivo y las alertas del comercio no se pierden nunca.

**Animación:** 150–220 ms con `ease-out` para hojas y cambios de estado; pulso lento del punto "en vivo"; barrido de esqueleto en cargas; sin animaciones decorativas en el flujo del repartidor.

**Tipografía:** Sora 600/700 para títulos y cifras grandes (geométrica, con carácter); Inter 400/500/600 para interfaz y textos; escala móvil 12/14/16/20/28/40 px, con `font-feature-settings` tabular para precios.

**Esencia de marca:** el delivery de barrio que sí conoce tu esquina — para vecinos y comercios de Quillota — porque combina rapidez real con información transparente. Personalidad: cercana, resuelta, confiable.

**Voz:** frases cortas y concretas, sin promesas vacías. Ejemplos: "Tu pedido va al tiro" y "Lo que ves es lo que llega: precio, despacho y hora, sin sorpresas".

**Marca y logo:** logotipo "al tiro" en minúsculas con una tilde convertida en rayo morado; símbolo cuadrado redondeado morado con rayo blanco para iconos.

**Color de firma:** morado Al Tiro `#5A23D6`.
