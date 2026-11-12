import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Star } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface ReviewsListProps {
  professionalId: string;
}

const StarRating = ({ rating }: { rating: number }) => (
  <div className="flex gap-0.5">
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        className={cn(
          "h-4 w-4",
          rating >= star ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"
        )}
      />
    ))}
  </div>
);

const ReviewsList = ({ professionalId }: ReviewsListProps) => {
  const [reviews, setReviews] = useState<any[]>([]);
  const [stats, setStats] = useState({ avg: 0, count: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReviews = async () => {
      const [{ data: reviewsData }, { data: statsData }] = await Promise.all([
        (supabase as any)
          .from("reviews_public")
          .select("id, rating, comment, created_at, client_id")
          .eq("professional_id", professionalId)
          .order("created_at", { ascending: false })
          .limit(20),
        (supabase as any).rpc("get_professional_avg_rating", { prof_id: professionalId }),
      ]);

      if (reviewsData && reviewsData.length > 0) {
        // Get client names
        const clientIds = [...new Set(reviewsData.map((r: any) => r.client_id))];
        const { data: profiles } = await (supabase as any)
          .from("profiles_public")
          .select("user_id, full_name")
          .in("user_id", clientIds);

        const nameMap = new Map((profiles as any[])?.map((p: any) => [p.user_id, p.full_name]) || []);

        setReviews(
          reviewsData.map((r: any) => ({
            ...r,
            client_name: nameMap.get(r.client_id) || "Client",
          }))
        );
      }

      if (statsData && statsData.length > 0) {
        setStats({ avg: Number(statsData[0].avg_rating), count: Number(statsData[0].review_count) });
      }
      setLoading(false);
    };

    fetchReviews();
  }, [professionalId]);

  if (loading) return null;
  if (stats.count === 0) return null;

  return (
    <div className="mt-8">
      <div className="mb-4 flex items-center gap-3">
        <h3 className="text-lg font-semibold">Reviews</h3>
        <div className="flex items-center gap-1.5">
          <StarRating rating={Math.round(stats.avg)} />
          <span className="text-sm font-medium">{stats.avg}</span>
          <span className="text-sm text-muted-foreground">({stats.count})</span>
        </div>
      </div>
      <div className="space-y-3">
        {reviews.map((r) => (
          <div key={r.id} className="rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{r.client_name}</span>
                <StarRating rating={r.rating} />
              </div>
              <span className="text-xs text-muted-foreground">
                {format(new Date(r.created_at), "MMM d, yyyy")}
              </span>
            </div>
            {r.comment && <p className="text-sm text-muted-foreground mt-1">{r.comment}</p>}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ReviewsList;
