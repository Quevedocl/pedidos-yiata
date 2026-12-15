export function clp(value: number | null | undefined): string {
  const amount = Number(value ?? 0);
  return `$${Math.round(amount).toLocaleString("es-CL")}`;
}

export function km(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${Number(value).toFixed(1).replace(".", ",")} km`;
}

export function minutes(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${Math.round(Number(value))} min`;
}

export function timeOf(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });
}

export function dateOf(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("es-CL", { day: "2-digit", month: "short" });
}

export function dateTimeOf(date: Date | string | null | undefined): string {
  if (!date) return "—";
  return `${dateOf(date)} · ${timeOf(date)}`;
}

export function timeAgo(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  const diff = Math.max(0, Date.now() - d.getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "recién";
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `hace ${days} d`;
}

export const STATUS_META: Record<
  string,
  { label: string; short: string; tone: "neutral" | "primary" | "warning" | "success" | "danger" | "info" }
> = {
  pending: { label: "Pendiente de aceptación", short: "Pendiente", tone: "warning" },
  accepted: { label: "Aceptado por el comercio", short: "Aceptado", tone: "info" },
  preparing: { label: "En preparación", short: "Preparando", tone: "primary" },
  ready: { label: "Listo", short: "Listo", tone: "success" },
  awaiting_courier: { label: "Buscando repartidor", short: "Sin repartidor", tone: "warning" },
  assigned: { label: "Repartidor asignado", short: "Asignado", tone: "info" },
  picked_up: { label: "Pedido recogido", short: "Recogido", tone: "primary" },
  in_transit: { label: "En camino", short: "En camino", tone: "primary" },
  delivered: { label: "Entregado", short: "Entregado", tone: "success" },
  cancelled: { label: "Cancelado", short: "Cancelado", tone: "danger" },
};

export function statusLabel(status: string): string {
  return STATUS_META[status]?.label ?? status;
}

export const PAYMENT_LABELS: Record<string, string> = {
  card: "Tarjeta en línea",
  cash: "Efectivo contra entrega",
  transfer: "Transferencia",
};

export const MODE_LABELS: Record<string, string> = {
  platform: "Delivery Al Tiro",
  own: "Delivery del local",
  pickup: "Retiro en local",
};

export function initials(name: string | null | undefined): string {
  if (!name) return "AT";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join("");
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
