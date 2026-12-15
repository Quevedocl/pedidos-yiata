import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { addresses, businesses, orders } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { requireDb } from "../services/orders";
import {
  canViewOrder,
  computeQuote,
  createOrder,
  customerCancel,
  getOrderByCode,
  getOrderById,
  listCustomerOrders,
  onlineCourierCount,
  reviewOrder,
} from "../services/orders";

const cartItemSchema = z.object({
  productId: z.number().int().positive(),
  qty: z.number().int().min(1).max(30),
  choices: z
    .array(z.object({ group: z.string().max(60), choice: z.string().max(60) }))
    .max(10)
    .optional(),
  notes: z.string().max(200).optional(),
});

export const ordersRouter = router({
  quote: protectedProcedure
    .input(z.object({ businessId: z.number(), addressId: z.number().optional().nullable() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const [business] = await db.select().from(businesses).where(eq(businesses.id, input.businessId)).limit(1);
      if (!business) throw new TRPCError({ code: "NOT_FOUND", message: "Comercio no encontrado." });
      let address: typeof addresses.$inferSelect | null = null;
      if (input.addressId) {
        const [row] = await db
          .select()
          .from(addresses)
          .where(and(eq(addresses.id, input.addressId), eq(addresses.userId, ctx.user!.id)))
          .limit(1);
        address = row ?? null;
      }
      const courierCount = await onlineCourierCount(db);
      const quote = computeQuote(
        business,
        address ? { lat: Number(address.lat), lng: Number(address.lng) } : null,
        courierCount,
      );
      return { ...quote, courierCount };
    }),

  create: protectedProcedure
    .input(
      z.object({
        businessId: z.number(),
        items: z.array(cartItemSchema).min(1).max(30),
        deliveryMode: z.enum(["platform", "own", "pickup"]),
        addressId: z.number().optional().nullable(),
        notes: z.string().max(500).optional(),
        paymentMethod: z.enum(["card", "cash", "transfer"]),
        couponCode: z.string().max(40).optional().nullable(),
        tip: z.number().min(0).max(50000).optional(),
        idempotencyKey: z.string().min(8).max(64),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const result = await createOrder(ctx.user!, input);
      return {
        code: result.order.code,
        id: result.order.id,
        duplicated: result.duplicated,
        etaMinutes: result.order.etaMinutes,
        deliveryCode: result.order.deliveryCode,
      };
    }),

  mine: protectedProcedure.query(async ({ ctx }) => {
    const rows = await listCustomerOrders(ctx.user!.id);
    return rows;
  }),

  active: protectedProcedure.query(async ({ ctx }) => {
    const rows = await listCustomerOrders(ctx.user!.id);
    return rows.find(r => !["delivered", "cancelled"].includes(r.order.status)) ?? null;
  }),

  detail: protectedProcedure
    .input(z.object({ id: z.number().optional(), code: z.string().max(12).optional() }))
    .query(async ({ ctx, input }) => {
      const detail = input.id
        ? await getOrderById(input.id)
        : input.code
          ? await getOrderByCode(input.code)
          : null;
      if (!detail) throw new TRPCError({ code: "BAD_REQUEST", message: "Indica un pedido." });
      if (!canViewOrder(detail, { user: ctx.user, business: ctx.business, courier: ctx.courier })) {
        throw new TRPCError({ code: "FORBIDDEN", message: "No tienes acceso a este pedido." });
      }
      return detail;
    }),

  cancel: protectedProcedure
    .input(z.object({ id: z.number(), reason: z.string().min(3).max(200) }))
    .mutation(async ({ ctx, input }) => {
      const detail = await getOrderById(input.id);
      if (detail.order.customerId !== ctx.user!.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este pedido no es tuyo." });
      }
      await customerCancel(ctx.user!, input.id, input.reason);
      return { ok: true };
    }),

  review: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        rating: z.number().min(1).max(5),
        comment: z.string().max(400).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      return reviewOrder(ctx.user!, input.id, input.rating, input.comment);
    }),

  repeat: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const detail = await getOrderById(input.id);
      if (detail.order.customerId !== ctx.user!.id) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este pedido no es tuyo." });
      }
      const items = await db
        .select()
        .from(orders)
        .where(eq(orders.id, input.id))
        .limit(1);
      if (!items[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido no encontrado." });
      return { business: detail.business, items: detail.items };
    }),
});
