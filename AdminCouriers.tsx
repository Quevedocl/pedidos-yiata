import { toast } from "sonner";
import { Bike, Check, PauseCircle, Phone, Star } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { PanelHeading } from "@/components/app/PanelShell";
import { Button } from "@/components/ui/button";

const VEHICLES: Record<string, string> = { bici: "Bicicleta", moto: "Moto", auto: "Auto", pie: "A pie" };

export default function AdminCouriers() {
  const utils = trpc.useUtils();
  const couriers = trpc.admin.couriers.useQuery(undefined, { refetchInterval: 30_000 });
  const setStatus = trpc.admin.setCourierStatus.useMutation({
    onSuccess: async () => {
      toast.success("Estado actualizado");
      await Promise.all([utils.admin.couriers.invalidate(), utils.admin.metrics.invalidate(), utils.admin.map.invalidate()]);
    },
    onError: err => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <PanelHeading title="Repartidores" subtitle="Altas, conexión y rendimiento" />

      {couriers.isLoading && <div className="h-40 animate-pulse rounded-2xl bg-muted" />}

      <div className="grid gap-3 md:grid-cols-2">
        {couriers.data?.map(({ courier, name, phone, email }) => (
          <article key={courier.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-start gap-3">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-foreground text-lg font-bold text-background">
                {(name ?? "R").slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base font-bold">{name ?? "Repartidor"}</p>
                <p className="text-xs text-muted-foreground">
                  {VEHICLES[courier.vehicle]} · {courier.zone}
                </p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Phone className="size-3" /> {phone ?? "sin teléfono"} {email ? `· ${email}` : ""}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold",
                    courier.status === "active"
                      ? "bg-emerald-100 text-emerald-800"
                      : courier.status === "pending"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-red-100 text-red-700",
                  )}
                >
                  {courier.status === "active" ? "Activo" : courier.status === "pending" ? "Por aprobar" : "Suspendido"}
                </span>
                <span
                  className={cn(
                    "flex items-center gap-1 text-[10px] font-semibold",
                    courier.isOnline ? "text-emerald-700" : "text-muted-foreground",
                  )}
                >
                  <span className={cn("size-1.5 rounded-full", courier.isOnline ? "bg-emerald-600 live-dot" : "bg-muted-foreground/40")} />
                  {courier.isOnline ? "Conectado" : "Desconectado"}
                </span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="rounded-xl bg-muted p-2">
                <p className="text-muted-foreground">Entregas</p>
                <p className="font-bold">{courier.deliveries}</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="flex items-center justify-center gap-0.5 text-muted-foreground">
                  <Star className="size-3 fill-amber-400 text-amber-400" /> Rating
                </p>
                <p className="font-bold">{Number(courier.rating).toFixed(1)}</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="text-muted-foreground">Alta</p>
                <p className="font-bold">{new Date(courier.createdAt).toLocaleDateString("es-CL", { day: "2-digit", month: "short" })}</p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {courier.status !== "active" && (
                <Button
                  size="sm"
                  className="rounded-full"
                  disabled={setStatus.isPending}
                  onClick={() => setStatus.mutate({ id: courier.id, status: "active" })}
                >
                  <Check className="size-3.5" /> Aprobar
                </Button>
              )}
              {courier.status !== "suspended" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full text-red-600"
                  disabled={setStatus.isPending}
                  onClick={() => setStatus.mutate({ id: courier.id, status: "suspended" })}
                >
                  <PauseCircle className="size-3.5" /> Suspender
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
      {!couriers.isLoading && (couriers.data?.length ?? 0) === 0 && (
        <p className="flex items-center gap-2 rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
          <Bike className="size-4" /> Aún no hay repartidores registrados.
        </p>
      )}
    </div>
  );
}
