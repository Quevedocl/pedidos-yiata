import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { Banknote, Bike, Building2, CreditCard, Loader2, MapPin, Plus, Store, Tag, Wallet } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { useCart } from "@/lib/cart";
import { clp } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PageHeader, EmptyState, LoadingBlock } from "@/components/app/Bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const ZONES = ["Centro", "Arrau", "San Pedro", "Miraflores", "El Boco", "Los Llanos"];

const MODE_META = {
  platform: { label: "Delivery Al Tiro", icon: Bike, hint: "Un repartidor de la red lo lleva" },
  own: { label: "Delivery del local", icon: Building2, hint: "Lo reparte el propio comercio" },
  pickup: { label: "Retiro en local", icon: Store, hint: "Lo retiras tú en el comercio" },
} as const;

export default function Checkout() {
  const [, navigate] = useLocation();
  const { user, loading: sessionLoading } = useSession();
  const { cart, subtotal, clear } = useCart();
  const utils = trpc.useUtils();
  const idempotencyKey = useRef<string>(crypto.randomUUID());

  const [addressId, setAddressId] = useState<number | null>(null);
  const [mode, setMode] = useState<"platform" | "own" | "pickup">("platform");
  const [payment, setPayment] = useState<"card" | "cash" | "transfer">("card");
  const [tipPct, setTipPct] = useState(0);
  const [notes, setNotes] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState({ label: "Casa", line1: "", details: "", zone: "Centro", lat: undefined as number | undefined, lng: undefined as number | undefined });
  const [submitting, setSubmitting] = useState(false);

  const addresses = trpc.account.addresses.useQuery(undefined, { enabled: Boolean(user) });
  const quote = trpc.orders.quote.useQuery(
    { businessId: cart?.business.id ?? 0, addressId },
    { enabled: Boolean(user && cart) },
  );

  useEffect(() => {
    if (!addressId && addresses.data?.length) {
      const preferred = addresses.data.find(a => a.isDefault) ?? addresses.data[0];
      setAddressId(preferred.id);
    }
    if (!addresses.isLoading && addresses.data?.length === 0) setShowAddressForm(true);
  }, [addresses.data, addresses.isLoading, addressId]);

  useEffect(() => {
    if (!quote.data) return;
    const available = quote.data.modes.filter(m => m.available);
    if (!available.some(m => m.mode === mode)) {
      const next = available.find(m => m.mode === "platform") ?? available[0];
      if (next) setMode(next.mode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quote.data]);

  const createAddress = trpc.account.createAddress.useMutation({
    onSuccess: async data => {
      toast.success("Dirección guardada");
      setShowAddressForm(false);
      setAddressId(data.id);
      await addresses.refetch();
      await utils.catalog.home.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const coupon = trpc.catalog.validateCoupon.useQuery(
    { code: appliedCoupon ?? "", businessId: cart?.business.id ?? 0, subtotal },
    { enabled: Boolean(appliedCoupon && cart), retry: false },
  );

  const createOrder = trpc.orders.create.useMutation({
    onSuccess: async data => {
      clear();
      await utils.invalidate();
      toast.success(data.duplicated ? "Pedido ya registrado" : "Pedido enviado al comercio");
      navigate(`/pedido/${data.id}?nuevo=1`);
    },
    onError: err => {
      setSubmitting(false);
      toast.error(err.message);
    },
  });

  const selectedMode = quote.data?.modes.find(m => m.mode === mode);
  const discount = coupon.data?.valid ? (coupon.data.discount ?? 0) : 0;
  const tip = Math.round((subtotal * tipPct) / 100);
  const fee = selectedMode?.fee ?? 0;
  const total = Math.max(0, subtotal - discount + fee + tip);

  const modeOptions = useMemo(() => quote.data?.modes ?? [], [quote.data]);

  if (sessionLoading) return <LoadingBlock rows={4} />;

  if (!user) {
    return (
      <div className="space-y-4">
        <PageHeader title="Confirmar pedido" back="/" />
        <EmptyState
          icon={<Wallet className="size-5" />}
          title="Entra para confirmar tu pedido"
          description="Necesitamos tu cuenta para guardar la dirección y avisarte del estado."
          action={
            <Link href="/login?next=/checkout" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
              Entrar
            </Link>
          }
        />
      </div>
    );
  }

  if (!cart) {
    return (
      <div className="space-y-4">
        <PageHeader title="Confirmar pedido" back="/" />
        <EmptyState
          title="Tu carrito está vacío"
          description="Agrega productos de un comercio para continuar."
          action={
            <Link href="/" className="text-sm font-semibold text-primary">
              Explorar comercios
            </Link>
          }
        />
      </div>
    );
  }

  const submit = () => {
    if (submitting) return;
    if (mode !== "pickup" && !addressId) {
      toast.error("Selecciona una dirección de entrega.");
      return;
    }
    setSubmitting(true);
    createOrder.mutate({
      businessId: cart.business.id,
      items: cart.lines.map(l => ({
        productId: l.productId,
        qty: l.qty,
        choices: l.choices.map(c => ({ group: c.group, choice: c.choice })),
        notes: l.notes,
      })),
      deliveryMode: mode,
      addressId: mode === "pickup" ? null : addressId,
      notes: notes.trim() || undefined,
      paymentMethod: payment,
      couponCode: coupon.data?.valid ? coupon.data.code : null,
      tip,
      idempotencyKey: idempotencyKey.current,
    });
  };

  return (
    <div className="space-y-5 pb-36">
      <PageHeader title="Confirmar pedido" subtitle={cart.business.name} back={`/comercio/${cart.business.slug}`} />

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <MapPin className="size-4 text-primary" /> Dirección de entrega
        </h2>
        {addresses.isLoading ? (
          <div className="mt-3 h-16 animate-pulse rounded-xl bg-muted" />
        ) : (
          <div className="mt-2 space-y-2">
            {addresses.data?.map(address => (
              <label
                key={address.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3",
                  addressId === address.id ? "border-primary bg-primary/5" : "border-border",
                )}
              >
                <input
                  type="radio"
                  name="address"
                  className="mt-1 accent-[#5A23D6]"
                  checked={addressId === address.id}
                  onChange={() => setAddressId(address.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {address.label}
                    {address.isDefault && <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] font-bold uppercase">Principal</span>}
                  </span>
                  <span className="block text-xs text-muted-foreground">{address.line1} · {address.zone}</span>
                  {address.details && <span className="block text-[11px] text-muted-foreground">{address.details}</span>}
                </span>
              </label>
            ))}
            {!showAddressForm && (
              <button
                type="button"
                onClick={() => setShowAddressForm(true)}
                className="flex items-center gap-1.5 text-xs font-semibold text-primary"
              >
                <Plus className="size-3.5" /> Agregar otra dirección
              </button>
            )}
            {showAddressForm && (
              <div className="space-y-2 rounded-xl border border-dashed border-border p-3">
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="Etiqueta (Casa, Trabajo)" value={newAddress.label} onChange={e => setNewAddress(a => ({ ...a, label: e.target.value }))} />
                  <select
                    className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                    value={newAddress.zone}
                    onChange={e => setNewAddress(a => ({ ...a, zone: e.target.value }))}
                  >
                    {ZONES.map(z => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>
                </div>
                <Input placeholder="Calle y número" value={newAddress.line1} onChange={e => setNewAddress(a => ({ ...a, line1: e.target.value }))} />
                <Input placeholder="Referencias (portón, timbre, depto)" value={newAddress.details} onChange={e => setNewAddress(a => ({ ...a, details: e.target.value }))} />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      if (!navigator.geolocation) {
                        toast.error("Tu navegador no permite ubicación.");
                        return;
                      }
                      navigator.geolocation.getCurrentPosition(
                        pos => {
                          setNewAddress(a => ({ ...a, lat: pos.coords.latitude, lng: pos.coords.longitude }));
                          toast.success("Ubicación capturada para calcular cobertura");
                        },
                        () => toast.error("No pudimos obtener tu ubicación. Puedes guardar la dirección igual."),
                        { enableHighAccuracy: true, timeout: 8000 },
                      );
                    }}
                  >
                    <MapPin className="size-3.5" /> Usar mi ubicación
                  </Button>
                  <Button
                    size="sm"
                    disabled={createAddress.isPending || newAddress.line1.length < 4}
                    onClick={() =>
                      createAddress.mutate({
                        label: newAddress.label || "Casa",
                        line1: newAddress.line1,
                        details: newAddress.details,
                        zone: newAddress.zone,
                        lat: newAddress.lat,
                        lng: newAddress.lng,
                        isDefault: (addresses.data?.length ?? 0) === 0,
                      })
                    }
                  >
                    {createAddress.isPending ? <Loader2 className="size-4 animate-spin" /> : "Guardar"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">¿Cómo lo recibes?</h2>
        {quote.isLoading ? (
          <div className="mt-3 h-24 animate-pulse rounded-xl bg-muted" />
        ) : (
          <div className="mt-2 space-y-2">
            {modeOptions.map(option => {
              const meta = MODE_META[option.mode];
              const Icon = meta.icon;
              const disabled = !option.available;
              return (
                <button
                  key={option.mode}
                  type="button"
                  disabled={disabled}
                  onClick={() => setMode(option.mode)}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                    mode === option.mode && !disabled ? "border-primary bg-primary/5" : "border-border",
                    disabled && "opacity-50",
                  )}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{meta.label}</span>
                      <span className="text-xs font-bold">{option.mode === "pickup" ? "Sin costo" : clp(option.fee)}</span>
                    </span>
                    <span className="block text-[11px] text-muted-foreground">
                      {disabled ? option.reason : `${meta.hint} · ~${option.etaMinutes} min`}
                    </span>
                  </span>
                </button>
              );
            })}
            {quote.data && quote.data.modes.every(m => !m.available) && (
              <p className="rounded-xl bg-red-50 p-2 text-xs text-red-700">
                No hay modalidades disponibles ahora mismo. Intenta más tarde.
              </p>
            )}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">Pago</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {[
            { key: "card" as const, label: "Tarjeta", icon: CreditCard, hint: "Pago en línea (demo)" },
            { key: "cash" as const, label: "Efectivo", icon: Banknote, hint: "Pagas al recibir" },
            { key: "transfer" as const, label: "Transferencia", icon: Wallet, hint: "Al recibir o retirar" },
          ].map(option => {
            const Icon = option.icon;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setPayment(option.key)}
                className={cn(
                  "flex items-center gap-2 rounded-xl border p-3 text-left",
                  payment === option.key ? "border-primary bg-primary/5" : "border-border",
                )}
              >
                <Icon className="size-4 text-primary" />
                <span>
                  <span className="block text-xs font-semibold">{option.label}</span>
                  <span className="block text-[10px] text-muted-foreground">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        {payment === "card" && (
          <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-[11px] text-muted-foreground">
            Esta versión simula la pasarela de pago: no se almacenan datos de tarjeta y el cobro queda registrado como
            transacción de prueba.
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Tag className="size-4 text-primary" /> Cupón
        </h2>
        <div className="mt-2 flex gap-2">
          <Input
            value={couponInput}
            onChange={e => setCouponInput(e.target.value.toUpperCase())}
            placeholder="BIENVENIDA"
            className="h-10 uppercase"
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (appliedCoupon) {
                setAppliedCoupon(null);
                setCouponInput("");
                return;
              }
              if (!couponInput.trim()) return;
              setAppliedCoupon(couponInput.trim());
            }}
          >
            {appliedCoupon ? "Quitar" : "Aplicar"}
          </Button>
        </div>
        {appliedCoupon && coupon.isFetching && <p className="mt-1 text-xs text-muted-foreground">Validando…</p>}
        {appliedCoupon && coupon.data && (
          <p className={cn("mt-1 text-xs", coupon.data.valid ? "text-emerald-700" : "text-red-600")}>
            {coupon.data.valid ? `Cupón aplicado: −${clp(coupon.data.discount)}` : coupon.data.message}
          </p>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">Propina para el repartidor</h2>
        <div className="mt-2 flex gap-2">
          {[0, 5, 10, 15].map(pct => (
            <button
              key={pct}
              type="button"
              onClick={() => setTipPct(pct)}
              className={cn(
                "flex-1 rounded-xl border py-2 text-xs font-semibold",
                tipPct === pct ? "border-primary bg-primary/10 text-primary" : "border-border",
              )}
            >
              {pct === 0 ? "Sin propina" : `${pct}%`}
            </button>
          ))}
        </div>
        <Textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Instrucciones para el comercio o el repartidor"
          className="mt-3 min-h-16"
          maxLength={500}
        />
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">Resumen</h2>
        <div className="mt-2 space-y-1.5 text-sm">
          <div className="flex justify-between text-muted-foreground">
            <span>Productos ({cart.lines.reduce((s, l) => s + l.qty, 0)})</span>
            <span className="tabular">{clp(subtotal)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>{MODE_META[mode].label}</span>
            <span className="tabular">{fee ? clp(fee) : "Sin costo"}</span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Descuento</span>
              <span className="tabular">−{clp(discount)}</span>
            </div>
          )}
          {tip > 0 && (
            <div className="flex justify-between text-muted-foreground">
              <span>Propina</span>
              <span className="tabular">{clp(tip)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-2 font-display text-base font-bold">
            <span>Total</span>
            <span className="tabular">{clp(total)}</span>
          </div>
        </div>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 p-4 backdrop-blur safe-bottom">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <div className="flex-1">
            <p className="text-[11px] text-muted-foreground">Total a pagar</p>
            <p className="font-display text-xl font-bold tabular">{clp(total)}</p>
          </div>
          <Button
            onClick={submit}
            disabled={submitting || !selectedMode?.available}
            className="h-12 min-w-[160px] rounded-full text-sm font-semibold"
          >
            {submitting ? <Loader2 className="size-4 animate-spin" /> : "Confirmar pedido"}
          </Button>
        </div>
      </div>
    </div>
  );
}
