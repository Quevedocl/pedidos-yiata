import { Link } from "wouter";
import { Clock, Heart, Star, Bike, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import { clp, km } from "@/lib/format";

export type BusinessCardData = {
  id: number;
  name: string;
  slug: string;
  category: string;
  tagline?: string | null;
  coverUrl?: string | null;
  rating: number | string;
  ratingCount: number;
  etaMinutes: number;
  deliveryFee: number;
  minOrder: number;
  isOpen: boolean;
  distanceKm?: number | null;
  deliveryAvailable?: boolean;
  availableModes?: string[];
  deliveryReason?: string;
};

export function BusinessCard({
  business,
  favorite,
  onToggleFavorite,
  compact = false,
}: {
  business: BusinessCardData;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  compact?: boolean;
}) {
  const rating = Number(business.rating);
  const pickupOnly = business.availableModes && !business.availableModes.includes("platform") && !business.availableModes.includes("own");

  return (
    <div className="relative">
      <Link
        href={`/comercio/${business.slug}`}
        className={cn(
          "group block overflow-hidden rounded-3xl border border-border/80 bg-card transition-all hover:-translate-y-0.5 hover:shadow-lg",
          !business.isOpen && "opacity-80",
        )}
      >
        <div className={cn("relative overflow-hidden bg-muted", compact ? "h-28" : "h-40")}>
          {business.coverUrl ? (
            <img
              src={business.coverUrl}
              alt={business.name}
              loading="lazy"
              className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="street-pattern flex size-full items-center justify-center">
              <Store className="size-8 text-primary/40" />
            </div>
          )}
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 to-transparent" />
          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            {!business.isOpen ? (
              <span className="rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white">Cerrado</span>
            ) : pickupOnly ? (
              <span className="rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-amber-950">Solo retiro</span>
            ) : (
              <span className="flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                <span className="size-1.5 rounded-full bg-emerald-500 live-dot" /> Abierto
              </span>
            )}
          </div>
          {business.distanceKm !== null && business.distanceKm !== undefined && (
            <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white">
              <Bike className="size-3" /> {km(business.distanceKm)}
            </span>
          )}
          <span className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-foreground">
            <Star className="size-3 fill-amber-400 text-amber-400" /> {rating.toFixed(1)}
          </span>
        </div>
        <div className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate font-display text-base font-bold leading-tight">{business.name}</h3>
              <p className="truncate text-xs text-muted-foreground">{business.tagline ?? business.category}</p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" /> {business.etaMinutes} min
            </span>
            <span>{business.deliveryAvailable === false || pickupOnly ? "Retiro sin costo" : `Envío ${clp(business.deliveryFee)}`}</span>
            {business.minOrder > 0 && <span>Mín. {clp(business.minOrder)}</span>}
            <span>· {business.ratingCount} calif.</span>
          </div>
        </div>
      </Link>
      {onToggleFavorite && (
        <button
          type="button"
          onClick={e => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite();
          }}
          aria-label={favorite ? "Quitar de favoritos" : "Agregar a favoritos"}
          className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full bg-white/95 shadow-sm"
        >
          <Heart className={cn("size-4", favorite ? "fill-red-500 text-red-500" : "text-foreground")} />
        </button>
      )}
    </div>
  );
}
