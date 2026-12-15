import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "@shared/const";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;
export const middleware = t.middleware;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  }),
);

/** Requiere un comercio aprobado asociado al usuario. */
export const businessProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!ctx.user) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    }
    if (!ctx.business) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "No tienes un comercio asociado a esta cuenta.",
      });
    }
    if (ctx.business.status !== "active") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message:
          ctx.business.status === "pending"
            ? "Tu comercio está en revisión por la plataforma."
            : "Tu comercio está suspendido. Contacta a soporte.",
      });
    }
    return next({ ctx: { ...ctx, user: ctx.user, business: ctx.business } });
  }),
);

/** Requiere un perfil de repartidor aprobado. */
export const courierProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;
    if (!ctx.user) {
      throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
    }
    if (!ctx.courier) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "No tienes un perfil de repartidor asociado a esta cuenta.",
      });
    }
    if (ctx.courier.status !== "active") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message:
          ctx.courier.status === "pending"
            ? "Tu cuenta de repartidor está en revisión."
            : "Tu cuenta de repartidor está suspendida. Contacta a soporte.",
      });
    }
    return next({ ctx: { ...ctx, user: ctx.user, courier: ctx.courier } });
  }),
);
