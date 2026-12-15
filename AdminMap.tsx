import { useMemo, useState } from "react";
import { Bike, MapPin, Satellite } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { timeAgo } from "@/lib/format";
import { MapView } from "@/components/app/MapView";
import type { MapPoint } from "@/components/app/MapView";
import { StatusPill } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";
import { cn } from "@/lib/utils";

export default function AdminMap() {
  const map = trpc.admin.map.useQuery(undefined, { refetchInterval: 12_000 });
  const [showBusinesses, setShowBusinesses] = useState(true);

  const points = useMemo<MapPoint[]>(() => {
    const list: MapPoint[] = [];
    if (showBusinesses) {
      for (const business of map.data?.businesses ?? []) {
        list.push({ lat: Number(business.lat), lng: Number(business.lng), label: business.name, kind: "store" });
      }
    }
    for (const row of (map.data?.active ?? []).slice(0, 15)) {
      if (row.location) {
        list.push({
          lat: row.location.lat,
          lng: row.location.lng,
          label: `${row.order.code} · ${row.courierName ?? "Repartidor"}`,
          kind: "courier",
        });
      }
      if (row.order.addressLat && row.order.addressLng) {
        list.push({
          lat: Number(row.order.addressLat),
          lng: Number(row.order.addressLng),
          label: `${row.order.code} · ${row.order.addressZone ?? "Cliente"}`,
          kind: "customer",
        });
      }
    }
    return list;
  }, [map.data, showBusinesses]);

  return (
    <div className="space-y-4">
      <PanelHeading
        title="Mapa en vivo"
        subtitle="Solo ubicaciones reales compartidas por repartidores"
        action={
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={showBusinesses} onChange={e => setShowBusinesses(e.target.checked)} />
            Mostrar locales
          </label>
        }
      />

      {points.length > 0 ? (
        <MapView points={points} height={340} route={false} />
      ) : (
        <div className="flex h-60 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-card text-center text-sm text-muted-foreground">
          <MapPin className="size-6" />
          <p>No hay ubicaciones disponibles todavía.</p>
          <p className="max-w-xs text-xs">
            El mapa se llena cuando un repartidor acepta una entrega y comparte su GPS. No usamos posiciones simuladas.
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold">
            <Satellite className="size-4 text-primary" /> Entregas en curso
          </h2>
          {(map.data?.active.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">Sin entregas activas.</p>}
          <ul className="divide-y divide-border/70">
            {map.data?.active.map(row => (
              <li key={row.order.id} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {row.order.code} · {row.businessName}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {row.courierName ?? "Sin repartidor"} ·{" "}
                    {row.location ? (
                      <span
                        className={cn(
                          Date.now() - new Date(row.location.recordedAt).getTime() > 3 * 60_000
                            ? "font-semibold text-amber-700"
                            : "text-emerald-700",
                        )}
                      >
                        GPS {timeAgo(row.location.recordedAt)}
                      </span>
                    ) : (
                      "sin GPS"
                    )}
                  </p>
                </div>
                <StatusPill status={row.order.status} />
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold">
            <Bike className="size-4 text-emerald-600" /> Repartidores conectados
          </h2>
          {(map.data?.online.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">Nadie conectado ahora.</p>}
          <ul className="space-y-1.5">
            {map.data?.online.map(row => (
              <li key={row.courier.id} className="flex items-center justify-between rounded-xl bg-muted px-3 py-2 text-sm">
                <span className="font-semibold">{row.name}</span>
                <span className="text-xs text-muted-foreground">
                  {row.courier.zone} · {row.phone ?? "sin teléfono"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
