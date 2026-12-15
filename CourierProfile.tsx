import { Link, useLocation } from "wouter";
import { Bike, LogOut, MapPin, Phone, ShieldCheck, Star, UserRound } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { PanelHeading } from "@/components/app/PanelShell";
import { Button } from "@/components/ui/button";

const VEHICLES: Record<string, string> = { bici: "Bicicleta", moto: "Moto", auto: "Auto", pie: "A pie" };

export default function CourierProfile() {
  const { user, courier, logout } = useSession();
  const [, navigate] = useLocation();
  const dashboard = trpc.courier.dashboard.useQuery(undefined, { refetchInterval: 60_000 });
  const data = dashboard.data?.courier;

  return (
    <div className="space-y-4">
      <PanelHeading title="Perfil" subtitle="Datos de tu cuenta de repartidor" />

      <section className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-foreground text-xl font-bold text-background">
          {(user?.name ?? "R").slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-bold">{user?.name ?? "Repartidor"}</p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Phone className="size-3.5" /> {user?.phone ?? "Sin teléfono"}
          </p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin className="size-3.5" /> {data?.zone ?? courier?.zone ?? "Quillota"}
          </p>
        </div>
        <div className="text-right">
          <p className="flex items-center gap-1 font-display text-lg font-bold">
            <Star className="size-4 fill-amber-400 text-amber-400" /> {Number(data?.rating ?? 4.8).toFixed(1)}
          </p>
          <p className="text-[11px] text-muted-foreground">{data?.deliveries ?? 0} entregas</p>
        </div>
      </section>

      <section className="space-y-2 rounded-2xl border border-border bg-card p-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-muted-foreground">
            <Bike className="size-4" /> Vehículo
          </span>
          <span className="font-semibold">{VEHICLES[data?.vehicle ?? courier?.vehicle ?? "bici"]}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-muted-foreground">
            <ShieldCheck className="size-4" /> Estado
          </span>
          <span className="font-semibold text-emerald-700">Aprobado</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-muted-foreground">
            <UserRound className="size-4" /> Cuenta
          </span>
          <span className="font-semibold">{user?.isDemo ? "Demostración" : "Manus"}</span>
        </div>
      </section>

      <p className="rounded-2xl bg-muted p-3 text-[11px] text-muted-foreground">
        Compartimos tu ubicación con el cliente únicamente mientras tienes una entrega activa. Al terminar, el
        seguimiento se detiene. Si necesitas cambiar vehículo, zona o teléfono, escribe a soporte desde tu cuenta.
      </p>

      <div className="flex flex-wrap gap-2">
        <Link href="/cuenta" className="rounded-full border border-border px-4 py-2 text-sm font-medium">
          Mi cuenta y soporte
        </Link>
        <Button
          variant="outline"
          className="rounded-full"
          onClick={async () => {
            await logout();
            navigate("/login");
          }}
        >
          <LogOut className="size-4" /> Cerrar sesión
        </Button>
      </div>
    </div>
  );
}
