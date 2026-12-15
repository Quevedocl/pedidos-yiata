import type { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ArrowUpRight, LogOut, Store } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/hooks/useSession";
import { Logo } from "./Bits";

export type PanelNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
};

export function PanelShell({
  roleLabel,
  nav,
  homeHref,
  children,
  tone = "primary",
}: {
  roleLabel: string;
  nav: PanelNavItem[];
  homeHref: string;
  children: ReactNode;
  tone?: "primary" | "dark" | "success";
}) {
  const [location, navigate] = useLocation();
  const { user, logout } = useSession();

  const isActive = (href: string) => location === href || location.startsWith(`${href}/`);

  const toneClass =
    tone === "dark" ? "bg-foreground text-background" : tone === "success" ? "bg-emerald-700 text-white" : "bg-primary text-primary-foreground";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
          <Link href={homeHref} aria-label="Panel" className="shrink-0">
            <Logo size={26} />
          </Link>
          <span
            className={cn(
              "max-w-[38vw] truncate rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide sm:max-w-none",
              toneClass,
            )}
          >
            {roleLabel}
          </span>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <Link
              href="/"
              aria-label="Ir a la tienda"
              className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 text-xs font-medium sm:px-3"
            >
              <Store className="size-3.5" /> <span className="hidden sm:inline">Tienda</span>
            </Link>
            <Link
              href="/cuenta"
              className="flex size-9 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground"
              aria-label="Mi cuenta"
            >
              {(user?.name ?? "AT").slice(0, 1).toUpperCase()}
            </Link>
            <button
              type="button"
              aria-label="Cerrar sesión"
              onClick={async () => {
                await logout();
                navigate("/login");
              }}
              className="flex size-9 items-center justify-center rounded-full border border-border text-muted-foreground"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>

        <nav className="flex gap-1.5 overflow-x-auto px-4 pb-2 scrollbar-hidden md:hidden" aria-label="Secciones">
          {nav.map(item => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "relative flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold",
                  isActive(item.href)
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground",
                )}
              >
                <Icon className="size-3.5" />
                {item.label}
                {Boolean(item.badge) && (
                  <span className="flex min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-white">
                    {item.badge! > 9 ? "9+" : item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </header>

      <div className="mx-auto flex max-w-6xl gap-6 px-4 pb-16 pt-4">
        <aside className="hidden w-56 shrink-0 md:block">
          <nav className="sticky top-20 space-y-1" aria-label="Secciones del panel">
            {nav.map(item => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                    isActive(item.href) ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" />
                  <span className="flex-1">{item.label}</span>
                  {Boolean(item.badge) && (
                    <span className="flex min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-white">
                      {item.badge! > 9 ? "9+" : item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
            <Link
              href="/cuenta"
              className="mt-4 flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <ArrowUpRight className="size-4" /> Mi cuenta
            </Link>
          </nav>
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

export function PanelHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-extrabold leading-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function PanelGate({
  loading,
  allowed,
  role,
  message,
}: {
  loading: boolean;
  allowed: boolean;
  role: string;
  message: string;
}) {
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }
  if (!allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="max-w-sm rounded-3xl border border-border bg-card p-6 text-center">
          <p className="font-display text-lg font-bold">Necesitas una cuenta de {role}</p>
          <p className="mt-1 text-sm text-muted-foreground">{message}</p>
          <Link href="/login" className="mt-4 inline-block rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            Entrar
          </Link>
        </div>
      </div>
    );
  }
  return null;
}
