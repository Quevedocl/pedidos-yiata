import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Bike,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  Power,
  Satellite,
  Store,
  Wallet,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { playNewOrderChime, vibrate } from "@/lib/sound";
import { clp, km, PAYMENT_LABELS, timeAgo, timeOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState, Stat, StatusPill } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";
import { MapView } from "@/components/app/MapView";
import type { MapPoint } from "@/components/app/MapView";
import { OrderItemsList, OrderTotals } from "@/components/app/OrderParts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function CourierApp() {
  const { courier } = useSession();
  const utils = trpc.useUtils();
  const dashboard = trpc.courier.dashboard.useQuery(undefined, { refetchInterval: 10_000 });
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [code, setCode] = useState("");
  const [gps, setGps] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const lastSent = useRef(0);

  const online = dashboard.data?.courier.isOnline ?? courier?.isOnline ?? false;
  const active = dashboard.data?.active ?? null;
  const offers = dashboard.data?.offers ?? [];

  const refresh = async () => {
    await Promise.all([utils.courier.dashboard.invalidate(), utils.auth.me.invalidate()]);
  };

  const toggleOnline = trpc.courier.toggleOnline.useMutation({
    onSuccess: async result => {
      toast.success(result.isOnline ? "Estás conectado para repartir" : "Te desconectaste");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const accept = trpc.courier.accept.useMutation({
    onSuccess: async () => {
      toast.success("Entrega tomada. Revisa el mapa y recoge el pedido.");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const decline = trpc.courier.decline.useMutation({
    onSuccess: async () => {
      toast.info("Oferta descartada");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const picked = trpc.courier.picked.useMutation({
    onSuccess: async () => {
      toast.success("Pedido recogido");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const inTransit = trpc.courier.inTransit.useMutation({
    onSuccess: async () => {
      toast.success("En camino al cliente");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const deliver = trpc.courier.deliver.useMutation({
    onSuccess: async () => {
      toast.success("¡Entrega completada!");
      setDeliverOpen(false);
      setCode("");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const location = trpc.courier.location.useMutation({
    onError: err => toast.error(`No pudimos compartir tu ubicación: ${err.message}`),
  });

  const offerCount = offers.length;
  const previousOffers = useRef<number | null>(null);
  useEffect(() => {
    if (previousOffers.current !== null && offerCount > previousOffers.current) {
      playNewOrderChime();
      vibrate([200, 80, 200]);
      toast.info("Nueva entrega disponible");
    }
    previousOffers.current = offerCount;
  }, [offerCount]);

  const activeId = active?.order.id ?? null;
  const activeStatus = active?.order.status ?? null;

  // GPS real solo durante una entrega activa.
  useEffect(() => {
    if (!activeId || !["assigned", "picked_up", "in_transit"].includes(activeStatus ?? "")) return;
    if (!navigator.geolocation) {
      setGpsError("Tu navegador no soporta geolocalización.");
      return;
    }
    setGpsError(null);
    const watch = navigator.geolocation.watchPosition(
      pos => {
        const point = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        };
        setGps(point);
        if (Date.now() - lastSent.current > 12_000) {
          lastSent.current = Date.now();
          location.mutate({ orderId: activeId, ...point });
        }
      },
      error => {
        setGpsError(
          error.code === error.PERMISSION_DENIED
            ? "Permiso de ubicación denegado. Actívalo para que el cliente te siga."
            : "No pudimos obtener tu GPS. Revisa la señal.",
        );
      },
      { enableHighAccuracy: true, maximumAge: 8_000, timeout: 15_000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, activeStatus]);

  const points = useMemo<MapPoint[]>(() => {
    if (!active) return [];
    const list: MapPoint[] = [];
    const business = active.business;
    if (business) {
      list.push({ lat: Number(business.lat), lng: Number(business.lng), label: business.name, kind: "store" });
    }
    if (active.order.addressLat && active.order.addressLng) {
      list.push({
        lat: Number(active.order.addressLat),
        lng: Number(active.order.addressLng),
        label: "Cliente",
        kind: "customer",
      });
    }
    if (gps) list.push({ lat: gps.lat, lng: gps.lng, label: "Tú", kind: "courier" });
    else if (active.location) {
      list.push({ lat: active.location.lat, lng: active.location.lng, label: "Última ubicación", kind: "courier" });
    }
    return list;
  }, [active, gps]);

  const today = dashboard.data?.today;

  return (
    <div className="space-y-5">
      <PanelHeading
        title="Repartir"
        subtitle={`${courier?.zone ?? "Quillota"} · ${courier?.vehicle ?? "bici"}`}
        action={
          <button
            type="button"
            onClick={() => toggleOnline.mutate({ isOnline: !online })}
            disabled={toggleOnline.isPending}
            className={cn(
              "flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors",
              online ? "bg-emerald-600 text-white" : "bg-muted text-muted-foreground",
            )}
          >
            <Power className="size-4" /> {online ? "Conectado" : "Desconectado"}
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label="Hoy" value={today?.count ?? 0} hint="Entregas" />
        <Stat label="Ganado hoy" value={clp(today?.total ?? 0)} tone="success" icon={<Wallet className="size-4 opacity-80" />} />
        <Stat label="Por pagar" value={clp(dashboard.data?.pendingPayment ?? 0)} hint="En curso" />
        <Stat label="Ofertas" value={offers.length} hint="Esperando respuesta" tone={offers.length ? "warning" : "default"} />
      </div>

      {!online && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <Power className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-semibold">Estás desconectado</p>
            <p className="text-xs">Conéctate para recibir ofertas de entrega. Solo compartes ubicación durante una entrega.</p>
          </div>
        </div>
      )}

      {active && (
        <section className="space-y-3 rounded-3xl border-2 border-primary/30 bg-card p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-primary">Entrega activa</p>
              <p className="font-display text-lg font-extrabold">
                {active.order.code} · {active.business?.name}
              </p>
              <p className="text-xs text-muted-foreground">
                {km(Number(active.order.distanceKm))} · {PAYMENT_LABELS[active.order.paymentMethod]} · cobra {clp(active.order.total)}
              </p>
            </div>
            <StatusPill status={active.order.status} />
          </div>

          <div className="grid gap-2 text-sm">
            <div className="flex items-start gap-2 rounded-xl bg-primary/5 p-2.5">
              <Store className="mt-0.5 size-4 shrink-0 text-primary" />
              <div>
                <p className="text-[10px] font-bold uppercase text-muted-foreground">Retiro</p>
                <p className="font-medium">{active.business?.name}</p>
                <p className="text-xs text-muted-foreground">
                  {active.business?.addressLine}, {active.business?.zone}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-xl bg-accent/5 p-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-accent" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase text-muted-foreground">Entrega</p>
                <p className="font-medium">{active.order.addressLabel ?? "Cliente"}</p>
                <p className="text-xs text-muted-foreground">
                  {active.order.addressLine} · {active.order.addressZone}
                </p>
                {active.order.addressDetails && (
                  <p className="text-xs text-muted-foreground">{active.order.addressDetails}</p>
                )}
              </div>
              {active.customer?.phone && (
                <a
                  href={`tel:${active.customer.phone.replace(/\s/g, "")}`}
                  className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border"
                  aria-label="Llamar al cliente"
                >
                  <Phone className="size-4" />
                </a>
              )}
            </div>
          </div>

          {points.length > 0 && <MapView points={points} height={220} />}

          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <Satellite className="size-3.5" />
            {gps ? (
              <span className="text-emerald-700">
                GPS activo · precisión ±{gps.accuracy} m · compartiendo con el cliente
              </span>
            ) : gpsError ? (
              <span className="text-amber-700">{gpsError}</span>
            ) : (
              <span>Obteniendo ubicación…</span>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {active.order.status === "assigned" && (
              <Button className="rounded-full" disabled={picked.isPending} onClick={() => picked.mutate({ orderId: active.order.id })}>
                <PackageCheck className="size-4" /> Recogí el pedido
              </Button>
            )}
            {active.order.status === "picked_up" && (
              <Button className="rounded-full" disabled={inTransit.isPending} onClick={() => inTransit.mutate({ orderId: active.order.id })}>
                <Navigation className="size-4" /> Voy en camino
              </Button>
            )}
            {["picked_up", "in_transit"].includes(active.order.status) && (
              <Button variant="outline" className="rounded-full" onClick={() => setDeliverOpen(true)}>
                <CheckCircle2 className="size-4" /> Confirmar entrega
              </Button>
            )}
          </div>

          <div className="rounded-xl border border-border/70 bg-muted/40 p-3">
            <p className="text-[11px] font-bold uppercase text-muted-foreground">Pedido</p>
            <OrderItemsList items={active.items} />
            <div className="mt-2 border-t border-border pt-2">
              <OrderTotals
                subtotal={active.order.subtotal}
                deliveryFee={active.order.deliveryFee}
                discount={active.order.discount}
                tip={active.order.tip}
                total={active.order.total}
                paymentMethod={active.order.paymentMethod}
                paymentStatus={active.order.paymentStatus}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Tu pago por esta entrega: <strong className="text-foreground">{clp(active.order.courierFee + active.order.tip)}</strong>
              </p>
            </div>
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold">
          <Bike className="size-4 text-primary" /> Ofertas disponibles
        </h2>
        {!online && offers.length === 0 && (
          <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
            Conéctate para ver ofertas cercanas.
          </p>
        )}
        {online && offers.length === 0 && (
          <EmptyState
            icon={<Clock className="size-5" />}
            title="Sin ofertas por ahora"
            description="Te avisamos apenas un comercio tenga un pedido listo para repartir."
          />
        )}
        <div className="space-y-2">
          {offers.map(row => (
            <article key={row.offer.id} className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-base font-bold">{row.businessName}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.businessAddress} · {row.businessZone} → {row.order.addressLine}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {km(Number(row.order.distanceKm))} · oferta {timeAgo(row.offer.createdAt)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-lg font-bold text-emerald-700 tabular">
                    {clp(row.order.courierFee + row.order.tip)}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {row.order.tip > 0 ? `incl. propina ${clp(row.order.tip)}` : "sin propina"}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <Button
                  size="sm"
                  className="flex-1 rounded-full"
                  disabled={accept.isPending || Boolean(active)}
                  onClick={() => accept.mutate({ offerId: row.offer.id })}
                >
                  Tomar entrega
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-full"
                  disabled={decline.isPending}
                  onClick={() => decline.mutate({ offerId: row.offer.id })}
                >
                  Descartar
                </Button>
              </div>
              {active && (
                <p className="mt-2 text-[11px] text-amber-700">Termina tu entrega activa antes de tomar otra.</p>
              )}
            </article>
          ))}
        </div>
      </section>

      {active?.order.etaAt && (
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="size-3.5" /> Hora estimada de llegada: {timeOf(active.order.etaAt)}
        </p>
      )}

      <Dialog open={deliverOpen} onOpenChange={setDeliverOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar entrega</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Pídele al cliente su código de entrega para cerrar el pedido y liberar tu pago.
          </p>
          <Input
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="0000"
            inputMode="numeric"
            className="text-center text-lg tracking-[0.4em]"
          />
          <Button
            disabled={code.trim().length < 3 || deliver.isPending}
            onClick={() => active && deliver.mutate({ orderId: active.order.id, code: code.trim() })}
          >
            Confirmar y cerrar
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
