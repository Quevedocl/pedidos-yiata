import { useEffect, useState } from "react";
import { Link, useSearch } from "wouter";
import { Search as SearchIcon, SlidersHorizontal, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp } from "@/lib/format";
import { BusinessCard } from "@/components/app/BusinessCard";
import { EmptyState, LoadingBlock, SectionTitle } from "@/components/app/Bits";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const CATEGORIES = [
  { key: "all", label: "Todo" },
  { key: "restaurantes", label: "Restaurantes" },
  { key: "panaderias", label: "Panaderías" },
  { key: "almacenes", label: "Almacenes" },
  { key: "mascotas", label: "Mascotas" },
  { key: "cafes", label: "Cafés" },
];

export default function SearchPage() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const [term, setTerm] = useState(params.get("q") ?? "");
  const [submitted, setSubmitted] = useState(params.get("q") ?? "");
  const [category, setCategory] = useState(params.get("categoria") ?? "all");
  const [sort, setSort] = useState<"recommended" | "distance" | "rating" | "eta">("recommended");
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyDelivery, setOnlyDelivery] = useState(false);

  useEffect(() => {
    const q = params.get("q") ?? "";
    setTerm(q);
    setSubmitted(q);
    const cat = params.get("categoria");
    if (cat) setCategory(cat);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const hasQuery = submitted.trim().length > 0;
  const searchResults = trpc.catalog.search.useQuery(
    { q: submitted.trim() },
    { enabled: hasQuery },
  );
  const listResults = trpc.catalog.businesses.useQuery(
    {
      q: submitted.trim() || undefined,
      category: category === "all" ? undefined : category,
      sort,
      onlyOpen,
      onlyDelivery,
    },
    { enabled: !hasQuery || true },
  );

  const loading = hasQuery ? searchResults.isLoading : listResults.isLoading;
  const businesses = hasQuery ? searchResults.data?.businesses ?? [] : listResults.data?.businesses ?? [];
  const products = hasQuery ? searchResults.data?.products ?? [] : [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Buscar</h1>
        <p className="text-xs text-muted-foreground">Por comercio, plato o producto. Ordenado como tú quieras.</p>
      </div>

      <form
        onSubmit={e => {
          e.preventDefault();
          setSubmitted(term);
        }}
        className="relative"
      >
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={e => setTerm(e.target.value)}
          placeholder="Churrasco, sushi, marraqueta…"
          className="h-12 rounded-full bg-card pl-12 pr-10 text-sm"
          aria-label="Buscar"
        />
        {term && (
          <button
            type="button"
            onClick={() => {
              setTerm("");
              setSubmitted("");
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground"
            aria-label="Limpiar"
          >
            <X className="size-4" />
          </button>
        )}
      </form>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        {CATEGORIES.map(cat => (
          <button
            key={cat.key}
            type="button"
            onClick={() => setCategory(cat.key)}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors",
              category === cat.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
            )}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <SlidersHorizontal className="size-4 text-muted-foreground" />
        <Select value={sort} onValueChange={value => setSort(value as typeof sort)}>
          <SelectTrigger className="h-9 w-auto gap-1 rounded-full border-border bg-card text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="recommended">Recomendados</SelectItem>
            <SelectItem value="distance">Más cerca</SelectItem>
            <SelectItem value="rating">Mejor valorados</SelectItem>
            <SelectItem value="eta">Más rápido</SelectItem>
          </SelectContent>
        </Select>
        <button
          type="button"
          onClick={() => setOnlyOpen(v => !v)}
          className={cn("rounded-full border px-3 py-2 font-medium", onlyOpen ? "border-primary bg-primary/10 text-primary" : "border-border bg-card")}
        >
          Abiertos ahora
        </button>
        <button
          type="button"
          onClick={() => setOnlyDelivery(v => !v)}
          className={cn("rounded-full border px-3 py-2 font-medium", onlyDelivery ? "border-primary bg-primary/10 text-primary" : "border-border bg-card")}
        >
          Con delivery
        </button>
      </div>

      {loading ? (
        <LoadingBlock rows={4} />
      ) : (
        <>
          {hasQuery && products.length > 0 && (
            <section>
              <SectionTitle title={`Productos para “${submitted}”`} />
              <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
                {products.map(p => (
                  <Link key={p.id} href={`/comercio/${p.businessSlug}`} className="flex items-center gap-3 p-3">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt="" className="size-12 rounded-xl object-cover" />
                    ) : (
                      <div className="street-pattern size-12 rounded-xl" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{p.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{p.businessName} · envío {clp(p.deliveryFee)}</p>
                    </div>
                    <span className="text-sm font-bold tabular">{clp(p.price)}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section>
            <SectionTitle title={hasQuery ? `Comercios (${businesses.length})` : "Explorar comercios"} />
            {businesses.length === 0 ? (
              <EmptyState
                icon={<SearchIcon className="size-5" />}
                title="Sin resultados por ahora"
                description="Prueba con otro plato, categoría o quita los filtros."
              />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {businesses.map(business => (
                  <BusinessCard key={business.id} business={business} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
