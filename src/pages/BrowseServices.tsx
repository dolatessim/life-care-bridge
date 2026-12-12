import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useFavorites } from "@/hooks/useFavorites";
import ServiceCard from "@/components/ServiceCard";
import { Input } from "@/components/ui/input";
import { Search, ArrowUpDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { PT_DISTRICTS, PT_INSURERS } from "@/lib/nif";

const PAGE_SIZE = 9;

interface ServiceRow {
  id: string;
  name: string;
  description: string;
  price: number;
  duration_minutes: number;
  category: string;
  professional_id: string;
  is_online?: boolean;
  sessions_count?: number;
  professional_profiles: {
    title: string;
    location: string;
    district?: string;
    insurers?: string[];
    license_verified?: boolean;
    user_id: string;
    profiles?: { full_name: string } | null;
  };
  avgRating?: number;
  reviewCount?: number;
}

const CATEGORIES = ["All", "Doctors", "Psychologists", "Nutritionists", "Physiotherapy", "Personal Trainers", "Occupational Therapists", "Dermocosmetics", "Osteopaths"];

type ProfRow = {
  id: string | null;
  user_id: string | null;
  title: string | null;
  location: string | null;
  district: string | null;
  insurers: string[] | null;
  license_verified: boolean | null;
};

const BrowseServices = () => {
  const [searchParams] = useSearchParams();
  const initialCategory = searchParams.get("category") || "all";
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState(initialCategory.toLowerCase());
  const [sortBy, setSortBy] = useState("default");
  const [page, setPage] = useState(0);
  const [district, setDistrict] = useState("all");
  const [insurer, setInsurer] = useState("all");
  const [mode, setMode] = useState("all");
  const { favoriteIds, toggleFavorite } = useFavorites();

  useEffect(() => {
    const fetchServices = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("services")
        .select("id, name, description, price, duration_minutes, category, professional_id, is_online, sessions_count")
        .eq("is_active", true);

      if (data) {
        // Get professional info via public view
        const profIds = [...new Set(data.map((s) => s.professional_id).filter(Boolean))];
        const { data: profs } = await supabase
          .from("professional_profiles_public")
          .select("id, user_id, title, location, district, insurers, license_verified")
          .in("id", profIds);

        const profMap = new Map((profs ?? []).map((p) => [p.id, p]));

        // Fetch profile names
        const userIds = [...new Set((profs ?? []).map((p) => p.user_id).filter((x): x is string => !!x))];
        const { data: profiles } = await supabase
          .from("profiles_public")
          .select("user_id, full_name")
          .in("user_id", userIds);

        const profileMap = new Map((profiles ?? []).map((p) => [p.user_id, p.full_name]));

        // Fetch ratings for all professionals
        const ratingPromises = profIds.map((pid: string) =>
          supabase.rpc("get_professional_avg_rating", { prof_id: pid })
        );
        const ratingResults = await Promise.all(ratingPromises);
        const ratingMap = new Map<string, { avg_rating: number; review_count: number }>();
        profIds.forEach((pid: string, i: number) => {
          const r = ratingResults[i]?.data?.[0];
          if (r) ratingMap.set(pid, r);
        });

        setServices(
          data.map((s) => {
            const prof = (profMap.get(s.professional_id) ?? {}) as Partial<ProfRow>;
            const rating = ratingMap.get(s.professional_id);
            return {
              ...s,
              professional_profiles: {
                title: prof.title || "",
                location: prof.location || "",
                district: prof.district || "",
                insurers: prof.insurers || [],
                license_verified: !!prof.license_verified,
                user_id: prof.user_id || "",
                profiles: { full_name: profileMap.get(prof.user_id ?? "") || "Professional" },
              },
              avgRating: rating?.avg_rating ?? 0,
              reviewCount: rating?.review_count ?? 0,
            };
          })
        );
      }
      setLoading(false);
    };
    fetchServices();
  }, []);

  const filtered = services
    .filter((s) => {
      const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.description?.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = activeCategory === "all" || s.category.toLowerCase() === activeCategory;
      const pp = s.professional_profiles;
      const matchesDistrict = district === "all" || pp.district === district || pp.location?.toLowerCase().includes(district.toLowerCase());
      const matchesInsurer = insurer === "all" || (pp.insurers || []).includes(insurer);
      const matchesMode = mode === "all" || (mode === "online" ? !!s.is_online : mode === "packs" ? (s.sessions_count || 1) > 1 : !s.is_online);
      return matchesSearch && matchesCategory && matchesDistrict && matchesInsurer && matchesMode;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case "rating": return (b.avgRating ?? 0) - (a.avgRating ?? 0);
        case "price-low": return a.price - b.price;
        case "price-high": return b.price - a.price;
        case "reviews": return (b.reviewCount ?? 0) - (a.reviewCount ?? 0);
        default: return 0;
      }
    });

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="mb-10">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary">Marketplace</p>
          <h1 className="mb-2 text-3xl font-bold font-display">Browse Services</h1>
          <p className="text-muted-foreground">Find the right health professional for your needs</p>
        </div>

        <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search services..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={district} onValueChange={(v) => { setDistrict(v); setPage(0); }}>
            <SelectTrigger className="w-full md:w-[170px]"><SelectValue placeholder="Distrito" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os distritos</SelectItem>
              {PT_DISTRICTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={insurer} onValueChange={(v) => { setInsurer(v); setPage(0); }}>
            <SelectTrigger className="w-full md:w-[170px]"><SelectValue placeholder="Seguro" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any insurer</SelectItem>
              {PT_INSURERS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={mode} onValueChange={(v) => { setMode(v); setPage(0); }}>
            <SelectTrigger className="w-full md:w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All formats</SelectItem>
              <SelectItem value="in_person">In person</SelectItem>
              <SelectItem value="online">Online / video</SelectItem>
              <SelectItem value="packs">Session packs</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-[180px] shrink-0">
              <ArrowUpDown className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default</SelectItem>
              <SelectItem value="rating">Highest Rated</SelectItem>
              <SelectItem value="reviews">Most Reviews</SelectItem>
              <SelectItem value="price-low">Price: Low → High</SelectItem>
              <SelectItem value="price-high">Price: High → Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="mb-10 flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat.toLowerCase())}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition-all ${
                  activeCategory === cat.toLowerCase()
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary text-secondary-foreground hover:bg-primary/10"
                }`}
              >
                {cat}
              </button>
            ))}
        </div>

        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-24 text-center">
            <p className="text-lg text-muted-foreground">No services found. Check back soon!</p>
          </div>
        ) : (
          <>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((s) => (
                <ServiceCard
                  key={s.id}
                  id={s.id}
                  name={s.name}
                  description={s.description || ""}
                  price={Number(s.price)}
                  durationMinutes={s.duration_minutes}
                  category={s.category}
                  professionalName={s.professional_profiles?.profiles?.full_name || "Professional"}
                  professionalTitle={s.professional_profiles?.title || ""}
                  location={s.professional_profiles?.location || ""}
                  avgRating={s.avgRating}
                  reviewCount={s.reviewCount}
                  isFavorite={favoriteIds.has(s.id)}
                  onToggleFavorite={() => toggleFavorite(s.id)}
                />
              ))}
            </div>
            {Math.ceil(filtered.length / PAGE_SIZE) > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button>
                <span className="text-sm text-muted-foreground">
                  Page {page + 1} of {Math.ceil(filtered.length / PAGE_SIZE)}
                </span>
                <Button variant="outline" size="sm" disabled={page >= Math.ceil(filtered.length / PAGE_SIZE) - 1} onClick={() => setPage(p => p + 1)}>Next</Button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default BrowseServices;
