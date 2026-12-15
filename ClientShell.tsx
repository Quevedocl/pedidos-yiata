import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Bell, Heart, Home, MapPin, ReceiptText, Search, User, LogIn } from "lucide-react";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { timeAgo } from "@/lib/format";
import { Logo, OfflineBanner } from "./Bits";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const NAV = [
  { href: "/", label: "Inicio", icon: Home },
  { href: "/buscar", label: "Buscar", icon: Search },
  { href: "/pedidos", label: "Pedidos", icon: ReceiptText },
  { href: "/favoritos", label: "Favoritos", icon: Heart },
  { href: "/cuenta", label: "Cuenta", icon: User },
];

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);
  return online;
}

export function ClientShell({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { user, unread } = useSession();
  const online = useOnline();
  const [notifOpen, setNotifOpen] = useState(false);
  const utils = trpc.useUtils();
  const notifications = trpc.auth.notifications.useQuery(undefined, {
    enabled: Boolean(user) && notifOpen,
  });
  const markRead = trpc.auth.markNotificationsRead.useMutation({
    onSuccess: () => {
      utils.auth.me.invalidate();
      utils.auth.notifications.invalidate();
    },
  });

  useEffect(() => {
    if (notifOpen && unread > 0) markRead.mutate({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifOpen]);

  const isActive = (href: string) =>
    href === "/" ? location === "/" : location === href || location.startsWith(`${href}/`);

  return (
    <div className="min-h-screen bg-background">
      {!online && <OfflineBanner />}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4">
          <Link href="/" aria-label="Inicio de Al Tiro">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map(item => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-3 py-2 text-sm font-medium transition-colors",
                  isActive(item.href) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative flex size-10 items-center justify-center rounded-full border border-border bg-card"
              aria-label="Notificaciones"
            >
              <Bell className="size-5" />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-white ring-2 ring-background">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>
            {user ? (
              <Link
                href="/cuenta"
                className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground"
                aria-label="Mi cuenta"
              >
                {(user.name ?? "AT").slice(0, 1).toUpperCase()}
              </Link>
            ) : (
              <Link
                href="/login"
                className="flex h-10 items-center gap-1.5 rounded-full bg-primary px-3 text-sm font-semibold text-primary-foreground"
              >
                <LogIn className="size-4" /> Entrar
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 md:pb-12">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur safe-bottom md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.map(item => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className={cn("size-5", active && "stroke-[2.4]")} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <Sheet open={notifOpen} onOpenChange={setNotifOpen}>
        <SheetContent side="right" className="w-full sm:max-w-sm">
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Bell className="size-5" /> Novedades
            </SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-2 overflow-y-auto">
            {!user && (
              <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
                Entra a tu cuenta para ver tus notificaciones y pedidos.
              </p>
            )}
            {user && notifications.isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
            {user && notifications.data?.items.length === 0 && (
              <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">Todavía no tienes novedades.</p>
            )}
            {notifications.data?.items.map(item => (
              <div key={item.id} className="rounded-2xl border border-border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold">{item.title}</p>
                  <span className="shrink-0 text-[10px] text-muted-foreground">{timeAgo(item.createdAt)}</span>
                </div>
                {item.body && <p className="mt-0.5 text-xs text-muted-foreground">{item.body}</p>}
                {item.orderId && (
                  <Link href={`/pedido/${item.orderId}`} className="mt-1 inline-block text-xs font-semibold text-primary">
                    Ver pedido →
                  </Link>
                )}
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

export function AddressChip({ label, line1 }: { label?: string | null; line1?: string | null }) {
  return (
    <Link href="/cuenta" className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs">
      <MapPin className="size-4 text-primary" />
      <span className="max-w-[200px] truncate font-semibold">{label ?? "Elige tu dirección"}</span>
      {line1 && <span className="hidden max-w-[220px] truncate text-muted-foreground sm:inline">· {line1}</span>}
    </Link>
  );
}
