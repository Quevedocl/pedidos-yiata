import { Link, useLocation } from "wouter";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { clp } from "@/lib/format";
import { useCart } from "@/lib/cart";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

export function CartSheet() {
  const { cart, setQty, removeLine, subtotal, count, isOpen, setOpen, clear } = useCart();
  const [, navigate] = useLocation();

  const missing = cart ? Math.max(0, cart.business.minOrder - subtotal) : 0;

  return (
    <Drawer open={isOpen} onOpenChange={setOpen}>
      <DrawerContent className="max-h-[90vh]">
        <DrawerHeader className="text-left">
          <DrawerTitle className="flex items-center gap-2 font-display text-lg font-bold">
            <ShoppingBag className="size-5" /> Tu pedido
          </DrawerTitle>
          {cart && <p className="text-xs text-muted-foreground">{cart.business.name}</p>}
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-36">
          {!cart && <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">Tu carrito está vacío.</p>}
          {cart && (
            <div className="space-y-3">
              {cart.lines.map(line => (
                <div key={line.key} className="flex gap-3 rounded-2xl border border-border bg-card p-3">
                  {line.imageUrl ? (
                    <img src={line.imageUrl} alt="" className="size-14 rounded-xl object-cover" />
                  ) : (
                    <div className="street-pattern size-14 rounded-xl" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{line.name}</p>
                    {line.choices.length > 0 && (
                      <p className="text-[11px] text-muted-foreground">
                        {line.choices.map(c => c.choice).join(" · ")}
                      </p>
                    )}
                    {line.notes && <p className="text-[11px] text-muted-foreground">“{line.notes}”</p>}
                    <p className="mt-1 text-sm font-bold tabular">{clp(line.price * line.qty)}</p>
                  </div>
                  <div className="flex flex-col items-end justify-between">
                    <button
                      type="button"
                      onClick={() => removeLine(line.key)}
                      aria-label="Quitar"
                      className="text-muted-foreground hover:text-red-600"
                    >
                      <Trash2 className="size-4" />
                    </button>
                    <div className="flex items-center rounded-full border border-border">
                      <button
                        type="button"
                        onClick={() => setQty(line.key, line.qty - 1)}
                        className="flex size-8 items-center justify-center"
                        aria-label="Quitar uno"
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-5 text-center text-xs font-bold tabular">{line.qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty(line.key, line.qty + 1)}
                        className="flex size-8 items-center justify-center"
                        aria-label="Agregar uno"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  clear();
                  setOpen(false);
                }}
                className="text-xs font-medium text-muted-foreground underline-offset-2 hover:underline"
              >
                Vaciar carrito
              </button>
            </div>
          )}
        </div>
        {cart && (
          <div className="absolute inset-x-0 bottom-0 border-t border-border bg-card/95 p-4 backdrop-blur safe-bottom">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Subtotal · {count} ítem(s)</span>
              <span className="font-display text-lg font-bold tabular">{clp(subtotal)}</span>
            </div>
            {missing > 0 && (
              <p className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Te faltan {clp(missing)} para el pedido mínimo de este comercio.
              </p>
            )}
            <Button
              disabled={missing > 0}
              onClick={() => {
                setOpen(false);
                navigate("/checkout");
              }}
              className="h-12 w-full rounded-full text-sm font-semibold"
            >
              Continuar al pago
            </Button>
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}

export function CartBar() {
  const { cart, count, subtotal, setOpen } = useCart();
  const [location] = useLocation();
  if (!cart || count === 0) return null;
  if (location.startsWith("/checkout")) return null;

  return (
    <div className="fixed inset-x-0 bottom-[58px] z-30 px-4 pb-2 md:bottom-4">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mx-auto flex w-full max-w-lg items-center justify-between rounded-full bg-primary px-5 py-3 text-primary-foreground shadow-xl shadow-primary/25"
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          <span className="flex size-6 items-center justify-center rounded-full bg-white/20 text-xs">{count}</span>
          Ver pedido
        </span>
        <span className="font-display text-base font-bold tabular">{clp(subtotal)}</span>
      </button>
    </div>
  );
}
