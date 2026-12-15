import { useState } from "react";
import { Search, Users } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp, dateOf, normalizeText } from "@/lib/format";
import { PanelHeading } from "@/components/app/PanelShell";
import { Input } from "@/components/ui/input";

export default function AdminCustomers() {
  const [term, setTerm] = useState("");
  const customers = trpc.admin.customers.useQuery();
  const text = normalizeText(term.trim());
  const rows = (customers.data ?? []).filter(row => {
    if (!text) return true;
    return [row.user.name, row.user.email, row.user.phone].some(value => value && normalizeText(value).includes(text));
  });

  return (
    <div className="space-y-4">
      <PanelHeading title="Clientes" subtitle="Cuentas y consumo acumulado" />

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={term}
          onChange={e => setTerm(e.target.value)}
          placeholder="Buscar por nombre, email o teléfono"
          className="h-11 rounded-full pl-10"
        />
      </div>

      {customers.isLoading && <div className="h-40 animate-pulse rounded-2xl bg-muted" />}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-[10px] uppercase tracking-wide text-muted-foreground">
              <th className="p-3 font-semibold">Cliente</th>
              <th className="p-3 font-semibold">Contacto</th>
              <th className="p-3 text-right font-semibold">Pedidos</th>
              <th className="p-3 text-right font-semibold">Total gastado</th>
              <th className="p-3 text-right font-semibold">Último pedido</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.user.id} className="border-b border-border/60 last:border-0">
                <td className="p-3">
                  <p className="font-semibold">{row.user.name ?? "Sin nombre"}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {row.user.isDemo ? "Demostración" : "Manus"} · {dateOf(row.user.createdAt)}
                  </p>
                </td>
                <td className="p-3 text-xs text-muted-foreground">
                  <p>{row.user.phone ?? "—"}</p>
                  <p className="truncate">{row.user.email ?? ""}</p>
                </td>
                <td className="p-3 text-right tabular">{Number(row.orderCount)}</td>
                <td className="p-3 text-right font-semibold tabular">{clp(Number(row.totalSpent))}</td>
                <td className="p-3 text-right text-xs text-muted-foreground">{dateOf(row.lastOrder)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!customers.isLoading && rows.length === 0 && (
          <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
            <Users className="size-4" /> No encontramos clientes con ese criterio.
          </p>
        )}
      </div>
    </div>
  );
}
