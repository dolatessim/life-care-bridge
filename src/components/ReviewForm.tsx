import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Star } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface ReviewFormProps {
  bookingId: string;
  professionalId: string;
  clientId: string;
  onReviewSubmitted: () => void;
}

const ReviewForm = ({ bookingId, professionalId, clientId, onReviewSubmitted }: ReviewFormProps) => {
  const { toast } = useToast();
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) {
      toast({ title: "Please select a rating", variant: "destructive" });
      return;
    }
    if (comment.length > 1000) {
      toast({ title: "Comment too long", description: "Max 1000 characters.", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    const { error } = await (supabase as any)
      .from("reviews")
      .insert({
        booking_id: bookingId,
        professional_id: professionalId,
        client_id: clientId,
        rating,
        comment: comment.trim(),
      });

    if (error) {
      console.error("Review submission failed", error);
      toast({ title: "Error", description: "We could not save your review. Please try again.", variant: "destructive" });
    } else {
      toast({ title: "Review submitted!" });
      onReviewSubmitted();
    }
    setSubmitting(false);
  };

  return (
    <div className="mt-3 rounded-lg border bg-muted/30 p-4 space-y-3">
      <p className="text-sm font-medium">Leave a Review</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            onMouseEnter={() => setHoveredRating(star)}
            onMouseLeave={() => setHoveredRating(0)}
            className="p-0.5 transition-transform hover:scale-110"
          >
            <Star
              className={cn(
                "h-6 w-6 transition-colors",
                (hoveredRating || rating) >= star
                  ? "fill-yellow-400 text-yellow-400"
                  : "text-muted-foreground/40"
              )}
            />
          </button>
        ))}
      </div>
      <Textarea
        placeholder="Share your experience (optional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={1000}
        className="resize-none"
        rows={3}
      />
      <Button onClick={handleSubmit} disabled={submitting || rating === 0} size="sm">
        {submitting ? "Submitting..." : "Submit Review"}
      </Button>
    </div>
  );
};

export default ReviewForm;
