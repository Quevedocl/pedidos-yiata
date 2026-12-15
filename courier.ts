import { z } from "zod";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { couriers, orders } from "../../drizzle/schema";
import { courierProcedure, router } from "../_core/trpc";
import { requireDb } from "../services/orders";
import {
  addCourierLocation,
  courierAccept,
  courierActiveOrder,
  courierDecline,
  courierDeliver,
  courierEarnings,
  courierHistory,
  courierInTransit,
  courierOffersFor,
  courierPicked,
} from "../services/orders";

export const courierRouter = router({
  dashboard: courierProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const courier = ctx.courier!;
    const [offers, active, earnings] = await Promise.all([
      courierOffersFor(courier.id),
      courierActiveOrder(courier.id),
      courierEarnings(courier.id),
    ]);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [today] = await db
      .select({
        count: sql<number>`count(*)`,
        total: sql<number>`coalesce(sum(${orders.courierFee} + ${orders.tip}), 0)`,
      })
      .from(orders)
      .where(
        and(
          eq(orders.courierId, courier.id),
          eq(orders.status, "delivered"),
          sql`${orders.deliveredAt} >= ${startOfDay}`,
        ),
      );
    const [pending] = await db
      .select({ total: sql<number>`coalesce(sum(${orders.courierFee} + ${orders.tip}), 0)` })
      .from(orders)
      .where(
        and(
          eq(orders.courierId, courier.id),
          inArray(orders.status, ["assigned", "picked_up", "in_transit"]),
        ),
      );
    return {
      courier,
      offers,
      active,
      earnings,
      today: { count: Number(today?.count ?? 0), total: Number(today?.total ?? 0) },
      pendingPayment: Number(pending?.total ?? 0),
    };
  }),

  toggleOnline: courierProcedure
    .input(z.object({ isOnline: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db.update(couriers).set({ isOnline: input.isOnline }).where(eq(couriers.id, ctx.courier!.id));
      return { isOnline: input.isOnline };
    }),

  offers: courierProcedure.query(async ({ ctx }) => courierOffersFor(ctx.courier!.id)),

  active: courierProcedure.query(async ({ ctx }) => courierActiveOrder(ctx.courier!.id)),

  accept: courierProcedure
    .input(z.object({ offerId: z.number() }))
    .mutation(async ({ ctx, input }) => courierAccept(ctx.user!, ctx.courier!, input.offerId)),

  decline: courierProcedure
    .input(z.object({ offerId: z.number() }))
    .mutation(async ({ ctx, input }) => courierDecline(ctx.user!, ctx.courier!, input.offerId)),

  picked: courierProcedure
    .input(z.object({ orderId: z.number() }))
    .mutation(async ({ ctx, input }) => courierPicked(ctx.user!, ctx.courier!, input.orderId)),

  inTransit: courierProcedure
    .input(z.object({ orderId: z.number() }))
    .mutation(async ({ ctx, input }) => courierInTransit(ctx.user!, ctx.courier!, input.orderId)),

  deliver: courierProcedure
    .input(z.object({ orderId: z.number(), code: z.string().min(3).max(6) }))
    .mutation(async ({ ctx, input }) => courierDeliver(ctx.user!, ctx.courier!, input.orderId, input.code)),

  location: courierProcedure
    .input(
      z.object({
        orderId: z.number(),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        accuracy: z.number().min(0).max(10000).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) =>
      addCourierLocation(ctx.courier!, input.orderId, input.lat, input.lng, input.accuracy),
    ),

  history: courierProcedure.query(async ({ ctx }) => courierHistory(ctx.courier!.id)),

  earnings: courierProcedure.query(async ({ ctx }) => courierEarnings(ctx.courier!.id)),

  latestLocation: courierProcedure
    .input(z.object({ orderId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const rows = await db
        .select()
        .from(sql`courierLocations`)
        .where(sql`orderId = ${input.orderId} and courierId = ${ctx.courier!.id}`)
        .orderBy(desc(sql`recordedAt`))
        .limit(1);
      return rows[0] ?? null;
    }),
});
