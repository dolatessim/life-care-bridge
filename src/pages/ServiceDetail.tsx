import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Clock, MapPin, Star, ArrowLeft, CalendarIcon, Video, Package, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { isValidNif } from "@/lib/nif";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import ReviewsList from "@/components/ReviewsList";

const ALL_TIME_SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30", "12:00", "12:30", "13:00", "13:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00",
];

type WorkingHourEntry = {
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_enabled: boolean;
};

type ProfPublicDetail = {
  id: string | null;
  user_id: string | null;
  title: string | null;
  bio: string | null;
  location: string | null;
  experience_years: number | null;
  license_body: string | null;
  license_number: string | null;
  license_verified: boolean | null;
  insurers: string[] | null;
};

type ServiceDetailData = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number | null;
  category: string;
  professional_id: string;
  is_online: boolean | null;
  sessions_count: number | null;
  professional_name: string;
  professional_profiles: ProfPublicDetail;
};

const ServiceDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [service, setService] = useState<ServiceDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [bookedSlots, setBookedSlots] = useState<{ start: Date; end: Date }[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<{ start: Date; end: Date }[]>([]);
  const [workingHours, setWorkingHours] = useState<WorkingHourEntry[]>([]);
  const [nif, setNif] = useState("");
  const [billingName, setBillingName] = useState("");
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    const fetchService = async () => {
      if (!id) return;
      const { data } = await supabase
        .from("services")
        .select("id, name, description, price, duration_minutes, category, professional_id, is_online, sessions_count")
        .eq("id", id)
        .single();

      if (data) {
        const profId = data.professional_id;

        // Get professional info via public view
        const { data: profData } = await supabase
          .from("professional_profiles_public")
          .select("id, user_id, title, bio, location, experience_years, license_body, license_number, license_verified, insurers")
          .eq("id", profId)
          .single();

        const profUserId = profData?.user_id;

        const [{ data: profile }, { data: bookings }, { data: blocks }, { data: hours }] = await Promise.all([
          supabase.from("profiles_public").select("full_name").eq("user_id", profUserId).single(),
          supabase.from("bookings").select("scheduled_at, services(duration_minutes)")
            .eq("professional_id", profId).neq("status", "cancelled").not("scheduled_at", "is", null),
          supabase.from("blocked_times_public").select("start_time, end_time").eq("professional_id", profId),
          supabase.from("working_hours_public").select("day_of_week, start_time, end_time, is_enabled").eq("professional_id", profId),
        ]);

        setService({
          ...data,
          professional_name: profile?.full_name || "Professional",
          professional_profiles: (profData ?? {}) as ProfPublicDetail,
        });

        if (bookings) {
          setBookedSlots(
            bookings.map((b) => {
              const start = new Date(b.scheduled_at);
              const dur = b.services?.duration_minutes || 60;
              return { start, end: new Date(start.getTime() + dur * 60000) };
            })
          );
        }
        if (blocks) {
          setBlockedSlots(blocks.map((bt) => ({ start: new Date(bt.start_time), end: new Date(bt.end_time) })));
        }
        if (hours) {
          setWorkingHours(hours as WorkingHourEntry[]);
        }
      }
      setLoading(false);
    };
    fetchService();
  }, [id]);

  // Get working hours for a given day (0=Sunday)
  const getWorkingHoursForDay = (date: Date): { start: string; end: string } | null => {
    const dow = date.getDay();
    const wh = workingHours.find((h) => h.day_of_week === dow);
    if (!wh || !wh.is_enabled) return null;
    // start_time/end_time are "HH:MM:SS" or "HH:MM"
    return { start: wh.start_time.slice(0, 5), end: wh.end_time.slice(0, 5) };
  };

  const isSlotBooked = (date: Date, time: string): boolean => {
    const [h, m] = time.split(":").map(Number);
    const slotStart = new Date(date);
    slotStart.setHours(h, m, 0, 0);
    const duration = service?.duration_minutes || 60;
    const slotEnd = new Date(slotStart.getTime() + duration * 60000);

    const hasBookingConflict = bookedSlots.some((b) => slotStart < b.end && slotEnd > b.start);
    const hasBlockConflict = blockedSlots.some((b) => slotStart < b.end && slotEnd > b.start);
    return hasBookingConflict || hasBlockConflict;
  };

  // Check if a date is a working day
  const isWorkingDay = (date: Date): boolean => {
    if (workingHours.length === 0) return true; // No hours configured = all days open
    const wh = workingHours.find((h) => h.day_of_week === date.getDay());
    return wh ? wh.is_enabled : false;
  };

  const availableTimes = selectedDate
    ? (() => {
        const hours = getWorkingHoursForDay(selectedDate);
        // If no working hours configured, use all slots; otherwise filter by working hours
        const slotsToCheck = workingHours.length === 0
          ? ALL_TIME_SLOTS
          : hours
            ? ALL_TIME_SLOTS.filter((t) => t >= hours.start && t < hours.end)
            : [];

        return slotsToCheck.filter((t) => {
          const now = new Date();
          const [h, m] = t.split(":").map(Number);
          const slotDate = new Date(selectedDate);
          slotDate.setHours(h, m, 0, 0);
          if (slotDate <= now) return false;
          return !isSlotBooked(selectedDate, t);
        });
      })()
    : [];

  const handleBook = async () => {
    if (!user) {
      navigate("/auth?mode=login");
      return;
    }
    if (!selectedDate || !selectedTime) {
      toast({ title: "Select a date and time", description: "Please pick an available slot.", variant: "destructive" });
      return;
    }

    if (nif.trim() && !isValidNif(nif)) {
      toast({ title: "NIF inválido", description: "Check the 9-digit tax number or leave it empty.", variant: "destructive" });
      return;
    }
    if (!consent) {
      toast({ title: "Consent required", description: "Please accept the health data processing notice.", variant: "destructive" });
      return;
    }
    setPaying(true);
    try {
      const [h, m] = selectedTime.split(":").map(Number);
      const scheduledAt = new Date(selectedDate);
      scheduledAt.setHours(h, m, 0, 0);

      const { data, error } = await supabase.functions.invoke("create-checkout", {
        body: { serviceId: id, price: service.price, scheduledAt: scheduledAt.toISOString(), nif: nif.trim() || null, billingName: billingName.trim() || null, healthDataConsent: consent },
      });
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (err) {
      console.error("Checkout failed", err);
      toast({ title: "Payment Error", description: "We could not start the payment. Please try again.", variant: "destructive" });
    }
    setPaying(false);
  };

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  if (!service) return <div className="p-8 text-center text-muted-foreground">Service not found</div>;

  const totalPrice = Number(service.price).toFixed(2);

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
              <p className="text-2xl font-bold text-primary">€{service.price}</p>
            </div>

            <h1 className="mb-2 text-3xl font-bold font-serif">{service.name}</h1>
            <p className="mb-6 text-muted-foreground">{service.description}</p>

            <div className="mb-6 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1"><Clock className="h-4 w-4" /> {service.duration_minutes} min</span>
              {service.is_online && <span className="flex items-center gap-1"><Video className="h-4 w-4" /> Online / Video</span>}
              {service.sessions_count > 1 && <span className="flex items-center gap-1"><Package className="h-4 w-4" /> Pack of {service.sessions_count} sessions</span>}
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
                  {service.professional_profiles?.license_verified && (
                    <p className="flex items-center gap-1 text-xs text-primary"><ShieldCheck className="h-3.5 w-3.5" /> Licence verified{service.professional_profiles.license_body ? ` · ${service.professional_profiles.license_body}` : ""}</p>
                  )}
                  {service.professional_profiles?.experience_years > 0 && (
                    <p className="text-xs text-muted-foreground">{service.professional_profiles.experience_years} years experience</p>
                  )}
                </div>
              </div>
              {service.professional_profiles?.bio && (
                <p className="mt-3 text-sm text-muted-foreground">{service.professional_profiles.bio}</p>
              )}
              {service.professional_profiles?.insurers?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1">
                  {service.professional_profiles.insurers.map((i: string) => <Badge key={i} variant="outline">{i}</Badge>)}
                </div>
              )}
            </div>

            {/* Date & Time Picker */}
            <div className="mb-6 rounded-lg border bg-card p-4">
              <h3 className="mb-3 font-semibold">Select Date & Time</h3>
              <div className="flex flex-col gap-4 sm:flex-row">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start text-left sm:w-[220px]">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={(d) => { setSelectedDate(d); setSelectedTime(""); }}
                      disabled={(date) => {
                        if (date < new Date(new Date().setHours(0, 0, 0, 0))) return true;
                        return !isWorkingDay(date);
                      }}
                    />
                  </PopoverContent>
                </Popover>

                <Select value={selectedTime} onValueChange={setSelectedTime} disabled={!selectedDate}>
                  <SelectTrigger className="w-full sm:w-[160px]">
                    <SelectValue placeholder="Pick a time" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableTimes.length === 0 && selectedDate ? (
                      <div className="px-3 py-2 text-sm text-muted-foreground">No slots available</div>
                    ) : (
                      availableTimes.map((t) => (
                        <SelectItem key={t} value={t}>{t}</SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
              {selectedDate && selectedTime && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Booking for {format(selectedDate, "MMMM d, yyyy")} at {selectedTime}
                </p>
              )}
            </div>

            <div className="mb-6 rounded-lg border bg-card p-4 space-y-3">
              <h3 className="font-semibold">Fatura / Invoice (optional)</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="nif">NIF</Label>
                  <Input id="nif" inputMode="numeric" maxLength={9} value={nif} onChange={(e) => setNif(e.target.value.replace(/\D/g, ""))} placeholder="123456789" />
                </div>
                <div>
                  <Label htmlFor="billingName">Nome para fatura</Label>
                  <Input id="billingName" maxLength={150} value={billingName} onChange={(e) => setBillingName(e.target.value)} />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Add your NIF to deduct this health expense in your IRS.</p>
              <label className="flex items-start gap-2 text-sm">
                <Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
                <span>I consent to the processing of my health data by this professional and KURAMOS. to provide this service, under the GDPR. See the <a href="/privacy" className="underline">privacy policy</a>.</span>
              </label>
            </div>

            <div className="rounded-lg border bg-card p-4">
              <div className="mb-3 space-y-1 text-sm">
                <div className="flex justify-between font-semibold"><span>Total</span><span>€{totalPrice}</span></div>
              </div>
              <Button onClick={handleBook} className="w-full" size="lg" disabled={paying || !selectedDate || !selectedTime || !consent}>
                {paying ? "Processing..." : `Book & Pay €${totalPrice}`}
              </Button>
            </div>

            {/* Reviews */}
            <ReviewsList professionalId={service.professional_id} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ServiceDetail;
