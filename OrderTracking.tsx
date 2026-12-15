import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearch } from "wouter";
import { toast } from "sonner";
import {
  Bike,
  CheckCircle2,
  Clock,
  Headphones,
  MapPin,
  Navigation,
  Phone,
  Star,
  Store,
  XCircle,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp, MODE_LABELS, statusLabel, timeAgo, timeOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState, FullScreenLoader, StatusPill } from "@/components/app/Bits";
import { MapView } from "@/components/app/MapView";
import type { MapPoint } from "@/components/app/MapView";
import { OrderItemsList, OrderTimeline, OrderTotals } from "@/components/app/OrderParts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const ACTIVE = ["pending", "accepted", "preparing", "ready", "awaiting_courier", "assigned", "picked_up", "in_transit"];

export default function OrderTracking() {
  const params = useParams<{ id: string }>();
  const search = useSearch();
  const orderId = Number(params.id);
  const isNew = new URLSearchParams(search).get("nuevo") === "1";
  const utils = trpc.useUtils();
  const [dialog, setDialog] = useState<"cancel" | "review" | "support" | null>(null);
  const [reason, setReason] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [supportText, setSupportText] = useState("");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const query = trpc.orders.detail.useQuery(
    { id: orderId },
    {
      enabled: Number.isFinite(orderId),
      retry: false,
      refetchInterval: q => (q.state.data && ACTIVE.includes(q.state.data.order.status) ? 6000 : false),
    },
  );

  const cancel = trpc.orders.cancel.useMutation({
    onSuccess: async () => {
      toast.success("Pedido cancelado");
      setDialog(null);
      await utils.orders.detail.invalidate();
      await utils.orders.mine.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const review = trpc.orders.review.useMutation({
    onSuccess: async () => {
      toast.success("¡Gracias por tu opinión!");
      setDialog(null);
      await utils.orders.detail.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const support = trpc.account.createTicket.useMutation({
    onSuccess: () => {
      toast.success("Caso enviado a soporte");
      setDialog(null);
      setSupportText("");
    },
    onError: err => toast.error(err.message),
  });

  const points = useMemo<MapPoint[]>(() => {
    if (!query.data) return [];
    const list: MapPoint[] = [];
    const b = query.data.business;
    if (b) list.push({ lat: Number(b.lat), lng: Number(b.lng), label: b.name, kind: "store" });
    if (query.data.order.addressLat && query.data.order.addressLng) {
      list.push({
        lat: Number(query.data.order.addressLat),
        lng: Number(query.data.order.addressLng),
        label: "Tu dirección",
        kind: "customer",
      });
    }
    if (query.data.location) {
      list.push({ lat: query.data.location.lat, lng: query.data.location.lng, label: "Repartidor", kind: "courier" });
    }
    return list;
  }, [query.data]);

  if (query.isLoading) return <FullScreenLoader />;
  if (query.isError || !query.data) {
    return (
      <EmptyState
        title="No encontramos este pedido"
        description="Puede pertenecer a otra cuenta o haber sido eliminado."
        action={
          <Link href="/pedidos" className="text-sm font-semibold text-primary">
            Ver mis pedidos
          </Link>
        }
      />
    );
  }

  const { order, business, courier, items, events, location, payment } = query.data;
  const active = ACTIVE.includes(order.status);
  const etaLeft = order.etaAt ? Math.max(0, Math.round((new Date(order.etaAt).getTime() - now) / 60000)) : null;
  const canCancel = ["pending", "accepted"].includes(order.status);
  const canReview = order.status === "delivered";

  return (
    <div className="space-y-5 pb-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Pedido {order.code}</p>
          <h1 className="font-display text-2xl font-extrabold leading-tight">{statusLabel(order.status)}</h1>
          <p className="text-xs text-muted-foreground">
            {MODE_LABELS[order.deliveryMode]} · {business?.name}
          </p>
        </div>
        <StatusPill status={order.status} />
      </div>

      {isNew && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <CheckCircle2 className="mt-0.5 size-5 text-emerald-600" />
          <div>
            <p className="text-sm font-bold text-emerald-900">Pedido enviado a {business?.name}</p>
            <p className="text-xs text-emerald-800">
              El comercio tiene pocos minutos para aceptarlo. Te avisamos en cuanto responda.
            </p>
          </div>
        </div>
      )}

      {active && (
        <div className="flex items-center justify-between rounded-3xl bg-primary p-5 text-primary-foreground">
          <div>
            <p className="text-xs opacity-80">Tiempo estimado</p>
            <p className="font-display text-3xl font-extrabold tabular">
              {etaLeft !== null ? `${etaLeft} min` : "—"}
            </p>
            <p className="text-xs opacity-80">
              {order.etaAt ? `Llega cerca de las ${timeOf(order.etaAt)}` : "Calculando llegada"}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 text-right text-xs opacity-90">
            <Bike className="size-8" />
            <span>{order.distanceKm ? `${Number(order.distanceKm).toFixed(1)} km` : "Retiro"}</span>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <Clock className="size-4 text-primary" /> Estado del pedido
          </h2>
          <OrderTimeline status={order.status} mode={order.deliveryMode} events={events} />
        </section>

        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Navigation className="size-4 text-primary" /> Seguimiento
              </h2>
              {location ? (
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                  <span className="size-1.5 rounded-full bg-emerald-500 live-dot" /> En vivo
                </span>
              ) : (
                <span className="text-[11px] text-muted-foreground">Sin GPS disponible</span>
              )}
            </div>
            {points.length > 0 && <div className="mt-3"><MapView points={points} height={220} /></div>}
            {location ? (
              <p className="mt-2 text-[11px] text-muted-foreground">
                Última ubicación del repartidor {timeAgo(location.recordedAt)} · {new Date(location.recordedAt).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </p>
            ) : (
              <p className="mt-2 text-[11px] text-muted-foreground">
                El mapa se activa solo cuando el repartidor comparte su ubicación real durante la entrega. Mientras
                tanto, usa la línea de tiempo como referencia.
              </p>
            )}
          </section>

          {(order.status === "assigned" || order.status === "picked_up" || order.status === "in_transit") && (
            <section className="rounded-2xl border border-border bg-card p-4">
              <p className="text-xs font-semibold text-muted-foreground">Código de entrega</p>
              <div className="mt-1 flex items-center justify-between gap-3">
                <p className="font-display text-3xl font-extrabold tracking-[0.3em]">{order.deliveryCode}</p>
                <p className="max-w-[160px] text-[11px] text-muted-foreground">
                  Muéstraselo al repartidor para confirmar que recibiste tu pedido.
                </p>
              </div>
            </section>
          )}

          {courier && (
            <section className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4">
              <span className="flex size-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                <Bike className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold">{courier.name ?? "Repartidor"}</p>
                <p className="text-xs text-muted-foreground">
                  {courier.vehicle} · {Number(courier.rating).toFixed(1)} ★ · {courier.deliveries} entregas
                </p>
              </div>
              {courier.phone && (
                <a
                  href={`tel:${courier.phone.replace(/\s/g, "")}`}
                  className="flex size-10 items-center justify-center rounded-full border border-border"
                  aria-label="Llamar al repartidor"
                >
                  <Phone className="size-4" />
                </a>
              )}
            </section>
          )}
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-2">
          <Store className="size-4 text-primary" />
          <h2 className="text-sm font-bold">{business?.name}</h2>
        </div>
        <p className="text-[11px] text-muted-foreground">{business?.addressLine}, {business?.zone}</p>
        <div className="mt-3">
          <OrderItemsList items={items} />
        </div>
        <div className="mt-3 border-t border-border pt-3">
          <OrderTotals
            subtotal={order.subtotal}
            deliveryFee={order.deliveryFee}
            discount={order.discount}
            tip={order.tip}
            total={order.total}
            paymentMethod={order.paymentMethod}
            paymentStatus={payment?.status ?? order.paymentStatus}
          />
        </div>
        {order.notes && (
          <p className="mt-3 rounded-xl bg-muted p-2 text-xs text-muted-foreground">Nota: {order.notes}</p>
        )}
      </section>

      {order.addressLine && (
        <section className="flex items-start gap-2 rounded-2xl border border-border bg-card p-4 text-sm">
          <MapPin className="mt-0.5 size-4 text-primary" />
          <div>
            <p className="font-semibold">{order.addressLabel ?? "Entrega"}</p>
            <p className="text-xs text-muted-foreground">{order.addressLine} · {order.addressZone}</p>
            {order.addressDetails && <p className="text-xs text-muted-foreground">{order.addressDetails}</p>}
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        {canCancel && (
          <Button variant="outline" onClick={() => setDialog("cancel")} className="rounded-full">
            <XCircle className="size-4" /> Cancelar pedido
          </Button>
        )}
        {canReview && (
          <Button onClick={() => setDialog("review")} className="rounded-full">
            <Star className="size-4" /> Calificar pedido
          </Button>
        )}
        <Button variant="outline" onClick={() => setDialog("support")} className="rounded-full">
          <Headphones className="size-4" /> Necesito ayuda
        </Button>
        <Link href="/pedidos" className="rounded-full border border-border px-4 py-2 text-sm font-medium">
          Mis pedidos
        </Link>
      </div>

      <Dialog open={dialog === "cancel"} onOpenChange={open => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar pedido {order.code}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Solo puedes cancelar mientras el comercio no haya comenzado la preparación. Si pagaste con tarjeta, el
            monto queda reembolsado.
          </p>
          <Textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Cuéntanos el motivo" className="min-h-20" />
          <Button
            variant="destructive"
            disabled={reason.trim().length < 3 || cancel.isPending}
            onClick={() => cancel.mutate({ id: order.id, reason: reason.trim() })}
          >
            Confirmar cancelación
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "review"} onOpenChange={open => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Cómo estuvo tu pedido?</DialogTitle>
          </DialogHeader>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map(value => (
              <button key={value} type="button" onClick={() => setRating(value)} aria-label={`${value} estrellas`}>
                <Star className={cn("size-8", value <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground")} />
              </button>
            ))}
          </div>
          <Textarea value={comment} onChange={e => setComment(e.target.value)} placeholder="Comparte lo bueno o lo que podemos mejorar" className="min-h-20" />
          <Button disabled={review.isPending} onClick={() => review.mutate({ id: order.id, rating, comment: comment.trim() || undefined })}>
            Enviar calificación
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={dialog === "support"} onOpenChange={open => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ayuda con el pedido {order.code}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Cuéntanos qué pasó y nuestro equipo lo revisa. Total del pedido: {clp(order.total)}.
          </p>
          <Textarea
            value={supportText}
            onChange={e => setSupportText(e.target.value)}
            placeholder="Ej: faltó un producto o llegó frío"
            className="min-h-24"
          />
          <Button
            disabled={supportText.trim().length < 10 || support.isPending}
            onClick={() =>
              support.mutate({
                subject: `Problema con el pedido ${order.code}`,
                message: supportText.trim(),
                orderId: order.id,
                priority: "high",
              })
            }
          >
            Enviar a soporte
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
