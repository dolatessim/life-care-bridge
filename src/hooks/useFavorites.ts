import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export const useFavorites = () => {
  const { user } = useAuth();
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const fetchFavorites = useCallback(async () => {
    if (!user) { setFavoriteIds(new Set()); return; }
    setLoading(true);
    const { data } = await (supabase as any)
      .from("favorites")
      .select("service_id")
      .eq("user_id", user.id);
    setFavoriteIds(new Set((data || []).map((f: any) => f.service_id)));
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchFavorites(); }, [fetchFavorites]);

  const toggleFavorite = useCallback(async (serviceId: string) => {
    if (!user) return false;
    const isFav = favoriteIds.has(serviceId);
    if (isFav) {
      await (supabase as any).from("favorites").delete().eq("user_id", user.id).eq("service_id", serviceId);
      setFavoriteIds((prev) => { const n = new Set(prev); n.delete(serviceId); return n; });
    } else {
      await (supabase as any).from("favorites").insert({ user_id: user.id, service_id: serviceId });
      setFavoriteIds((prev) => new Set(prev).add(serviceId));
    }
    return !isFav;
  }, [user, favoriteIds]);

  return { favoriteIds, toggleFavorite, loading, refetch: fetchFavorites };
};
