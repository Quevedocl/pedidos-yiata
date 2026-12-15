import { useState } from "react";
import { toast } from "sonner";
import { Check, PauseCircle, Phone, Store } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { PanelHeading } from "@/components/app/PanelShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const FILTERS = [
  { key: "all", label: "Todos" },
  { key: "pending", label: "Por aprobar" },
  { key: "active", label: "Activos" },
  { key: "suspended", label: "Suspendidos" },
];

export default function AdminBusinesses() {
  const [status, setStatus] = useState("all");
  const utils = trpc.useUtils();
  const businesses = trpc.admin.businesses.useQuery({ status });
  const [commission, setCommission] = useState<Record<number, number>>({});

  const setStatusMutation = trpc.admin.setBusinessStatus.useMutation({
    onSuccess: async () => {
      toast.success("Estado actualizado");
      await Promise.all([utils.admin.businesses.invalidate(), utils.admin.metrics.invalidate()]);
    },
    onError: err => toast.error(err.message),
  });
  const update = trpc.admin.updateBusiness.useMutation({
    onSuccess: async () => {
      toast.success("Comisión actualizada");
      await utils.admin.businesses.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <PanelHeading title="Comercios" subtitle="Altas, suspensión y comisión" />

      <div className="flex gap-1.5 overflow-x-auto scrollbar-hidden">
        {FILTERS.map(filter => (
          <button
            key={filter.key}
            type="button"
            onClick={() => setStatus(filter.key)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
              status === filter.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground",
            )}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {businesses.isLoading && <div className="h-40 animate-pulse rounded-2xl bg-muted" />}

      <div className="grid gap-3 md:grid-cols-2">
        {businesses.data?.map(({ business, ownerName }) => (
          <article key={business.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-start gap-3">
              {business.coverUrl ? (
                <img src={business.coverUrl} alt="" className="size-14 rounded-xl object-cover" />
              ) : (
                <div className="street-pattern flex size-14 items-center justify-center rounded-xl">
                  <Store className="size-5 text-muted-foreground" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-base font-bold">{business.name}</p>
                <p className="text-xs text-muted-foreground">
                  {business.category} · {business.zone} · dueño {ownerName}
                </p>
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Phone className="size-3" /> {business.phone ?? "sin teléfono"}
                </p>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                  business.status === "active"
                    ? "bg-emerald-100 text-emerald-800"
                    : business.status === "pending"
                      ? "bg-amber-100 text-amber-900"
                      : "bg-red-100 text-red-700",
                )}
              >
                {business.status === "active" ? "Activo" : business.status === "pending" ? "Por aprobar" : "Suspendido"}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="rounded-xl bg-muted p-2">
                <p className="text-muted-foreground">Comisión</p>
                <p className="font-bold">{business.commissionPct}%</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="text-muted-foreground">Despacho</p>
                <p className="font-bold">${business.deliveryFee.toLocaleString("es-CL")}</p>
              </div>
              <div className="rounded-xl bg-muted p-2">
                <p className="text-muted-foreground">Abierto</p>
                <p className="font-bold">{business.isOpen ? "Sí" : "No"}</p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {business.status !== "active" && (
                <Button
                  size="sm"
                  className="rounded-full"
                  disabled={setStatusMutation.isPending}
                  onClick={() => setStatusMutation.mutate({ id: business.id, status: "active" })}
                >
                  <Check className="size-3.5" /> Aprobar
                </Button>
              )}
              {business.status !== "suspended" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full text-red-600"
                  disabled={setStatusMutation.isPending}
                  onClick={() => setStatusMutation.mutate({ id: business.id, status: "suspended" })}
                >
                  <PauseCircle className="size-3.5" /> Suspender
                </Button>
              )}
              <div className="ml-auto flex items-center gap-1">
                <Input
                  type="number"
                  min={0}
                  max={40}
                  value={commission[business.id] ?? business.commissionPct}
                  onChange={e => setCommission(c => ({ ...c, [business.id]: Number(e.target.value) }))}
                  className="h-8 w-16 text-xs"
                  aria-label="Comisión"
                />
                <span className="text-xs">%</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-8 rounded-full text-xs"
                  disabled={update.isPending}
                  onClick={() =>
                    update.mutate({
                      id: business.id,
                      commissionPct: commission[business.id] ?? business.commissionPct,
                    })
                  }
                >
                  Guardar
                </Button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!businesses.isLoading && (businesses.data?.length ?? 0) === 0 && (
        <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">No hay comercios en este estado.</p>
      )}
    </div>
  );
}
