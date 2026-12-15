# Al Tiro — Requisitos del producto

Plataforma de delivery local, mobile-first, derivada del "Plan maestro / Plataforma de delivery local" (v1.0, diciembre 2026). Una sola localidad inicial (Quillota, Región de Valparaíso) con arquitectura preparada para más zonas.

## Principios no negociables

- Mobile-first: cliente y comercio operan 100 % desde el teléfono; el panel administrativo se adapta a teléfono y escritorio.
- No prometer una modalidad de entrega sin capacidad real: si no hay cobertura o repartidores, se ofrecen alternativas (retiro) o se bloquea la opción.
- No fingir GPS: el seguimiento en mapa solo aparece cuando existe una ubicación real del repartidor con su hora de actualización; si no, se muestran estados manuales.
- No almacenar datos de tarjetas: el pago en línea de esta versión es una simulación de proveedor, se registra solo marca/últimos 4 dígitos ficticios.
- Aislamiento entre comercios: cada comercio solo ve sus pedidos, menú, ventas y liquidaciones.
- Todo movimiento económico queda registrado (pedido, pago, comisión, liquidación) y las acciones sensibles quedan auditadas con usuario, fecha y motivo.
- Carrito de un solo comercio por pedido.

## Interfaces

### 1. Cliente

- Inicio: dirección de entrega seleccionada, saludo, buscador, banners, categorías (restaurantes, almacenes, panaderías, mascotas, otras tiendas), comercios cerca, pedido activo y favoritos.
- Buscar: por nombre de comercio o producto, filtros por categoría, disponibilidad, envío y orden (cercanía, valoración, tiempo).
- Perfil de comercio: portada, descripción, horario, cobertura, calificación, políticas, modalidades disponibles y menú por categorías.
- Producto: foto, descripción, precio, tamaños/extras/opciones obligatorias, observaciones y disponibilidad.
- Carrito: cantidades, notas, cupón, subtotal, despacho y total; revalidación de precios/disponibilidad antes de confirmar.
- Checkout: dirección (con referencias), modalidad (delivery de plataforma, delivery propio del comercio o retiro), propina opcional, método de pago, resumen final y confirmación idempotente (no duplica pedidos).
- Seguimiento: estado, ETA, repartidor asignado, código de entrega, mapa solo con GPS real y hora de última ubicación, contacto/soporte y cancelación según política.
- Pedidos: activos e historial, comprobante, repetir pedido y reportar problema.
- Favoritos y cuenta: perfil, direcciones, cupones, notificaciones, ayuda y privacidad.

### 2. Comercio

- Inicio: estado abierto/cerrado/pausado, botón grande para pausar, contadores de nuevos, en preparación y listos, ventas del día y tiempo promedio de preparación.
- Recepción de pedidos con alerta visual y sonora, lista persistente de pedidos sin responder aunque se pierda una notificación.
- Aceptar (definiendo tiempo de preparación) o rechazar con motivo; marcar en preparación, listo, entregado al repartidor y completado.
- Menú: categorías y productos (crear, editar, ocultar, agotado), foto por URL, precio, opciones/extras, vista previa.
- Ventas: día, semana y mes; ventas brutas, comisiones, despacho y monto pendiente de liquidación.
- Entregas: modalidades, tarifa, radio de cobertura, delivery propio y retiro; los cambios afectan de inmediato al cliente.
- Perfil: datos, horario semanal, teléfono y estado de aprobación.

### 3. Repartidor

- Conectarse/desconectarse (disponibilidad), entregas del día y ganancias.
- Oferta de entrega: comercio, zona de destino, distancia, ETA y pago; aceptar o rechazar.
- Flujo: llegué al comercio → recogí → en camino → entregar con código del cliente → completado; reportar incidencia.
- GPS: solo durante una entrega activa, con explicación de permisos, frecuencia ~10 s, última ubicación y hora; nunca se simula movimiento.
- Historial y desglose de ganancias/liquidaciones.

### 4. Administración

- Resumen operativo: pedidos activos, ventas del día, comercios abiertos, repartidores conectados y alertas (pedidos sin aceptar, sin repartidor, demorados, GPS desactualizado).
- Pedidos: búsqueda, filtros, detalle, cronología y cancelación con motivo.
- Comercios: alta, aprobación, suspensión, comisión y estado.
- Repartidores: aprobación, estado, entregas y suspensiones.
- Clientes: cuentas, pedidos y actividad.
- Mapa: entregas activas con GPS autorizado y hora de última actualización.
- Tarifas y finanzas: comisión, pago de repartidor, liquidaciones por comercio/repartidor, pago y conciliación.
- Marketing: cupones y banners; Soporte: casos y resolución; Seguridad: roles, auditoría y registro de acciones sensibles.

## Flujo y estados de pedido

`Pendiente de aceptación → Aceptado → En preparación → Listo → (Esperando repartidor → Repartidor asignado → Recogido → En camino) → Entregado`, con `Cancelado` desde cualquier punto previo a la entrega según permisos y política. Cada transición registra actor, fecha, estado anterior, estado nuevo y motivo.

- Pedidos pendientes sin respuesta expiran automáticamente (configurable, por defecto 8 min) y se cancelan con aviso.
- Delivery de plataforma: al estar "listo" se emite una oferta a repartidores conectados; el primero que acepta la gana (concurrencia segura). Si no hay repartidores conectados, no se promete delivery de plataforma en checkout y el comercio/admin puede cambiar a retiro.
- Delivery propio: el comercio gestiona los estados manualmente.
- Retiro: el cliente retira con código; el comercio cierra el pedido.

## Pagos y liquidaciones

- Métodos: tarjeta en línea (simulada), efectivo contra entrega y pago al retirar.
- Comisión de plataforma configurable por comercio (por defecto 12 %), pago al repartidor por entrega (base + por km).
- Liquidaciones generadas por período con pedidos entregados y monto neto; estado pendiente/pagado y registro de pago.

## Acceso

- Inicio de sesión real con Manus OAuth (cookie `webdev_app_session`) más acceso de demostración por persona (cliente, comercio, repartidor, administración) para recorrer las cuatro experiencias con datos reales en la base.
- Roles: cliente, comercio, repartidor, administrador. Cada procedimiento del servidor valida el rol y la propiedad del recurso.

## Fuera de alcance de esta versión

- Pasarela de pago real y facturación electrónica.
- App nativa del repartidor (se usa PWA con GPS en primer plano y estados manuales).
- Multi-localidad activa, pedidos multi-comercio, suscripciones y club de puntos.

## Criterios de aceptación (MVP)

1. Un cliente completa un pedido de un solo comercio y el comercio lo gestiona desde el teléfono.
2. Los estados se actualizan de forma consistente y visible para cliente, comercio y administración.
3. Un pedido no se duplica ante doble toque o reintento.
4. No se ofrece delivery si el comercio está cerrado, fuera de cobertura o sin capacidad.
5. Un repartidor puede aceptar, recoger y entregar con código, compartiendo GPS real solo durante la entrega.
6. Administración puede supervisar, cancelar con motivo y liquidar.
7. Cada perfil solo accede a su información.
8. La interfaz funciona en teléfonos pequeños (360 px) y en escritorio, con estados de carga, error y sin conexión.
