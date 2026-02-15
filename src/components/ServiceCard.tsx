import { Clock, MapPin, Star } from "lucide-react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Link } from "react-router-dom";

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
}: ServiceCardProps) => {
  return (
    <Card className="group overflow-hidden transition-all hover:shadow-elevated">
      <CardContent className="p-6">
        <div className="mb-3 flex items-start justify-between">
          <Badge variant="secondary" className="text-xs">{category}</Badge>
          <span className="text-lg font-bold text-primary">${price}</span>
        </div>
        <h3 className="mb-1 text-lg font-semibold font-serif text-card-foreground">{name}</h3>
        <p className="mb-4 text-sm text-muted-foreground line-clamp-2">{description}</p>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Star className="h-4 w-4 text-accent" />
            <span className="font-medium text-card-foreground">{professionalName}</span>
            <span>· {professionalTitle}</span>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {durationMinutes} min</span>
            {location && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {location}</span>}
          </div>
        </div>
      </CardContent>
      <CardFooter className="border-t bg-muted/30 px-6 py-3">
        <Link to={`/services/${id}`} className="w-full">
          <Button variant="ghost" size="sm" className="w-full">View Details</Button>
        </Link>
      </CardFooter>
    </Card>
  );
};

export default ServiceCard;
