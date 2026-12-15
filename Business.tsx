import { useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bike,
  Clock,
  Heart,
  Info,
  MapPin,
  Plus,
  ShoppingBag,
  Star,
  Store,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp, km } from "@/lib/format";
import { useCart } from "@/lib/cart";
import { cn } from "@/lib/utils";
import { useSession } from "@/hooks/useSession";
import { CartBar, CartSheet } from "@/components/app/CartSheet";
import { ProductSheet } from "@/components/app/ProductSheet";
import type { SheetProduct } from "@/components/app/ProductSheet";
import { EmptyState, FullScreenLoader } from "@/components/app/Bits";
import { Button } from "@/components/ui/button";

export default function BusinessPage() {
  const params = useParams<{ slug: string }>();
  const { user } = useSession();
  const { addItem, count } = useCart();
  const [activeCategory, setActiveCategory] = useState<number | "all">("all");
  const [selected, setSelected] = useState<SheetProduct | null>(null);

  const query = trpc.catalog.business.useQuery({ slug: params.slug ?? "" }, { retry: false });
  const utils = trpc.useUtils();
  const toggleFavorite = trpc.catalog.toggleFavorite.useMutation({
    onSuccess: data => {
      toast.success(data.favorite ? "Guardado en favoritos" : "Quitado de favoritos");
      utils.catalog.business.invalidate();
      utils.catalog.favorites.invalidate();
    },
  });

  const business = query.data?.business;
  const products = query.data?.products ?? [];
  const categories = query.data?.categories ?? [];

  const filtered = useMemo(
    () => (activeCategory === "all" ? products : products.filter(p => p.categoryId === activeCategory)),
    [products, activeCategory],
  );

  const grouped = useMemo(() => {
    if (activeCategory !== "all") return null;
    return categories
      .map(cat => ({ category: cat, items: products.filter(p => p.categoryId === cat.id) }))
      .filter(group => group.items.length > 0);
  }, [categories, products, activeCategory]);

  if (query.isLoading) return <FullScreenLoader />;
  if (!business) {
    return (
      <EmptyState
        title="Comercio no encontrado"
        description="Puede que ya no esté disponible en tu zona."
        action={
          <Link href="/" className="text-sm font-semibold text-primary">
            Volver al inicio
          </Link>
        }
      />
    );
  }

  const cartBusiness = {
    id: business.id,
    slug: business.slug,
    name: business.name,
    coverUrl: business.coverUrl,
    deliveryFee: business.deliveryFee,
    minOrder: business.minOrder,
    prepTimeMin: business.prepTimeMin,
  };

  const addToCart = (product: (typeof products)[number], payload: { qty: number; choices: { group: string; choice: string; price: number }[]; notes?: string }) => {
    const result = addItem(cartBusiness, {
      productId: product.id,
      name: product.name,
      price: product.price + payload.choices.reduce((s, c) => s + c.price, 0),
      qty: payload.qty,
      imageUrl: product.imageUrl,
      choices: payload.choices,
      notes: payload.notes,
    });
    if (result.replaced) toast.info("Reemplazamos el carrito: cada pedido va a un solo comercio.");
    else toast.success(`${product.name} agregado`);
  };

  const hours = (() => {
    try {
      return business.hours ? (JSON.parse(business.hours) as Record<string, string>) : null;
    } catch {
      return null;
    }
  })();
  const days = [
    ["mon", "Lunes"],
    ["tue", "Martes"],
    ["wed", "Miércoles"],
    ["thu", "Jueves"],
    ["fri", "Viernes"],
    ["sat", "Sábado"],
    ["sun", "Domingo"],
  ];

  const platformReason = query.data?.modes.find(m => m.mode === "platform")?.reason;
  const pickupAvailable = query.data?.modes.find(m => m.mode === "pickup")?.available;

  return (
    <div className="space-y-6 pb-10">
      <div className="relative -mx-4 -mt-4 h-56 overflow-hidden sm:rounded-b-3xl">
        {business.coverUrl ? (
          <img src={business.coverUrl} alt={business.name} className="size-full object-cover" />
        ) : (
          <div className="street-pattern size-full" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/20" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
          <Link
            href="/"
            className="flex size-10 items-center justify-center rounded-full bg-white/95"
            aria-label="Volver"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <button
            type="button"
            onClick={() => {
              if (!user) {
                toast.error("Entra a tu cuenta para guardar favoritos.");
                return;
              }
              toggleFavorite.mutate({ businessId: business.id });
            }}
            className="flex size-10 items-center justify-center rounded-full bg-white/95"
            aria-label="Favorito"
          >
            <Heart className={cn("size-5", query.data?.isFavorite ? "fill-red-500 text-red-500" : "")} />
          </button>
        </div>
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className={cn("rounded-full px-2.5 py-1", business.isOpen ? "bg-emerald-500" : "bg-red-600")}>
              {business.isOpen ? "Abierto" : "Cerrado"}
            </span>
            {business.ownDelivery && <span className="rounded-full bg-white/20 px-2.5 py-1">Delivery propio</span>}
          </div>
          <h1 className="mt-2 font-display text-2xl font-extrabold leading-tight">{business.name}</h1>
          <p className="text-sm text-white/85">{business.tagline}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-white/90">
            <span className="flex items-center gap-1">
              <Star className="size-3.5 fill-amber-400 text-amber-400" /> {Number(business.rating).toFixed(1)} ({business.ratingCount})
            </span>
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" /> {business.prepTimeMin}–{business.etaMinutes} min
            </span>
            <span className="flex items-center gap-1">
              <Bike className="size-3.5" /> {clp(business.deliveryFee)}
            </span>
            {business.distanceKm !== null && (
              <span className="flex items-center gap-1">
                <MapPin className="size-3.5" /> {km(business.distanceKm)}
              </span>
            )}
          </div>
        </div>
      </div>

      {!business.isOpen && (
        <div className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          El local está cerrado ahora. Puedes mirar el menú y volver cuando abra.
        </div>
      )}

      <div className="grid gap-4 rounded-2xl border border-border bg-card p-4 text-xs text-muted-foreground sm:grid-cols-3">
        <div>
          <p className="font-semibold text-foreground">Dirección</p>
          <p>{business.addressLine}, {business.zone}</p>
        </div>
        <div>
          <p className="font-semibold text-foreground">Pedido mínimo</p>
          <p>{business.minOrder ? clp(business.minOrder) : "Sin mínimo"}</p>
        </div>
        <div>
          <p className="font-semibold text-foreground">Cobertura</p>
          <p>{Number(business.deliveryRadiusKm).toFixed(1)} km a la redonda</p>
        </div>
      </div>

      {platformReason && (
        <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <Info className="mt-0.5 size-4 shrink-0" />
          <p>
            {platformReason} {pickupAvailable ? "Puedes pedir con retiro en el local." : "Intenta más tarde o elige otro comercio."}
          </p>
        </div>
      )}

      <div className="sticky top-16 z-20 -mx-4 bg-background/95 px-4 py-2 backdrop-blur">
        <div className="flex gap-2 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveCategory("all")}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
              activeCategory === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
            )}
          >
            Todo
          </button>
          {categories.map(cat => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={cn(
                "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
                activeCategory === cat.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <section className="space-y-5">
        {(grouped ?? [{ category: null, items: filtered }]).map(group => (
          <div key={group.category?.id ?? "all"}>
            {group.category && <h2 className="mb-2 font-display text-lg font-bold">{group.category.name}</h2>}
            <div className="grid gap-2 md:grid-cols-2">
              {group.items.map(product => (
                <div
                  key={product.id}
                  className={cn(
                    "flex gap-3 rounded-2xl border border-border bg-card p-3",
                    (!product.available || product.soldOut) && "opacity-55",
                  )}
                >
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt="" className="size-20 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <div className="street-pattern flex size-20 shrink-0 items-center justify-center rounded-xl">
                      <Store className="size-5 text-primary/40" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold leading-tight">{product.name}</p>
                    <p className="line-clamp-2 text-[11px] text-muted-foreground">{product.description}</p>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold tabular">{clp(product.price)}</span>
                      {product.soldOut || !product.available ? (
                        <span className="rounded-full bg-muted px-2 py-1 text-[10px] font-semibold">Agotado</span>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => {
                            if (product.options?.length) {
                              setSelected(product as SheetProduct);
                            } else {
                              addToCart(product, { qty: 1, choices: [] });
                            }
                          }}
                          className="h-8 rounded-full px-3"
                        >
                          <Plus className="size-3.5" /> Agregar
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
        {filtered.length === 0 && <EmptyState title="Sin productos en esta categoría" />}
      </section>

      {(query.data?.reviews.length ?? 0) > 0 && (
        <section>
          <h2 className="mb-2 font-display text-lg font-bold">Lo que dicen los vecinos</h2>
          <div className="space-y-2">
            {query.data!.reviews.map(review => (
              <div key={review.id} className="rounded-2xl border border-border bg-card p-3">
                <div className="flex items-center gap-1 text-amber-500">
                  {Array.from({ length: review.rating }).map((_, i) => (
                    <Star key={i} className="size-3.5 fill-current" />
                  ))}
                </div>
                <p className="mt-1 text-sm">{review.comment}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {hours && (
        <section className="rounded-2xl border border-border bg-card p-4">
          <h2 className="font-display text-base font-bold">Horario</h2>
          <ul className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
            {days.map(([key, label]) => (
              <li key={key} className="flex justify-between gap-3">
                <span>{label}</span>
                <span className="tabular">{hours[key] ?? "—"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl border border-dashed border-border p-4 text-xs text-muted-foreground">
        <h2 className="font-display text-base font-bold text-foreground">Políticas</h2>
        <p className="mt-1">
          Puedes cancelar sin costo mientras el comercio no comience la preparación. Si falta un producto, escríbenos
          desde el pedido y coordinamos la devolución correspondiente.
        </p>
      </section>

      {count > 0 && (
        <Link
          href="/checkout"
          className="flex items-center justify-between rounded-2xl bg-primary px-4 py-3 text-primary-foreground"
        >
          <span className="flex items-center gap-2 text-sm font-semibold">
            <ShoppingBag className="size-4" /> Ir a pagar
          </span>
          <span className="text-sm font-bold">→</span>
        </Link>
      )}

      <ProductSheet
        product={selected}
        open={Boolean(selected)}
        onOpenChange={open => !open && setSelected(null)}
        onAdd={payload => {
          if (!selected) return;
          const product = products.find(p => p.id === selected.id);
          if (product) addToCart(product, payload);
        }}
      />
      <CartBar />
      <CartSheet />
    </div>
  );
}
