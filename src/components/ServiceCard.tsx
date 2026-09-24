import { Clock, MapPin, Star, ArrowRight } from "lucide-react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";
import FavoriteButton from "@/components/FavoriteButton";

interface ServiceCardProps {
  id: string;
  name: string;
  description: string;
  price: number;
  durationMinutes: number;
  category: string;
  professionalName: string;
  professionalTitle: string;
  location: string;
  avgRating?: number;
  reviewCount?: number;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}

const ServiceCard = ({
  id,
  name,
  description,
  price,
  durationMinutes,
  category,
  professionalName,
  professionalTitle,
  location,
  avgRating,
  reviewCount,
  isFavorite,
  onToggleFavorite,
}: ServiceCardProps) => {
  return (
    <Card className="group overflow-hidden border transition-all duration-300 hover:shadow-elevated hover:-translate-y-1">
      <CardContent className="p-6">
        <div className="mb-4 flex items-start justify-between">
          <Badge variant="secondary" className="rounded-lg text-xs font-medium">{category}</Badge>
          <div className="flex items-center gap-1">
            {onToggleFavorite && (
              <FavoriteButton isFavorite={!!isFavorite} onToggle={onToggleFavorite} />
            )}
            <span className="text-2xl font-bold text-foreground">€{price}</span>
          </div>
        </div>
        <h3 className="mb-1.5 text-lg font-semibold font-display text-card-foreground">{name}</h3>
        <p className="mb-5 text-sm leading-relaxed text-muted-foreground line-clamp-2">{description}</p>
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-sm">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10">
              <Star className="h-3 w-3 text-primary" />
            </div>
            <span className="font-medium text-card-foreground">{professionalName}</span>
            {professionalTitle && <span className="text-muted-foreground">· {professionalTitle}</span>}
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            {avgRating != null && reviewCount != null && reviewCount > 0 && (
              <span className="flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" />
                {avgRating.toFixed(1)} ({reviewCount})
              </span>
            )}
            <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> {durationMinutes} min</span>
            {location && <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {location}</span>}
          </div>
        </div>
      </CardContent>
      <CardFooter className="border-t bg-muted/30 px-6 py-3">
        <Link to={`/services/${id}`} className="w-full">
          <Button variant="ghost" size="sm" className="w-full group-hover:text-primary transition-colors">
            View Details <ArrowRight className="ml-1.5 h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
          </Button>
        </Link>
      </CardFooter>
    </Card>
  );
};

export default ServiceCard;