import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FavoriteButtonProps {
  isFavorite: boolean;
  onToggle: () => void;
  className?: string;
  size?: "sm" | "default";
}

const FavoriteButton = ({ isFavorite, onToggle, className, size = "sm" }: FavoriteButtonProps) => {
  return (
    <Button
      variant="ghost"
      size="icon"
      className={cn(
        "h-8 w-8 rounded-full transition-all",
        isFavorite ? "text-destructive hover:text-destructive/80" : "text-muted-foreground hover:text-destructive",
        className
      )}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
    >
      <Heart className={cn("h-4 w-4", isFavorite && "fill-current")} />
    </Button>
  );
};

export default FavoriteButton;
