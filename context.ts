import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import { eq } from "drizzle-orm";
import type { Business, Courier, User } from "../../drizzle/schema";
import { businesses, couriers, users } from "../../drizzle/schema";
import { getDb } from "../db";
import { readSessionToken, verifySessionToken } from "./session";
import { sdk } from "./sdk";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
  business: Business | null;
  courier: Courier | null;
};

async function userFromAppSession(req: CreateExpressContextOptions["req"]): Promise<User | null> {
  const token = readSessionToken(req);
  const session = await verifySessionToken(token);
  if (!session) return null;
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(users).where(eq(users.id, session.uid)).limit(1);
  const user = rows[0];
  if (!user || user.status === "blocked") return null;
  return user;
}

async function ensureAdminBootstrap(user: User): Promise<User> {
  if (user.role === "admin") return user;
  const db = await getDb();
  if (!db) return user;
  const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
  if (admins.length > 0) return user;
  await db.update(users).set({ role: "admin" }).where(eq(users.id, user.id));
  return { ...user, role: "admin" };
}

export async function createContext(
  opts: CreateExpressContextOptions,
): Promise<TrpcContext> {
  let user: User | null = null;

  try {
    user = await userFromAppSession(opts.req);
  } catch (error) {
    console.warn("[Auth] App session failed", String(error));
  }

  if (!user) {
    try {
      // Manus OAuth session (webdev_app_session) as the real platform login.
      user = await sdk.authenticateRequest(opts.req);
      if (user && user.id > 0) user = await ensureAdminBootstrap(user);
    } catch {
      user = null;
    }
  }

  let business: Business | null = null;
  let courier: Courier | null = null;

  if (user) {
    const db = await getDb();
    if (db) {
      const [b] = await db
        .select()
        .from(businesses)
        .where(eq(businesses.ownerUserId, user.id))
        .limit(1);
      business = b ?? null;
      const [c] = await db.select().from(couriers).where(eq(couriers.userId, user.id)).limit(1);
      courier = c ?? null;
    }
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
    business,
    courier,
  };
}
