import { TRPCError } from "@trpc/server";
import { and, count, desc, eq, gt, inArray, like, or, sql } from "drizzle-orm";
import { z } from "zod";
import {
  auditLog,
  businesses,
  coupons,
  couriers,
  orderEvents,
  orders,
  settlements,
  supportTickets,
  users,
} from "../../drizzle/schema";
import { adminProcedure, router } from "../_core/trpc";
import { requireDb } from "../services/orders";
import {
  activeOrdersWithLocations,
  adminCancel,
  adminMetrics,
  assignCourierManually,
  countOnlineByZone,
  emitOffers,
  getOrderById,
  listBusinessesForMap,
  pendingSettlementTotals,
} from "../services/orders";
import { audit, notify } from "../services/notify";

export const adminRouter = router({
  metrics: adminProcedure.query(async () => {
    const metrics = await adminMetrics();
    const zones = await countOnlineByZone();
    return { ...metrics, zones };
  }),

  orders: adminProcedure
    .input(
      z
        .object({
          status: z.string().optional(),
          q: z.string().max(80).optional(),
          limit: z.number().min(1).max(100).optional(),
        })
        .optional(),
    )
    .query(async ({ input }) => {
      const db = await requireDb();
      const conditions = [];
      if (input?.status && input.status !== "all") {
        if (input.status === "active") {
          conditions.push(
            inArray(orders.status, [
              "pending",
              "accepted",
              "preparing",
              "ready",
              "awaiting_courier",
              "assigned",
              "picked_up",
              "in_transit",
            ]),
          );
        } else {
          conditions.push(eq(orders.status, input.status as (typeof orders.status.enumValues)[number]));
        }
      }
      if (input?.q) {
        const term = `%${input.q.trim()}%`;
        conditions.push(or(like(orders.code, term), like(businesses.name, term))!);
      }
      const rows = await db
        .select({
          order: orders,
          businessName: businesses.name,
          businessZone: businesses.zone,
          customerName: users.name,
        })
        .from(orders)
        .leftJoin(businesses, eq(businesses.id, orders.businessId))
        .leftJoin(users, eq(users.id, orders.customerId))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(orders.createdAt))
        .limit(input?.limit ?? 60);
      return rows;
    }),

  order: adminProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => getOrderById(input.id)),

  cancelOrder: adminProcedure
    .input(
      z.object({
        id: z.number(),
        reason: z.string().min(5).max(200),
        refund: z.boolean().default(true),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const result = await adminCancel(ctx.user!, input.id, input.reason, input.refund);
      await audit(ctx.user, "order.cancel", "order", input.id, input.reason);
      return result;
    }),

  assignCourier: adminProcedure
    .input(z.object({ orderId: z.number(), courierId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const result = await assignCourierManually(ctx.user!, input.orderId, input.courierId);
      await audit(ctx.user, "order.assign", "order", input.orderId, `Repartidor ${input.courierId}`);
      return result;
    }),

  retryOffers: adminProcedure
    .input(z.object({ orderId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const created = await emitOffers(input.orderId);
      await audit(ctx.user, "order.offers", "order", input.orderId, `Ofertas: ${created}`);
      return { created };
    }),

  businesses: adminProcedure
    .input(z.object({ status: z.string().optional() }).optional())
    .query(async ({ input }) => {
      const db = await requireDb();
      const rows = await db
        .select({ business: businesses, ownerName: users.name })
        .from(businesses)
        .leftJoin(users, eq(users.id, businesses.ownerUserId))
        .where(
          input?.status && input.status !== "all"
            ? eq(businesses.status, input.status as "pending" | "active" | "suspended")
            : undefined,
        )
        .orderBy(desc(businesses.createdAt));
      return rows;
    }),

  setBusinessStatus: adminProcedure
    .input(z.object({ id: z.number(), status: z.enum(["active", "suspended", "pending"]) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db
        .update(businesses)
        .set({ status: input.status, isOpen: input.status === "active" ? false : false })
        .where(eq(businesses.id, input.id));
      const [business] = await db.select().from(businesses).where(eq(businesses.id, input.id)).limit(1);
      if (business) {
        await notify([business.ownerUserId], {
          kind: "business_status",
          title:
            input.status === "active"
              ? `${business.name} fue aprobado`
              : `${business.name} fue suspendido`,
          body:
            input.status === "active"
              ? "Ya puedes abrir tu local y recibir pedidos."
              : "Revisa con soporte antes de volver a operar.",
        });
      }
      await audit(ctx.user, `business.${input.status}`, "business", input.id);
      return { ok: true };
    }),

  updateBusiness: adminProcedure
    .input(
      z.object({
        id: z.number(),
        commissionPct: z.number().int().min(0).max(40).optional(),
        prepTimeMin: z.number().int().min(5).max(120).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const patch: Record<string, unknown> = {};
      if (input.commissionPct !== undefined) patch.commissionPct = input.commissionPct;
      if (input.prepTimeMin !== undefined) patch.prepTimeMin = input.prepTimeMin;
      if (Object.keys(patch).length) {
        await db.update(businesses).set(patch).where(eq(businesses.id, input.id));
        await audit(ctx.user, "business.update", "business", input.id, JSON.stringify(patch));
      }
      return { ok: true };
    }),

  couriers: adminProcedure.query(async () => {
    const db = await requireDb();
    return db
      .select({ courier: couriers, name: users.name, phone: users.phone, email: users.email })
      .from(couriers)
      .leftJoin(users, eq(users.id, couriers.userId))
      .orderBy(desc(couriers.createdAt));
  }),

  setCourierStatus: adminProcedure
    .input(z.object({ id: z.number(), status: z.enum(["active", "suspended", "pending"]) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db
        .update(couriers)
        .set({ status: input.status, isOnline: false })
        .where(eq(couriers.id, input.id));
      const [courier] = await db.select().from(couriers).where(eq(couriers.id, input.id)).limit(1);
      if (courier) {
        await notify([courier.userId], {
          kind: "courier_status",
          title: input.status === "active" ? "Cuenta de repartidor aprobada" : "Cuenta de repartidor suspendida",
          body:
            input.status === "active"
              ? "Ya puedes conectarte y recibir entregas."
              : "Contacta a soporte para regularizar tu situación.",
        });
      }
      await audit(ctx.user, `courier.${input.status}`, "courier", input.id);
      return { ok: true };
    }),

  customers: adminProcedure.query(async () => {
    const db = await requireDb();
    const rows = await db
      .select({
        user: users,
        orderCount: sql<number>`count(${orders.id})`,
        totalSpent: sql<number>`coalesce(sum(${orders.total}), 0)`,
        lastOrder: sql<Date | null>`max(${orders.createdAt})`,
      })
      .from(users)
      .leftJoin(orders, eq(orders.customerId, users.id))
      .groupBy(users.id)
      .orderBy(desc(users.createdAt))
      .limit(80);
    return rows;
  }),

  map: adminProcedure.query(async () => {
    const [active, businessPins, onlineZones] = await Promise.all([
      activeOrdersWithLocations(),
      listBusinessesForMap(),
      countOnlineByZone(),
    ]);
    const db = await requireDb();
    const online = await db
      .select({
        courier: couriers,
        name: users.name,
        phone: users.phone,
      })
      .from(couriers)
      .leftJoin(users, eq(users.id, couriers.userId))
      .where(and(eq(couriers.status, "active"), eq(couriers.isOnline, true)));
    return { active, businesses: businessPins, zones: onlineZones, online };
  }),

  finance: adminProcedure.query(async () => {
    const db = await requireDb();
    const totals = await pendingSettlementTotals();
    const businessRows = await db
      .select({ id: businesses.id, name: businesses.name, commissionPct: businesses.commissionPct })
      .from(businesses);
    const courierRows = await db
      .select({ id: couriers.id, name: users.name, zone: couriers.zone })
      .from(couriers)
      .leftJoin(users, eq(users.id, couriers.userId));
    const settlementRows = await db
      .select()
      .from(settlements)
      .orderBy(desc(settlements.createdAt))
      .limit(40);
    const [totalsRow] = await db
      .select({
        gross: sql<number>`coalesce(sum(${orders.subtotal}), 0)`,
        commission: sql<number>`coalesce(sum(${orders.commissionAmount}), 0)`,
        courier: sql<number>`coalesce(sum(${orders.courierFee}), 0)`,
        count: sql<number>`count(*)`,
      })
      .from(orders)
      .where(eq(orders.status, "delivered"));
    return {
      businesses: businessRows.map(b => ({
        ...b,
        pending: totals.byBusiness.get(b.id) ?? { gross: 0, commission: 0, net: 0, count: 0 },
      })),
      couriers: courierRows.map(c => ({
        ...c,
        pending: totals.byCourier.get(c.id) ?? { gross: 0, net: 0, count: 0 },
      })),
      settlements: settlementRows,
      totals: {
        gross: Number(totalsRow?.gross ?? 0),
        commission: Number(totalsRow?.commission ?? 0),
        courier: Number(totalsRow?.courier ?? 0),
        count: Number(totalsRow?.count ?? 0),
      },
    };
  }),

  createSettlement: adminProcedure
    .input(
      z.object({
        partyType: z.enum(["business", "courier"]),
        partyId: z.number(),
        periodStart: z.string(),
        periodEnd: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const start = new Date(input.periodStart);
      const end = new Date(input.periodEnd);
      const delivered = await db
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.status, "delivered"),
            gt(orders.deliveredAt, start),
            sql`${orders.deliveredAt} <= ${end}`,
          ),
        );

      let gross = 0;
      let commission = 0;
      let net = 0;
      let ordersCount = 0;

      if (input.partyType === "business") {
        const subset = delivered.filter(o => o.businessId === input.partyId);
        ordersCount = subset.length;
        gross = subset.reduce((s, o) => s + o.subtotal, 0);
        commission = subset.reduce((s, o) => s + o.commissionAmount, 0);
        net = gross - commission;
      } else {
        const subset = delivered.filter(o => o.courierId === input.partyId);
        ordersCount = subset.length;
        gross = subset.reduce((s, o) => s + o.courierFee + o.tip, 0);
        net = gross;
      }

      if (ordersCount === 0) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No hay entregas completadas en ese período para este participante.",
        });
      }

      const [row] = await db
        .insert(settlements)
        .values({
          partyType: input.partyType,
          partyId: input.partyId,
          periodStart: start,
          periodEnd: end,
          ordersCount,
          gross,
          commission,
          net,
          status: "pending",
        })
        .$returningId();

      await audit(
        ctx.user,
        "settlement.create",
        "settlement",
        row.id,
        `${input.partyType} ${input.partyId} · $${net}`,
      );
      return { id: row.id, net, ordersCount };
    }),

  paySettlement: adminProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db
        .update(settlements)
        .set({ status: "paid", paidAt: new Date() })
        .where(eq(settlements.id, input.id));
      await audit(ctx.user, "settlement.pay", "settlement", input.id);
      return { ok: true };
    }),

  coupons: adminProcedure.query(async () => {
    const db = await requireDb();
    return db.select().from(coupons).orderBy(desc(coupons.createdAt));
  }),

  createCoupon: adminProcedure
    .input(
      z.object({
        code: z.string().min(3).max(30),
        kind: z.enum(["percent", "fixed"]),
        value: z.number().int().min(1).max(100000),
        minSubtotal: z.number().int().min(0).max(200000),
        maxUses: z.number().int().min(1).max(10000),
        businessId: z.number().optional().nullable(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const code = input.code.trim().toUpperCase().replace(/\s+/g, "");
      try {
        await db.insert(coupons).values({
          code,
          kind: input.kind,
          value: input.value,
          minSubtotal: input.minSubtotal,
          maxUses: input.maxUses,
          businessId: input.businessId ?? null,
          active: true,
        });
      } catch {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Ese código ya existe." });
      }
      await audit(ctx.user, "coupon.create", "coupon", null, code);
      return { ok: true };
    }),

  toggleCoupon: adminProcedure
    .input(z.object({ id: z.number(), active: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db.update(coupons).set({ active: input.active }).where(eq(coupons.id, input.id));
      await audit(ctx.user, "coupon.toggle", "coupon", input.id, input.active ? "activo" : "inactivo");
      return { ok: true };
    }),

  support: adminProcedure.query(async () => {
    const db = await requireDb();
    return db
      .select({ ticket: supportTickets, userName: users.name })
      .from(supportTickets)
      .leftJoin(users, eq(users.id, supportTickets.userId))
      .orderBy(desc(supportTickets.createdAt))
      .limit(60);
  }),

  respondTicket: adminProcedure
    .input(z.object({ id: z.number(), response: z.string().min(3).max(1000), status: z.enum(["in_progress", "resolved"]) }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const [ticket] = await db
        .select()
        .from(supportTickets)
        .where(eq(supportTickets.id, input.id))
        .limit(1);
      if (!ticket) throw new TRPCError({ code: "NOT_FOUND", message: "Caso no encontrado." });
      await db
        .update(supportTickets)
        .set({
          response: input.response,
          status: input.status,
          resolvedAt: input.status === "resolved" ? new Date() : null,
        })
        .where(eq(supportTickets.id, input.id));
      await notify([ticket.userId], {
        kind: "support",
        title: "Respuesta de soporte",
        body: input.response.slice(0, 280),
        orderId: ticket.orderId,
      });
      await audit(ctx.user, "support.respond", "ticket", input.id, input.status);
      return { ok: true };
    }),

  audit: adminProcedure.query(async () => {
    const db = await requireDb();
    return db.select().from(auditLog).orderBy(desc(auditLog.createdAt)).limit(80);
  }),

  activity: adminProcedure.query(async () => {
    const db = await requireDb();
    const rows = await db
      .select({ event: orderEvents, code: orders.code })
      .from(orderEvents)
      .innerJoin(orders, eq(orders.id, orderEvents.orderId))
      .orderBy(desc(orderEvents.createdAt))
      .limit(30);
    return rows;
  }),

  counts: adminProcedure.query(async () => {
    const db = await requireDb();
    const [b] = await db.select({ value: count() }).from(businesses);
    const [c] = await db.select({ value: count() }).from(couriers);
    const [u] = await db.select({ value: count() }).from(users);
    const [o] = await db.select({ value: count() }).from(orders);
    return {
      businesses: Number(b?.value ?? 0),
      couriers: Number(c?.value ?? 0),
      users: Number(u?.value ?? 0),
      orders: Number(o?.value ?? 0),
    };
  }),
});
