import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites } from "@/hooks/useFavorites";
import ServiceCard from "@/components/ServiceCard";
import FavoriteButton from "@/components/FavoriteButton";
import { Heart } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

interface FavService {
  id: string;
  name: string;
  description: string;
  price: number;
  duration_minutes: number;
  category: string;
  professionalName: string;
  professionalTitle: string;
  location: string;
}

type ProfRow = {
  id: string | null;
  user_id: string | null;
  title: string | null;
  location: string | null;
};

const Favorites = () => {
  const { user } = useAuth();
  const { favoriteIds, toggleFavorite } = useFavorites();
  const [services, setServices] = useState<FavService[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFavServices = async () => {
      if (!user || favoriteIds.size === 0) {
        setServices([]);
        setLoading(false);
        return;
      }
      const ids = Array.from(favoriteIds);
      const { data } = await supabase
        .from("services")
        .select("id, name, description, price, duration_minutes, category, professional_id")
        .in("id", ids);

      if (data) {
        const profIds = [...new Set(data.map((s) => s.professional_id).filter(Boolean))];
        const { data: profs } = await supabase
          .from("professional_profiles_public")
          .select("id, user_id, title, location")
          .in("id", profIds);
        const profMap = new Map((profs ?? []).map((p) => [p.id, p]));

        const userIds = [...new Set((profs ?? []).map((p) => p.user_id).filter((x): x is string => !!x))];
        const { data: profiles } = await supabase
          .from("profiles_public")
          .select("user_id, full_name")
          .in("user_id", userIds);
        const profileMap = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name]));

        setServices(
          data.map((s) => {
            const prof = (profMap.get(s.professional_id) ?? {}) as Partial<ProfRow>;
            return {
              id: s.id,
              name: s.name,
              description: s.description || "",
              price: Number(s.price),
              duration_minutes: s.duration_minutes,
              category: s.category,
              professionalName: profileMap.get(prof.user_id ?? "") || "Professional",
              professionalTitle: prof.title || "",
              location: prof.location || "",
            };
          })
        );
      }
      setLoading(false);
    };
    fetchFavServices();
  }, [user, favoriteIds]);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="mb-10">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary">My Wishlist</p>
          <h1 className="mb-2 text-3xl font-bold font-display">Saved Services</h1>
          <p className="text-muted-foreground">Services you've saved for later</p>
        </div>

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : services.length === 0 ? (
          <div className="py-24 text-center">
            <Heart className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <p className="mb-2 text-lg font-medium text-muted-foreground">No saved services yet</p>
            <p className="mb-6 text-sm text-muted-foreground">Browse services and tap the heart icon to save them here.</p>
            <Link to="/services">
              <Button>Browse Services</Button>
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => (
              <div key={s.id} className="relative">
                <div className="absolute right-3 top-3 z-10">
                  <FavoriteButton
                    isFavorite={favoriteIds.has(s.id)}
                    onToggle={() => toggleFavorite(s.id)}
                  />
                </div>
                <ServiceCard {...s} durationMinutes={s.duration_minutes} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Favorites;
