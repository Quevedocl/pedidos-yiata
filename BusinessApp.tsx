import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import {
  Bike,
  CheckCircle2,
  ChefHat,
  Clock,
  MapPin,
  Pause,
  Phone,
  Play,
  ReceiptText,
  Store,
  Truck,
  X,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { playNewOrderChime, vibrate } from "@/lib/sound";
import { clp, MODE_LABELS, PAYMENT_LABELS, timeAgo, timeOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState, Stat, StatusPill } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";
import { OrderItemsList, OrderTotals } from "@/components/app/OrderParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type TabKey = "new" | "kitchen" | "ready" | "all";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "new", label: "Nuevos" },
  { key: "kitchen", label: "En cocina" },
  { key: "ready", label: "Listos" },
  { key: "all", label: "Todos" },
];

export default function BusinessApp() {
  const { business } = useSession();
  const utils = trpc.useUtils();
  const [tab, setTab] = useState<TabKey>("new");
  const [acceptFor, setAcceptFor] = useState<number | null>(null);
  const [prep, setPrep] = useState(20);
  const [rejectFor, setRejectFor] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [completeFor, setCompleteFor] = useState<number | null>(null);
  const [deliveryCode, setDeliveryCode] = useState("");
  const [pauseOpen, setPauseOpen] = useState(false);
  const [pauseReason, setPauseReason] = useState("");
  const [detailId, setDetailId] = useState<number | null>(null);

  const overview = trpc.commerce.overview.useQuery(undefined, { refetchInterval: 15_000 });
  const detail = trpc.commerce.order.useQuery(
    { id: detailId ?? 0 },
    { enabled: detailId !== null },
  );

  const invalidate = async () => {
    await Promise.all([
      utils.commerce.overview.invalidate(),
      utils.commerce.recentCounts.invalidate(),
      utils.commerce.sales.invalidate(),
    ]);
  };

  const accept = trpc.commerce.accept.useMutation({
    onSuccess: async () => {
      toast.success("Pedido aceptado");
      setAcceptFor(null);
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const reject = trpc.commerce.reject.useMutation({
    onSuccess: async () => {
      toast.success("Pedido rechazado y cliente avisado");
      setRejectFor(null);
      setRejectReason("");
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const preparing = trpc.commerce.preparing.useMutation({
    onSuccess: async () => {
      toast.success("Pedido en preparación");
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const ready = trpc.commerce.ready.useMutation({
    onSuccess: async () => {
      toast.success("Pedido listo");
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const handoff = trpc.commerce.handoff.useMutation({
    onSuccess: async () => {
      toast.success("Pedido entregado a tu repartidor");
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const complete = trpc.commerce.complete.useMutation({
    onSuccess: async () => {
      toast.success("Pedido cerrado y entregado");
      setCompleteFor(null);
      setDeliveryCode("");
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const setOpen = trpc.commerce.setOpen.useMutation({
    onSuccess: async result => {
      toast.success(result.isOpen ? "Local abierto, recibiendo pedidos" : "Local en pausa");
      setPauseOpen(false);
      setPauseReason("");
      await utils.auth.me.invalidate();
      await invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const pending = overview.data?.pendingCount ?? 0;
  const previousPending = useRef<number | null>(null);
  useEffect(() => {
    if (previousPending.current !== null && pending > previousPending.current) {
      playNewOrderChime();
      vibrate();
      toast.info("Tienes un pedido nuevo", { description: "Revíalo y responde a tiempo." });
    }
    previousPending.current = pending;
  }, [pending]);

  const prepDefault = overview.data?.business.prepTimeMin;
  useEffect(() => {
    if (prepDefault) setPrep(prepDefault);
  }, [prepDefault]);

  const rows = overview.data?.orders ?? [];
  const filtered = rows.filter(row => {
    if (tab === "new") return row.order.status === "pending";
    if (tab === "kitchen") return ["accepted", "preparing"].includes(row.order.status);
    if (tab === "ready") return ["ready", "awaiting_courier", "assigned", "picked_up", "in_transit"].includes(row.order.status);
    return true;
  });

  const counts: Record<TabKey, number> = {
    new: rows.filter(r => r.order.status === "pending").length,
    kitchen: rows.filter(r => ["accepted", "preparing"].includes(r.order.status)).length,
    ready: rows.filter(r => ["ready", "awaiting_courier", "assigned", "picked_up", "in_transit"].includes(r.order.status)).length,
    all: rows.length,
  };

  const summary = overview.data?.summary;

  return (
    <div className="space-y-5">
      <PanelHeading
        title="Pedidos"
        subtitle={business?.name}
        action={
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold",
                business?.isOpen ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900",
              )}
            >
              <span className={cn("size-1.5 rounded-full", business?.isOpen ? "bg-emerald-600 live-dot" : "bg-amber-600")} />
              {business?.isOpen ? "Abierto" : "En pausa"}
            </span>
            {business?.isOpen ? (
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => setPauseOpen(true)}>
                <Pause className="size-3.5" /> Pausar
              </Button>
            ) : (
              <Button size="sm" className="rounded-full" onClick={() => setOpen.mutate({ isOpen: true })}>
                <Play className="size-3.5" /> Abrir
              </Button>
            )}
          </div>
        }
      />

      {summary && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Stat label="Pedidos hoy" value={summary.ordersToday} icon={<ReceiptText className="size-4 opacity-70" />} />
          <Stat label="Ventas hoy" value={clp(summary.gross)} hint={`Neto ${clp(summary.net)}`} tone="primary" />
          <Stat label="En cocina" value={summary.preparing + summary.ready} icon={<ChefHat className="size-4 opacity-70" />} />
          <Stat
            label="Prep. promedio"
            value={summary.avgPrep ? `${summary.avgPrep} min` : "—"}
            hint="Aceptado → listo"
            tone="default"
          />
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto scrollbar-hidden">
        {TABS.map(item => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold",
              tab === item.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground",
            )}
          >
            {item.label}
            <span
              className={cn(
                "rounded-full px-1.5 text-[10px] font-bold",
                tab === item.key ? "bg-white/20" : "bg-muted",
              )}
            >
              {counts[item.key]}
            </span>
          </button>
        ))}
      </div>

      {overview.isLoading && <div className="h-40 animate-pulse rounded-2xl bg-muted" />}

      {!overview.isLoading && filtered.length === 0 && (
        <EmptyState
          icon={<CheckCircle2 className="size-5" />}
          title={tab === "new" ? "No hay pedidos nuevos" : "Nada pendiente por aquí"}
          description={
            business?.isOpen
              ? "Cuando llegue un pedido te avisamos con sonido y notificación."
              : "Tu local está en pausa: abre para empezar a recibir pedidos."
          }
        />
      )}

      <div className="space-y-3">
        {filtered.map(({ order, customerName, customerPhone }) => (
          <article key={order.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="flex items-center gap-2 font-display text-base font-bold">
                  {order.code}
                  <StatusPill status={order.status} />
                </p>
                <p className="text-xs text-muted-foreground">
                  {timeAgo(order.createdAt)} · {customerName ?? "Cliente"} · {MODE_LABELS[order.deliveryMode]}
                </p>
              </div>
              <div className="text-right">
                <p className="font-display text-lg font-bold tabular">{clp(order.total)}</p>
                <p className="text-[11px] text-muted-foreground">{PAYMENT_LABELS[order.paymentMethod]}</p>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              {order.deliveryMode !== "pickup" && order.addressLine && (
                <span className="flex items-center gap-1">
                  <MapPin className="size-3.5" /> {order.addressLine} · {order.addressZone}
                </span>
              )}
              {order.etaAt && ["accepted", "preparing"].includes(order.status) && (
                <span className="flex items-center gap-1">
                  <Clock className="size-3.5" /> Listo cerca de {timeOf(order.etaAt)}
                </span>
              )}
              {order.courierId && (
                <span className="flex items-center gap-1">
                  <Bike className="size-3.5" /> Repartidor asignado
                </span>
              )}
            </div>

            {order.notes && (
              <p className="mt-2 rounded-xl bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">Nota: {order.notes}</p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDetailId(order.id)}
                className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
              >
                Ver detalle
              </button>
              {order.status === "pending" && (
                <>
                  <Button size="sm" className="rounded-full" onClick={() => setAcceptFor(order.id)}>
                    <CheckCircle2 className="size-3.5" /> Aceptar
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-full text-red-600"
                    onClick={() => setRejectFor(order.id)}
                  >
                    <X className="size-3.5" /> Rechazar
                  </Button>
                </>
              )}
              {order.status === "accepted" && (
                <Button size="sm" className="rounded-full" disabled={preparing.isPending} onClick={() => preparing.mutate({ id: order.id })}>
                  <ChefHat className="size-3.5" /> Empezar preparación
                </Button>
              )}
              {order.status === "preparing" && (
                <Button size="sm" className="rounded-full" disabled={ready.isPending} onClick={() => ready.mutate({ id: order.id })}>
                  <CheckCircle2 className="size-3.5" /> Marcar listo
                </Button>
              )}
              {order.status === "ready" && order.deliveryMode === "own" && (
                <Button size="sm" className="rounded-full" disabled={handoff.isPending} onClick={() => handoff.mutate({ id: order.id })}>
                  <Truck className="size-3.5" /> Entregar a mi repartidor
                </Button>
              )}
              {["ready", "picked_up", "in_transit"].includes(order.status) && order.deliveryMode !== "platform" && (
                <Button size="sm" variant="outline" className="rounded-full" onClick={() => setCompleteFor(order.id)}>
                  Cerrar con código
                </Button>
              )}
              {order.status === "awaiting_courier" && (
                <span className="flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                  <Bike className="size-3.5" /> Buscando repartidor…
                </span>
              )}
              {customerPhone && (
                <a
                  href={`tel:${customerPhone.replace(/\s/g, "")}`}
                  className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
                >
                  <Phone className="size-3.5" /> Llamar
                </a>
              )}
            </div>
          </article>
        ))}
      </div>

      <p className="text-center text-xs text-muted-foreground">
        ¿Quieres ver ventas y liquidaciones?{" "}
        <Link href="/negocio/ventas" className="font-semibold text-primary">
          Ir a Ventas
        </Link>
      </p>

      <Dialog open={acceptFor !== null} onOpenChange={open => !open && setAcceptFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Aceptar pedido</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">¿Cuántos minutos necesitas para prepararlo?</p>
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={5}
              max={120}
              value={prep}
              onChange={e => setPrep(Number(e.target.value))}
              className="w-24"
            />
            <span className="text-sm text-muted-foreground">minutos</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {[10, 15, 20, 30, 45].map(value => (
              <button
                key={value}
                type="button"
                onClick={() => setPrep(value)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold",
                  prep === value ? "border-primary bg-primary text-primary-foreground" : "border-border",
                )}
              >
                {value} min
              </button>
            ))}
          </div>
          <Button
            disabled={accept.isPending || prep < 5 || prep > 120}
            onClick={() => acceptFor && accept.mutate({ id: acceptFor, prepMinutes: prep })}
          >
            Aceptar y avisar al cliente
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectFor !== null} onOpenChange={open => !open && setRejectFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rechazar pedido</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            El cliente recibirá el motivo. Si pagó con tarjeta, el monto se reembolsa automáticamente.
          </p>
          <Textarea
            value={rejectReason}
            onChange={e => setRejectReason(e.target.value)}
            placeholder="Ej: nos quedamos sin stock del plato"
            className="min-h-20"
          />
          <Button
            variant="destructive"
            disabled={rejectReason.trim().length < 3 || reject.isPending}
            onClick={() => rejectFor && reject.mutate({ id: rejectFor, reason: rejectReason.trim() })}
          >
            Rechazar pedido
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={completeFor !== null} onOpenChange={open => !open && setCompleteFor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cerrar pedido con código</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Pídele al cliente el código de entrega de 4 dígitos.</p>
          <Input
            value={deliveryCode}
            onChange={e => setDeliveryCode(e.target.value)}
            placeholder="0000"
            inputMode="numeric"
            className="text-center text-lg tracking-[0.4em]"
          />
          <Button
            disabled={deliveryCode.trim().length < 3 || complete.isPending}
            onClick={() => completeFor && complete.mutate({ id: completeFor, code: deliveryCode.trim() })}
          >
            Confirmar entrega
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={pauseOpen} onOpenChange={setPauseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pausar el local</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Dejarás de recibir pedidos nuevos. Los pedidos en curso siguen su curso normal.
          </p>
          <Input value={pauseReason} onChange={e => setPauseReason(e.target.value)} placeholder="Motivo (ej: sin insumos)" />
          <Button disabled={setOpen.isPending} onClick={() => setOpen.mutate({ isOpen: false, reason: pauseReason.trim() || undefined })}>
            <Pause className="size-4" /> Pausar pedidos
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={detailId !== null} onOpenChange={open => !open && setDetailId(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pedido {detail.data?.order.code}</DialogTitle>
          </DialogHeader>
          {detail.isLoading && <div className="h-24 animate-pulse rounded-xl bg-muted" />}
          {detail.data && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <StatusPill status={detail.data.order.status} />
                <span className="text-xs text-muted-foreground">{MODE_LABELS[detail.data.order.deliveryMode]}</span>
              </div>
              <OrderItemsList items={detail.data.items} />
              <div className="border-t border-border pt-3">
                <OrderTotals
                  subtotal={detail.data.order.subtotal}
                  deliveryFee={detail.data.order.deliveryFee}
                  discount={detail.data.order.discount}
                  tip={detail.data.order.tip}
                  total={detail.data.order.total}
                  paymentMethod={detail.data.order.paymentMethod}
                  paymentStatus={detail.data.order.paymentStatus}
                />
              </div>
              {detail.data.order.addressLine && (
                <p className="flex items-start gap-1.5 rounded-xl bg-muted p-2.5 text-xs">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    {detail.data.order.addressLabel}: {detail.data.order.addressLine}
                    {detail.data.order.addressDetails ? ` · ${detail.data.order.addressDetails}` : ""}
                  </span>
                </p>
              )}
              {detail.data.customer?.phone && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Phone className="size-3.5" /> {detail.data.customer.name} · {detail.data.customer.phone}
                </p>
              )}
              <div className="rounded-xl bg-muted/60 p-2.5 text-[11px] text-muted-foreground">
                <p className="flex items-center gap-1 font-semibold text-foreground">
                  <Store className="size-3.5" /> Historial
                </p>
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
