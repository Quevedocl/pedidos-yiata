import { useState } from "react";
import { toast } from "sonner";
import { Banknote, CheckCircle2, HandCoins } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp, dateOf, dateTimeOf } from "@/lib/format";
import { Stat } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Target = { type: "business" | "courier"; id: number; name: string };

function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export default function AdminFinance() {
  const utils = trpc.useUtils();
  const finance = trpc.admin.finance.useQuery(undefined, { refetchInterval: 30_000 });
  const [target, setTarget] = useState<Target | null>(null);
  const [period, setPeriod] = useState<"today" | "week" | "month">("week");

  const invalidate = async () => {
    await Promise.all([utils.admin.finance.invalidate(), utils.admin.metrics.invalidate()]);
  };

  const create = trpc.admin.createSettlement.useMutation({
    onSuccess: async result => {
      toast.success(`Liquidación creada: ${clp(result.net)} (${result.ordersCount} pedidos)`);
      setTarget(null);
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const pay = trpc.admin.paySettlement.useMutation({
    onSuccess: async () => {
      toast.success("Liquidación marcada como pagada");
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const range = () => {
    const end = new Date();
    const start = new Date();
    if (period === "today") start.setHours(0, 0, 0, 0);
    if (period === "week") start.setDate(start.getDate() - 7);
    if (period === "month") start.setDate(start.getDate() - 30);
    return { periodStart: isoDate(start), periodEnd: isoDate(end) };
  };

  return (
    <div className="space-y-5">
      <PanelHeading title="Finanzas" subtitle="Ventas, comisiones y liquidaciones" />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Stat label="Bruto entregado" value={clp(finance.data?.totals.gross ?? 0)} tone="primary" />
        <Stat label="Comisión Al Tiro" value={clp(finance.data?.totals.commission ?? 0)} />
        <Stat label="Pago a repartidores" value={clp(finance.data?.totals.courier ?? 0)} />
        <Stat label="Pedidos entregados" value={finance.data?.totals.count ?? 0} />
      </div>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-2 text-sm font-bold">Pendiente por comercio</h2>
          <ul className="divide-y divide-border/70">
            {finance.data?.businesses.map(business => (
              <li key={business.id} className="flex items-center gap-2 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{business.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {business.pending.count} pedidos · comisión {business.commissionPct}% ·{" "}
                    {clp(business.pending.commission)}
                  </p>
                </div>
                <span className="font-bold tabular">{clp(business.pending.net)}</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full text-xs"
                  disabled={business.pending.count === 0}
                  onClick={() => setTarget({ type: "business", id: business.id, name: business.name })}
                >
                  Liquidar
                </Button>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-2 text-sm font-bold">Pendiente por repartidor</h2>
          <ul className="divide-y divide-border/70">
            {finance.data?.couriers.map(courier => (
              <li key={courier.id} className="flex items-center gap-2 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{courier.name ?? `Repartidor ${courier.id}`}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {courier.zone} · {courier.pending.count} entregas
                  </p>
                </div>
                <span className="font-bold tabular">{clp(courier.pending.net)}</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full text-xs"
                  disabled={courier.pending.count === 0}
                  onClick={() => setTarget({ type: "courier", id: courier.id, name: courier.name ?? `Repartidor ${courier.id}` })}
                >
                  Liquidar
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold">
          <Banknote className="size-4 text-primary" /> Liquidaciones
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {(finance.data?.settlements.length ?? 0) === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aún no se han creado liquidaciones.</p>
          ) : (
            <ul className="divide-y divide-border">
              {finance.data!.settlements.map(item => (
                <li key={item.id} className="flex flex-wrap items-center gap-2 p-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      #{item.id} · {item.partyType === "business" ? "Comercio" : "Repartidor"} {item.partyId}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {dateOf(item.periodStart)} — {dateOf(item.periodEnd)} · {item.ordersCount} pedidos · bruto{" "}
                      {clp(item.gross)}
                    </p>
                  </div>
                  <span className="font-bold tabular">{clp(item.net)}</span>
                  {item.status === "paid" ? (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="size-3.5" /> Pagada {item.paidAt ? dateTimeOf(item.paidAt) : ""}
                    </span>
                  ) : (
                    <Button
                      size="sm"
                      className="rounded-full text-xs"
                      disabled={pay.isPending}
                      onClick={() => pay.mutate({ id: item.id })}
                    >
                      <HandCoins className="size-3.5" /> Marcar pagada
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <Dialog open={target !== null} onOpenChange={open => !open && setTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Liquidar a {target?.name}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Se calcularán los pedidos entregados en el período seleccionado y se registrará la liquidación.
          </p>
          <div className="flex gap-2">
            {(
              [
                { key: "today", label: "Hoy" },
                { key: "week", label: "7 días" },
                { key: "month", label: "30 días" },
              ] as const
            ).map(option => (
              <button
                key={option.key}
                type="button"
                onClick={() => setPeriod(option.key)}
                className={
                  period === option.key
                    ? "rounded-full border border-primary bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                    : "rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
                }
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted-foreground">Desde {range().periodStart} hasta {range().periodEnd}</p>
          <Button
            disabled={create.isPending || !target}
            onClick={() => target && create.mutate({ partyType: target.type, partyId: target.id, ...range() })}
          >
            Crear liquidación
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
