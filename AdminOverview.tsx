import { Link } from "wouter";
import {
  AlertTriangle,
  Bike,
  Building2,
  CircleDollarSign,
  Clock,
  MapPinOff,
  ReceiptText,
  Satellite,
  Headphones,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp, timeAgo, STATUS_META } from "@/lib/format";
import { Stat, StatusPill } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";

export default function AdminOverview() {
  const metrics = trpc.admin.metrics.useQuery(undefined, { refetchInterval: 15_000 });
  const activity = trpc.admin.activity.useQuery(undefined, { refetchInterval: 20_000 });
  const orders = trpc.admin.orders.useQuery({ status: "active", limit: 6 }, { refetchInterval: 20_000 });
  const data = metrics.data;

  const alerts = [
    {
      key: "pendingSlow",
      label: "Pedidos sin respuesta +3 min",
      value: data?.alerts.pendingSlow ?? 0,
      icon: Clock,
      href: "/admin/pedidos?status=pending",
    },
    {
      key: "noCourier",
      label: "Pedidos sin repartidor",
      value: data?.alerts.noCourier ?? 0,
      icon: Bike,
      href: "/admin/pedidos?status=awaiting_courier",
    },
    {
      key: "staleGps",
      label: "GPS desactualizado",
      value: data?.alerts.staleGps ?? 0,
      icon: Satellite,
      href: "/admin/mapa",
    },
    {
      key: "openTickets",
      label: "Casos de soporte abiertos",
      value: data?.alerts.openTickets ?? 0,
      icon: Headphones,
      href: "/admin/soporte",
    },
  ];

  return (
    <div className="space-y-5">
      <PanelHeading title="Resumen operativo" subtitle="Quillota · hoy" />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Stat label="Ventas hoy" value={clp(data?.salesToday ?? 0)} hint={`Comisión ${clp(data?.commissionToday ?? 0)}`} tone="primary" />
        <Stat label="Pedidos hoy" value={data?.ordersToday ?? 0} hint={`${data?.activeOrders ?? 0} activos`} icon={<ReceiptText className="size-4 opacity-70" />} />
        <Stat label="Locales abiertos" value={`${data?.openBusinesses ?? 0}/${data?.totalBusinesses ?? 0}`} icon={<Building2 className="size-4 opacity-70" />} />
        <Stat label="Repartidores online" value={data?.onlineCouriers ?? 0} tone={(data?.onlineCouriers ?? 0) > 0 ? "success" : "warning"} />
      </div>

      <section>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold">
          <AlertTriangle className="size-4 text-amber-600" /> Alertas operativas
        </h2>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {alerts.map(alert => {
            const Icon = alert.icon;
            return (
              <Link
                key={alert.key}
                href={alert.href}
                className={
                  alert.value > 0
                    ? "rounded-2xl border border-amber-200 bg-amber-50 p-3.5"
                    : "rounded-2xl border border-border bg-card p-3.5"
                }
              >
                <Icon className={alert.value > 0 ? "size-4 text-amber-700" : "size-4 text-muted-foreground"} />
                <p className="mt-1 font-display text-2xl font-bold tabular">{alert.value}</p>
                <p className="text-[11px] leading-tight text-muted-foreground">{alert.label}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold">Pedidos activos</h2>
            <Link href="/admin/pedidos" className="text-xs font-semibold text-primary">
              Ver todos
            </Link>
          </div>
          {(orders.data?.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">No hay pedidos activos.</p>}
          <ul className="divide-y divide-border/70">
            {orders.data?.map(row => (
              <li key={row.order.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {row.order.code} · {row.businessName}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {row.customerName} · {timeAgo(row.order.createdAt)} · {clp(row.order.total)}
                  </p>
                </div>
                <StatusPill status={row.order.status} />
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-2 text-sm font-bold">Actividad reciente</h2>
          {(activity.data?.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">Sin eventos todavía.</p>}
          <ul className="space-y-1.5">
            {activity.data?.slice(0, 12).map(row => (
              <li key={row.event.id} className="flex items-start gap-2 text-xs">
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate">
                    <strong>{row.code}</strong> · {STATUS_META[row.event.status]?.short ?? row.event.status}
                    {row.event.note ? ` — ${row.event.note}` : ""}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {row.event.actorType} · {timeAgo(row.event.createdAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold">
          <MapPinOff className="size-4 text-muted-foreground" /> Repartidores conectados por zona
        </h2>
        <div className="flex flex-wrap gap-2">
          {(data?.zones.length ?? 0) === 0 && (
            <span className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">Nadie conectado ahora</span>
          )}
          {data?.zones.map(zone => (
            <span key={zone.zone} className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold">
              <Bike className="size-3.5 text-emerald-600" /> {zone.zone} · {zone.count}
            </span>
          ))}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <CircleDollarSign className="size-3.5" /> Bruto del día: {clp(data?.grossToday ?? 0)} · comisión Al Tiro:{" "}
          {clp(data?.commissionToday ?? 0)}
        </p>
      </section>
    </div>
  );
}
