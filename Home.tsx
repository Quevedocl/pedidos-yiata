import { useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowRight,
  Bike,
  Coffee,
  Croissant,
  MapPin,
  PawPrint,
  Search,
  ShoppingBasket,
  Store,
  Utensils,
  Clock,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { clp } from "@/lib/format";
import { AddressChip } from "@/components/app/ClientShell";
import { BusinessCard } from "@/components/app/BusinessCard";
import { LoadingBlock, SectionTitle, StatusPill } from "@/components/app/Bits";
import { Input } from "@/components/ui/input";

const CATEGORY_ICONS: Record<string, typeof Utensils> = {
  restaurantes: Utensils,
  panaderias: Croissant,
  almacenes: ShoppingBasket,
  mascotas: PawPrint,
  cafes: Coffee,
  otras: Store,
};

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Buenos días";
  if (hour < 20) return "Buenas tardes";
  return "Buenas noches";
}

export default function Home() {
  const [, navigate] = useLocation();
  const { user } = useSession();
  const [term, setTerm] = useState("");
  const home = trpc.catalog.home.useQuery(undefined, { refetchInterval: 30_000 });

  const data = home.data;
  const address = data?.address ?? null;
  const activeOrder = data?.activeOrder ?? null;

  return (
    <div className="space-y-7">
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">{greeting()}{user?.name ? `, ${user.name.split(" ")[0]}` : ""}</p>
            <h1 className="font-display text-2xl font-extrabold leading-tight">¿Qué se te antoja hoy?</h1>
          </div>
        </div>
        <AddressChip label={address?.label ?? "Elige tu dirección"} line1={address?.line1} />
        {!address && (
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <MapPin className="size-3.5" /> Agrega una dirección para ver cobertura y despacho reales.
          </p>
        )}
        <form
          onSubmit={e => {
            e.preventDefault();
            navigate(term.trim() ? `/buscar?q=${encodeURIComponent(term.trim())}` : "/buscar");
          }}
          className="relative"
        >
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={term}
            onChange={e => setTerm(e.target.value)}
            placeholder="Busca una picada, pizza o pan amasado"
            className="h-12 rounded-full border-border bg-card pl-12 pr-4 text-sm shadow-sm"
            aria-label="Buscar"
          />
        </form>
      </section>

      <section className="relative overflow-hidden rounded-3xl bg-primary text-primary-foreground">
        <img
          src="/manus-storage/public/async-images/8r7WKCPUZwPgmDGoKPBk8F/image-1.webp"
          alt="Repartidor de Al Tiro en bicicleta por Quillota"
          className="absolute inset-0 size-full object-cover opacity-60"
        />
        <div className="relative bg-gradient-to-r from-primary/95 via-primary/75 to-primary/10 p-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold">
            <Bike className="size-3.5" /> Delivery de barrio
          </span>
          <h2 className="mt-3 max-w-xs font-display text-2xl font-extrabold leading-tight">
            15% en tu primer pedido
          </h2>
          <p className="mt-1 text-sm text-white/85">Usa el cupón BIENVENIDA desde $8.000.</p>
          <button
            type="button"
            onClick={() => navigate("/buscar")}
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-primary"
          >
            Ver comercios <ArrowRight className="size-4" />
          </button>
        </div>
      </section>

      {activeOrder && (
        <Link
          href={`/pedido/${activeOrder.order.id}`}
          className="flex items-center gap-3 rounded-3xl border border-primary/20 bg-primary/[0.04] p-4"
        >
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-white">
            <Clock className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Pedido {activeOrder.order.code} · {activeOrder.business?.name}</p>
            <p className="text-xs text-muted-foreground">
              {activeOrder.order.etaMinutes ? `Llega en ~${activeOrder.order.etaMinutes} min` : "En preparación"}
            </p>
          </div>
          <StatusPill status={activeOrder.order.status} />
        </Link>
      )}

      <section>
        <SectionTitle title="Categorías" />
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
          {(data?.categories ?? []).map(cat => {
            const Icon = CATEGORY_ICONS[cat.key] ?? Store;
            return (
              <Link
                key={cat.key}
                href={`/buscar?categoria=${cat.key}`}
                className="flex min-w-[96px] flex-col items-center gap-2 rounded-2xl border border-border bg-card px-3 py-3 text-center"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </span>
                <span className="text-xs font-semibold leading-tight">{cat.label}</span>
                <span className="text-[10px] text-muted-foreground">{cat.count} locales</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <SectionTitle
          title="Cerca de ti"
          action={
            <Link href="/buscar" className="text-xs font-semibold text-primary">
              Ver todos
            </Link>
          }
        />
        {home.isLoading ? (
          <LoadingBlock rows={3} />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(data?.businesses ?? []).slice(0, 9).map(business => (
              <BusinessCard key={business.id} business={business} />
            ))}
          </div>
        )}
        {!home.isLoading && (data?.businesses.length ?? 0) === 0 && (
          <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
            Aún no hay comercios activos. Vuelve en un rato.
          </p>
        )}
      </section>

      {(data?.featured.length ?? 0) > 0 && (
        <section>
          <SectionTitle title="Los más pedidos" />
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 scrollbar-none">
            {data!.featured.map(item => (
              <Link
                key={item.product.id}
                href={`/comercio/${item.businessSlug}`}
                className="w-40 shrink-0 overflow-hidden rounded-2xl border border-border bg-card"
              >
                {item.product.imageUrl ? (
                  <img src={item.product.imageUrl} alt={item.product.name} className="h-24 w-full object-cover" />
                ) : (
                  <div className="street-pattern h-24 w-full" />
                )}
                <div className="p-2.5">
                  <p className="truncate text-xs font-semibold">{item.product.name}</p>
                  <p className="truncate text-[10px] text-muted-foreground">{item.businessName}</p>
                  <p className="mt-1 text-sm font-bold tabular">{clp(item.product.price)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-dashed border-border bg-card/60 p-4">
        <p className="text-sm font-bold">Cupones disponibles</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            { code: "BIENVENIDA", text: "15% desde $8.000" },
            { code: "PICADA10", text: "$1.000 en La Picada" },
            { code: "PANALCALIENTE", text: "$1.000 en La Espiga" },
          ].map(c => (
            <span key={c.code} className="rounded-xl border border-dashed border-primary/40 bg-primary/5 px-2.5 py-1.5 text-[11px]">
              <strong className="font-bold text-primary">{c.code}</strong> · {c.text}
            </span>
          ))}
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">Se aplican en el checkout y se revalidan al confirmar.</p>
      </section>
    </div>
  );
}
