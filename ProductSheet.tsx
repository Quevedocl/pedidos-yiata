import { useEffect, useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { clp } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import type { CartChoice } from "@/lib/cart";

export type ProductOptionGroup = {
  name: string;
  required?: boolean;
  max?: number;
  choices: Array<{ name: string; price: number }>;
};

export type SheetProduct = {
  id: number;
  name: string;
  description?: string | null;
  price: number;
  imageUrl?: string | null;
  options?: ProductOptionGroup[];
};

export function ProductSheet({
  product,
  open,
  onOpenChange,
  onAdd,
}: {
  product: SheetProduct | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (payload: { qty: number; choices: CartChoice[]; notes?: string }) => void;
}) {
  const [qty, setQty] = useState(1);
  const [notes, setNotes] = useState("");
  const [selection, setSelection] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);

  const groups = product?.options ?? [];

  useEffect(() => {
    if (!open) return;
    setQty(1);
    setNotes("");
    setError(null);
    const initial: Record<string, string[]> = {};
    for (const group of product?.options ?? []) {
      initial[group.name] = group.required && group.choices.length ? [group.choices[0].name] : [];
    }
    setSelection(initial);
  }, [open, product]);

  const choices = useMemo<CartChoice[]>(() => {
    const out: CartChoice[] = [];
    for (const group of groups) {
      for (const name of selection[group.name] ?? []) {
        const choice = group.choices.find(c => c.name === name);
        if (choice) out.push({ group: group.name, choice: choice.name, price: choice.price });
      }
    }
    return out;
  }, [groups, selection]);

  const unitPrice = (product?.price ?? 0) + choices.reduce((sum, c) => sum + c.price, 0);

  const toggle = (group: ProductOptionGroup, choice: string) => {
    setError(null);
    setSelection(current => {
      const values = current[group.name] ?? [];
      const max = group.required && !group.max ? 1 : group.max ?? 1;
      if (max === 1) return { ...current, [group.name]: values.includes(choice) ? (group.required ? values : []) : [choice] };
      if (values.includes(choice)) return { ...current, [group.name]: values.filter(v => v !== choice) };
      if (values.length >= max) return current;
      return { ...current, [group.name]: [...values, choice] };
    });
  };

  const submit = () => {
    const missing = groups.find(g => g.required && (selection[g.name]?.length ?? 0) === 0);
    if (missing) {
      setError(`Elige una opción en “${missing.name}”.`);
      return;
    }
    onAdd({ qty, choices, notes: notes.trim() || undefined });
    onOpenChange(false);
  };

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="max-h-[92vh]">
        <DrawerHeader className="text-left">
          <DrawerTitle className="sr-only">{product?.name ?? "Producto"}</DrawerTitle>
        </DrawerHeader>
        {product && (
          <div className="flex-1 overflow-y-auto px-4 pb-32">
            {product.imageUrl ? (
              <img src={product.imageUrl} alt={product.name} className="h-44 w-full rounded-2xl object-cover" />
            ) : (
              <div className="street-pattern h-28 w-full rounded-2xl" />
            )}
            <h2 className="mt-3 font-display text-xl font-bold">{product.name}</h2>
            {product.description && <p className="mt-1 text-sm text-muted-foreground">{product.description}</p>}
            <p className="mt-2 font-display text-lg font-bold">{clp(product.price)}</p>

            {groups.map(group => (
              <section key={group.name} className="mt-5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-bold">{group.name}</h3>
                  <span className="text-[11px] text-muted-foreground">
                    {group.required ? "Obligatorio" : `Opcional${group.max ? ` · hasta ${group.max}` : ""}`}
                  </span>
                </div>
                <div className="mt-2 space-y-1.5">
                  {group.choices.map(choice => {
                    const checked = (selection[group.name] ?? []).includes(choice.name);
                    return (
                      <button
                        key={choice.name}
                        type="button"
                        onClick={() => toggle(group, choice.name)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition-colors",
                          checked ? "border-primary bg-primary/5" : "border-border bg-card",
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              "flex size-4 items-center justify-center border text-[10px] text-white",
                              group.max && group.max > 1 ? "rounded-[4px]" : "rounded-full",
                              checked ? "border-primary bg-primary" : "border-border bg-card",
                            )}
                          >
                            {checked ? "✓" : ""}
                          </span>
                          {choice.name}
                        </span>
                        {choice.price > 0 && <span className="text-xs font-semibold">+{clp(choice.price)}</span>}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}

            <section className="mt-5">
              <h3 className="text-sm font-bold">Observaciones</h3>
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Ej: sin mayonesa, tocar el timbre al llegar"
                className="mt-2 min-h-16 rounded-xl"
                maxLength={200}
              />
            </section>

            {error && <p className="mt-3 rounded-xl bg-red-50 p-2 text-xs font-medium text-red-700">{error}</p>}
          </div>
        )}
        {product && (
          <div className="absolute inset-x-0 bottom-0 border-t border-border bg-card/95 p-4 backdrop-blur safe-bottom">
            <div className="flex items-center gap-3">
              <div className="flex items-center rounded-full border border-border">
                <button
                  type="button"
                  aria-label="Quitar uno"
                  onClick={() => setQty(q => Math.max(1, q - 1))}
                  className="flex size-10 items-center justify-center"
                >
                  <Minus className="size-4" />
                </button>
                <span className="w-6 text-center text-sm font-bold tabular">{qty}</span>
                <button
                  type="button"
                  aria-label="Agregar uno"
                  onClick={() => setQty(q => Math.min(30, q + 1))}
                  className="flex size-10 items-center justify-center"
                >
                  <Plus className="size-4" />
                </button>
              </div>
              <Button onClick={submit} className="h-12 flex-1 rounded-full text-sm font-semibold">
                Agregar · {clp(unitPrice * qty)}
              </Button>
            </div>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}
