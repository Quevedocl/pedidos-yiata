import { History } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp, dateOf, timeOf } from "@/lib/format";
import { EmptyState, StatusPill } from "@/components/app/Bits";
import { PanelHeading } from "@/components/app/PanelShell";

export default function CourierHistory() {
  const history = trpc.courier.history.useQuery();

  return (
    <div className="space-y-4">
      <PanelHeading title="Historial" subtitle="Tus últimas entregas" />
      {history.isLoading && <div className="h-40 animate-pulse rounded-2xl bg-muted" />}
      {!history.isLoading && (history.data?.length ?? 0) === 0 && (
        <EmptyState icon={<History className="size-5" />} title="Aún no tienes entregas" description="Cuando completes tu primera entrega aparecerá aquí." />
      )}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {history.data?.map(row => (
            <li key={row.order.id} className="flex items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  {row.order.code} · {row.businessName}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {dateOf(row.order.deliveredAt ?? row.order.createdAt)} · {timeOf(row.order.deliveredAt ?? row.order.createdAt)} ·{" "}
                  {row.order.addressLine}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold tabular">{clp(row.order.courierFee + row.order.tip)}</p>
                <StatusPill status={row.order.status} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
