import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

export type CartChoice = { group: string; choice: string; price: number };

export type CartLine = {
  key: string;
  productId: number;
  name: string;
  price: number;
  qty: number;
  imageUrl?: string | null;
  choices: CartChoice[];
  notes?: string;
};

export type CartBusiness = {
  id: number;
  slug: string;
  name: string;
  coverUrl?: string | null;
  deliveryFee: number;
  minOrder: number;
  prepTimeMin: number;
};

type Cart = { business: CartBusiness; lines: CartLine[] } | null;

type CartContextValue = {
  cart: Cart;
  count: number;
  subtotal: number;
  addItem: (business: CartBusiness, line: Omit<CartLine, "key">) => { replaced: boolean };
  setQty: (key: string, qty: number) => void;
  removeLine: (key: string) => void;
  clear: () => void;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "altiro.cart.v1";

function readStorage(): Cart {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Cart;
    if (!parsed || !parsed.business || !Array.isArray(parsed.lines)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function lineKey(line: Omit<CartLine, "key">): string {
  const choices = [...line.choices].sort((a, b) => a.choice.localeCompare(b.choice)).map(c => c.choice).join("|");
  return `${line.productId}__${choices}__${line.notes ?? ""}`;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(() => readStorage());
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (cart) localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* almacenamiento no disponible */
    }
  }, [cart]);

  const addItem = useCallback<CartContextValue["addItem"]>((business, line) => {
    let replaced = false;
    setCart(current => {
      const sameBusiness = current && current.business.id === business.id;
      replaced = Boolean(current && !sameBusiness);
      const base: Cart = sameBusiness ? current : { business, lines: [] };
      const key = lineKey(line);
      const existing = base!.lines.find(l => l.key === key);
      const lines = existing
        ? base!.lines.map(l => (l.key === key ? { ...l, qty: Math.min(30, l.qty + line.qty) } : l))
        : [...base!.lines, { ...line, key }];
      return { business, lines };
    });
    return { replaced };
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setCart(current => {
      if (!current) return current;
      if (qty <= 0) {
        const lines = current.lines.filter(l => l.key !== key);
        return lines.length ? { ...current, lines } : null;
      }
      return {
        ...current,
        lines: current.lines.map(l => (l.key === key ? { ...l, qty: Math.min(30, qty) } : l)),
      };
    });
  }, []);

  const removeLine = useCallback((key: string) => {
    setCart(current => {
      if (!current) return current;
      const lines = current.lines.filter(l => l.key !== key);
      return lines.length ? { ...current, lines } : null;
    });
  }, []);

  const clear = useCallback(() => setCart(null), []);

  const value = useMemo<CartContextValue>(() => {
    const count = cart?.lines.reduce((sum, l) => sum + l.qty, 0) ?? 0;
    const subtotal = cart?.lines.reduce((sum, l) => sum + l.price * l.qty, 0) ?? 0;
    return { cart, count, subtotal, addItem, setQty, removeLine, clear, isOpen, setOpen };
  }, [cart, addItem, setQty, removeLine, clear, isOpen]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de CartProvider");
  return ctx;
}
