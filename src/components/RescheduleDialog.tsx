import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

type WorkingHoursRow = {
  day_of_week: number | null;
  start_time: string | null;
  end_time: string | null;
  is_enabled: boolean | null;
};

interface RescheduleBooking {
  id: string;
  professional_id?: string | null;
  services?: { name?: string | null; duration_minutes?: number | null; professional_id?: string | null } | null;
}

const ALL_TIME_SLOTS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30", "12:00", "12:30", "13:00", "13:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00",
];

interface RescheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  booking: RescheduleBooking;
  onRescheduled: () => void;
}

const RescheduleDialog = ({ open, onOpenChange, booking, onRescheduled }: RescheduleDialogProps) => {
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedTime, setSelectedTime] = useState("");
  const [saving, setSaving] = useState(false);
  const [bookedSlots, setBookedSlots] = useState<{ start: Date; end: Date }[]>([]);
  const [blockedSlots, setBlockedSlots] = useState<{ start: Date; end: Date }[]>([]);
  const [workingHours, setWorkingHours] = useState<WorkingHoursRow[]>([]);

  useEffect(() => {
    if (!open || !booking) return;
    const fetchAvailability = async () => {
      const profId = booking.professional_id || booking.services?.professional_id;
      if (!profId) return;

      const [{ data: bookings }, { data: blocks }, { data: hours }] = await Promise.all([
        supabase.from("bookings").select("scheduled_at, services(duration_minutes)")
          .eq("professional_id", profId).neq("status", "cancelled").neq("id", booking.id)
          .not("scheduled_at", "is", null),
        supabase.from("blocked_times_public").select("start_time, end_time").eq("professional_id", profId),
        supabase.from("working_hours_public").select("day_of_week, start_time, end_time, is_enabled").eq("professional_id", profId),
      ]);

      if (bookings) {
        setBookedSlots(bookings.map((b) => {
          const start = new Date(b.scheduled_at);
          const dur = b.services?.duration_minutes || 60;
          return { start, end: new Date(start.getTime() + dur * 60000) };
        }));
      }
      if (blocks) setBlockedSlots(blocks.map((bt) => ({ start: new Date(bt.start_time), end: new Date(bt.end_time) })));
      if (hours) setWorkingHours(hours);
    };
    fetchAvailability();
  }, [open, booking]);

  const getWorkingHoursForDay = (date: Date) => {
    const wh = workingHours.find((h) => h.day_of_week === date.getDay());
    if (!wh || !wh.is_enabled) return null;
    return { start: wh.start_time.slice(0, 5), end: wh.end_time.slice(0, 5) };
  };

  const isWorkingDay = (date: Date) => {
    if (workingHours.length === 0) return true;
    const wh = workingHours.find((h) => h.day_of_week === date.getDay());
    return wh ? wh.is_enabled : false;
  };

  const duration = booking?.services?.duration_minutes || 60;

  const availableTimes = selectedDate
    ? (() => {
        const hours = getWorkingHoursForDay(selectedDate);
        const slotsToCheck = workingHours.length === 0 ? ALL_TIME_SLOTS
          : hours ? ALL_TIME_SLOTS.filter(t => t >= hours.start && t < hours.end) : [];

        return slotsToCheck.filter(t => {
          const now = new Date();
          const [h, m] = t.split(":").map(Number);
          const slotDate = new Date(selectedDate);
          slotDate.setHours(h, m, 0, 0);
          if (slotDate <= now) return false;

          const slotEnd = new Date(slotDate.getTime() + duration * 60000);
          const hasBooking = bookedSlots.some(b => slotDate < b.end && slotEnd > b.start);
          const hasBlock = blockedSlots.some(b => slotDate < b.end && slotEnd > b.start);
          return !hasBooking && !hasBlock;
        });
      })()
    : [];

  const handleReschedule = async () => {
    if (!selectedDate || !selectedTime) return;
    setSaving(true);

    const [h, m] = selectedTime.split(":").map(Number);
    const scheduledAt = new Date(selectedDate);
    scheduledAt.setHours(h, m, 0, 0);

    const { error } = await supabase
      .from("bookings")
      .update({ scheduled_at: scheduledAt.toISOString() })
      .eq("id", booking.id);

    if (error) {
      console.error("Reschedule failed", error);
      toast({ title: "Could not reschedule", description: "That time is no longer available. Please pick another slot.", variant: "destructive" });
    } else {
      toast({ title: "Booking rescheduled", description: `New time: ${format(scheduledAt, "MMM d, yyyy 'at' h:mm a")}` });
      onOpenChange(false);
      onRescheduled();
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Reschedule Booking</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground mb-4">
          {booking?.services?.name} · {duration} min
        </p>
        <div className="space-y-4">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-start text-left">
                <CalendarIcon className="mr-2 h-4 w-4" />
                {selectedDate ? format(selectedDate, "PPP") : "Pick a new date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={(d) => { setSelectedDate(d); setSelectedTime(""); }}
                disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0)) || !isWorkingDay(date)}
                className="pointer-events-auto"
              />
            </PopoverContent>
          </Popover>

          <Select value={selectedTime} onValueChange={setSelectedTime} disabled={!selectedDate}>
            <SelectTrigger>
              <SelectValue placeholder="Pick a new time" />
            </SelectTrigger>
            <SelectContent>
              {availableTimes.length === 0 && selectedDate ? (
                <div className="px-3 py-2 text-sm text-muted-foreground">No slots available</div>
              ) : (
                availableTimes.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)
              )}
            </SelectContent>
          </Select>

          {selectedDate && selectedTime && (
            <p className="text-sm text-muted-foreground">
              New time: {format(selectedDate, "MMMM d, yyyy")} at {selectedTime}
            </p>
          )}

          <Button onClick={handleReschedule} className="w-full" disabled={saving || !selectedDate || !selectedTime}>
            {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Rescheduling...</> : "Confirm Reschedule"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default RescheduleDialog;
