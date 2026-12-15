import { and, eq, inArray, isNull, lt } from "drizzle-orm";
import { auditLog, notifications, users } from "../../drizzle/schema";
import type { User } from "../../drizzle/schema";
import { getDb } from "../db";

export async function notify(
  userIds: Array<number | null | undefined>,
  payload: { kind: string; title: string; body?: string; orderId?: number | null },
) {
  const ids = Array.from(new Set(userIds.filter((id): id is number => typeof id === "number" && id > 0)));
  if (ids.length === 0) return;
  const db = await getDb();
  if (!db) return;
  await db.insert(notifications).values(
    ids.map(userId => ({
      userId,
      kind: payload.kind,
      title: payload.title,
      body: payload.body ?? null,
      orderId: payload.orderId ?? null,
    })),
  );
}

export async function notifyAdmins(payload: {
  kind: string;
  title: string;
  body?: string;
  orderId?: number | null;
}) {
  const db = await getDb();
  if (!db) return;
  const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
  await notify(
    admins.map(a => a.id),
    payload,
  );
}

export async function audit(
  actor: Pick<User, "id" | "name"> | null,
  action: string,
  entity: string,
  entityId: number | null,
  detail?: string,
) {
  const db = await getDb();
  if (!db) return;
  await db.insert(auditLog).values({
    actorId: actor?.id ?? null,
    actorName: actor?.name ?? "Sistema",
    action,
    entity,
    entityId,
    detail: detail ?? null,
  });
}

export async function listNotifications(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(notifications.createdAt)
    .limit(40)
    .then(rows => rows.reverse());
}

export async function unreadCount(userId: number) {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return rows.length;
}

export async function markAllRead(userId: number) {
  const db = await getDb();
  if (!db) return;
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}

export async function markRead(userId: number, ids: number[]) {
  if (ids.length === 0) return;
  const db = await getDb();
  if (!db) return;
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), inArray(notifications.id, ids)));
}

export async function pruneOldNotifications(userId: number) {
  const db = await getDb();
  if (!db) return;
  const cutoff = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30);
  await db.delete(notifications).where(and(eq(notifications.userId, userId), lt(notifications.createdAt, cutoff)));
}
