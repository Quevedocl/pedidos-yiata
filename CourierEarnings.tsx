import { trpc } from "@/lib/trpc";
import { clp, dateOf } from "@/lib/format";
import { Stat } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";

export default function CourierEarnings() {
  const earnings = trpc.courier.earnings.useQuery();
  const dashboard = trpc.courier.dashboard.useQuery(undefined, { refetchInterval: 30_000 });

  return (
    <div className="space-y-5">
      <PanelHeading title="Ganancias" subtitle="Pagos por entrega y propinas" />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Stat label="Total histórico" value={clp(earnings.data?.total ?? 0)} tone="success" />
        <Stat label="Entregas" value={earnings.data?.deliveries ?? 0} />
        <Stat label="Hoy" value={clp(dashboard.data?.today.total ?? 0)} hint={`${dashboard.data?.today.count ?? 0} entregas`} />
        <Stat label="Por cobrar" value={clp(dashboard.data?.pendingPayment ?? 0)} hint="Entregas en curso" tone="warning" />
      </div>

      <section>
        <h2 className="mb-2 text-sm font-bold">Últimos 14 días</h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {(earnings.data?.rows.length ?? 0) === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aún no tienes entregas completadas.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-[10px] uppercase tracking-wide text-muted-foreground">
                  <th className="p-3 font-semibold">Día</th>
                  <th className="p-3 text-right font-semibold">Entregas</th>
                  <th className="p-3 text-right font-semibold">Base</th>
                  <th className="p-3 text-right font-semibold">Propinas</th>
                  <th className="p-3 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody>
                {earnings.data?.rows.map(row => (
                  <tr key={row.day} className="border-b border-border/60 last:border-0">
                    <td className="p-3">{dateOf(row.day)}</td>
                    <td className="p-3 text-right tabular">{row.count}</td>
                    <td className="p-3 text-right tabular">{clp(row.total)}</td>
                    <td className="p-3 text-right tabular">{clp(row.tips)}</td>
                    <td className="p-3 text-right font-bold tabular">{clp(Number(row.total) + Number(row.tips))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 text-xs text-muted-foreground">
        <p className="text-sm font-bold text-foreground">¿Cómo se paga?</p>
        <p className="mt-1">
          Al Tiro calcula tu pago con una base por entrega más un monto por kilómetro recorrido, y suma la propina
          completa del cliente. Administración cierra las liquidaciones por período y las registra en el panel
          financiero; el pago se coordina con tu equipo.
        </p>
      </section>
    </div>
  );
}
