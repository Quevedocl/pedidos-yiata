import { Check, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { clp, PAYMENT_LABELS, timeOf, STATUS_META } from "@/lib/format";

type EventLike = { status: string; note?: string | null; createdAt: Date | string; actorType: string };

const STEP_LABELS: Record<string, string> = {
  pending: "Pedido enviado",
  accepted: "Aceptado por el comercio",
  preparing: "En preparación",
  ready: "Listo",
  awaiting_courier: "Buscando repartidor",
  assigned: "Repartidor asignado",
  picked_up: "Pedido recogido",
  in_transit: "En camino",
  delivered: "Entregado",
};

export function OrderTimeline({
  status,
  mode,
  events,
}: {
  status: string;
  mode: string;
  events: EventLike[];
}) {
  const steps =
    mode === "pickup"
      ? ["pending", "accepted", "preparing", "ready", "delivered"]
      : mode === "own"
        ? ["pending", "accepted", "preparing", "ready", "picked_up", "in_transit", "delivered"]
        : ["pending", "accepted", "preparing", "ready", "awaiting_courier", "assigned", "picked_up", "in_transit", "delivered"];

  const cancelled = status === "cancelled";
  const currentIndex = Math.max(
    0,
    steps.findIndex(s => s === status || (s === "awaiting_courier" && status === "assigned")),
  );
  const effectiveIndex = status === "assigned" ? steps.indexOf("assigned") : currentIndex;

  return (
    <ol className="relative space-y-1">
      {cancelled && (
        <li className="mb-3 flex items-start gap-3 rounded-2xl bg-red-50 p-3 text-red-700">
          <CircleAlert className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="text-sm font-semibold">Pedido cancelado</p>
            <p className="text-xs">Revisa el detalle o escríbenos a soporte si necesitas ayuda.</p>
          </div>
        </li>
      )}
      {steps.map((step, index) => {
        const done = !cancelled && index <= effectiveIndex;
        const active = !cancelled && index === effectiveIndex;
        const event = [...events].reverse().find(e => e.status === step);
        return (
          <li key={step} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border-2 text-[11px] font-bold",
                  done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground",
                  active && "ring-4 ring-primary/15",
                )}
              >
                {done ? <Check className="size-3.5" /> : index + 1}
              </span>
              {index < steps.length - 1 && (
                <span className={cn("my-0.5 w-0.5 flex-1", done ? "bg-primary/40" : "bg-border")} />
              )}
            </div>
            <div className={cn("pb-4", !done && "opacity-55")}>
              <p className="text-sm font-semibold leading-tight">{STEP_LABELS[step]}</p>
              {event ? (
                <p className="text-xs text-muted-foreground">
                  {timeOf(event.createdAt)}
                  {event.note ? ` · ${event.note}` : ""}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">{active ? "En curso" : "Pendiente"}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

type ItemLike = {
  id: number;
  name: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  options?: string | null;
  notes?: string | null;
};

function optionText(raw?: string | null) {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed.join(" · ");
  } catch {
    return raw;
  }
  return "";
}

export function OrderItemsList({ items }: { items: ItemLike[] }) {
  return (
    <ul className="divide-y divide-border/70">
      {items.map(item => (
        <li key={item.id} className="flex items-start gap-3 py-2.5">
          <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-lg bg-muted text-xs font-bold">
            {item.qty}×
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium leading-tight">{item.name}</p>
            {(item.options || item.notes) && (
              <p className="text-xs text-muted-foreground">
                {optionText(item.options)}
                {item.notes ? ` · “${item.notes}”` : ""}
              </p>
            )}
          </div>
          <span className="tabular text-sm font-semibold">{clp(item.lineTotal)}</span>
        </li>
      ))}
    </ul>
  );
}

export function OrderTotals({
  subtotal,
  deliveryFee,
  discount,
  tip,
  total,
  paymentMethod,
  paymentStatus,
}: {
  subtotal: number;
  deliveryFee: number;
  discount: number;
  tip: number;
  total: number;
  paymentMethod?: string;
  paymentStatus?: string;
}) {
  return (
    <div className="space-y-1.5 text-sm">
      <div className="flex justify-between text-muted-foreground">
        <span>Productos</span>
        <span className="tabular">{clp(subtotal)}</span>
      </div>
      {deliveryFee > 0 && (
        <div className="flex justify-between text-muted-foreground">
          <span>Despacho</span>
          <span className="tabular">{clp(deliveryFee)}</span>
        </div>
      )}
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
      {paymentMethod && (
        <div className="flex justify-between pt-1 text-xs text-muted-foreground">
          <span>{PAYMENT_LABELS[paymentMethod] ?? paymentMethod}</span>
          <span
            className={cn(
              "font-semibold",
              paymentStatus === "paid"
                ? "text-emerald-700"
                : paymentStatus === "refunded"
                  ? "text-sky-700"
                  : "text-amber-700",
            )}
          >
            {paymentStatus === "paid"
              ? "Pagado"
              : paymentStatus === "refunded"
                ? "Reembolsado"
                : paymentStatus === "failed"
                  ? "Pago fallido"
                  : "Por pagar"}
          </span>
        </div>
      )}
    </div>
  );
}

export function OrderStatusLine({ status }: { status: string }) {
  const meta = STATUS_META[status];
  return <span className="text-sm font-semibold">{meta?.label ?? status}</span>;
}
