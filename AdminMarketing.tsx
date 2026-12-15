import { useState } from "react";
import { toast } from "sonner";
import { Percent, Plus, Ticket } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { clp, dateOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PanelHeading } from "@/components/app/PanelShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function AdminMarketing() {
  const utils = trpc.useUtils();
  const coupons = trpc.admin.coupons.useQuery();
  const businesses = trpc.admin.businesses.useQuery({ status: "active" });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    code: "",
    kind: "percent" as "percent" | "fixed",
    value: 15,
    minSubtotal: 8000,
    maxUses: 200,
    businessId: "",
  });

  const create = trpc.admin.createCoupon.useMutation({
    onSuccess: async () => {
      toast.success("Cupón creado");
      setOpen(false);
      setForm({ code: "", kind: "percent", value: 15, minSubtotal: 8000, maxUses: 200, businessId: "" });
      await utils.admin.coupons.invalidate();
    },
    onError: err => toast.error(err.message),
  });
  const toggle = trpc.admin.toggleCoupon.useMutation({
    onSuccess: async () => utils.admin.coupons.invalidate(),
    onError: err => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <PanelHeading
        title="Marketing"
        subtitle="Cupones y promociones"
        action={
          <Button size="sm" className="rounded-full" onClick={() => setOpen(true)}>
            <Plus className="size-3.5" /> Cupón
          </Button>
        }
      />

      <div className="grid gap-3 md:grid-cols-2">
        {coupons.data?.map(coupon => {
          const business = businesses.data?.find(row => row.business.id === coupon.businessId)?.business;
          return (
            <article key={coupon.id} className="rounded-2xl border border-dashed border-primary/40 bg-primary/[0.03] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-lg font-extrabold tracking-wide text-primary">{coupon.code}</p>
                  <p className="text-xs text-muted-foreground">
                    {coupon.kind === "percent" ? `${coupon.value}% de descuento` : `${clp(coupon.value)} de descuento`}
                    {coupon.minSubtotal > 0 ? ` · desde ${clp(coupon.minSubtotal)}` : ""}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {business ? `Solo ${business.name}` : "Todos los comercios"} · usado {coupon.uses}/{coupon.maxUses} ·{" "}
                    {dateOf(coupon.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggle.mutate({ id: coupon.id, active: !coupon.active })}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[10px] font-bold",
                    coupon.active ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground",
                  )}
                >
                  {coupon.active ? "Activo" : "Inactivo"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {!coupons.isLoading && (coupons.data?.length ?? 0) === 0 && (
        <p className="flex items-center gap-2 rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
          <Ticket className="size-4" /> No hay cupones creados.
        </p>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo cupón</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Input
              value={form.code}
              onChange={e => setForm(f => ({ ...f, code: e.target.value.toUpperCase() }))}
              placeholder="Código (ej: BIENVENIDA)"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                value={form.kind}
                onChange={e => setForm(f => ({ ...f, kind: e.target.value as "percent" | "fixed" }))}
              >
                <option value="percent">Porcentaje</option>
                <option value="fixed">Monto fijo</option>
              </select>
              <div className="relative">
                <Input
                  type="number"
                  min={1}
                  value={form.value}
                  onChange={e => setForm(f => ({ ...f, value: Number(e.target.value) }))}
                  className="pr-8"
                />
                <Percent className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground" htmlFor="min">Compra mínima</label>
                <Input id="min" type="number" min={0} step={500} value={form.minSubtotal} onChange={e => setForm(f => ({ ...f, minSubtotal: Number(e.target.value) }))} />
              </div>
              <div>
                <label className="text-[11px] text-muted-foreground" htmlFor="uses">Usos máximos</label>
                <Input id="uses" type="number" min={1} value={form.maxUses} onChange={e => setForm(f => ({ ...f, maxUses: Number(e.target.value) }))} />
              </div>
            </div>
            <select
              className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
              value={form.businessId}
              onChange={e => setForm(f => ({ ...f, businessId: e.target.value }))}
            >
              <option value="">Todos los comercios</option>
              {businesses.data?.map(row => (
                <option key={row.business.id} value={row.business.id}>{row.business.name}</option>
              ))}
            </select>
          </div>
          <Button
            disabled={form.code.trim().length < 3 || create.isPending || form.value < 1}
            onClick={() =>
              create.mutate({
                code: form.code.trim(),
                kind: form.kind,
                value: Math.round(form.value),
                minSubtotal: Math.round(form.minSubtotal),
                maxUses: Math.round(form.maxUses),
                businessId: form.businessId ? Number(form.businessId) : null,
              })
            }
          >
            Crear cupón
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
