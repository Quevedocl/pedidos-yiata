import { COOKIE_NAME } from "@shared/const";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { businesses, couriers, users } from "../../drizzle/schema";
import { getSessionCookieOptions } from "../_core/cookies";
import { clearSessionCookie, setSessionCookie } from "../_core/session";
import { protectedProcedure, publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { listNotifications, markAllRead, markRead, unreadCount } from "../services/notify";

const PERSONAS = {
  cliente: "demo:cliente",
  negocio: "demo:negocio",
  repartidor: "demo:repartidor",
  admin: "demo:admin",
} as const;

function publicUser(user: {
  id: number;
  name: string | null;
  email: string | null;
  phone: string | null;
  avatarUrl: string | null;
  role: "user" | "admin";
  isDemo: boolean;
  createdAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: user.role,
    isDemo: user.isDemo,
    createdAt: user.createdAt,
  };
}

export const authRouter = router({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return { user: null, business: null, courier: null, unread: 0 };
    return {
      user: publicUser(ctx.user),
      business: ctx.business
        ? {
            id: ctx.business.id,
            name: ctx.business.name,
            slug: ctx.business.slug,
            status: ctx.business.status,
            isOpen: ctx.business.isOpen,
            coverUrl: ctx.business.coverUrl,
          }
        : null,
      courier: ctx.courier
        ? {
            id: ctx.courier.id,
            status: ctx.courier.status,
            isOnline: ctx.courier.isOnline,
            zone: ctx.courier.zone,
            vehicle: ctx.courier.vehicle,
          }
        : null,
      unread: await unreadCount(ctx.user.id),
    };
  }),

  logout: publicProcedure.mutation(({ ctx }) => {
    clearSessionCookie(ctx.res);
    const cookieOptions = getSessionCookieOptions(ctx.req);
    ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    return { success: true } as const;
  }),

  demoLogin: publicProcedure
    .input(z.object({ persona: z.enum(["cliente", "negocio", "repartidor", "admin"]) }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Base de datos no disponible." });
      const openId = PERSONAS[input.persona];
      const [user] = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
      if (!user) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Las cuentas de demostración no están creadas todavía. Ejecuta la semilla del proyecto.",
        });
      }
      await db.update(users).set({ lastSignedIn: new Date() }).where(eq(users.id, user.id));
      await setSessionCookie(ctx.res, user.id, user.openId);
      return {
        user: publicUser(user),
        redirect:
          input.persona === "negocio"
            ? "/negocio"
            : input.persona === "repartidor"
              ? "/repartidor"
              : input.persona === "admin"
                ? "/admin"
                : "/",
      };
    }),

  updateProfile: protectedProcedure
    .input(
      z.object({
        name: z.string().min(2).max(80),
        phone: z.string().max(32).optional(),
        email: z.string().email().max(120).optional().or(z.literal("")),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Base de datos no disponible." });
      await db
        .update(users)
        .set({
          name: input.name.trim(),
          phone: input.phone?.trim() || null,
          email: input.email?.trim() || null,
        })
        .where(eq(users.id, ctx.user!.id));
      return { ok: true };
    }),

  notifications: protectedProcedure.query(async ({ ctx }) => {
    const [items, unread] = await Promise.all([
      listNotifications(ctx.user!.id),
      unreadCount(ctx.user!.id),
    ]);
    return { items, unread };
  }),

  markNotificationsRead: protectedProcedure
    .input(z.object({ ids: z.array(z.number()).optional() }).optional())
    .mutation(async ({ ctx, input }) => {
      if (input?.ids?.length) await markRead(ctx.user!.id, input.ids);
      else await markAllRead(ctx.user!.id);
      return { ok: true };
    }),

  /** Solicitud para sumar un comercio a la plataforma. */
  registerBusiness: protectedProcedure
    .input(
      z.object({
        name: z.string().min(3).max(120),
        category: z.string().min(2).max(40),
        addressLine: z.string().min(5).max(200),
        zone: z.string().min(2).max(60),
        phone: z.string().min(6).max(32),
        description: z.string().max(600).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Base de datos no disponible." });
      if (ctx.business) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Ya tienes un comercio registrado." });
      }
      const baseSlug = input.name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 60);
      const slug = `${baseSlug || "comercio"}-${Math.floor(Math.random() * 900 + 100)}`;
      const [row] = await db
        .insert(businesses)
        .values({
          ownerUserId: ctx.user!.id,
          name: input.name.trim(),
          slug,
          category: input.category,
          addressLine: input.addressLine,
          zone: input.zone,
          phone: input.phone,
          description: input.description ?? null,
          lat: "-32.880500",
          lng: "-71.249000",
          status: "pending",
          isOpen: false,
          commissionPct: 12,
        })
        .$returningId();
      return { id: row.id, slug, status: "pending" as const };
    }),

  registerCourier: protectedProcedure
    .input(
      z.object({
        vehicle: z.enum(["bici", "moto", "auto", "pie"]),
        zone: z.string().min(2).max(60),
        phone: z.string().min(6).max(32),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Base de datos no disponible." });
      if (ctx.courier) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Ya tienes una cuenta de repartidor." });
      }
      await db.insert(couriers).values({
        userId: ctx.user!.id,
        vehicle: input.vehicle,
        zone: input.zone,
        status: "pending",
        isOnline: false,
      });
      await db.update(users).set({ phone: input.phone }).where(eq(users.id, ctx.user!.id));
      return { ok: true, status: "pending" as const };
    }),
});
