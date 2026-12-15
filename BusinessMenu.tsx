import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, ImagePlus, Pencil, Plus, Search, Sparkles, Star, Trash2, X } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type ProductForm = {
  id?: number;
  name: string;
  description: string;
  price: number;
  categoryId: number | null;
  imageUrl: string;
  available: boolean;
  featured: boolean;
};

const emptyForm: ProductForm = {
  name: "",
  description: "",
  price: 0,
  categoryId: null,
  imageUrl: "",
  available: true,
  featured: false,
};

export default function BusinessMenu() {
  const utils = trpc.useUtils();
  const menu = trpc.commerce.menu.useQuery();
  const [term, setTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<number | "all">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [newCategory, setNewCategory] = useState("");

  const refresh = () => utils.commerce.menu.invalidate();

  const createProduct = trpc.commerce.createProduct.useMutation({
    onSuccess: async () => {
      toast.success("Producto creado");
      setFormOpen(false);
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const updateProduct = trpc.commerce.updateProduct.useMutation({
    onSuccess: async () => {
      toast.success("Producto actualizado");
      setFormOpen(false);
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const deleteProduct = trpc.commerce.deleteProduct.useMutation({
    onSuccess: async () => {
      toast.success("Producto eliminado");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const toggleProduct = trpc.commerce.toggleProduct.useMutation({
    onSuccess: async () => refresh(),
    onError: err => toast.error(err.message),
  });
  const createCategory = trpc.commerce.createCategory.useMutation({
    onSuccess: async () => {
      toast.success("Categoría creada");
      setCategoryOpen(false);
      setNewCategory("");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });
  const deleteCategory = trpc.commerce.deleteCategory.useMutation({
    onSuccess: async () => {
      toast.success("Categoría eliminada");
      await refresh();
    },
    onError: err => toast.error(err.message),
  });

  const categories = menu.data?.categories ?? [];
  const products = menu.data?.products ?? [];

  const filtered = useMemo(() => {
    const text = term.trim().toLowerCase();
    return products.filter(product => {
      if (categoryFilter !== "all" && product.categoryId !== categoryFilter) return false;
      if (!text) return true;
      return product.name.toLowerCase().includes(text) || (product.description ?? "").toLowerCase().includes(text);
    });
  }, [products, term, categoryFilter]);

  const groups = useMemo(() => {
    const map = new Map<number | 0, typeof filtered>();
    for (const product of filtered) {
      const key = product.categoryId ?? 0;
      const list = map.get(key) ?? [];
      list.push(product);
      map.set(key, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filtered]);

  const categoryName = (id: number | null) =>
    categories.find(c => c.id === id)?.name ?? "Sin categoría";

  return (
    <div className="space-y-4">
      <PanelHeading
        title="Menú"
        subtitle="Precios, disponibilidad y destacados"
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="rounded-full" onClick={() => setCategoryOpen(true)}>
              <Plus className="size-3.5" /> Categoría
            </Button>
            <Button
              size="sm"
              className="rounded-full"
              onClick={() => {
                setForm({ ...emptyForm, categoryId: categories[0]?.id ?? null });
                setFormOpen(true);
              }}
            >
              <Plus className="size-3.5" /> Producto
            </Button>
          </div>
        }
      />

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={e => setTerm(e.target.value)}
          placeholder="Buscar en tu menú"
          className="h-11 rounded-full pl-10"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hidden">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={cn(
            "shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold",
            categoryFilter === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
          )}
        >
          Todos ({products.length})
        </button>
        {categories.map(category => (
          <span key={category.id} className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => setCategoryFilter(category.id)}
              className={cn(
                "rounded-l-full border border-r-0 px-3 py-1.5 text-xs font-semibold",
                categoryFilter === category.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
              )}
            >
              {category.name} ({products.filter(p => p.categoryId === category.id).length})
            </button>
            <button
              type="button"
              aria-label={`Eliminar categoría ${category.name}`}
              onClick={() => {
                if (window.confirm(`¿Eliminar la categoría “${category.name}”? Los productos quedan sin categoría.`)) {
                  deleteCategory.mutate({ id: category.id });
                }
              }}
              className="flex h-[30px] items-center rounded-r-full border border-l-0 border-border bg-card px-1.5 text-muted-foreground"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>

      {menu.isLoading && <div className="h-40 animate-pulse rounded-2xl bg-muted" />}

      {!menu.isLoading && products.length === 0 && (
        <EmptyState
          icon={<Sparkles className="size-5" />}
          title="Tu menú está vacío"
          description="Crea tu primer producto para empezar a recibir pedidos."
          action={
            <Button
              className="rounded-full"
              onClick={() => {
                setForm({ ...emptyForm, categoryId: categories[0]?.id ?? null });
                setFormOpen(true);
              }}
            >
              <Plus className="size-4" /> Agregar producto
            </Button>
          }
        />
      )}

      <div className="space-y-5">
        {groups.map(([categoryId, items]) => (
          <section key={categoryId}>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              {categoryId === 0 ? "Sin categoría" : categoryName(categoryId)}
            </h2>
            <div className="space-y-2">
              {items.map(product => (
                <article
                  key={product.id}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border border-border bg-card p-3",
                    product.soldOut && "opacity-70",
                  )}
                >
                  {product.imageUrl ? (
                    <img src={product.imageUrl} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <div className="street-pattern flex size-16 shrink-0 items-center justify-center rounded-xl">
                      <ImagePlus className="size-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-semibold">{product.name}</p>
                      {product.featured && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" />}
                    </div>
                    <p className="line-clamp-1 text-xs text-muted-foreground">{product.description ?? "Sin descripción"}</p>
                    <p className="mt-0.5 text-sm font-bold tabular">{clp(product.price)}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleProduct.mutate({ id: product.id, field: "soldOut" })}
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold",
                          product.soldOut ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700",
                        )}
                      >
                        {product.soldOut ? "Agotado" : "Disponible"}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleProduct.mutate({ id: product.id, field: "featured" })}
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold",
                          product.featured ? "bg-amber-100 text-amber-800" : "bg-muted text-muted-foreground",
                        )}
                      >
                        {product.featured ? "Destacado" : "Destacar"}
                      </button>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <button
                      type="button"
                      aria-label="Editar producto"
                      onClick={() => {
                        setForm({
                          id: product.id,
                          name: product.name,
                          description: product.description ?? "",
                          price: product.price,
                          categoryId: product.categoryId,
                          imageUrl: product.imageUrl ?? "",
                          available: product.available,
                          featured: product.featured,
                        });
                        setFormOpen(true);
                      }}
                      className="flex size-8 items-center justify-center rounded-full border border-border"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={product.available ? "Ocultar producto" : "Mostrar producto"}
                      onClick={() => toggleProduct.mutate({ id: product.id, field: "available" })}
                      className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground"
                    >
                      {product.available ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                    </button>
                    <button
                      type="button"
                      aria-label="Eliminar producto"
                      onClick={() => {
                        if (window.confirm(`¿Eliminar “${product.name}”?`)) deleteProduct.mutate({ id: product.id });
                      }}
                      className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Editar producto" : "Nuevo producto"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Nombre" />
            <Textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Descripción breve"
              className="min-h-16"
            />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-medium text-muted-foreground" htmlFor="price">
                  Precio (CLP)
                </label>
                <Input
                  id="price"
                  type="number"
                  min={100}
                  step={100}
                  value={form.price}
                  onChange={e => setForm(f => ({ ...f, price: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="text-[11px] font-medium text-muted-foreground" htmlFor="category">
                  Categoría
                </label>
                <select
                  id="category"
                  className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
                  value={form.categoryId ?? ""}
                  onChange={e => setForm(f => ({ ...f, categoryId: e.target.value ? Number(e.target.value) : null }))}
                >
                  <option value="">Sin categoría</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <Input
              value={form.imageUrl}
              onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))}
              placeholder="URL de imagen (opcional)"
            />
            {form.imageUrl && <img src={form.imageUrl} alt="" className="h-24 w-full rounded-xl object-cover" />}
            <div className="flex flex-wrap gap-3 pt-1 text-sm">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.available}
                  onChange={e => setForm(f => ({ ...f, available: e.target.checked }))}
                />
                Visible en el menú
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={e => setForm(f => ({ ...f, featured: e.target.checked }))}
                />
                Destacado
              </label>
            </div>
          </div>
          <Button
            disabled={
              form.name.trim().length < 2 ||
              form.price < 100 ||
              createProduct.isPending ||
              updateProduct.isPending
            }
            onClick={() => {
              const payload = {
                name: form.name.trim(),
                description: form.description.trim() || null,
                price: Math.round(form.price),
                categoryId: form.categoryId,
                imageUrl: form.imageUrl.trim() || null,
                available: form.available,
                featured: form.featured,
              };
              if (form.id) updateProduct.mutate({ id: form.id, ...payload });
              else createProduct.mutate(payload);
            }}
          >
            Guardar producto
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={categoryOpen} onOpenChange={setCategoryOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nueva categoría</DialogTitle>
          </DialogHeader>
          <Input value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder="Ej: Combos, Bebidas" />
          <Button
            disabled={newCategory.trim().length < 2 || createCategory.isPending}
            onClick={() => createCategory.mutate({ name: newCategory.trim() })}
          >
            Crear categoría
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
