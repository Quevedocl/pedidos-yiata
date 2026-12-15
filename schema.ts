import {
  boolean,
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Identidad de la plataforma. `openId` identifica la sesión Manus o la persona
 * de demostración ("demo:cliente"). `role` es el rol administrativo global.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  phone: varchar("phone", { length: 32 }),
  avatarUrl: text("avatarUrl"),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  status: mysqlEnum("status", ["active", "blocked"]).default("active").notNull(),
  isDemo: boolean("isDemo").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const addresses = mysqlTable(
  "addresses",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    label: varchar("label", { length: 60 }).notNull(),
    line1: varchar("line1", { length: 200 }).notNull(),
    details: varchar("details", { length: 200 }),
    zone: varchar("zone", { length: 60 }).notNull(),
    lat: decimal("lat", { precision: 10, scale: 6 }).notNull(),
    lng: decimal("lng", { precision: 10, scale: 6 }).notNull(),
    isDefault: boolean("isDefault").default(false).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [index("addresses_user_idx").on(t.userId)],
);

export const businesses = mysqlTable(
  "businesses",
  {
    id: int("id").autoincrement().primaryKey(),
    ownerUserId: int("ownerUserId").notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    slug: varchar("slug", { length: 120 }).notNull(),
    category: varchar("category", { length: 40 }).notNull(),
    tagline: varchar("tagline", { length: 160 }),
    description: text("description"),
    phone: varchar("phone", { length: 32 }),
    addressLine: varchar("addressLine", { length: 200 }).notNull(),
    zone: varchar("zone", { length: 60 }).notNull(),
    lat: decimal("lat", { precision: 10, scale: 6 }).notNull(),
    lng: decimal("lng", { precision: 10, scale: 6 }).notNull(),
    coverUrl: text("coverUrl"),
    rating: decimal("rating", { precision: 2, scale: 1 }).default("4.5").notNull(),
    ratingCount: int("ratingCount").default(0).notNull(),
    prepTimeMin: int("prepTimeMin").default(20).notNull(),
    minOrder: int("minOrder").default(0).notNull(),
    commissionPct: int("commissionPct").default(12).notNull(),
    deliveryEnabled: boolean("deliveryEnabled").default(true).notNull(),
    deliveryFee: int("deliveryFee").default(1500).notNull(),
    deliveryRadiusKm: decimal("deliveryRadiusKm", { precision: 4, scale: 1 }).default("4.0").notNull(),
    ownDelivery: boolean("ownDelivery").default(false).notNull(),
    pickupEnabled: boolean("pickupEnabled").default(true).notNull(),
    isOpen: boolean("isOpen").default(true).notNull(),
    pauseReason: varchar("pauseReason", { length: 160 }),
    status: mysqlEnum("status", ["pending", "active", "suspended"]).default("pending").notNull(),
    hours: text("hours"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [uniqueIndex("businesses_slug_unique").on(t.slug), index("businesses_owner_idx").on(t.ownerUserId)],
);

export const productCategories = mysqlTable(
  "productCategories",
  {
    id: int("id").autoincrement().primaryKey(),
    businessId: int("businessId").notNull(),
    name: varchar("name", { length: 80 }).notNull(),
    sortOrder: int("sortOrder").default(0).notNull(),
  },
  t => [index("product_categories_business_idx").on(t.businessId)],
);

export const products = mysqlTable(
  "products",
  {
    id: int("id").autoincrement().primaryKey(),
    businessId: int("businessId").notNull(),
    categoryId: int("categoryId"),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    price: int("price").notNull(),
    imageUrl: text("imageUrl"),
    available: boolean("available").default(true).notNull(),
    soldOut: boolean("soldOut").default(false).notNull(),
    featured: boolean("featured").default(false).notNull(),
    /** Opciones: [{name, required, max, choices:[{name, price}]}] */
    options: text("options"),
    sortOrder: int("sortOrder").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [index("products_business_idx").on(t.businessId)],
);

export const couriers = mysqlTable(
  "couriers",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    vehicle: mysqlEnum("vehicle", ["bici", "moto", "auto", "pie"]).default("bici").notNull(),
    zone: varchar("zone", { length: 60 }).notNull(),
    status: mysqlEnum("status", ["pending", "active", "suspended"]).default("pending").notNull(),
    isOnline: boolean("isOnline").default(false).notNull(),
    rating: decimal("rating", { precision: 2, scale: 1 }).default("4.8").notNull(),
    deliveries: int("deliveries").default(0).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [uniqueIndex("couriers_user_unique").on(t.userId)],
);

export type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready"
  | "awaiting_courier"
  | "assigned"
  | "picked_up"
  | "in_transit"
  | "delivered"
  | "cancelled";

export const orders = mysqlTable(
  "orders",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 12 }).notNull(),
    customerId: int("customerId").notNull(),
    businessId: int("businessId").notNull(),
    courierId: int("courierId"),
    deliveryMode: mysqlEnum("deliveryMode", ["platform", "own", "pickup"]).notNull(),
    status: mysqlEnum("status", [
      "pending",
      "accepted",
      "preparing",
      "ready",
      "awaiting_courier",
      "assigned",
      "picked_up",
      "in_transit",
      "delivered",
      "cancelled",
    ])
      .default("pending")
      .notNull(),
    subtotal: int("subtotal").notNull(),
    deliveryFee: int("deliveryFee").default(0).notNull(),
    discount: int("discount").default(0).notNull(),
    tip: int("tip").default(0).notNull(),
    total: int("total").notNull(),
    commissionPct: int("commissionPct").default(12).notNull(),
    commissionAmount: int("commissionAmount").default(0).notNull(),
    courierFee: int("courierFee").default(0).notNull(),
    paymentMethod: mysqlEnum("paymentMethod", ["card", "cash", "transfer"]).notNull(),
    paymentStatus: mysqlEnum("paymentStatus", ["pending", "paid", "refunded", "failed"]).default("pending").notNull(),
    addressLabel: varchar("addressLabel", { length: 60 }),
    addressLine: varchar("addressLine", { length: 200 }),
    addressDetails: varchar("addressDetails", { length: 200 }),
    addressZone: varchar("addressZone", { length: 60 }),
    addressLat: decimal("addressLat", { precision: 10, scale: 6 }),
    addressLng: decimal("addressLng", { precision: 10, scale: 6 }),
    distanceKm: decimal("distanceKm", { precision: 5, scale: 2 }).default("0.00").notNull(),
    notes: text("notes"),
    prepMinutes: int("prepMinutes"),
    etaMinutes: int("etaMinutes"),
    etaAt: timestamp("etaAt"),
    deliveryCode: varchar("deliveryCode", { length: 6 }).notNull(),
    idempotencyKey: varchar("idempotencyKey", { length: 64 }),
    couponCode: varchar("couponCode", { length: 40 }),
    cancelReason: varchar("cancelReason", { length: 240 }),
    cancelledBy: varchar("cancelledBy", { length: 20 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    acceptedAt: timestamp("acceptedAt"),
    readyAt: timestamp("readyAt"),
    assignedAt: timestamp("assignedAt"),
    pickedAt: timestamp("pickedAt"),
    deliveredAt: timestamp("deliveredAt"),
    cancelledAt: timestamp("cancelledAt"),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [
    uniqueIndex("orders_code_unique").on(t.code),
    uniqueIndex("orders_idempotency_unique").on(t.idempotencyKey),
    index("orders_business_idx").on(t.businessId),
    index("orders_customer_idx").on(t.customerId),
    index("orders_courier_idx").on(t.courierId),
    index("orders_status_idx").on(t.status),
  ],
);

export const orderItems = mysqlTable(
  "orderItems",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("orderId").notNull(),
    productId: int("productId"),
    name: varchar("name", { length: 160 }).notNull(),
    unitPrice: int("unitPrice").notNull(),
    qty: int("qty").notNull(),
    options: text("options"),
    notes: varchar("notes", { length: 240 }),
    lineTotal: int("lineTotal").notNull(),
  },
  t => [index("order_items_order_idx").on(t.orderId)],
);

export const orderEvents = mysqlTable(
  "orderEvents",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("orderId").notNull(),
    status: varchar("status", { length: 30 }).notNull(),
    actorType: mysqlEnum("actorType", ["customer", "business", "courier", "admin", "system"]).notNull(),
    actorId: int("actorId"),
    note: varchar("note", { length: 240 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [index("order_events_order_idx").on(t.orderId)],
);

export const courierOffers = mysqlTable(
  "courierOffers",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("orderId").notNull(),
    courierId: int("courierId").notNull(),
    status: mysqlEnum("status", ["pending", "accepted", "declined", "expired"]).default("pending").notNull(),
    payout: int("payout").notNull(),
    distanceKm: decimal("distanceKm", { precision: 5, scale: 2 }).default("0.00").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    respondedAt: timestamp("respondedAt"),
  },
  t => [uniqueIndex("courier_offers_unique").on(t.orderId, t.courierId)],
);

export const courierLocations = mysqlTable(
  "courierLocations",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("orderId").notNull(),
    courierId: int("courierId").notNull(),
    lat: decimal("lat", { precision: 10, scale: 6 }).notNull(),
    lng: decimal("lng", { precision: 10, scale: 6 }).notNull(),
    accuracy: decimal("accuracy", { precision: 8, scale: 1 }),
    recordedAt: timestamp("recordedAt").defaultNow().notNull(),
  },
  t => [index("courier_locations_order_idx").on(t.orderId)],
);

export const payments = mysqlTable(
  "payments",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("orderId").notNull(),
    method: mysqlEnum("method", ["card", "cash", "transfer"]).notNull(),
    status: mysqlEnum("status", ["pending", "paid", "refunded", "failed"]).default("pending").notNull(),
    amount: int("amount").notNull(),
    commission: int("commission").default(0).notNull(),
    courierFee: int("courierFee").default(0).notNull(),
    provider: varchar("provider", { length: 40 }).default("simulado").notNull(),
    providerRef: varchar("providerRef", { length: 80 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  t => [index("payments_order_idx").on(t.orderId)],
);

export const settlements = mysqlTable(
  "settlements",
  {
    id: int("id").autoincrement().primaryKey(),
    partyType: mysqlEnum("partyType", ["business", "courier"]).notNull(),
    partyId: int("partyId").notNull(),
    periodStart: timestamp("periodStart").notNull(),
    periodEnd: timestamp("periodEnd").notNull(),
    ordersCount: int("ordersCount").default(0).notNull(),
    gross: int("gross").default(0).notNull(),
    commission: int("commission").default(0).notNull(),
    net: int("net").default(0).notNull(),
    status: mysqlEnum("status", ["pending", "paid"]).default("pending").notNull(),
    paidAt: timestamp("paidAt"),
    notes: varchar("notes", { length: 240 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [index("settlements_party_idx").on(t.partyType, t.partyId)],
);

export const coupons = mysqlTable(
  "coupons",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 40 }).notNull(),
    kind: mysqlEnum("kind", ["percent", "fixed"]).notNull(),
    value: int("value").notNull(),
    minSubtotal: int("minSubtotal").default(0).notNull(),
    businessId: int("businessId"),
    maxUses: int("maxUses").default(100).notNull(),
    uses: int("uses").default(0).notNull(),
    active: boolean("active").default(true).notNull(),
    expiresAt: timestamp("expiresAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [uniqueIndex("coupons_code_unique").on(t.code)],
);

export const reviews = mysqlTable(
  "reviews",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("orderId").notNull(),
    businessId: int("businessId").notNull(),
    customerId: int("customerId").notNull(),
    rating: int("rating").notNull(),
    comment: varchar("comment", { length: 500 }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [uniqueIndex("reviews_order_unique").on(t.orderId)],
);

export const favorites = mysqlTable(
  "favorites",
  {
    userId: int("userId").notNull(),
    businessId: int("businessId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [primaryKey({ columns: [t.userId, t.businessId] })],
);

export const supportTickets = mysqlTable(
  "supportTickets",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("orderId"),
    userId: int("userId").notNull(),
    subject: varchar("subject", { length: 160 }).notNull(),
    message: text("message").notNull(),
    status: mysqlEnum("status", ["open", "in_progress", "resolved"]).default("open").notNull(),
    priority: mysqlEnum("priority", ["low", "normal", "high"]).default("normal").notNull(),
    response: text("response"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    resolvedAt: timestamp("resolvedAt"),
  },
  t => [index("support_status_idx").on(t.status)],
);

export const notifications = mysqlTable(
  "notifications",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId").notNull(),
    kind: varchar("kind", { length: 40 }).notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    body: varchar("body", { length: 300 }),
    orderId: int("orderId"),
    readAt: timestamp("readAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [index("notifications_user_idx").on(t.userId)],
);

export const auditLog = mysqlTable(
  "auditLog",
  {
    id: int("id").autoincrement().primaryKey(),
    actorId: int("actorId"),
    actorName: varchar("actorName", { length: 120 }),
    action: varchar("action", { length: 80 }).notNull(),
    entity: varchar("entity", { length: 40 }).notNull(),
    entityId: int("entityId"),
    detail: text("detail"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  t => [index("audit_created_idx").on(t.createdAt)],
);

export const settings = mysqlTable("settings", {
  id: int("id").primaryKey(),
  city: varchar("city", { length: 80 }).default("Quillota").notNull(),
  commissionPct: int("commissionPct").default(12).notNull(),
  courierBasePayout: int("courierBasePayout").default(1200).notNull(),
  courierPerKmPayout: int("courierPerKmPayout").default(350).notNull(),
  autoCancelMinutes: int("autoCancelMinutes").default(8).notNull(),
  offerTimeoutMinutes: int("offerTimeoutMinutes").default(4).notNull(),
  gpsFreshMinutes: int("gpsFreshMinutes").default(3).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Business = typeof businesses.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type Courier = typeof couriers.$inferSelect;
export type Address = typeof addresses.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type Coupon = typeof coupons.$inferSelect;
