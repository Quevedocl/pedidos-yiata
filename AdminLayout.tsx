import type { ReactNode } from "react";
import {
  Activity,
  Bike,
  Building2,
  Headphones,
  LayoutDashboard,
  Map,
  Megaphone,
  ReceiptText,
  ShieldCheck,
  Users,
  Wallet,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { PanelGate, PanelShell } from "@/components/app/PanelShell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { isAdmin, loading } = useSession();
  const metrics = trpc.admin.metrics.useQuery(undefined, {
    enabled: isAdmin,
    refetchInterval: 20_000,
  });

  if (!isAdmin) {
    return (
      <PanelGate
        loading={loading}
        allowed={false}
        role="administración"
        message="Este panel es solo para el equipo de Al Tiro."
      />
    );
  }

  const nav = [
    { href: "/admin", label: "Resumen", icon: LayoutDashboard },
    { href: "/admin/pedidos", label: "Pedidos", icon: ReceiptText, badge: metrics.data?.pendingOrders },
    { href: "/admin/comercios", label: "Comercios", icon: Building2 },
    { href: "/admin/repartidores", label: "Repartidores", icon: Bike },
    { href: "/admin/clientes", label: "Clientes", icon: Users },
    { href: "/admin/mapa", label: "Mapa", icon: Map },
    { href: "/admin/finanzas", label: "Finanzas", icon: Wallet },
    { href: "/admin/marketing", label: "Marketing", icon: Megaphone },
    { href: "/admin/soporte", label: "Soporte", icon: Headphones, badge: metrics.data?.alerts.openTickets },
    { href: "/admin/seguridad", label: "Seguridad", icon: ShieldCheck },
  ];

  return (
    <PanelShell roleLabel="Administración" nav={nav} homeHref="/admin" tone="dark">
      {children}
    </PanelShell>
  );
}

export function AdminActivityIcon() {
  return <Activity className="size-4" />;
}
