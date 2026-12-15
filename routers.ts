import { systemRouter } from "./_core/systemRouter";
import { router } from "./_core/trpc";
import { accountRouter } from "./routers/account";
import { adminRouter } from "./routers/admin";
import { authRouter } from "./routers/auth";
import { catalogRouter } from "./routers/catalog";
import { commerceRouter } from "./routers/commerce";
import { courierRouter } from "./routers/courier";
import { ordersRouter } from "./routers/orders";

export const appRouter = router({
  system: systemRouter,
  auth: authRouter,
  catalog: catalogRouter,
  orders: ordersRouter,
  commerce: commerceRouter,
  courier: courierRouter,
  admin: adminRouter,
  account: accountRouter,
});

export type AppRouter = typeof appRouter;
