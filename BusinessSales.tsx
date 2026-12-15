import { Banknote, CalendarDays, ReceiptText, TrendingUp } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp, dateOf, timeOf } from "@/lib/format";
import { EmptyState, Stat } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";

export default function BusinessSales() {
  const sales = trpc.commerce.sales.useQuery(undefined, { refetchInterval: 30_000 });
  const summary = sales.data?.summary;

  return (
    <div className="space-y-5">
      <PanelHeading title="Ventas" subtitle="Lo que vendiste, comisión y liquidaciones" />

      {sales.isLoading && <div className="h-32 animate-pulse rounded-2xl bg-muted" />}

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat label="Hoy · bruto" value={clp(summary.gross)} hint={`${summary.delivered} entregados`} tone="primary" />
            <Stat label="Hoy · neto" value={clp(summary.net)} hint={`Comisión ${clp(summary.commission)}`} />
            <Stat label="7 días" value={clp(summary.weekGross)} hint={`Neto ${clp(summary.weekNet)}`} icon={<TrendingUp className="size-4 opacity-70" />} />
            <Stat label="30 días" value={clp(summary.monthGross)} hint={`Neto ${clp(summary.monthNet)}`} icon={<CalendarDays className="size-4 opacity-70" />} />
          </div>

          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-amber-900">
              <Banknote className="size-4" /> Por liquidar
            </p>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-[10px] uppercase text-amber-800/80">Pedidos</p>
                <p className="font-display text-lg font-bold tabular">{sales.data?.pending.count ?? 0}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-amber-800/80">Bruto</p>
                <p className="font-display text-lg font-bold tabular">{clp(sales.data?.pending.gross ?? 0)}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-amber-800/80">A recibir</p>
                <p className="font-display text-lg font-bold tabular text-emerald-700">{clp(sales.data?.pending.net ?? 0)}</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-amber-900/80">
              Al Tiro liquida a los comercios por período. Cuando administración cree tu liquidación, aparecerá aquí.
            </p>
          </section>
        </>
      )}

      <section>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-bold">
          <ReceiptText className="size-4 text-primary" /> Últimos pedidos entregados
        </h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {(sales.data?.delivered.length ?? 0) === 0 ? (
            <div className="p-4">
              <EmptyState title="Aún no tienes pedidos entregados" description="Las ventas aparecen aquí al cerrar cada pedido." />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {sales.data!.delivered.map(order => (
                <li key={order.id} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {order.code} <span className="font-normal text-muted-foreground">· {order.deliveryMode === "pickup" ? "Retiro" : order.deliveryMode === "own" ? "Reparto propio" : "Delivery"}</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {dateOf(order.deliveredAt ?? order.createdAt)} · {timeOf(order.deliveredAt ?? order.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular">{clp(order.subtotal)}</p>
                    <p className="text-[10px] text-muted-foreground">comisión {clp(order.commissionAmount)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold">Liquidaciones</h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          {(sales.data?.settlements.length ?? 0) === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Todavía no tienes liquidaciones registradas.</p>
          ) : (
            <ul className="divide-y divide-border">
              {sales.data!.settlements.map(item => (
                <li key={item.id} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">
                      {dateOf(item.periodStart)} — {dateOf(item.periodEnd)}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.ordersCount} pedidos · bruto {clp(item.gross)} · comisión {clp(item.commission)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular">{clp(item.net)}</p>
                    <span
                      className={
                        item.status === "paid"
                          ? "text-[10px] font-bold text-emerald-700"
                          : "text-[10px] font-bold text-amber-700"
                      }
                    >
                      {item.status === "paid" ? "Pagada" : "Pendiente"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
