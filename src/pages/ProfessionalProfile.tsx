import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Star, MapPin, Clock, Award, ArrowLeft, ArrowRight } from "lucide-react";
import ReviewsList from "@/components/ReviewsList";
import type { Tables } from "@/integrations/supabase/types";

type ProfPublicRow = Pick<
  Tables<"professional_profiles_public">,
  "id" | "user_id" | "title" | "bio" | "location" | "experience_years" | "specialty" | "is_verified"
>;
type ServiceRow = Tables<"services">;
import ServiceCard from "@/components/ServiceCard";
import { useFavorites } from "@/hooks/useFavorites";

const ProfessionalProfile = () => {
  const { id } = useParams();
  const [profile, setProfile] = useState<ProfPublicRow | null>(null);
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [name, setName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { favoriteIds, toggleFavorite } = useFavorites();

  useEffect(() => {
    const fetch = async () => {
      if (!id) return;
      const { data: prof } = await supabase
        .from("professional_profiles_public")
        .select("id, user_id, title, bio, location, experience_years, specialty, is_verified")
        .eq("id", id)
        .single();

      if (!prof) { setLoading(false); return; }
      setProfile(prof);

      const [{ data: profileData }, { data: svcs }] = await Promise.all([
        supabase.from("profiles_public").select("full_name, avatar_url").eq("user_id", prof.user_id).single(),
        supabase.from("services").select("*").eq("professional_id", id).eq("is_active", true),
      ]);

      setName(profileData?.full_name || "Professional");
      setAvatarUrl(profileData?.avatar_url || null);
      setServices(svcs || []);
      setLoading(false);
    };
    fetch();
  }, [id]);

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  if (!profile) return <div className="p-8 text-center text-muted-foreground">Professional not found</div>;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto max-w-4xl px-4 py-12">
        <Link to="/services" className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Services
        </Link>

        <Card className="shadow-elevated mb-8">
          <CardContent className="p-8">
            <div className="flex flex-col sm:flex-row gap-6 items-start">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary overflow-hidden">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
                ) : (
                  <Star className="h-8 w-8" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h1 className="text-2xl font-bold font-display">{name}</h1>
                  {profile.is_verified && (
                    <Badge className="bg-green-500/10 text-green-600 border-green-200 text-xs">
                      <Award className="h-3 w-3 mr-1" /> Verified
                    </Badge>
                  )}
                </div>
                {profile.title && <p className="text-lg text-muted-foreground">{profile.title}</p>}
                <div className="flex flex-wrap gap-3 mt-3 text-sm text-muted-foreground">
                  {profile.specialty && <Badge variant="secondary">{profile.specialty}</Badge>}
                  {profile.location && (
                    <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {profile.location}</span>
                  )}
                  {profile.experience_years > 0 && (
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {profile.experience_years} years experience</span>
                  )}
                </div>
                {profile.bio && <p className="mt-4 text-sm text-muted-foreground leading-relaxed">{profile.bio}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {services.length > 0 && (
          <>
            <h2 className="mb-4 text-xl font-semibold font-display">Services</h2>
            <div className="grid gap-6 sm:grid-cols-2 mb-8">
              {services.map(s => (
                <ServiceCard
                  key={s.id}
                  id={s.id}
                  name={s.name}
                  description={s.description || ""}
                  price={Number(s.price)}
                  durationMinutes={s.duration_minutes}
                  category={s.category}
                  professionalName={name}
                  professionalTitle={profile.title || ""}
                  location={profile.location || ""}
                  isFavorite={favoriteIds.has(s.id)}
                  onToggleFavorite={() => toggleFavorite(s.id)}
                />
              ))}
            </div>
          </>
        )}

        <ReviewsList professionalId={id!} />
      </div>
    </div>
  );
};

export default ProfessionalProfile;
