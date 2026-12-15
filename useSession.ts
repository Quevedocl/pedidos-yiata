import { useCallback, useMemo } from "react";
import { trpc } from "@/lib/trpc";

export function useSession() {
  const utils = trpc.useUtils();
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: true,
    staleTime: 15_000,
  });

  const logoutMutation = trpc.auth.logout.useMutation({
    onSuccess: () => {
      utils.auth.me.setData(undefined, { user: null, business: null, courier: null, unread: 0 });
      utils.invalidate();
    },
  });

  const logout = useCallback(async () => {
    try {
      await logoutMutation.mutateAsync();
    } finally {
      utils.auth.me.setData(undefined, { user: null, business: null, courier: null, unread: 0 });
    }
  }, [logoutMutation, utils]);

  return useMemo(
    () => ({
      user: meQuery.data?.user ?? null,
      business: meQuery.data?.business ?? null,
      courier: meQuery.data?.courier ?? null,
      unread: meQuery.data?.unread ?? 0,
      loading: meQuery.isLoading,
      isAdmin: meQuery.data?.user?.role === "admin",
      refresh: () => meQuery.refetch(),
      logout,
    }),
    [meQuery.data, meQuery.isLoading, meQuery.refetch, logout],
  );
}
