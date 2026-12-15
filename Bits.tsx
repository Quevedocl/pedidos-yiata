import type { ReactNode } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { STATUS_META } from "@/lib/format";

export function Logo({ size = 32, showWordmark = true }: { size?: number; showWordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
        <rect width="48" height="48" rx="14" fill="#5A23D6" />
        <path d="M27.4 7 14 27.2h7.6L19.9 41 34 20.4h-8.1L27.4 7Z" fill="#fff" />
      </svg>
      {showWordmark && (
        <span className="font-display text-[22px] font-extrabold leading-none tracking-tight text-foreground">
          al tiro<span className="text-accent">.</span>
        </span>
      )}
    </span>
  );
}

const TONES: Record<string, string> = {
  neutral: "bg-muted text-muted-foreground border-border",
  primary: "bg-primary/10 text-primary border-primary/20",
  warning: "bg-amber-50 text-amber-800 border-amber-200",
  success: "bg-emerald-50 text-emerald-700 border-emerald-200",
  danger: "bg-red-50 text-red-700 border-red-200",
  info: "bg-sky-50 text-sky-700 border-sky-200",
};

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const meta = STATUS_META[status] ?? { label: status, short: status, tone: "neutral" as const };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
        TONES[meta.tone],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full bg-current", meta.tone === "primary" && "live-dot")} />
      {meta.short}
    </span>
  );
}

export function Stat({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: ReactNode;
  tone?: "default" | "primary" | "success" | "warning";
}) {
  const tones = {
    default: "bg-card",
    primary: "bg-primary text-primary-foreground",
    success: "bg-emerald-600 text-white",
    warning: "bg-amber-100 text-amber-950",
  } as const;
  return (
    <div className={cn("rounded-2xl border border-border/70 p-3.5", tones[tone])}>
      <div className="flex items-center justify-between gap-2">
        <p className={cn("text-[11px] font-medium uppercase tracking-wide", tone === "default" ? "text-muted-foreground" : "opacity-80")}>
          {label}
        </p>
        {icon}
      </div>
      <p className="mt-1 font-display text-2xl font-bold tabular leading-none">{value}</p>
      {hint && <p className={cn("mt-1 text-[11px]", tone === "default" ? "text-muted-foreground" : "opacity-80")}>{hint}</p>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/60 px-6 py-12 text-center">
      {icon && <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">{icon}</div>}
      <p className="font-display text-base font-semibold">{title}</p>
      {description && <p className="mt-1 max-w-xs text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  back,
  action,
  sticky = true,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: string;
  action?: ReactNode;
  sticky?: boolean;
}) {
  const [, navigate] = useLocation();
  return (
    <div className={cn("z-30 -mx-4 border-b border-border/70 bg-background/90 px-4 py-3 backdrop-blur", sticky && "sticky top-0")}>
      <div className="mx-auto flex max-w-5xl items-center gap-3">
        {back !== undefined && (
          <button
            type="button"
            aria-label="Volver"
            onClick={() => (back ? navigate(back) : window.history.back())}
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-card"
          >
            <ArrowLeft className="size-5" />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-lg font-bold leading-tight">{title}</h1>
          {subtitle && <div className="truncate text-xs text-muted-foreground">{subtitle}</div>}
        </div>
        {action}
      </div>
    </div>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
      {action}
    </div>
  );
}

export function LoadingBlock({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("space-y-3", className)} aria-busy="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-20 animate-pulse rounded-2xl bg-muted" />
      ))}
    </div>
  );
}

export function FullScreenLoader() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <p className="text-sm">Cargando…</p>
    </div>
  );
}

export function OfflineBanner() {
  return (
    <div className="flex items-center gap-2 bg-amber-500 px-4 py-2 text-xs font-medium text-amber-950">
      <WifiOff className="size-4" />
      Sin conexión. Puedes seguir mirando la app; los pedidos se envían al volver la señal.
    </div>
  );
}

export function RoleBadge({ role }: { role: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
      {role}
    </span>
  );
}
