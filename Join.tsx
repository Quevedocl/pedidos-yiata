import { useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import { Bike, Building2, CheckCircle2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { PageHeader } from "@/components/app/Bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const ZONES = ["Centro", "Arrau", "San Pedro", "Miraflores", "El Boco", "Los Llanos"];
const CATEGORIES = ["restaurantes", "panaderias", "almacenes", "mascotas", "cafes", "otras"];

export default function Join() {
  const { user, business, courier, loading } = useSession();
  const [tab, setTab] = useState<"comercio" | "repartidor">("comercio");
  const [businessForm, setBusinessForm] = useState({
    name: "",
    category: "restaurantes",
    addressLine: "",
    zone: "Centro",
    phone: "",
    description: "",
  });
  const [courierForm, setCourierForm] = useState({ vehicle: "bici", zone: "Centro", phone: "" });
  const utils = trpc.useUtils();

  const registerBusiness = trpc.auth.registerBusiness.useMutation({
    onSuccess: async () => {
      toast.success("Solicitud enviada. Te avisamos al aprobarla.");
      await utils.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const registerCourier = trpc.auth.registerCourier.useMutation({
    onSuccess: async () => {
      toast.success("Solicitud enviada. Revisaremos tus datos.");
      await utils.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  if (loading) return <div className="h-40 animate-pulse rounded-3xl bg-muted" />;

  if (!user) {
    return (
      <div className="space-y-4">
        <PageHeader title="Súmate a Al Tiro" back="/" />
        <div className="card-surface p-6 text-center">
          <h2 className="font-display text-xl font-bold">Primero crea tu cuenta</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Usamos tu cuenta para contactarte y activar tu panel de comercio o repartidor.
          </p>
          <Link
            href="/login?next=/unete"
            className="mt-4 inline-block rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            Entrar
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader title="Súmate a Al Tiro" subtitle="Comercio o reparto en Quillota" back="/" />

      <div className="grid grid-cols-2 gap-2 rounded-full bg-muted p-1">
        {(["comercio", "repartidor"] as const).map(value => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-full py-2 text-sm font-semibold capitalize",
              tab === value ? "bg-card shadow-sm" : "text-muted-foreground",
            )}
          >
            {value === "comercio" ? <Building2 className="size-4" /> : <Bike className="size-4" />}
            {value}
          </button>
        ))}
      </div>

      {tab === "comercio" && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
          {business ? (
            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="size-4 text-emerald-600" /> Ya tienes un comercio registrado
              </p>
              <p className="text-muted-foreground">{business.name}</p>
              <p className="text-xs">
                Estado:{" "}
                <strong className={business.status === "active" ? "text-emerald-700" : "text-amber-700"}>
                  {business.status === "active" ? "Aprobado" : business.status === "pending" ? "En revisión" : "Suspendido"}
                </strong>
              </p>
              {business.status === "active" && (
                <Link href="/negocio" className="inline-block rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">
                  Ir a mi panel
                </Link>
              )}
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Cuéntanos de tu negocio. Revisamos la información y activamos tu local con menú, pedidos y liquidaciones.
              </p>
              <Input value={businessForm.name} onChange={e => setBusinessForm(f => ({ ...f, name: e.target.value }))} placeholder="Nombre del comercio" />
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-2 text-sm capitalize"
                  value={businessForm.category}
                  onChange={e => setBusinessForm(f => ({ ...f, category: e.target.value }))}
                >
                  {CATEGORIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                  value={businessForm.zone}
                  onChange={e => setBusinessForm(f => ({ ...f, zone: e.target.value }))}
                >
                  {ZONES.map(z => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>
              </div>
              <Input value={businessForm.addressLine} onChange={e => setBusinessForm(f => ({ ...f, addressLine: e.target.value }))} placeholder="Dirección del local" />
              <Input value={businessForm.phone} onChange={e => setBusinessForm(f => ({ ...f, phone: e.target.value }))} placeholder="Teléfono de contacto" />
              <Textarea
                value={businessForm.description}
                onChange={e => setBusinessForm(f => ({ ...f, description: e.target.value }))}
                placeholder="¿Qué vendes? ¿Tienes delivery propio?"
                className="min-h-20"
              />
              <Button
                className="w-full rounded-full"
                disabled={registerBusiness.isPending || businessForm.name.length < 3 || businessForm.phone.length < 6 || businessForm.addressLine.length < 5}
                onClick={() => registerBusiness.mutate(businessForm)}
              >
                Enviar solicitud
              </Button>
            </>
          )}
        </section>
      )}

      {tab === "repartidor" && (
        <section className="space-y-3 rounded-2xl border border-border bg-card p-4">
          {courier ? (
            <div className="space-y-2 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="size-4 text-emerald-600" /> Ya tienes una cuenta de repartidor
              </p>
              <p className="text-xs">
                Estado: <strong>{courier.status === "active" ? "Aprobado" : courier.status === "pending" ? "En revisión" : "Suspendido"}</strong>
              </p>
              {courier.status === "active" && (
                <Link href="/repartidor" className="inline-block rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground">
                  Ir a repartir
                </Link>
              )}
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground">
                Debes ser mayor de 18 años. Revisamos tu identidad antes de activar la cuenta. La app comparte tu
                ubicación solo durante una entrega activa.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                  value={courierForm.vehicle}
                  onChange={e => setCourierForm(f => ({ ...f, vehicle: e.target.value }))}
                >
                  <option value="bici">Bicicleta</option>
                  <option value="moto">Moto</option>
                  <option value="auto">Auto</option>
                  <option value="pie">A pie</option>
                </select>
                <select
                  className="h-9 rounded-md border border-input bg-transparent px-2 text-sm"
                  value={courierForm.zone}
                  onChange={e => setCourierForm(f => ({ ...f, zone: e.target.value }))}
                >
                  {ZONES.map(z => (
                    <option key={z} value={z}>{z}</option>
                  ))}
                </select>
              </div>
              <Input value={courierForm.phone} onChange={e => setCourierForm(f => ({ ...f, phone: e.target.value }))} placeholder="Teléfono de contacto" />
              <Button
                className="w-full rounded-full"
                disabled={registerCourier.isPending || courierForm.phone.length < 6}
                onClick={() =>
                  registerCourier.mutate({
                    vehicle: courierForm.vehicle as "bici" | "moto" | "auto" | "pie",
                    zone: courierForm.zone,
                    phone: courierForm.phone,
                  })
                }
              >
                Enviar solicitud
              </Button>
            </>
          )}
        </section>
      )}
    </div>
  );
}
