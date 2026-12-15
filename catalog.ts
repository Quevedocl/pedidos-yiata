import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, like, or } from "drizzle-orm";
import { z } from "zod";
import {
  addresses,
  businesses,
  coupons,
  favorites,
  productCategories,
  products,
  reviews,
} from "../../drizzle/schema";
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { haversineKm } from "../services/geo";
import { activeCustomerOrder, computeQuote, onlineCourierCount, requireDb } from "../services/orders";

export const CATEGORY_LABELS: Record<string, string> = {
  restaurantes: "Restaurantes",
  panaderias: "Panaderías",
  almacenes: "Almacenes",
  mascotas: "Mascotas",
  cafes: "Cafés",
  otras: "Otras tiendas",
};

function num(value: unknown, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

async function addressFor(userId: number | undefined, addressId?: number | null) {
  if (!userId) return null;
  const db = await requireDb();
  if (addressId) {
    const [row] = await db
      .select()
      .from(addresses)
      .where(and(eq(addresses.id, addressId), eq(addresses.userId, userId)))
      .limit(1);
    if (row) return row;
  }
  const [fallback] = await db
    .select()
    .from(addresses)
    .where(and(eq(addresses.userId, userId), eq(addresses.isDefault, true)))
    .limit(1);
  return fallback ?? null;
}

export async function decorateBusiness(
  business: typeof businesses.$inferSelect,
  address: { lat: unknown; lng: unknown } | null,
  courierCount: number,
) {
  const distanceKm = address
    ? Math.round(
        haversineKm(num(business.lat), num(business.lng), num(address.lat), num(address.lng)) * 100,
      ) / 100
    : null;
  const quote = computeQuote(
    business,
    address ? { lat: num(address.lat), lng: num(address.lng) } : null,
    courierCount,
  );
  const available = quote.modes.filter(m => m.available).map(m => m.mode);
  return {
    ...business,
    lat: num(business.lat),
    lng: num(business.lng),
    deliveryRadiusKm: num(business.deliveryRadiusKm),
    rating: num(business.rating),
    distanceKm,
    etaMinutes: quote.modes.find(m => m.mode === "platform")?.etaMinutes ?? business.prepTimeMin + 10,
    availableModes: available,
    deliveryAvailable: available.includes("platform") || available.includes("own"),
    deliveryReason:
      quote.modes.find(m => m.mode === "platform")?.reason ??
      quote.modes.find(m => m.mode === "own")?.reason,
  };
}

export const catalogRouter = router({
  home: publicProcedure
    .input(z.object({ addressId: z.number().optional().nullable() }).optional())
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const address = await addressFor(ctx.user?.id, input?.addressId);
      const courierCount = await onlineCourierCount(db);
      const rows = await db
        .select()
        .from(businesses)
        .where(eq(businesses.status, "active"))
        .orderBy(desc(businesses.rating))
        .limit(24);
      const decorated = await Promise.all(rows.map(b => decorateBusiness(b, address, courierCount)));
      const featured = await db
        .select({
          product: products,
          businessName: businesses.name,
          businessSlug: businesses.slug,
        })
        .from(products)
        .innerJoin(businesses, eq(businesses.id, products.businessId))
        .where(and(eq(products.featured, true), eq(businesses.status, "active"), eq(products.available, true)))
        .limit(8);

      const activeOrder = ctx.user ? await activeCustomerOrder(ctx.user.id) : null;

      return {
        address: address
          ? { id: address.id, label: address.label, line1: address.line1, zone: address.zone }
          : null,
        businesses: decorated,
        featured,
        categories: Object.entries(CATEGORY_LABELS).map(([key, label]) => ({
          key,
          label,
          count: decorated.filter(b => b.category === key).length,
        })),
        activeOrder,
        courierCount,
      };
    }),

  businesses: publicProcedure
    .input(
      z
        .object({
          q: z.string().max(80).optional(),
          category: z.string().max(40).optional(),
          sort: z.enum(["recommended", "distance", "rating", "eta"]).optional(),
          addressId: z.number().optional().nullable(),
          onlyOpen: z.boolean().optional(),
          onlyDelivery: z.boolean().optional(),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const address = await addressFor(ctx.user?.id, input?.addressId);
      const courierCount = await onlineCourierCount(db);
      const conditions = [eq(businesses.status, "active")];
      if (input?.category) conditions.push(eq(businesses.category, input.category));
      if (input?.onlyOpen) conditions.push(eq(businesses.isOpen, true));
      if (input?.q) {
        const term = `%${input.q.trim()}%`;
        conditions.push(or(like(businesses.name, term), like(businesses.tagline, term))!);
      }
      const rows = await db
        .select()
        .from(businesses)
        .where(and(...conditions))
        .limit(60);
      let decorated = await Promise.all(rows.map(b => decorateBusiness(b, address, courierCount)));
      if (input?.onlyDelivery) decorated = decorated.filter(b => b.deliveryAvailable);

      const sort = input?.sort ?? "recommended";
      decorated.sort((a, b) => {
        if (sort === "distance") return (a.distanceKm ?? 99) - (b.distanceKm ?? 99);
        if (sort === "rating") return b.rating - a.rating;
        if (sort === "eta") return a.etaMinutes - b.etaMinutes;
        const aOpen = a.isOpen ? 1 : 0;
        const bOpen = b.isOpen ? 1 : 0;
        return bOpen - aOpen || b.rating - a.rating;
      });
      return { businesses: decorated, address, courierCount };
    }),

  search: publicProcedure
    .input(z.object({ q: z.string().min(1).max(80), addressId: z.number().optional().nullable() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const address = await addressFor(ctx.user?.id, input.addressId);
      const courierCount = await onlineCourierCount(db);
      const term = `%${input.q.trim()}%`;
      const businessRows = await db
        .select()
        .from(businesses)
        .where(
          and(
            eq(businesses.status, "active"),
            or(like(businesses.name, term), like(businesses.tagline, term), like(businesses.description, term))!,
          ),
        )
        .limit(12);
      const productRows = await db
        .select({ product: products, business: businesses })
        .from(products)
        .innerJoin(businesses, eq(businesses.id, products.businessId))
        .where(
          and(
            eq(businesses.status, "active"),
            eq(products.available, true),
            or(like(products.name, term), like(products.description, term))!,
          ),
        )
        .limit(20);

      const businessMap = new Map<number, typeof businesses.$inferSelect>();
      for (const b of businessRows) businessMap.set(b.id, b);
      for (const p of productRows) businessMap.set(p.business.id, p.business);
      const decorated = await Promise.all(
        Array.from(businessMap.values()).map(b => decorateBusiness(b, address, courierCount)),
      );
      return {
        businesses: decorated,
        products: productRows.map(p => ({
          ...p.product,
          businessName: p.business.name,
          businessSlug: p.business.slug,
          businessCover: p.business.coverUrl,
          deliveryFee: p.business.deliveryFee,
          etaMinutes: p.business.prepTimeMin + 10,
        })),
        address,
      };
    }),

  business: publicProcedure
    .input(z.object({ slug: z.string().max(120), addressId: z.number().optional().nullable() }))
    .query(async ({ ctx, input }) => {
      const db = await requireDb();
      const [business] = await db
        .select()
        .from(businesses)
        .where(and(eq(businesses.slug, input.slug), eq(businesses.status, "active")))
        .limit(1);
      if (!business) throw new TRPCError({ code: "NOT_FOUND", message: "Comercio no encontrado." });

      const address = await addressFor(ctx.user?.id, input.addressId);
      const courierCount = await onlineCourierCount(db);
      const decorated = await decorateBusiness(business, address, courierCount);
      const quote = computeQuote(
        business,
        address ? { lat: num(address.lat), lng: num(address.lng) } : null,
        courierCount,
      );

      const categories = await db
        .select()
        .from(productCategories)
        .where(eq(productCategories.businessId, business.id))
        .orderBy(productCategories.sortOrder);
      const items = await db
        .select()
        .from(products)
        .where(eq(products.businessId, business.id))
        .orderBy(products.sortOrder);

      const reviewRows = await db
        .select()
        .from(reviews)
        .where(eq(reviews.businessId, business.id))
        .orderBy(desc(reviews.createdAt))
        .limit(6);

      let isFavorite = false;
      if (ctx.user) {
        const [fav] = await db
          .select()
          .from(favorites)
          .where(and(eq(favorites.userId, ctx.user.id), eq(favorites.businessId, business.id)))
          .limit(1);
        isFavorite = Boolean(fav);
      }

      return {
        business: decorated,
        categories,
        products: items.map(p => ({ ...p, options: p.options ? JSON.parse(p.options) : [] })),
        reviews: reviewRows,
        modes: quote.modes,
        distanceKm: quote.distanceKm,
        address,
        isFavorite,
      };
    }),

  favorites: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const rows = await db
      .select({ business: businesses, favorite: favorites })
      .from(favorites)
      .innerJoin(businesses, eq(businesses.id, favorites.businessId))
      .where(eq(favorites.userId, ctx.user!.id));
    const address = await addressFor(ctx.user!.id);
    const courierCount = await onlineCourierCount(db);
    return Promise.all(
      rows.map(async r => ({
        ...(await decorateBusiness(r.business, address, courierCount)),
        favoritedAt: r.favorite.createdAt,
      })),
    );
  }),

  toggleFavorite: protectedProcedure
    .input(z.object({ businessId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const [existing] = await db
        .select()
        .from(favorites)
        .where(and(eq(favorites.userId, ctx.user!.id), eq(favorites.businessId, input.businessId)))
        .limit(1);
      if (existing) {
        await db
          .delete(favorites)
          .where(and(eq(favorites.userId, ctx.user!.id), eq(favorites.businessId, input.businessId)));
        return { favorite: false };
      }
      await db.insert(favorites).values({ userId: ctx.user!.id, businessId: input.businessId });
      return { favorite: true };
    }),

  validateCoupon: protectedProcedure
    .input(z.object({ code: z.string().max(40), businessId: z.number(), subtotal: z.number().min(0) }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const code = input.code.trim().toUpperCase();
      if (!code) return { valid: false, message: "Ingresa un código." };
      const [coupon] = await db.select().from(coupons).where(eq(coupons.code, code)).limit(1);
      if (!coupon || !coupon.active) return { valid: false, message: "Cupón inválido." };
      if (coupon.businessId && coupon.businessId !== input.businessId)
        return { valid: false, message: "No aplica a este comercio." };
      if (coupon.uses >= coupon.maxUses) return { valid: false, message: "Cupón agotado." };
      if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now())
        return { valid: false, message: "Cupón vencido." };
      if (input.subtotal < coupon.minSubtotal)
        return {
          valid: false,
          message: `Aplica desde $${coupon.minSubtotal.toLocaleString("es-CL")}.`,
        };
      const discount =
        coupon.kind === "percent"
          ? Math.round((input.subtotal * coupon.value) / 100)
          : Math.min(coupon.value, input.subtotal);
      return { valid: true, discount, code: coupon.code, kind: coupon.kind, value: coupon.value };
    }),

  publicCoupons: publicProcedure.query(async () => {
    const db = await requireDb();
    const rows = await db.select().from(coupons).where(eq(coupons.active, true)).limit(10);
    return rows.map(c => ({
      code: c.code,
      kind: c.kind,
      value: c.value,
      minSubtotal: c.minSubtotal,
      businessId: c.businessId,
    }));
  }),

  zones: publicProcedure.query(async () => {
    const db = await requireDb();
    const rows = await db
      .select({ zone: businesses.zone })
      .from(businesses)
      .where(eq(businesses.status, "active"));
    return Array.from(new Set(rows.map(r => r.zone))).sort();
  }),

  categories: publicProcedure.query(async () => {
    const db = await requireDb();
    const rows = await db
      .select({ category: businesses.category })
      .from(businesses)
      .where(eq(businesses.status, "active"));
    const counts = new Map<string, number>();
    for (const row of rows) counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
    return Object.entries(CATEGORY_LABELS).map(([key, label]) => ({
      key,
      label,
      count: counts.get(key) ?? 0,
    }));
  }),

  productsByIds: publicProcedure
    .input(z.object({ ids: z.array(z.number()).max(40) }))
    .query(async ({ input }) => {
      if (input.ids.length === 0) return [];
      const db = await requireDb();
      const rows = await db
        .select({ product: products, business: businesses })
        .from(products)
        .innerJoin(businesses, eq(businesses.id, products.businessId))
        .where(inArray(products.id, input.ids));
      return rows;
    }),
});
