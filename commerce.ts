import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  businesses,
  orderItems,
  orders,
  productCategories,
  products,
  settlements,
} from "../../drizzle/schema";
import { businessProcedure, router } from "../_core/trpc";
import { requireDb } from "../services/orders";
import {
  businessAccept,
  businessComplete,
  businessHandoff,
  businessPreparing,
  businessReady,
  businessReject,
  businessSummary,
  getOrderById,
  listBusinessOrders,
  pendingSettlementTotals,
} from "../services/orders";
import { audit } from "../services/notify";

const productInput = z.object({
  name: z.string().min(2).max(120),
  description: z.string().max(600).optional().nullable(),
  price: z.number().int().min(100).max(500000),
  categoryId: z.number().int().optional().nullable(),
  imageUrl: z.string().max(600).optional().nullable(),
  available: z.boolean().optional(),
  featured: z.boolean().optional(),
  options: z
    .array(
      z.object({
        name: z.string().min(1).max(60),
        required: z.boolean(),
        max: z.number().int().min(0).max(10).optional(),
        choices: z
          .array(z.object({ name: z.string().min(1).max(60), price: z.number().int().min(0).max(50000) }))
          .max(12),
      }),
    )
    .max(6)
    .optional(),
});

async function assertOrder(businessId: number, orderId: number) {
  const detail = await getOrderById(orderId);
  if (detail.order.businessId !== businessId) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Este pedido no pertenece a tu comercio." });
  }
  return detail;
}

