import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Bike, Building2, Loader2, ShieldCheck, ShoppingBag, Sparkles } from "lucide-react";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { Logo } from "@/components/app/Bits";
import { Button } from "@/components/ui/button";

const PERSONAS = [
  {
    key: "cliente" as const,
    title: "Cliente",
    name: "Camila",
    description: "Pide a tu picada favorita y sigue el pedido.",
    icon: ShoppingBag,
  },
  {
    key: "negocio" as const,
    title: "Comercio",
    name: "La Picada del Puerto",
    description: "Recibe pedidos y administra tu menú desde el teléfono.",
    icon: Building2,
  },
  {
    key: "repartidor" as const,
    title: "Repartidor",
    name: "Matías",
    description: "Toma entregas, comparte ubicación y confirma con código.",
    icon: Bike,
  },
  {
    key: "admin" as const,
    title: "Administración",
    name: "Equipo Al Tiro",
    description: "Supervisa operación, pagos y soporte.",
    icon: ShieldCheck,
  },
];

export default function Login() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const { user, loading } = useSession();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const next = new URLSearchParams(search).get("next");

  const utils = trpc.useUtils();
  const demoLogin = trpc.auth.demoLogin.useMutation({
    onSuccess: async data => {
      await utils.invalidate();
      navigate(next || data.redirect);
    },
    onError: err => {
      setBusy(null);
      setError(err.message);
    },
  });

  useEffect(() => {
    if (!loading && user) navigate(next || "/");
  }, [loading, user, navigate, next]);

  return (
    <div className="min-h-screen bg-background">
      <div className="relative overflow-hidden bg-primary px-5 pb-16 pt-6 text-primary-foreground">
        <div className="street-pattern absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-lg">
          <Logo size={38} />
          <h1 className="mt-8 font-display text-3xl font-extrabold leading-tight">
            Tu barrio,<br />al tiro.
          </h1>
          <p className="mt-2 max-w-sm text-sm text-white/85">
            Pide a restaurantes, almacenes, panaderías y tiendas de mascotas de Quillota. Precio, despacho y hora
            visibles antes de confirmar.
          </p>
          <div className="mt-5 flex items-center gap-2 text-xs text-white/75">
            <Sparkles className="size-4" />
            Una plataforma, cuatro experiencias: cliente, comercio, repartidor y administración.
          </div>
        </div>
      </div>

      <div className="mx-auto -mt-10 max-w-lg px-4 pb-16">
        <div className="card-surface p-5">
          <h2 className="font-display text-lg font-bold">Entra a tu cuenta</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Usa tu cuenta Manus para identificarte. También puedes recorrer la app con un perfil de demostración.
          </p>
          <Button
            onClick={() => startLogin()}
            className="mt-4 h-12 w-full rounded-full text-sm font-semibold"
          >
            Continuar con Manus
          </Button>
          {error && <p className="mt-3 rounded-xl bg-red-50 p-2 text-xs text-red-700">{error}</p>}
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-px flex-1 bg-border" />
            <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Acceso de demostración
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>
          <div className="grid gap-2.5">
            {PERSONAS.map(persona => {
              const Icon = persona.icon;
              const isBusy = busy === persona.key;
              return (
                <button
                  key={persona.key}
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    setError(null);
                    setBusy(persona.key);
                    demoLogin.mutate({ persona: persona.key });
                  }}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 text-left transition-colors hover:border-primary/40 hover:bg-primary/[0.03] disabled:opacity-60"
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    {isBusy ? <Loader2 className="size-5 animate-spin" /> : <Icon className="size-5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="text-sm font-bold">{persona.title}</span>
                      <span className="truncate text-[11px] text-muted-foreground">{persona.name}</span>
                    </span>
                    <span className="block text-xs text-muted-foreground">{persona.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
            Las cuentas de demostración usan datos reales dentro de esta versión: los pedidos que crees se verán en
            los otros perfiles y en la base de datos del proyecto.
          </p>
        </div>

        <div className="mt-8 rounded-2xl border border-dashed border-border p-4 text-center text-sm">
          <p className="font-semibold">¿Tienes un negocio o quieres repartir?</p>
          <p className="mt-1 text-xs text-muted-foreground">Súmate a Al Tiro y te contactamos para activar tu cuenta.</p>
          <Link href="/unete" className="mt-2 inline-block text-sm font-semibold text-primary">
            Quiero sumarme →
          </Link>
        </div>
      </div>
    </div>
  );
}
