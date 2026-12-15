import { KeyRound, ScrollText, ShieldCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { dateTimeOf, timeAgo } from "@/lib/format";
import { PanelHeading } from "@/components/app/PanelShell";

export default function AdminSecurity() {
  const audit = trpc.admin.audit.useQuery(undefined, { refetchInterval: 30_000 });
  const activity = trpc.admin.activity.useQuery();

  return (
    <div className="space-y-5">
      <PanelHeading title="Seguridad" subtitle="Auditoría y trazabilidad de acciones" />

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          {
            icon: KeyRound,
            title: "Sesiones",
            text: "Acceso por Manus OAuth o cuentas demo. La cookie de sesión es HttpOnly, SameSite=None y Secure en producción.",
          },
          {
            icon: ShieldCheck,
            title: "Permisos por rol",
            text: "Cliente, comercio, repartidor y administración operan con procedimientos separados que validan la propiedad de cada pedido.",
          },
          {
            icon: ScrollText,
            title: "Registro",
            text: "Cada cambio sensible (aprobaciones, cancelaciones, liquidaciones, cupones) queda en la bitácora con actor y fecha.",
          },
        ].map(card => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="rounded-2xl border border-border bg-card p-4">
              <Icon className="size-5 text-primary" />
              <p className="mt-2 text-sm font-bold">{card.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">{card.text}</p>
            </div>
          );
        })}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold">Bitácora de auditoría</h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {(audit.data?.length ?? 0) === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Todavía no hay acciones registradas.</p>
          ) : (
            <ul className="divide-y divide-border">
              {audit.data?.map(entry => (
                <li key={entry.id} className="flex items-start gap-3 p-3 text-xs">
                  <span className="mt-1 size-1.5 shrink-0 rounded-full bg-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {entry.action} <span className="font-normal text-muted-foreground">· {entry.entity}{entry.entityId ? ` #${entry.entityId}` : ""}</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {entry.actorName ?? "sistema"} · {dateTimeOf(entry.createdAt)}
                    </p>
                    {entry.detail && <p className="text-[11px] text-muted-foreground">{entry.detail}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold">Eventos de pedidos</h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <ul className="divide-y divide-border">
            {activity.data?.map(row => (
              <li key={row.event.id} className="flex items-center gap-3 p-2.5 text-xs">
                <span className="font-bold">{row.code}</span>
                <span className="flex-1 text-muted-foreground">
                  {row.event.status}
                  {row.event.note ? ` — ${row.event.note}` : ""}
                </span>
                <span className="text-[10px] text-muted-foreground">{timeAgo(row.event.createdAt)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
