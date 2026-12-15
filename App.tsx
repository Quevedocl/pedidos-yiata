import { Suspense, lazy, useEffect } from "react";
import { Route, Switch, useLocation } from "wouter";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import ErrorBoundary from "@/components/ErrorBoundary";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { FullScreenLoader } from "@/components/app/Bits";
import { ClientShell } from "@/components/app/ClientShell";
import { CartProvider } from "@/lib/cart";
import NotFound from "@/pages/NotFound";

const Home = lazy(() => import("@/pages/client/Home"));
const Search = lazy(() => import("@/pages/client/Search"));
const Business = lazy(() => import("@/pages/client/Business"));
const Checkout = lazy(() => import("@/pages/client/Checkout"));
const OrderTracking = lazy(() => import("@/pages/client/OrderTracking"));
const Orders = lazy(() => import("@/pages/client/Orders"));
const Favorites = lazy(() => import("@/pages/client/Favorites"));
const Account = lazy(() => import("@/pages/client/Account"));
const Join = lazy(() => import("@/pages/client/Join"));
const Login = lazy(() => import("@/pages/client/Login"));

const BusinessShell = lazy(() => import("@/pages/business/BusinessShell"));
const BusinessApp = lazy(() => import("@/pages/business/BusinessApp"));
const BusinessMenu = lazy(() => import("@/pages/business/BusinessMenu"));
const BusinessSales = lazy(() => import("@/pages/business/BusinessSales"));
const BusinessSettings = lazy(() => import("@/pages/business/BusinessSettings"));

const CourierShell = lazy(() => import("@/pages/courier/CourierShell"));
const CourierApp = lazy(() => import("@/pages/courier/CourierApp"));
const CourierHistory = lazy(() => import("@/pages/courier/CourierHistory"));
const CourierEarnings = lazy(() => import("@/pages/courier/CourierEarnings"));
const CourierProfile = lazy(() => import("@/pages/courier/CourierProfile"));

const AdminLayout = lazy(() => import("@/pages/admin/AdminLayout"));
const AdminOverview = lazy(() => import("@/pages/admin/AdminOverview"));
const AdminOrders = lazy(() => import("@/pages/admin/AdminOrders"));
const AdminBusinesses = lazy(() => import("@/pages/admin/AdminBusinesses"));
const AdminCouriers = lazy(() => import("@/pages/admin/AdminCouriers"));
const AdminCustomers = lazy(() => import("@/pages/admin/AdminCustomers"));
const AdminMap = lazy(() => import("@/pages/admin/AdminMap"));
const AdminFinance = lazy(() => import("@/pages/admin/AdminFinance"));
const AdminMarketing = lazy(() => import("@/pages/admin/AdminMarketing"));
const AdminSupport = lazy(() => import("@/pages/admin/AdminSupport"));
const AdminSecurity = lazy(() => import("@/pages/admin/AdminSecurity"));

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [location]);
  return null;
}

function ClientRoutes() {
  return (
    <ClientShell>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/buscar" component={Search} />
        <Route path="/comercio/:slug" component={Business} />
        <Route path="/checkout" component={Checkout} />
        <Route path="/pedido/:id" component={OrderTracking} />
        <Route path="/pedidos" component={Orders} />
        <Route path="/favoritos" component={Favorites} />
        <Route path="/cuenta" component={Account} />
        <Route path="/unete" component={Join} />
        <Route component={NotFound} />
      </Switch>
    </ClientShell>
  );
}

function BusinessRoutes() {
  return (
    <BusinessShell>
      <Switch>
        <Route path="/negocio" component={BusinessApp} />
        <Route path="/negocio/menu" component={BusinessMenu} />
        <Route path="/negocio/ventas" component={BusinessSales} />
        <Route path="/negocio/ajustes" component={BusinessSettings} />
        <Route component={BusinessApp} />
      </Switch>
    </BusinessShell>
  );
}

function CourierRoutes() {
  return (
    <CourierShell>
      <Switch>
        <Route path="/repartidor" component={CourierApp} />
        <Route path="/repartidor/historial" component={CourierHistory} />
        <Route path="/repartidor/ganancias" component={CourierEarnings} />
        <Route path="/repartidor/perfil" component={CourierProfile} />
        <Route component={CourierApp} />
      </Switch>
    </CourierShell>
  );
}

function AdminRoutes() {
  return (
    <AdminLayout>
      <Switch>
        <Route path="/admin" component={AdminOverview} />
        <Route path="/admin/pedidos" component={AdminOrders} />
        <Route path="/admin/comercios" component={AdminBusinesses} />
        <Route path="/admin/repartidores" component={AdminCouriers} />
        <Route path="/admin/clientes" component={AdminCustomers} />
        <Route path="/admin/mapa" component={AdminMap} />
        <Route path="/admin/finanzas" component={AdminFinance} />
        <Route path="/admin/marketing" component={AdminMarketing} />
        <Route path="/admin/soporte" component={AdminSupport} />
        <Route path="/admin/seguridad" component={AdminSecurity} />
        <Route component={AdminOverview} />
      </Switch>
    </AdminLayout>
  );
}

function Router() {
  const [location] = useLocation();

  if (location === "/login") {
    return (
      <Suspense fallback={<FullScreenLoader />}>
        <Login />
      </Suspense>
    );
  }
  if (location === "/negocio" || location.startsWith("/negocio/")) {
    return (
      <Suspense fallback={<FullScreenLoader />}>
        <BusinessRoutes />
      </Suspense>
    );
  }
  if (location === "/repartidor" || location.startsWith("/repartidor/")) {
    return (
      <Suspense fallback={<FullScreenLoader />}>
        <CourierRoutes />
      </Suspense>
    );
  }
  if (location === "/admin" || location.startsWith("/admin/")) {
    return (
      <Suspense fallback={<FullScreenLoader />}>
        <AdminRoutes />
      </Suspense>
    );
  }
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <ClientRoutes />
    </Suspense>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster position="bottom-center" richColors offset={{ bottom: 24 }} mobileOffset={{ bottom: 84 }} />
          <CartProvider>
            <ScrollToTop />
            <Router />
          </CartProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
