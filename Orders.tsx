import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { ReceiptText, RotateCcw } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { useCart } from "@/lib/cart";
import { clp, dateTimeOf, timeOf } from "@/lib/format";
import { EmptyState, LoadingBlock, StatusPill } from "@/components/app/Bits";
import { Button } from "@/components/ui/button";

export default function Orders() {
  const { user, loading } = useSession();
  const [, navigate] = useLocation();
  const utils = trpc.useUtils();
  const { addItem, clear } = useCart();
  const orders = trpc.orders.mine.useQuery(undefined, {
    enabled: Boolean(user),
    refetchInterval: 15_000,
  });

  if (loading) return <LoadingBlock rows={4} />;
  if (!user) {
    return (
      <EmptyState
        icon={<ReceiptText className="size-5" />}
        title="Entra para ver tus pedidos"
        description="Tu historial, estados en vivo y comprobantes quedan en tu cuenta."
        action={
          <Link href="/login?next=/pedidos" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            Entrar
          </Link>
        }
      />
    );
  }

  const rows = orders.data ?? [];
  const active = rows.filter(r => !["delivered", "cancelled"].includes(r.order.status));
  const history = rows.filter(r => ["delivered", "cancelled"].includes(r.order.status));

  const repeat = async (id: number) => {
    try {
      const data = await utils.orders.repeat.fetch({ id });
      if (!data.business) return;
      clear();
      for (const item of data.items) {
        if (!item.productId) continue;
        addItem(
          {
            id: data.business.id,
            slug: data.business.slug,
            name: data.business.name,
            coverUrl: data.business.coverUrl,
            deliveryFee: data.business.deliveryFee,
            minOrder: data.business.minOrder,
            prepTimeMin: data.business.prepTimeMin,
          },
          {
            productId: item.productId,
            name: item.name,
            price: item.unitPrice,
            qty: item.qty,
            choices: [],
          },
        );
      }
      toast.success("Agregamos los productos a tu carrito");
      navigate("/checkout");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No pudimos repetir el pedido.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Pedidos</h1>
        <p className="text-xs text-muted-foreground">Sigue los activos y revisa tu historial.</p>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-bold">En curso</h2>
        {active.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-4 text-sm text-muted-foreground">
            No tienes pedidos activos.{" "}
            <Link href="/" className="font-semibold text-primary">
              Pide algo rico
            </Link>
            .
          </div>
        ) : (
          <div className="space-y-2">
            {active.map(row => (
              <Link
                key={row.order.id}
                href={`/pedido/${row.order.id}`}
                className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/[0.04] p-3"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-xs font-bold text-white">
                  {row.order.code.slice(-3)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{row.businessName}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.order.code} · {timeOf(row.order.createdAt)} · {clp(row.order.total)}
                  </p>
                </div>
                <StatusPill status={row.order.status} />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-bold">Historial</h2>
        {history.length === 0 ? (
          <p className="rounded-2xl bg-muted p-4 text-sm text-muted-foreground">Aún no hay pedidos completados.</p>
        ) : (
          <div className="space-y-2">
            {history.map(row => (
              <div key={row.order.id} className="rounded-2xl border border-border bg-card p-3">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">{row.businessName}</p>
                    <p className="text-xs text-muted-foreground">
                      {row.order.code} · {dateTimeOf(row.order.createdAt)}
                    </p>
                  </div>
                  <StatusPill status={row.order.status} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold tabular">{clp(row.order.total)}</span>
                  <div className="flex gap-2">
                    <Link
                      href={`/pedido/${row.order.id}`}
                      className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold"
                    >
                      Ver detalle
                    </Link>
                    {row.order.status === "delivered" && (
                      <Button size="sm" variant="outline" className="h-auto rounded-full px-3 py-1.5 text-xs" onClick={() => repeat(row.order.id)}>
                        <RotateCcw className="size-3.5" /> Volver a pedir
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
