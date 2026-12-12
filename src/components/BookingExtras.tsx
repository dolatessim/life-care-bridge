import { Link } from "react-router-dom";
import { Video, FileText, Package, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export interface BookingExtrasBooking {
  id: string;
  status: string;
  is_online: boolean | null;
  meeting_url: string | null;
  payment_status: string | null;
  sessions_total: number | null;
  sessions_used: number | null;
  invoice_number: string | null;
}

interface Props {
  booking: BookingExtrasBooking;
  canMarkSession?: boolean;
  onChange?: () => void;
}

const BookingExtras = ({ booking: b, canMarkSession, onChange }: Props) => {
  const total = b.sessions_total || 1;
  const used = b.sessions_used || 0;
  const active = b.status !== "cancelled";
  const markSession = async () => {
    await supabase.from("bookings").update({ sessions_used: Math.min(total, used + 1) }).eq("id", b.id);
    onChange?.();
  };
  if (!b.is_online && total <= 1 && !b.invoice_number) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
      {b.is_online && b.meeting_url && active && (b.status === "confirmed" || b.payment_status === "paid") && (
        <a href={b.meeting_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 font-medium text-primary">
          <Video className="h-3 w-3" /> Join video call
        </a>
      )}
      {total > 1 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
          <Package className="h-3 w-3" /> {used}/{total} sessions
          {canMarkSession && active && used < total && (
            <Button size="icon" variant="ghost" className="h-4 w-4" onClick={markSession} aria-label="Mark session used"><Plus className="h-3 w-3" /></Button>
          )}
        </span>
      )}
      {b.invoice_number && (
        <Link to={`/invoice/${b.id}`} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-muted-foreground hover:text-foreground">
          <FileText className="h-3 w-3" /> Invoice
        </Link>
      )}
    </div>
  );
};

export default BookingExtras;
