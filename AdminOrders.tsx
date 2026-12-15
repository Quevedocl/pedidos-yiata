import { useEffect, useState } from "react";
import { useSearch } from "wouter";
import { toast } from "sonner";
import { Bike, MapPin, Phone, RefreshCw, Search, UserCheck, XCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp, MODE_LABELS, timeAgo, timeOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { StatusPill } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";
import { OrderItemsList, OrderTotals } from "@/components/app/OrderParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const FILTERS = [
  { key: "active", label: "Activos" },
  { key: "pending", label: "Sin aceptar" },
  { key: "preparing", label: "En cocina" },
  { key: "awaiting_courier", label: "Sin repartidor" },
  { key: "in_transit", label: "En camino" },
  { key: "delivered", label: "Entregados" },
  { key: "cancelled", label: "Cancelados" },
  { key: "all", label: "Todos" },
];

export default function AdminOrders() {
  const search = useSearch();
  const initial = new URLSearchParams(search).get("status") ?? "active";
  const [status, setStatus] = useState(initial);
  const [term, setTerm] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [courierId, setCourierId] = useState<number | "">("");
  const [cancelReason, setCancelReason] = useState("");
  const [refund, setRefund] = useState(true);

  useEffect(() => {
    const value = new URLSearchParams(search).get("status");
    if (value) setStatus(value);
  }, [search]);

  const utils = trpc.useUtils();
  const orders = trpc.admin.orders.useQuery({ status, q: term.trim() || undefined }, { refetchInterval: 15_000 });
  const detail = trpc.admin.order.useQuery({ id: selected ?? 0 }, { enabled: selected !== null });
  const couriers = trpc.admin.couriers.useQuery();

  const invalidate = async () => {
    await Promise.all([
      utils.admin.orders.invalidate(),
      utils.admin.order.invalidate(),
      utils.admin.metrics.invalidate(),
      utils.admin.activity.invalidate(),
    ]);
  };

  const assign = trpc.admin.assignCourier.useMutation({
    onSuccess: async () => {
      toast.success("Repartidor asignado");
      setCourierId("");
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const retry = trpc.admin.retryOffers.useMutation({
    onSuccess: async result => {
      toast.success(`Ofertas enviadas: ${result.created}`);
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const cancel = trpc.admin.cancelOrder.useMutation({
    onSuccess: async () => {
      toast.success("Pedido cancelado");
      setCancelReason("");
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const order = detail.data?.order;
  const activeCouriers = (couriers.data ?? []).filter(row => row.courier.status === "active");
  const canManage = order && !["delivered", "cancelled"].includes(order.status);

  return (
    <div className="space-y-4">
      <PanelHeading title="Pedidos" subtitle="Supervisa y desbloquea la operación" />

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={e => setTerm(e.target.value)}
          placeholder="Buscar por código o comercio"
          className="h-11 rounded-full pl-10"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hidden">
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

      {orders.isLoading && <div className="h-40 animate-pulse rounded-2xl bg-muted" />}
      {!orders.isLoading && (orders.data?.length ?? 0) === 0 && (
        <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">No hay pedidos para este filtro.</p>
      )}

      <div className="space-y-2">
        {orders.data?.map(row => (
          <button
            key={row.order.id}
            type="button"
            onClick={() => setSelected(row.order.id)}
            className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left"
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-bold">
                {row.order.code}
                <span className="font-normal text-muted-foreground">· {row.businessName}</span>
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {row.customerName} · {row.order.addressZone ?? row.businessZone} · {timeAgo(row.order.createdAt)} ·{" "}
                {MODE_LABELS[row.order.deliveryMode]}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold tabular">{clp(row.order.total)}</p>
              <StatusPill status={row.order.status} />
            </div>
          </button>
        ))}
      </div>

      <Dialog open={selected !== null} onOpenChange={open => !open && setSelected(null)}>
        <DialogContent className="max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pedido {order?.code ?? ""}</DialogTitle>
          </DialogHeader>
          {detail.isLoading && <div className="h-32 animate-pulse rounded-xl bg-muted" />}
          {detail.data && order && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusPill status={order.status} />
                <span className="text-xs text-muted-foreground">
                  {MODE_LABELS[order.deliveryMode]} · {timeAgo(order.createdAt)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-muted p-2.5">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Comercio</p>
                  <p className="font-semibold">{detail.data.business?.name}</p>
                  <p className="text-muted-foreground">{detail.data.business?.addressLine}</p>
                </div>
                <div className="rounded-xl bg-muted p-2.5">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Cliente</p>
                  <p className="font-semibold">{detail.data.customer?.name}</p>
                  {detail.data.customer?.phone && (
                    <a href={`tel:${detail.data.customer.phone}`} className="flex items-center gap-1 text-primary">
                      <Phone className="size-3" /> {detail.data.customer.phone}
                    </a>
                  )}
                </div>
              </div>

              {order.addressLine && (
                <p className="flex items-start gap-1.5 rounded-xl bg-muted p-2.5 text-xs">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    {order.addressLabel}: {order.addressLine}
                    {order.addressDetails ? ` · ${order.addressDetails}` : ""}
                  </span>
                </p>
              )}

              <OrderItemsList items={detail.data.items} />
              <div className="border-t border-border pt-2">
                <OrderTotals
                  subtotal={order.subtotal}
                  deliveryFee={order.deliveryFee}
                  discount={order.discount}
                  tip={order.tip}
                  total={order.total}
                  paymentMethod={order.paymentMethod}
                  paymentStatus={order.paymentStatus}
                />
              </div>

              {detail.data.courier && (
                <p className="flex items-center gap-1.5 rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-800">
                  <Bike className="size-3.5" /> {detail.data.courier.name} · {detail.data.courier.phone ?? "sin teléfono"} ·{" "}
                  {detail.data.courier.vehicle}
                </p>
              )}

              {canManage && (
                <div className="space-y-3 rounded-2xl border border-border p-3">
                  <div>
                    <p className="text-xs font-bold">Asignar repartidor manualmente</p>
                    <div className="mt-1 flex gap-2">
                      <select
                        className="h-9 flex-1 rounded-md border border-input bg-transparent px-2 text-sm"
                        value={courierId}
                        onChange={e => setCourierId(e.target.value ? Number(e.target.value) : "")}
                      >
                        <option value="">Elige repartidor…</option>
                        {activeCouriers.map(row => (
                          <option key={row.courier.id} value={row.courier.id}>
                            {row.name} · {row.courier.zone} {row.courier.isOnline ? "(online)" : ""}
                          </option>
                        ))}
                      </select>
                      <Button
                        size="sm"
                        className="rounded-full"
                        disabled={courierId === "" || assign.isPending}
                        onClick={() => courierId !== "" && assign.mutate({ orderId: order.id, courierId: Number(courierId) })}
                      >
                        <UserCheck className="size-3.5" /> Asignar
                      </Button>
                    </div>
                  </div>
                  {order.status === "awaiting_courier" && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full"
                      disabled={retry.isPending}
                      onClick={() => retry.mutate({ orderId: order.id })}
                    >
                      <RefreshCw className="size-3.5" /> Reintentar ofertas
                    </Button>
                  )}
                  <div>
                    <p className="text-xs font-bold text-red-700">Cancelar pedido</p>
                    <Textarea
                      value={cancelReason}
                      onChange={e => setCancelReason(e.target.value)}
                      placeholder="Motivo de la cancelación"
                      className="mt-1 min-h-16"
                    />
                    <label className="mt-1 flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={refund} onChange={e => setRefund(e.target.checked)} />
                      Reembolsar si estaba pagado
                    </label>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="mt-2 rounded-full"
                      disabled={cancelReason.trim().length < 5 || cancel.isPending}
                      onClick={() =>
                        cancel.mutate({ id: order.id, reason: cancelReason.trim(), refund })
                      }
                    >
                      <XCircle className="size-3.5" /> Confirmar cancelación
                    </Button>
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-muted/60 p-2.5 text-[11px] text-muted-foreground">
                <p className="font-semibold text-foreground">Historial</p>
                {detail.data.events.map(event => (
                  <p key={event.id}>
                    {timeOf(event.createdAt)} · {event.status}
                    {event.note ? ` — ${event.note}` : ""}
                  </p>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
