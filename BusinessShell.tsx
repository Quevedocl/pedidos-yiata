import type { ReactNode } from "react";
import { BarChart3, ClipboardList, Settings2, UtensilsCrossed } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { PanelGate, PanelShell } from "@/components/app/PanelShell";

export default function BusinessShell({ children }: { children: ReactNode }) {
  const { business, loading } = useSession();
  const counts = trpc.commerce.recentCounts.useQuery(undefined, {
    enabled: Boolean(business),
    refetchInterval: 20_000,
  });

  if (loading || !business) {
    return (
      <PanelGate
        loading={loading}
        allowed={Boolean(business)}
        role="comercio"
        message="Si ya enviaste tu solicitud, revisa el estado en tu cuenta. También puedes postular desde “Súmate”."
      />
    );
  }

  if (business.status !== "active") {
    return (
      <PanelGate
        loading={false}
        allowed={false}
        role="comercio aprobado"
        message={
          business.status === "pending"
            ? "Tu solicitud está en revisión. Te avisaremos cuando puedas abrir el local."
            : "Tu comercio está suspendido. Escríbenos a soporte para revisarlo."
        }
      />
    );
  }

  const nav = [
    { href: "/negocio", label: "Pedidos", icon: ClipboardList, badge: counts.data?.pending },
    { href: "/negocio/menu", label: "Menú", icon: UtensilsCrossed },
    { href: "/negocio/ventas", label: "Ventas", icon: BarChart3 },
    { href: "/negocio/ajustes", label: "Ajustes", icon: Settings2 },
  ];

  return (
    <PanelShell roleLabel={business.name} nav={nav} homeHref="/negocio">
      {children}
    </PanelShell>
  );
}
