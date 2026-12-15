import { TRPCError } from "@trpc/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { addresses, supportTickets } from "../../drizzle/schema";
import { protectedProcedure, router } from "../_core/trpc";
import { requireDb } from "../services/orders";
import { notifyAdmins } from "../services/notify";

export const accountRouter = router({
  addresses: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    return db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, ctx.user!.id))
      .orderBy(desc(addresses.isDefault), addresses.createdAt);
  }),

  createAddress: protectedProcedure
    .input(
      z.object({
        label: z.string().min(2).max(60),
        line1: z.string().min(4).max(200),
        details: z.string().max(200).optional(),
        zone: z.string().min(2).max(60),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        isDefault: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const existing = await db
        .select({ id: addresses.id })
        .from(addresses)
        .where(eq(addresses.userId, ctx.user!.id));
      if (existing.length >= 10) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Puedes guardar hasta 10 direcciones." });
      }
      const makeDefault = input.isDefault || existing.length === 0;
      if (makeDefault) {
        await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, ctx.user!.id));
      }
      const [row] = await db
        .insert(addresses)
        .values({
          userId: ctx.user!.id,
          label: input.label.trim(),
          line1: input.line1.trim(),
          details: input.details?.trim() || null,
          zone: input.zone,
          lat: (input.lat ?? -32.8805).toFixed(6),
          lng: (input.lng ?? -71.249).toFixed(6),
          isDefault: makeDefault,
        })
        .$returningId();
      return { id: row.id };
    }),

  updateAddress: protectedProcedure
    .input(
      z.object({
        id: z.number(),
        label: z.string().min(2).max(60).optional(),
        line1: z.string().min(4).max(200).optional(),
        details: z.string().max(200).optional().nullable(),
        zone: z.string().min(2).max(60).optional(),
        lat: z.number().min(-90).max(90).optional(),
        lng: z.number().min(-180).max(180).optional(),
        isDefault: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const [row] = await db
        .select()
        .from(addresses)
        .where(and(eq(addresses.id, input.id), eq(addresses.userId, ctx.user!.id)))
        .limit(1);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Dirección no encontrada." });
      if (input.isDefault) {
        await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, ctx.user!.id));
      }
      const patch: Record<string, unknown> = {};
      if (input.label !== undefined) patch.label = input.label.trim();
      if (input.line1 !== undefined) patch.line1 = input.line1.trim();
      if (input.details !== undefined) patch.details = input.details?.trim() || null;
      if (input.zone !== undefined) patch.zone = input.zone;
      if (input.lat !== undefined) patch.lat = input.lat.toFixed(6);
      if (input.lng !== undefined) patch.lng = input.lng.toFixed(6);
      if (input.isDefault !== undefined) patch.isDefault = input.isDefault;
      if (Object.keys(patch).length) await db.update(addresses).set(patch).where(eq(addresses.id, input.id));
      return { ok: true };
    }),

  deleteAddress: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db
        .delete(addresses)
        .where(and(eq(addresses.id, input.id), eq(addresses.userId, ctx.user!.id)));
      return { ok: true };
    }),

  setDefaultAddress: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, ctx.user!.id));
      await db
        .update(addresses)
        .set({ isDefault: true })
        .where(and(eq(addresses.id, input.id), eq(addresses.userId, ctx.user!.id)));
      return { ok: true };
    }),

  tickets: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    return db
      .select()
      .from(supportTickets)
      .where(eq(supportTickets.userId, ctx.user!.id))
      .orderBy(desc(supportTickets.createdAt))
      .limit(20);
  }),

  createTicket: protectedProcedure
    .input(
      z.object({
        subject: z.string().min(4).max(160),
        message: z.string().min(10).max(1500),
        orderId: z.number().optional().nullable(),
        priority: z.enum(["low", "normal", "high"]).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const [row] = await db
        .insert(supportTickets)
        .values({
          userId: ctx.user!.id,
          subject: input.subject.trim(),
          message: input.message.trim(),
          orderId: input.orderId ?? null,
          priority: input.priority ?? "normal",
          status: "open",
        })
        .$returningId();
      await notifyAdmins({
        kind: "support",
        title: "Nuevo caso de soporte",
        body: `${ctx.user!.name ?? "Un usuario"}: ${input.subject}`,
        orderId: input.orderId ?? null,
      });
      return { id: row.id };
    }),

  deleteTicket: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await db
        .update(supportTickets)
        .set({ status: "resolved", resolvedAt: sql`now()` })
        .where(and(eq(supportTickets.id, input.id), eq(supportTickets.userId, ctx.user!.id)));
      return { ok: true };
    }),
});
