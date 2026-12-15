import { Link } from "wouter";
import { Heart } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useSession } from "@/hooks/useSession";
import { BusinessCard } from "@/components/app/BusinessCard";
import { EmptyState, LoadingBlock } from "@/components/app/Bits";

export default function Favorites() {
  const { user, loading } = useSession();
  const utils = trpc.useUtils();
  const favorites = trpc.catalog.favorites.useQuery(undefined, { enabled: Boolean(user) });
  const toggle = trpc.catalog.toggleFavorite.useMutation({
    onSuccess: () => {
      utils.catalog.favorites.invalidate();
      utils.catalog.business.invalidate();
    },
  });

  if (loading) return <LoadingBlock rows={3} />;
  if (!user) {
    return (
      <EmptyState
        icon={<Heart className="size-5" />}
        title="Tus favoritos te esperan"
        description="Entra a tu cuenta para guardar tus comercios de confianza."
        action={
          <Link href="/login?next=/favoritos" className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground">
            Entrar
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Favoritos</h1>
        <p className="text-xs text-muted-foreground">Tus locales de siempre, a un toque.</p>
      </div>
      {favorites.isLoading ? (
        <LoadingBlock rows={3} />
      ) : favorites.data?.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.data.map(business => (
            <BusinessCard
              key={business.id}
              business={business}
              favorite
              onToggleFavorite={() => toggle.mutate({ businessId: business.id })}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Heart className="size-5" />}
          title="Todavía no guardas comercios"
          description="Toca el corazón en un comercio para tenerlo a mano."
          action={
            <Link href="/" className="text-sm font-semibold text-primary">
              Explorar comercios
            </Link>
          }
        />
      )}
    </div>
  );
}
