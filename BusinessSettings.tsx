import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Info, Save } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { PanelHeading } from "@/components/app/PanelShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type Form = {
  name: string;
  tagline: string;
  description: string;
  phone: string;
  deliveryEnabled: boolean;
  deliveryFee: number;
  deliveryRadiusKm: number;
  ownDelivery: boolean;
  pickupEnabled: boolean;
  minOrder: number;
  prepTimeMin: number;
  hours: string;
};

export default function BusinessSettings() {
  const { refresh } = useSession();
  const utils = trpc.useUtils();
  const overview = trpc.commerce.overview.useQuery();
  const business = overview.data?.business;
  const [form, setForm] = useState<Form | null>(null);

  useEffect(() => {
    if (!business) return;
    setForm({
      name: business.name,
      tagline: business.tagline ?? "",
      description: business.description ?? "",
      phone: business.phone ?? "",
      deliveryEnabled: business.deliveryEnabled,
      deliveryFee: business.deliveryFee,
      deliveryRadiusKm: Number(business.deliveryRadiusKm),
      ownDelivery: business.ownDelivery,
      pickupEnabled: business.pickupEnabled,
      minOrder: business.minOrder,
      prepTimeMin: business.prepTimeMin,
      hours: business.hours ?? "",
    });
  }, [business]);

  const save = trpc.commerce.updateSettings.useMutation({
    onSuccess: async () => {
      toast.success("Ajustes guardados");
      await Promise.all([utils.commerce.overview.invalidate(), utils.catalog.home.invalidate(), refresh()]);
    },
    onError: err => toast.error(err.message),
  });

  if (!form) return <div className="h-64 animate-pulse rounded-2xl bg-muted" />;

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm(current => (current ? { ...current, [key]: value } : current));

  return (
    <div className="space-y-4">
      <PanelHeading title="Ajustes del comercio" subtitle="Datos visibles y reglas de despacho" />

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">Datos del local</h2>
        <div>
          <label className="text-[11px] font-medium text-muted-foreground" htmlFor="name">Nombre</label>
          <Input id="name" value={form.name} onChange={e => set("name", e.target.value)} />
        </div>
        <div>
          <label className="text-[11px] font-medium text-muted-foreground" htmlFor="tagline">Frase corta</label>
          <Input id="tagline" value={form.tagline} onChange={e => set("tagline", e.target.value)} placeholder="Ej: Picada de barrio desde 1998" />
        </div>
        <div>
          <label className="text-[11px] font-medium text-muted-foreground" htmlFor="description">Descripción</label>
          <Textarea id="description" value={form.description} onChange={e => set("description", e.target.value)} className="min-h-20" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] font-medium text-muted-foreground" htmlFor="phone">Teléfono</label>
            <Input id="phone" value={form.phone} onChange={e => set("phone", e.target.value)} />
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground" htmlFor="hours">Horario</label>
            <Input id="hours" value={form.hours} onChange={e => set("hours", e.target.value)} placeholder="Lun-Sáb 12:00-22:00" />
          </div>
        </div>
        <p className="flex items-start gap-1.5 rounded-xl bg-muted p-2.5 text-[11px] text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          Dirección: {business?.addressLine}, {business?.zone}. Si necesitas cambiarla, escríbenos a soporte.
        </p>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <h2 className="text-sm font-bold">Despacho y tiempos</h2>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Delivery disponible</span>
          <input type="checkbox" checked={form.deliveryEnabled} onChange={e => set("deliveryEnabled", e.target.checked)} />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Reparto con repartidor propio (no Al Tiro)</span>
          <input type="checkbox" checked={form.ownDelivery} onChange={e => set("ownDelivery", e.target.checked)} />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Permitir retiro en local</span>
          <input type="checkbox" checked={form.pickupEnabled} onChange={e => set("pickupEnabled", e.target.checked)} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] font-medium text-muted-foreground" htmlFor="fee">Costo de despacho</label>
            <Input id="fee" type="number" min={0} step={100} value={form.deliveryFee} onChange={e => set("deliveryFee", Number(e.target.value))} />
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground" htmlFor="radius">Radio de cobertura (km)</label>
            <Input id="radius" type="number" min={0.5} max={20} step={0.5} value={form.deliveryRadiusKm} onChange={e => set("deliveryRadiusKm", Number(e.target.value))} />
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground" htmlFor="min">Pedido mínimo</label>
            <Input id="min" type="number" min={0} step={500} value={form.minOrder} onChange={e => set("minOrder", Number(e.target.value))} />
          </div>
          <div>
            <label className="text-[11px] font-medium text-muted-foreground" htmlFor="prep">Preparación (min)</label>
            <Input id="prep" type="number" min={5} max={120} step={5} value={form.prepTimeMin} onChange={e => set("prepTimeMin", Number(e.target.value))} />
          </div>
        </div>
      </section>

      <Button
        className="w-full rounded-full"
        disabled={save.isPending || form.name.trim().length < 2}
        onClick={() =>
          save.mutate({
            name: form.name.trim(),
            tagline: form.tagline.trim() || null,
            description: form.description.trim() || null,
            phone: form.phone.trim() || undefined,
            deliveryEnabled: form.deliveryEnabled,
            deliveryFee: Math.round(form.deliveryFee),
            deliveryRadiusKm: form.deliveryRadiusKm,
            ownDelivery: form.ownDelivery,
            pickupEnabled: form.pickupEnabled,
            minOrder: Math.round(form.minOrder),
            prepTimeMin: Math.round(form.prepTimeMin),
            hours: form.hours.trim() || null,
          })
        }
      >
        <Save className="size-4" /> Guardar ajustes
      </Button>
    </div>
  );
}
