import type { ReactNode } from "react";
import { Bike, History, Wallet, UserRound } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { PanelGate, PanelShell } from "@/components/app/PanelShell";

export default function CourierShell({ children }: { children: ReactNode }) {
  const { courier, loading } = useSession();
  const dashboard = trpc.courier.dashboard.useQuery(undefined, {
    enabled: Boolean(courier) && courier?.status === "active",
    refetchInterval: 20_000,
  });

  if (loading || !courier) {
    return (
      <PanelGate
        loading={loading}
        allowed={Boolean(courier)}
        role="repartidor"
        message="Postula como repartidor desde “Súmate a Al Tiro”. Revisamos tus datos antes de activar tu cuenta."
      />
    );
  }

  if (courier.status !== "active") {
    return (
      <PanelGate
        loading={false}
        allowed={false}
        role="repartidor aprobado"
        message={
          courier.status === "pending"
            ? "Estamos revisando tu solicitud. Te avisaremos por notificación cuando esté aprobada."
            : "Tu cuenta está suspendida. Contacta a soporte para regularizarla."
        }
      />
    );
  }

  const nav = [
    { href: "/repartidor", label: "Repartir", icon: Bike, badge: dashboard.data?.offers.length },
    { href: "/repartidor/historial", label: "Historial", icon: History },
    { href: "/repartidor/ganancias", label: "Ganancias", icon: Wallet },
    { href: "/repartidor/perfil", label: "Perfil", icon: UserRound },
  ];

  return (
    <PanelShell roleLabel="Repartidor" nav={nav} homeHref="/repartidor" tone="dark">
      {children}
    </PanelShell>
  );
}
