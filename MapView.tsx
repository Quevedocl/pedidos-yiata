import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type MapPoint = {
  lat: number;
  lng: number;
  label: string;
  kind: "store" | "customer" | "courier";
};

const COLORS: Record<MapPoint["kind"], string> = {
  store: "#5A23D6",
  customer: "#FF7A1A",
  courier: "#12A150",
};

const GLYPHS: Record<MapPoint["kind"], string> = {
  store: "L",
  customer: "T",
  courier: "R",
};

export function MapView({
  points,
  height = 240,
  className,
  route = true,
}: {
  points: MapPoint[];
  height?: number;
  className?: string;
  route?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);

  useEffect(() => {
    let cancelled = false;
    const valid = points.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng));
    if (!ref.current || valid.length === 0) return;

    void (async () => {
      const L = (await import("leaflet")).default;
      await import("leaflet/dist/leaflet.css");
      if (cancelled || !ref.current) return;

      if (!mapRef.current) {
        mapRef.current = L.map(ref.current, {
          zoomControl: false,
          attributionControl: true,
          scrollWheelZoom: false,
        });
        L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
          subdomains: "abcd",
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        }).addTo(mapRef.current);
      }
      const map = mapRef.current;
      map.eachLayer(layer => {
        if (!(layer instanceof L.TileLayer)) map.removeLayer(layer);
      });

      const markers = valid.map(p => {
        const icon = L.divIcon({
          className: "",
          html: `<div style="width:30px;height:30px;border-radius:9999px;background:${COLORS[p.kind]};border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;color:white;font:700 12px Inter,sans-serif">${GLYPHS[p.kind]}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        });
        return L.marker([p.lat, p.lng], { icon, title: p.label }).addTo(map).bindTooltip(p.label, { direction: "top" });
      });

      if (route && valid.length > 1) {
        L.polyline(
          valid.map(p => [p.lat, p.lng] as [number, number]),
          { color: "#5A23D6", weight: 3, opacity: 0.55, dashArray: "6 8" },
        ).addTo(map);
      }

      if (valid.length === 1) {
        map.setView([valid[0].lat, valid[0].lng], 15);
      } else {
        map.fitBounds(L.latLngBounds(markers.map(m => m.getLatLng())), { padding: [36, 36], maxZoom: 15 });
      }
      map.invalidateSize();
    })();

    return () => {
      cancelled = true;
    };
  }, [points, route]);

  useEffect(
    () => () => {
      mapRef.current?.remove();
      mapRef.current = null;
    },
    [],
  );

  return (
    <div
      ref={ref}
      className={cn("w-full overflow-hidden rounded-2xl border border-border bg-muted", className)}
      style={{ height }}
      role="img"
      aria-label="Mapa del pedido"
    />
  );
}
