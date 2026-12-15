import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import {
  Bike,
  Building2,
  ChevronRight,
  Headphones,
  LogOut,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
  Bell,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { cn } from "@/lib/utils";
import { dateTimeOf } from "@/lib/format";
import { EmptyState, LoadingBlock, RoleBadge } from "@/components/app/Bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const ZONES = ["Centro", "Arrau", "San Pedro", "Miraflores", "El Boco", "Los Llanos"];

type AddressForm = {
  id?: number;
  label: string;
  line1: string;
  details: string;
  zone: string;
  lat?: number;
  lng?: number;
};

const emptyAddress: AddressForm = { label: "Casa", line1: "", details: "", zone: "Centro" };

export default function Account() {
  const { user, business, courier, isAdmin, loading, logout, refresh } = useSession();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const [profileOpen, setProfileOpen] = useState(false);
  const [profile, setProfile] = useState({ name: "", phone: "", email: "" });
  const [addressOpen, setAddressOpen] = useState(false);
  const [addressForm, setAddressForm] = useState<AddressForm>(emptyAddress);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [ticket, setTicket] = useState({ subject: "", message: "" });
  const [notifyEnabled, setNotifyEnabled] = useState(false);

  const addresses = trpc.account.addresses.useQuery(undefined, { enabled: Boolean(user) });
  const tickets = trpc.account.tickets.useQuery(undefined, { enabled: Boolean(user) });

  const updateProfile = trpc.auth.updateProfile.useMutation({
    onSuccess: async () => {
      toast.success("Datos actualizados");
      setProfileOpen(false);
      await refresh();
    },
    onError: err => toast.error(err.message),
  });

  const saveAddress = trpc.account.createAddress.useMutation({
    onSuccess: async () => {
      toast.success("Dirección guardada");
      setAddressOpen(false);
      await addresses.refetch();
      await utils.catalog.home.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const editAddress = trpc.account.updateAddress.useMutation({
    onSuccess: async () => {
      toast.success("Dirección actualizada");
      setAddressOpen(false);
      await addresses.refetch();
      await utils.catalog.home.invalidate();
    },
    onError: err => toast.error(err.message),
  });

  const deleteAddress = trpc.account.deleteAddress.useMutation({
    onSuccess: async () => {
      toast.success("Dirección eliminada");
      await addresses.refetch();
      await utils.catalog.home.invalidate();
    },
  });

  const setDefault = trpc.account.setDefaultAddress.useMutation({
    onSuccess: async () => {
      toast.success("Dirección principal actualizada");
      await addresses.refetch();
      await utils.catalog.home.invalidate();
    },
  });

  const createTicket = trpc.account.createTicket.useMutation({
    onSuccess: async () => {
      toast.success("Soporte recibió tu mensaje");
      setTicketOpen(false);
      setTicket({ subject: "", message: "" });
      await tickets.refetch();
    },
    onError: err => toast.error(err.message),
  });

  useEffect(() => {
    if (user) setProfile({ name: user.name ?? "", phone: user.phone ?? "", email: user.email ?? "" });
  }, [user]);

  useEffect(() => {
    if (typeof Notification !== "undefined") setNotifyEnabled(Notification.permission === "granted");
  }, []);

  if (loading) return <LoadingBlock rows={4} />;
  if (!user) {
    return (
      <EmptyState
        icon={<UserRound className="size-5" />}
        title="Entra a tu cuenta"
        description="Administra tus direcciones, pedidos y preferencias."
        action={
          <Link href="/login?next=/cuenta" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            Entrar
          </Link>
        }
      />
    );
  }

  const panels = [
    business && {
      href: "/negocio",
      label: "Panel del comercio",
      hint: business.name,
      icon: Building2,
      status: business.status,
    },
    courier && {
      href: "/repartidor",
      label: "Panel del repartidor",
      hint: courier.status === "active" ? "Puedes conectarte a repartir" : "Cuenta en revisión",
      icon: Bike,
      status: courier.status,
    },
    isAdmin && {
      href: "/admin",
      label: "Administración",
      hint: "Operación, pagos y soporte",
      icon: ShieldCheck,
      status: "active",
    },
  ].filter(Boolean) as Array<{ href: string; label: string; hint: string; icon: typeof Bike; status: string }>;

  return (
    <div className="space-y-6">
      <section className="flex items-center gap-3">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground">
          {(user.name ?? "AT").slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate font-display text-xl font-extrabold">{user.name ?? "Mi cuenta"}</h1>
            {user.isDemo && <RoleBadge role="demo" />}
          </div>
          <p className="truncate text-xs text-muted-foreground">{user.phone ?? user.email ?? "Sin contacto"}</p>
        </div>
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => setProfileOpen(true)}>
          <Pencil className="size-3.5" /> Editar
        </Button>
      </section>

      {panels.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold">Tus paneles</h2>
          {panels.map(panel => {
            const Icon = panel.icon;
            return (
              <Link key={panel.href} href={panel.href} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{panel.label}</p>
                  <p className="truncate text-xs text-muted-foreground">{panel.hint}</p>
                </div>
                {panel.status === "pending" && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">En revisión</span>
                )}
                <ChevronRight className="size-4 text-muted-foreground" />
              </Link>
            );
          })}
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold">Direcciones</h2>
          <button
            type="button"
            onClick={() => {
              setAddressForm(emptyAddress);
              setAddressOpen(true);
            }}
            className="flex items-center gap-1 text-xs font-semibold text-primary"
          >
            <Plus className="size-3.5" /> Agregar
          </button>
        </div>
        <div className="space-y-2">
          {addresses.data?.map(address => (
            <div key={address.id} className="flex items-start gap-3 rounded-2xl border border-border bg-card p-3">
              <MapPin className="mt-0.5 size-4 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  {address.label}
                  {address.isDefault && <span className="rounded bg-muted px-1.5 py-0.5 text-[9px] font-bold uppercase">Principal</span>}
                </p>
                <p className="text-xs text-muted-foreground">{address.line1} · {address.zone}</p>
                {address.details && <p className="text-[11px] text-muted-foreground">{address.details}</p>}
                {!address.isDefault && (
                  <button
                    type="button"
                    onClick={() => setDefault.mutate({ id: address.id })}
                    className="mt-1 text-[11px] font-semibold text-primary"
                  >
                    Usar como principal
                  </button>
                )}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label="Editar dirección"
                  onClick={() => {
                    setAddressForm({
                      id: address.id,
                      label: address.label,
                      line1: address.line1,
                      details: address.details ?? "",
                      zone: address.zone,
                      lat: Number(address.lat),
                      lng: Number(address.lng),
                    });
                    setAddressOpen(true);
                  }}
                  className="flex size-8 items-center justify-center rounded-full border border-border"
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Eliminar dirección"
                  onClick={() => deleteAddress.mutate({ id: address.id })}
                  className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
          {addresses.data?.length === 0 && (
            <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
              Agrega tu primera dirección para pedir a domicilio.
            </p>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="size-4 text-primary" />
            <div>
              <p className="text-sm font-semibold">Notificaciones del navegador</p>
              <p className="text-[11px] text-muted-foreground">
                Avisos del estado del pedido, incluso con la app en segundo plano (si el navegador lo permite).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              if (typeof Notification === "undefined") {
                toast.error("Tu navegador no soporta notificaciones.");
                return;
              }
              const permission = await Notification.requestPermission();
              setNotifyEnabled(permission === "granted");
              toast[permission === "granted" ? "success" : "info"](
                permission === "granted" ? "Notificaciones activadas" : "No se activaron las notificaciones",
              );
            }}
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full transition-colors",
              notifyEnabled ? "bg-primary" : "bg-muted",
            )}
            aria-label="Activar notificaciones"
          >
            <span
              className={cn(
                "absolute top-0.5 size-5 rounded-full bg-white shadow transition-all",
                notifyEnabled ? "left-[22px]" : "left-0.5",
              )}
            />
          </button>
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold">Ayuda y soporte</h2>
          <button type="button" onClick={() => setTicketOpen(true)} className="flex items-center gap-1 text-xs font-semibold text-primary">
            <Headphones className="size-3.5" /> Nuevo caso
          </button>
        </div>
        <div className="space-y-2">
          {tickets.data?.map(t => (
            <div key={t.id} className="rounded-2xl border border-border bg-card p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold">{t.subject}</p>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-bold",
                    t.status === "resolved" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800",
                  )}
                >
                  {t.status === "resolved" ? "Resuelto" : t.status === "in_progress" ? "En revisión" : "Abierto"}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{t.message}</p>
              {t.response && (
                <p className="mt-2 rounded-xl bg-primary/5 p-2 text-xs text-primary">Respuesta: {t.response}</p>
              )}
              <p className="mt-1 text-[10px] text-muted-foreground">{dateTimeOf(t.createdAt)}</p>
            </div>
          ))}
          {tickets.data?.length === 0 && (
            <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">No tienes casos abiertos.</p>
          )}
        </div>
      </section>

      <section className="space-y-2 text-xs text-muted-foreground">
        <h2 className="text-sm font-bold text-foreground">Privacidad</h2>
        <p>
          Usamos tus datos solo para operar pedidos: nombre, contacto, direcciones y ubicación compartida por el
          repartidor durante la entrega. No guardamos datos de tarjetas y puedes pedir la eliminación de tu cuenta a
          soporte.
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="rounded-full"
          onClick={async () => {
            await logout();
            navigate("/login");
          }}
        >
          <LogOut className="size-4" /> Cerrar sesión
        </Button>
        {user.isDemo && (
          <Link href="/login" className="rounded-full border border-border px-4 py-2 text-sm font-medium">
            Cambiar de perfil demo
          </Link>
        )}
      </div>

      <Dialog open={profileOpen} onOpenChange={setProfileOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar mis datos</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Input value={profile.name} onChange={e => setProfile(p => ({ ...p, name: e.target.value }))} placeholder="Nombre" />
            <Input value={profile.phone} onChange={e => setProfile(p => ({ ...p, phone: e.target.value }))} placeholder="Teléfono" />
            <Input value={profile.email} onChange={e => setProfile(p => ({ ...p, email: e.target.value }))} placeholder="Email" />
          </div>
          <Button
            disabled={profile.name.trim().length < 2 || updateProfile.isPending}
            onClick={() => updateProfile.mutate({ name: profile.name, phone: profile.phone, email: profile.email })}
          >
            Guardar
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={addressOpen} onOpenChange={setAddressOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{addressForm.id ? "Editar dirección" : "Nueva dirección"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Input value={addressForm.label} onChange={e => setAddressForm(a => ({ ...a, label: e.target.value }))} placeholder="Etiqueta" />
            <Input value={addressForm.line1} onChange={e => setAddressForm(a => ({ ...a, line1: e.target.value }))} placeholder="Calle y número" />
            <Input value={addressForm.details} onChange={e => setAddressForm(a => ({ ...a, details: e.target.value }))} placeholder="Referencias" />
            <select
              className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm"
              value={addressForm.zone}
              onChange={e => setAddressForm(a => ({ ...a, zone: e.target.value }))}
            >
              {ZONES.map(z => (
                <option key={z} value={z}>{z}</option>
              ))}
            </select>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (!navigator.geolocation) {
                  toast.error("Sin soporte de ubicación.");
                  return;
                }
                navigator.geolocation.getCurrentPosition(
                  pos => {
                    setAddressForm(a => ({ ...a, lat: pos.coords.latitude, lng: pos.coords.longitude }));
                    toast.success("Ubicación capturada");
                  },
                  () => toast.error("No pudimos obtener tu ubicación."),
                  { enableHighAccuracy: true, timeout: 8000 },
                );
              }}
            >
              <MapPin className="size-3.5" /> Usar mi ubicación actual
            </Button>
            {addressForm.lat !== undefined && (
              <p className="text-[11px] text-muted-foreground">
                Coordenadas: {addressForm.lat.toFixed(5)}, {addressForm.lng?.toFixed(5)}
              </p>
            )}
          </div>
          <Button
            disabled={addressForm.line1.trim().length < 4 || saveAddress.isPending || editAddress.isPending}
            onClick={() => {
              const payload = {
                label: addressForm.label,
                line1: addressForm.line1,
                details: addressForm.details,
                zone: addressForm.zone,
                lat: addressForm.lat,
                lng: addressForm.lng,
              };
              if (addressForm.id) editAddress.mutate({ id: addressForm.id, ...payload });
              else saveAddress.mutate(payload);
            }}
          >
            Guardar dirección
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={ticketOpen} onOpenChange={setTicketOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo caso de soporte</DialogTitle>
          </DialogHeader>
          <Input value={ticket.subject} onChange={e => setTicket(t => ({ ...t, subject: e.target.value }))} placeholder="Asunto" />
          <Textarea
            value={ticket.message}
            onChange={e => setTicket(t => ({ ...t, message: e.target.value }))}
            placeholder="Cuéntanos qué pasó"
            className="min-h-24"
          />
          <Button
            disabled={ticket.subject.length < 4 || ticket.message.length < 10 || createTicket.isPending}
            onClick={() => createTicket.mutate({ subject: ticket.subject, message: ticket.message })}
          >
            Enviar
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
