import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, MapPin, Star, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const ServiceDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [service, setService] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      if (!id) return;
      const { data } = await supabase
        .from("services")
        .select("*, professional_profiles(id, title, bio, location, experience_years, user_id)")
        .eq("id", id)
        .single();

      if (data) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("user_id", (data as any).professional_profiles?.user_id)
          .single();
        setService({ ...data, professional_name: profile?.full_name || "Professional" });
      }
      setLoading(false);
    };
    fetch();
  }, [id]);

  const handleBook = async () => {
    if (!user) {
      navigate("/auth?mode=login");
      return;
    }
    setPaying(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { serviceId: id, price: service.price },
      });
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (err: any) {
      toast({ title: "Payment Error", description: err.message, variant: "destructive" });
    }
    setPaying(false);
  };

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  if (!service) return <div className="p-8 text-center text-muted-foreground">Service not found</div>;

  const totalWithFee = (Number(service.price) * 1.1).toFixed(2);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto max-w-3xl px-4 py-12">
        <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>

        <Card className="shadow-elevated">
          <CardContent className="p-8">
            <div className="mb-4 flex items-start justify-between">
              <Badge variant="secondary">{service.category}</Badge>
              <div className="text-right">
                <p className="text-2xl font-bold text-primary">${service.price}</p>
                <p className="text-xs text-muted-foreground">+ 10% service fee</p>
              </div>
            </div>

            <h1 className="mb-2 text-3xl font-bold font-serif">{service.name}</h1>
            <p className="mb-6 text-muted-foreground">{service.description}</p>

            <div className="mb-6 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> {service.duration_minutes} min</span>
              {service.professional_profiles?.location && (
                <span className="flex items-center gap-1"><MapPin className="h-4 w-4" /> {service.professional_profiles.location}</span>
              )}
            </div>

            <div className="mb-8 rounded-lg border bg-muted/30 p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Star className="h-6 w-6" />
                </div>
                <div>
                  <p className="font-semibold">{service.professional_name}</p>
                  <p className="text-sm text-muted-foreground">{service.professional_profiles?.title}</p>
                  {service.professional_profiles?.experience_years > 0 && (
                    <p className="text-xs text-muted-foreground">{service.professional_profiles.experience_years} years experience</p>
                  )}
                </div>
              </div>
              {service.professional_profiles?.bio && (
                <p className="mt-3 text-sm text-muted-foreground">{service.professional_profiles.bio}</p>
              )}
            </div>

            <div className="rounded-lg border bg-card p-4">
              <div className="mb-3 space-y-1 text-sm">
                <div className="flex justify-between"><span>Service</span><span>${service.price}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>Platform fee (10%)</span><span>${(Number(service.price) * 0.1).toFixed(2)}</span></div>
                <div className="flex justify-between border-t pt-2 font-semibold"><span>Total</span><span>${totalWithFee}</span></div>
              </div>
              <Button onClick={handleBook} className="w-full" size="lg" disabled={paying}>
                {paying ? "Processing..." : `Book & Pay $${totalWithFee}`}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ServiceDetail;
