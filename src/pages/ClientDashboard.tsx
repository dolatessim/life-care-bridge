import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar, Clock, MapPin, User, AlertTriangle, Star, CalendarClock } from "lucide-react";
import ReviewForm from "@/components/ReviewForm";
import RescheduleDialog from "@/components/RescheduleDialog";
import { Link } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { format, isAfter, isBefore } from "date-fns";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  confirmed: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  completed: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

const ITEMS_PER_PAGE = 10;

const ClientDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [rescheduleBooking, setRescheduleBooking] = useState<any>(null);
  const [pastPage, setPastPage] = useState(0);

  const fetchBookings = async () => {
    if (!user) return;
    setLoading(true);

    const [{ data }, { data: existingReviews }] = await Promise.all([
      supabase.from("bookings").select("*, services(name, duration_minutes, category, professional_id)")
        .eq("client_id", user.id).order("scheduled_at", { ascending: true }),
      (supabase as any).from("reviews").select("booking_id").eq("client_id", user.id),
    ]);

    const reviewedBookingIds = new Set((existingReviews as any[])?.map((r: any) => r.booking_id) || []);

    if (data && data.length > 0) {
      const profIds = [...new Set(data.map((b: any) => b.services?.professional_id).filter(Boolean))];
      const { data: profs } = await (supabase as any).from("professional_profiles_public")
        .select("id, user_id, title, location").in("id", profIds);
      const profMap = new Map((profs as any[])?.map((p: any) => [p.id, p]) || []);

      const userIds = [...new Set((profs as any[])?.map((p: any) => p.user_id).filter(Boolean) || [])];
      const { data: profiles } = await (supabase as any).from("profiles_public")
        .select("user_id, full_name").in("user_id", userIds);
      const nameMap = new Map((profiles as any[])?.map((p: any) => [p.user_id, p.full_name]) || []);

      setBookings(data.map((b: any) => {
        const prof = profMap.get(b.services?.professional_id) || {};
        return { ...b, professional_name: nameMap.get(prof.user_id) || "Professional",
          professional_title: prof.title || "", professional_location: prof.location || "",
          has_review: reviewedBookingIds.has(b.id) };
      }));
    } else {
      setBookings([]);
    }
    setLoading(false);
  };

  useEffect(() => { fetchBookings(); }, [user]);

  const now = new Date();
  const upcoming = useMemo(() => bookings.filter(b => {
    if (b.status === "cancelled" || b.status === "completed") return false;
    if (!b.scheduled_at) return true;
    return isAfter(new Date(b.scheduled_at), now);
  }), [bookings]);

  const past = useMemo(() => bookings.filter(b => {
    if (b.status === "cancelled" || b.status === "completed") return true;
    if (!b.scheduled_at) return false;
    return isBefore(new Date(b.scheduled_at), now);
  }), [bookings]);

  const pagedPast = past.slice(pastPage * ITEMS_PER_PAGE, (pastPage + 1) * ITEMS_PER_PAGE);
  const totalPastPages = Math.ceil(past.length / ITEMS_PER_PAGE);

  const cancelBooking = async (bookingId: string) => {
    // Try server-side refund first (handles paid bookings); falls back gracefully if not paid.
    const { data: refundData, error: refundErr } = await supabase.functions.invoke("refund-booking", {
      body: { bookingId },
    });
    if (!refundErr && refundData?.ok) {
      toast({
        title: "Booking cancelled",
        description: refundData.refunded ? "A refund has been issued." : "No payment to refund.",
      });
      fetchBookings();
      return;
    }
    // Fallback: direct status update (e.g., for unpaid pending bookings)
    const { error } = await supabase.from("bookings").update({ status: "cancelled" })
      .eq("id", bookingId).eq("client_id", user!.id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else { toast({ title: "Booking cancelled" }); fetchBookings(); }
  };

  const BookingCard = ({ b, showCancel = false, showReview = false }: { b: any; showCancel?: boolean; showReview?: boolean }) => (
    <Card key={b.id} className="transition-shadow hover:shadow-card">
      <CardContent className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <p className="font-semibold truncate">{b.services?.name || "Service"}</p>
              <Badge className={`${statusColors[b.status] || ""} text-[10px] shrink-0`}>{b.status}</Badge>
            </div>
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mb-1">
              <User className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{b.professional_name}</span>
              {b.professional_title && <span className="text-xs text-muted-foreground/70">· {b.professional_title}</span>}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              {b.scheduled_at && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {format(new Date(b.scheduled_at), "MMM d, yyyy 'at' h:mm a")}
                </span>
              )}
              <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{b.services?.duration_minutes || 60} min</span>
              {b.professional_location && (
                <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{b.professional_location}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 sm:flex-col sm:items-end">
            <span className="text-lg font-bold">${Number(b.total_amount).toFixed(2)}</span>
            <div className="flex gap-1.5">
              {showCancel && b.status !== "cancelled" && (
                <>
                  <Button variant="outline" size="sm" className="text-xs" onClick={() => setRescheduleBooking(b)}>
                    <CalendarClock className="mr-1 h-3 w-3" /> Reschedule
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" size="sm" className="text-destructive border-destructive/30 hover:bg-destructive/10 text-xs">Cancel</Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2">
                          <AlertTriangle className="h-5 w-5 text-destructive" /> Cancel Booking?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to cancel your booking for <strong>{b.services?.name}</strong>
                          {b.scheduled_at && <> on {format(new Date(b.scheduled_at), "MMM d 'at' h:mm a")}</>}?
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Keep Booking</AlertDialogCancel>
                        <AlertDialogAction onClick={() => cancelBooking(b.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Yes, Cancel</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              )}
            </div>
          </div>
        </div>
        {showReview && b.status === "completed" && !b.has_review && user && (
          <ReviewForm bookingId={b.id} professionalId={b.professional_id} clientId={user.id} onReviewSubmitted={fetchBookings} />
        )}
        {b.has_review && b.status === "completed" && (
          <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Star className="h-3.5 w-3.5 fill-yellow-400 text-yellow-400" /> Review submitted
          </div>
        )}
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold font-display">My Dashboard</h1>
            <p className="text-muted-foreground">Manage your bookings and appointments</p>
          </div>
          <div className="flex gap-2">
            <Link to="/profile"><Button variant="outline" size="sm"><User className="mr-1.5 h-4 w-4" /> My Profile</Button></Link>
            <Link to="/services"><Button size="sm">Browse Services</Button></Link>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-4 mb-10">
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Bookings</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold">{bookings.length}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Upcoming</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold text-primary">{upcoming.length}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Completed</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold">{bookings.filter(b => b.status === "completed").length}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground">Total Spent</CardTitle></CardHeader><CardContent><p className="text-3xl font-bold">${bookings.filter(b => b.status !== "cancelled").reduce((s, b) => s + Number(b.total_amount || 0), 0).toFixed(2)}</p></CardContent></Card>
        </div>

        <h2 className="mb-4 text-xl font-semibold font-display flex items-center gap-2">
          <Calendar className="h-5 w-5 text-primary" /> Upcoming Appointments
        </h2>
        {loading ? (
          <div className="space-y-3 mb-10">{[1, 2].map(i => <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />)}</div>
        ) : upcoming.length === 0 ? (
          <Card className="py-8 text-center mb-10">
            <p className="text-muted-foreground">No upcoming appointments. <Link to="/services" className="text-primary hover:underline">Book a service</Link> to get started.</p>
          </Card>
        ) : (
          <div className="space-y-3 mb-10">{upcoming.map(b => <BookingCard key={b.id} b={b} showCancel />)}</div>
        )}

        <h2 className="mb-4 text-xl font-semibold font-display flex items-center gap-2">
          <Clock className="h-5 w-5 text-muted-foreground" /> Past Appointments
        </h2>
        {!loading && past.length === 0 ? (
          <Card className="py-8 text-center"><p className="text-muted-foreground">No past appointments yet.</p></Card>
        ) : (
          <>
            <div className="space-y-3">{pagedPast.map(b => <BookingCard key={b.id} b={b} showReview />)}</div>
            {totalPastPages > 1 && (
              <div className="mt-4 flex items-center justify-center gap-2">
                <Button variant="outline" size="sm" disabled={pastPage === 0} onClick={() => setPastPage(p => p - 1)}>Previous</Button>
                <span className="text-sm text-muted-foreground">Page {pastPage + 1} of {totalPastPages}</span>
                <Button variant="outline" size="sm" disabled={pastPage >= totalPastPages - 1} onClick={() => setPastPage(p => p + 1)}>Next</Button>
              </div>
            )}
          </>
        )}
      </div>

      <RescheduleDialog
        open={!!rescheduleBooking}
        onOpenChange={(open) => { if (!open) setRescheduleBooking(null); }}
        booking={rescheduleBooking}
        onRescheduled={fetchBookings}
      />
    </div>
  );
};

export default ClientDashboard;