export const commerceRouter = router({
  overview: businessProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const business = ctx.business!;
    const [summary, rows] = await Promise.all([
      businessSummary(business.id),
      listBusinessOrders(business.id),
    ]);
    const active = rows.filter(r => !["delivered", "cancelled"].includes(r.order.status));
    const pending = rows.filter(r => r.order.status === "pending");
    return {
      business,
      summary,
      orders: active,
      pendingCount: pending.length,
      recent: rows.slice(0, 12),
    };
  }),

  orders: businessProcedure
    .input(z.object({ statuses: z.array(z.string()).optional(), includeClosed: z.boolean().optional() }))
    .query(async ({ ctx, input }) => {
      const rows = await listBusinessOrders(ctx.business!.id, input.statuses);
      const filtered = input.includeClosed
        ? rows
        : rows.filter(r => !["delivered", "cancelled"].includes(r.order.status));
      return filtered;
    }),

  order: businessProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => assertOrder(ctx.business!.id, input.id)),

  accept: businessProcedure
    .input(z.object({ id: z.number(), prepMinutes: z.number().int().min(5).max(120) }))
    .mutation(async ({ ctx, input }) => {
      const detail = await businessAccept(ctx.user!, ctx.business!, input.id, input.prepMinutes);
      return detail;
    }),

  reject: businessProcedure
    .input(z.object({ id: z.number(), reason: z.string().min(3).max(200) }))
    .mutation(async ({ ctx, input }) => businessReject(ctx.user!, ctx.business!, input.id, input.reason)),

  preparing: businessProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => businessPreparing(ctx.user!, ctx.business!, input.id)),

  ready: businessProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => businessReady(ctx.user!, ctx.business!, input.id)),

  handoff: businessProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => businessHandoff(ctx.user!, ctx.business!, input.id)),

  complete: businessProcedure
    .input(z.object({ id: z.number(), code: z.string().min(3).max(6) }))
    .mutation(async ({ ctx, input }) => businessComplete(ctx.user!, ctx.business!, input.id, input.code)),

  setOpen: businessProcedure
    .input(z.object({ isOpen: z.boolean(), reason: z.string().max(160).optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db
        .update(businesses)
        .set({ isOpen: input.isOpen, pauseReason: input.isOpen ? null : input.reason ?? "Pausa temporal" })
        .where(eq(businesses.id, ctx.business!.id));
      await audit(ctx.user, input.isOpen ? "commerce.open" : "commerce.pause", "business", ctx.business!.id, input.reason);
      return { isOpen: input.isOpen };
    }),

  menu: businessProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const businessId = ctx.business!.id;
    const [categories, items] = await Promise.all([
      db
        .select()
        .from(productCategories)
        .where(eq(productCategories.businessId, businessId))
        .orderBy(productCategories.sortOrder),
      db.select().from(products).where(eq(products.businessId, businessId)).orderBy(products.sortOrder),
    ]);
    return {
      categories,
      products: items.map(p => ({ ...p, options: p.options ? JSON.parse(p.options) : [] })),
    };
  }),

  createCategory: businessProcedure
    .input(z.object({ name: z.string().min(2).max(80) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const existing = await db
        .select()
        .from(productCategories)
        .where(eq(productCategories.businessId, ctx.business!.id));
      const [row] = await db
        .insert(productCategories)
        .values({
          businessId: ctx.business!.id,
          name: input.name.trim(),
          sortOrder: existing.length,
        })
        .$returningId();
      return { id: row.id };
    }),

  deleteCategory: businessProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db
        .update(products)
        .set({ categoryId: null })
        .where(and(eq(products.categoryId, input.id), eq(products.businessId, ctx.business!.id)));
      await db
        .delete(productCategories)
        .where(and(eq(productCategories.id, input.id), eq(productCategories.businessId, ctx.business!.id)));
      return { ok: true };
    }),

  createProduct: businessProcedure.input(productInput).mutation(async ({ ctx, input }) => {
    const db = await requireDb();
    const [row] = await db
      .insert(products)
      .values({
        businessId: ctx.business!.id,
        name: input.name.trim(),
        description: input.description ?? null,
        price: input.price,
        categoryId: input.categoryId ?? null,
        imageUrl: input.imageUrl ?? null,
        available: input.available ?? true,
        featured: input.featured ?? false,
        options: input.options ? JSON.stringify(input.options) : null,
      })
      .$returningId();
    return { id: row.id };
  }),

  updateProduct: businessProcedure
    .input(productInput.partial().extend({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const { id, ...rest } = input;
      const patch: Record<string, unknown> = {};
      if (rest.name !== undefined) patch.name = rest.name.trim();
      if (rest.description !== undefined) patch.description = rest.description;
      if (rest.price !== undefined) patch.price = rest.price;
      if (rest.categoryId !== undefined) patch.categoryId = rest.categoryId;
      if (rest.imageUrl !== undefined) patch.imageUrl = rest.imageUrl;
      if (rest.available !== undefined) patch.available = rest.available;
      if (rest.featured !== undefined) patch.featured = rest.featured;
      if (rest.options !== undefined)
        patch.options = rest.options ? JSON.stringify(rest.options) : null;
      await db
        .update(products)
        .set(patch)
        .where(and(eq(products.id, id), eq(products.businessId, ctx.business!.id)));
      return { ok: true };
    }),

  deleteProduct: businessProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db
        .delete(products)
        .where(and(eq(products.id, input.id), eq(products.businessId, ctx.business!.id)));
      return { ok: true };
    }),

  toggleProduct: businessProcedure
    .input(z.object({ id: z.number(), field: z.enum(["soldOut", "available", "featured"]) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const [product] = await db
        .select()
        .from(products)
        .where(and(eq(products.id, input.id), eq(products.businessId, ctx.business!.id)))
        .limit(1);
      if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Producto no encontrado." });
      const value = !product[input.field];
      await db.update(products).set({ [input.field]: value }).where(eq(products.id, input.id));
      return { field: input.field, value };
    }),

  sales: businessProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const businessId = ctx.business!.id;
    const summary = await businessSummary(businessId);
    const delivered = await db
      .select()
      .from(orders)
      .where(and(eq(orders.businessId, businessId), eq(orders.status, "delivered")))
      .orderBy(desc(orders.deliveredAt))
      .limit(20);
    const pendingTotals = await pendingSettlementTotals();
    const paid = await db
      .select()
      .from(settlements)
      .where(and(eq(settlements.partyType, "business"), eq(settlements.partyId, businessId)))
      .orderBy(desc(settlements.createdAt))
      .limit(12);
    return {
      summary,
      delivered,
      pending: pendingTotals.byBusiness.get(businessId) ?? { gross: 0, commission: 0, net: 0, count: 0 },
      settlements: paid,
    };
  }),

  updateSettings: businessProcedure
    .input(
      z.object({
        name: z.string().min(2).max(120).optional(),
        tagline: z.string().max(160).optional().nullable(),
        description: z.string().max(800).optional().nullable(),
        phone: z.string().max(32).optional(),
        deliveryEnabled: z.boolean().optional(),
        deliveryFee: z.number().int().min(0).max(20000).optional(),
        deliveryRadiusKm: z.number().min(0.5).max(20).optional(),
        ownDelivery: z.boolean().optional(),
        pickupEnabled: z.boolean().optional(),
        minOrder: z.number().int().min(0).max(100000).optional(),
        prepTimeMin: z.number().int().min(5).max(120).optional(),
        hours: z.string().max(400).optional().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const patch: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(input)) {
        if (value === undefined) continue;
        if (key === "deliveryRadiusKm") patch[key] = Number(value).toFixed(1);
        else patch[key] = value;
      }
      if (Object.keys(patch).length === 0) return { ok: true };
      await db.update(businesses).set(patch).where(eq(businesses.id, ctx.business!.id));
      return { ok: true };
    }),

  orderItemsFor: businessProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const detail = await assertOrder(ctx.business!.id, input.id);
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, detail.order.id));
      return items;
    }),

  recentCounts: businessProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const rows = await db
      .select({ status: orders.status })
      .from(orders)
      .where(
        and(
          eq(orders.businessId, ctx.business!.id),
          inArray(orders.status, ["pending", "accepted", "preparing", "ready", "awaiting_courier"]),
          gt(orders.createdAt, new Date(Date.now() - 1000 * 60 * 60 * 12)),
        ),
      );
    return {
      pending: rows.filter(r => r.status === "pending").length,
      preparing: rows.filter(r => ["accepted", "preparing"].includes(r.status)).length,
      ready: rows.filter(r => ["ready", "awaiting_courier"].includes(r.status)).length,
    };
  }),
});
