import BookingExtras from "@/components/BookingExtras";
import { PT_DISTRICTS, PT_INSURERS, LICENSE_BODIES } from "@/lib/nif";
import { useCallback, useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Plus, Pencil, Trash2, DollarSign, Calendar as CalendarIcon, Clock, History, CalendarCheck, Ban, Settings, Check, X, Pause, Play, CreditCard } from "lucide-react";
import ProfessionalAnalytics from "@/components/ProfessionalAnalytics";
import { useToast } from "@/hooks/use-toast";
import { format, isSameDay, isAfter, isBefore } from "date-fns";
import { useTranslation } from "react-i18next";
import type { Tables } from "@/integrations/supabase/types";

const CATEGORIES = ["Doctors", "Psychologists", "Nutritionists", "Physiotherapy", "Personal Trainers", "Occupational Therapists", "Dermocosmetics", "Osteopaths"];

const TIME_OPTIONS = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30", "12:00", "12:30", "13:00", "13:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30",
  "17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00",
];

const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
const DAY_SHORT_KEYS = ["sunShort", "monShort", "tueShort", "wedShort", "thuShort", "friShort", "satShort"] as const;
const DAYS_OF_WEEK = DAY_KEYS.map((_, i) => ({ value: i }));

type WorkingHour = {
  id?: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  is_enabled: boolean;
};

type ProProfile = Tables<"professional_profiles_self">;
type ProService = Tables<"services">;
type ProBlockedTime = Tables<"blocked_times_owner">;
type ProBooking = Tables<"bookings"> & {
  services: { name: string | null; duration_minutes: number | null } | null;
};

const DEFAULT_WORKING_HOURS: WorkingHour[] = DAYS_OF_WEEK.map((d) => ({
  day_of_week: d.value,
  start_time: "09:00:00",
  end_time: "17:00:00",
  is_enabled: d.value >= 1 && d.value <= 5, // Mon-Fri enabled by default
}));

const ProfessionalDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const tStatus = (s: string | null) => t(`status.${s ?? ""}`, { defaultValue: s ?? "" });
  const dayLabel = (v: number) => t(`days.${DAY_KEYS[v]}`);
  const dayShort = (v: number) => t(`days.${DAY_SHORT_KEYS[v]}`);
  const [profile, setProfile] = useState<ProProfile | null>(null);
  const [services, setServices] = useState<ProService[]>([]);
  const [bookings, setBookings] = useState<ProBooking[]>([]);
  const [blockedTimes, setBlockedTimes] = useState<ProBlockedTime[]>([]);
  const [workingHours, setWorkingHours] = useState<WorkingHour[]>(DEFAULT_WORKING_HOURS);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<ProService | null>(null);
  const [form, setForm] = useState({ name: "", description: "", price: "", duration_minutes: "60", category: "Doctors", is_online: false, sessions_count: "1" });
  const [selectedCalDate, setSelectedCalDate] = useState<Date>(new Date());

  // Block time form
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [blockForm, setBlockForm] = useState({ startTime: "09:00", endTime: "10:00", reason: "" });

  // Profile form
  const [profileForm, setProfileForm] = useState({ title: "", bio: "", specialty: "", location: "", experience_years: "0", district: "", license_body: "", license_number: "", insurers: [] as string[] });
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);

  // Working hours
  const [hoursDialogOpen, setHoursDialogOpen] = useState(false);
  const [savingHours, setSavingHours] = useState(false);

  // Cancel a booking; refunds Stripe payment if it was paid.
  const cancelBookingWithRefund = async (bookingId: string) => {
    const { data, error } = await supabase.functions.invoke("refund-booking", {
      body: { bookingId },
    });
    if (!error && data?.ok) {
      toast({
        title: t("booking.cancelled"),
        description: data.refunded ? t("booking.refundedToClient") : t("booking.noRefund"),
      });
      fetchData();
      return;
    }
    // Fallback for unpaid/pending bookings
    const { error: updateErr } = await supabase
      .from("bookings")
      .update({ status: "cancelled" })
      .eq("id", bookingId);
    if (updateErr) {
      console.error("Cancel booking failed", updateErr);
      toast({ title: t("booking.couldNotCancel"), variant: "destructive" });
      return;
    }
    toast({ title: t("booking.cancelled") });
    fetchData();
  };

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { data: prof } = await supabase
      .from("professional_profiles_self")
      .select("*")
      .eq("user_id", user.id)
      .single();
    setProfile(prof);

    if (prof) {
      setProfileForm({
        title: prof.title || "",
        bio: prof.bio || "",
        specialty: prof.specialty || "",
        location: prof.location || "",
        experience_years: String(prof.experience_years || 0),
        district: prof.district || "",
        license_body: prof.license_body || "",
        license_number: prof.license_number || "",
        insurers: prof.insurers || [],
      });

      const [{ data: svcs }, { data: bks }, { data: blocks }, { data: hours }] = await Promise.all([
        supabase.from("services").select("*").eq("professional_id", prof.id).order("created_at", { ascending: false }),
        supabase.from("bookings").select("*, services(name, duration_minutes)").eq("professional_id", prof.id).order("scheduled_at", { ascending: true }),
        supabase.from("blocked_times_owner").select("*").eq("professional_id", prof.id).order("start_time", { ascending: true }),
        supabase.from("working_hours").select("*").eq("professional_id", prof.id).order("day_of_week", { ascending: true }),
      ]);
      setServices(svcs || []);
      setBookings(bks || []);
      setBlockedTimes(blocks || []);

      if (hours && hours.length > 0) {
        // Merge fetched hours with defaults for any missing days
        const merged = DAYS_OF_WEEK.map((d) => {
          const existing = hours.find((h) => h.day_of_week === d.value);
          if (existing) return existing;
          return DEFAULT_WORKING_HOURS[d.value];
        });
        setWorkingHours(merged);
      }
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Stats
  const pastBookings = useMemo(() => {
    const now = new Date();
    return bookings.filter(b => {
      if (!b.scheduled_at) return true;
      return isBefore(new Date(b.scheduled_at), now);
    });
  }, [bookings]);

  const futureConfirmed = useMemo(() => {
    const now = new Date();
    return bookings.filter(b => {
      if (!b.scheduled_at) return false;
      return isAfter(new Date(b.scheduled_at), now) && b.status !== "cancelled";
    });
  }, [bookings]);

  // Calendar helpers
  const bookingsOnDate = useMemo(() => {
    return bookings.filter(b => b.scheduled_at && isSameDay(new Date(b.scheduled_at), selectedCalDate));
  }, [bookings, selectedCalDate]);

  const blockedOnDate = useMemo(() => {
    return blockedTimes.filter(bt => isSameDay(new Date(bt.start_time), selectedCalDate));
  }, [blockedTimes, selectedCalDate]);

  const datesWithBookings = useMemo(() => {
    return bookings.filter(b => b.scheduled_at).map(b => new Date(b.scheduled_at));
  }, [bookings]);

  const datesWithBlocks = useMemo(() => {
    return blockedTimes.map(bt => new Date(bt.start_time));
  }, [blockedTimes]);

  // Block time handlers
  const saveBlockedTime = async () => {
    if (!profile) return;
    const [sh, sm] = blockForm.startTime.split(":").map(Number);
    const [eh, em] = blockForm.endTime.split(":").map(Number);
    const startDate = new Date(selectedCalDate);
    startDate.setHours(sh, sm, 0, 0);
    const endDate = new Date(selectedCalDate);
    endDate.setHours(eh, em, 0, 0);

    if (endDate <= startDate) {
      toast({ title: t("pro.invalidRange"), description: t("pro.invalidRangeDesc"), variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("blocked_times").insert({
      professional_id: profile.id,
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      reason: blockForm.reason,
    });

    if (error) {
      console.error("Blocked time save failed", error);
      toast({ title: t("common.error"), variant: "destructive" });
    } else {
      toast({ title: t("pro.timeBlocked") });
      setBlockDialogOpen(false);
      setBlockForm({ startTime: "09:00", endTime: "10:00", reason: "" });
      fetchData();
    }
  };

  const deleteBlockedTime = async (id: string) => {
    await supabase.from("blocked_times").delete().eq("id", id);
    toast({ title: t("pro.blockRemoved") });
    fetchData();
  };

  // Working hours handlers
  const updateWorkingHour = (dayOfWeek: number, patch: Partial<WorkingHour>) => {
    setWorkingHours((prev) =>
      prev.map((wh) => (wh.day_of_week === dayOfWeek ? { ...wh, ...patch } : wh))
    );
  };

  const saveWorkingHours = async () => {
    if (!profile) return;
    setSavingHours(true);

    // Upsert all working hours
    const rows = workingHours.map((wh) => ({
      ...(wh.id ? { id: wh.id } : {}),
      professional_id: profile.id,
      day_of_week: wh.day_of_week,
      start_time: wh.start_time.length === 5 ? wh.start_time + ":00" : wh.start_time,
      end_time: wh.end_time.length === 5 ? wh.end_time + ":00" : wh.end_time,
      is_enabled: wh.is_enabled,
    }));

    // Delete existing and re-insert
    await supabase.from("working_hours").delete().eq("professional_id", profile.id);
    const { error } = await supabase.from("working_hours").insert(rows);

    if (error) {
      console.error("Working hours save failed", error);
      toast({ title: t("pro.errorSavingHours"), variant: "destructive" });
    } else {
      toast({ title: t("pro.hoursSaved") });
      setHoursDialogOpen(false);
      fetchData();
    }
    setSavingHours(false);
  };

  const saveProfile = async () => {
    if (!profile) return;
    await supabase
      .from("professional_profiles")
      .update({
        title: profileForm.title,
        bio: profileForm.bio,
        specialty: profileForm.specialty,
        location: profileForm.location,
        experience_years: parseInt(profileForm.experience_years) || 0,
        district: profileForm.district,
        license_body: profileForm.license_body.slice(0, 100),
        license_number: profileForm.license_number.trim().slice(0, 30),
        insurers: profileForm.insurers,
      })
      .eq("id", profile.id);
    toast({ title: t("pro.profileUpdated") });
    setProfileDialogOpen(false);
    fetchData();
  };

  const saveService = async () => {
    if (!profile) return;
    const name = form.name.trim();
    const description = form.description.trim();
    const price = parseFloat(form.price);
    const duration = parseInt(form.duration_minutes);

    if (!name || name.length > 200) {
      toast({ title: t("pro.invalidName"), description: t("pro.invalidNameDesc"), variant: "destructive" });
      return;
    }
    if (description.length > 2000) {
      toast({ title: t("pro.descTooLong"), description: t("pro.descTooLongDesc"), variant: "destructive" });
      return;
    }
    if (isNaN(price) || price <= 0 || price > 100000) {
      toast({ title: t("pro.invalidPrice"), description: t("pro.invalidPriceDesc"), variant: "destructive" });
      return;
    }
    if (isNaN(duration) || duration < 5 || duration > 480) {
      toast({ title: t("pro.invalidDuration"), description: t("pro.invalidDurationDesc"), variant: "destructive" });
      return;
    }

    const payload = {
      name,
      description,
      price,
      duration_minutes: duration,
      category: form.category,
      professional_id: profile.id,
      is_online: form.is_online,
      sessions_count: Math.min(50, Math.max(1, parseInt(form.sessions_count) || 1)),
    };

    if (editingService) {
      await supabase.from("services").update(payload).eq("id", editingService.id);
      toast({ title: t("pro.serviceUpdated") });
    } else {
      await supabase.from("services").insert(payload);
      toast({ title: t("pro.serviceCreated") });
    }
    setDialogOpen(false);
    setEditingService(null);
    setForm({ name: "", description: "", price: "", duration_minutes: "60", category: "Doctors", is_online: false, sessions_count: "1" });
    fetchData();
  };

  const toggleServiceActive = async (id: string, current: boolean) => {
    const { error } = await supabase.from("services").update({ is_active: !current }).eq("id", id);
    if (error) {
      console.error("Service update failed", error);
      toast({ title: t("common.error"), variant: "destructive" });
    }
    else fetchData();
  };

  const deleteService = async (id: string) => {
    await supabase.from("services").delete().eq("id", id);
    toast({ title: t("pro.serviceDeleted") });
    fetchData();
  };

  const openEdit = (s: ProService) => {
    setEditingService(s);
    setForm({
      name: s.name,
      description: s.description || "",
      price: String(s.price),
      duration_minutes: String(s.duration_minutes),
      category: s.category,
      is_online: !!s.is_online,
      sessions_count: String(s.sessions_count || 1),
    });
    setDialogOpen(true);
  };

  // Format time for display (HH:MM:SS -> HH:MM)
  const formatTime = (s: string) => s.slice(0, 5);

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;

  const setupPayouts = async () => {
    try {
      const { data, error } = await supabase.functions.invoke("create-connect-account");
      if (error || !data?.url) throw new Error(error?.message || "Could not start payout setup");
      window.location.href = data.url;
    } catch (err) {
      console.error("Payout setup failed", err);
      toast({ title: t("common.error"), variant: "destructive" });
    }
  };

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold font-serif">{t("pro.title")}</h1>
            <p className="text-muted-foreground">{t("pro.subtitle")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* Working Hours Dialog */}
            <Dialog open={hoursDialogOpen} onOpenChange={setHoursDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline"><Settings className="mr-1 h-4 w-4" /> {t("pro.workingHours")}</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>{t("pro.setWorkingHours")}</DialogTitle></DialogHeader>
                <p className="text-sm text-muted-foreground mb-4">{t("pro.workingHoursHelp")}</p>
                <div className="space-y-3 max-h-[400px] overflow-y-auto">
                  {workingHours.map((wh) => {
                    const label = dayLabel(wh.day_of_week);
                    return (
                      <div key={wh.day_of_week} className="flex items-center gap-3 rounded-lg border p-3">
                        <Switch
                          checked={wh.is_enabled}
                          onCheckedChange={(v) => updateWorkingHour(wh.day_of_week, { is_enabled: v })}
                        />
                        <span className={`w-24 text-sm font-medium ${!wh.is_enabled ? "text-muted-foreground" : ""}`}>
                          {label}
                        </span>
                        {wh.is_enabled ? (
                          <div className="flex items-center gap-2 flex-1">
                            <Select
                              value={formatTime(wh.start_time)}
                              onValueChange={(v) => updateWorkingHour(wh.day_of_week, { start_time: v })}
                            >
                              <SelectTrigger className="w-[100px] h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {TIME_OPTIONS.map((opt) => (
                                  <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <span className="text-muted-foreground text-xs">{t("pro.to")}</span>
                            <Select
                              value={formatTime(wh.end_time)}
                              onValueChange={(v) => updateWorkingHour(wh.day_of_week, { end_time: v })}
                            >
                              <SelectTrigger className="w-[100px] h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {TIME_OPTIONS.map((opt) => (
                                  <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">{t("pro.closed")}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <Button onClick={saveWorkingHours} className="w-full mt-4" disabled={savingHours}>
                  {savingHours ? t("pro.saving") : t("pro.saveWorkingHours")}
                </Button>
              </DialogContent>
            </Dialog>

            <Dialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline"><Pencil className="mr-1 h-4 w-4" /> {t("pro.editProfile")}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{t("pro.editProfile")}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>{t("pro.profileTitle")}</Label><Input value={profileForm.title} onChange={e => setProfileForm({...profileForm, title: e.target.value})} placeholder={t("pro.profilePlaceholderTitle")} /></div>
                  <div><Label>{t("pro.profileSpecialty")}</Label><Input value={profileForm.specialty} onChange={e => setProfileForm({...profileForm, specialty: e.target.value})} placeholder={t("pro.profilePlaceholderSpecialty")} /></div>
                  <div><Label>{t("pro.profileLocation")}</Label><Input value={profileForm.location} onChange={e => setProfileForm({...profileForm, location: e.target.value})} placeholder={t("pro.profilePlaceholderLocation")} /></div>
                  <div><Label>Distrito</Label>
                    <select className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" value={profileForm.district} onChange={e => setProfileForm({...profileForm, district: e.target.value})}>
                      <option value="">—</option>
                      {PT_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Licence body (optional)</Label>
                      <select className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm" value={profileForm.license_body} onChange={e => setProfileForm({...profileForm, license_body: e.target.value})}>
                        <option value="">—</option>
                        {LICENSE_BODIES.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div><Label>Cédula nº (optional)</Label><Input maxLength={30} value={profileForm.license_number} onChange={e => setProfileForm({...profileForm, license_number: e.target.value})} /></div>
                  </div>
                  <p className="text-xs text-muted-foreground">{profile?.license_verified ? "✓ Licence verified by KURAMOS." : "Adding a licence lets our team verify it and show a badge on your profile."}</p>
                  <div><Label>Insurers / health plans accepted</Label>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {PT_INSURERS.map(i => {
                        const on = profileForm.insurers.includes(i);
                        return <button key={i} type="button" onClick={() => setProfileForm({...profileForm, insurers: on ? profileForm.insurers.filter(x => x !== i) : [...profileForm.insurers, i]})}
                          className={`rounded-full px-3 py-1 text-xs font-medium ${on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{i}</button>;
                      })}
                    </div>
                  </div>
                  <div><Label>{t("pro.profileExperience")}</Label><Input type="number" value={profileForm.experience_years} onChange={e => setProfileForm({...profileForm, experience_years: e.target.value})} /></div>
                  <div><Label>{t("pro.profileBio")}</Label><Textarea value={profileForm.bio} onChange={e => setProfileForm({...profileForm, bio: e.target.value})} placeholder={t("pro.profilePlaceholderBio")} /></div>
                  <Button onClick={saveProfile} className="w-full">{t("pro.saveProfile")}</Button>
                </div>
              </DialogContent>
            </Dialog>
            <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditingService(null); }}>
              <DialogTrigger asChild>
                <Button><Plus className="mr-1 h-4 w-4" /> {t("pro.addService")}</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{editingService ? t("pro.editService") : t("pro.addService")}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>{t("pro.serviceName")}</Label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder={t("pro.serviceNamePlaceholder")} /></div>
                  <div><Label>{t("pro.serviceDescription")}</Label><Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder={t("pro.serviceDescPlaceholder")} /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>{t("pro.servicePrice")}</Label><Input type="number" value={form.price} onChange={e => setForm({...form, price: e.target.value})} placeholder="0.00" /></div>
                    <div><Label>{t("pro.serviceDuration")}</Label><Input type="number" value={form.duration_minutes} onChange={e => setForm({...form, duration_minutes: e.target.value})} /></div>
                  </div>
                  <div>
                    <Label>{t("pro.serviceCategory")}</Label>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {CATEGORIES.map(c => (
                        <button key={c} type="button" onClick={() => setForm({...form, category: c})}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${form.category === c ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                        >{c}</button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 items-end">
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_online} onChange={e => setForm({...form, is_online: e.target.checked})} /> Online (video call)</label>
                    <div><Label>Sessions in pack</Label><Input type="number" min={1} max={50} value={form.sessions_count} onChange={e => setForm({...form, sessions_count: e.target.value})} /></div>
                  </div>
                  <Button onClick={saveService} className="w-full">{editingService ? t("pro.updateService") : t("pro.createService")}</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Payout setup banner */}
        {profile && !profile.stripe_onboarding_complete && (
          <Card className="mb-8 border-primary/30 bg-primary/5">
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium">Set up payouts to start receiving bookings</p>
                <p className="text-sm text-muted-foreground">Clients cannot book you until your payout account is connected.</p>
              </div>
              <Button onClick={setupPayouts}><CreditCard className="mr-1 h-4 w-4" /> Set up payouts</Button>
            </CardContent>
          </Card>
        )}

        {/* Stats */}
        <div className="mb-10 grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><History className="h-4 w-4" /> {t("pro.pastBookings")}</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{pastBookings.length}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarCheck className="h-4 w-4" /> {t("pro.upcomingStat")}</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{futureConfirmed.length}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">{t("pro.activeServices")}</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{services.filter(s => s.is_active).length}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">{t("pro.revenue")}</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold text-primary">€{bookings.filter(b => b.payment_status === "paid").reduce((sum, b) => sum + Number(b.total_amount) - Number(b.platform_fee), 0).toFixed(2)}</p></CardContent>
          </Card>
        </div>

        {/* Working Hours Summary */}
        <div className="mb-10">
          <h2 className="mb-4 text-xl font-semibold font-serif flex items-center gap-2"><Clock className="h-5 w-5" /> {t("pro.workingHours")}</h2>
          <Card>
            <CardContent className="p-4">
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {workingHours.map((wh) => {
                  return (
                    <div key={wh.day_of_week} className={`flex items-center gap-2 rounded-md p-2 text-sm ${wh.is_enabled ? "" : "opacity-50"}`}>
                      <span className="font-medium w-20">{dayShort(wh.day_of_week)}</span>
                      {wh.is_enabled ? (
                        <span className="text-muted-foreground">{formatTime(wh.start_time)} – {formatTime(wh.end_time)}</span>
                      ) : (
                        <span className="text-muted-foreground italic">{t("pro.closed")}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Calendar Section */}
        <h2 className="mb-4 text-xl font-semibold font-serif flex items-center gap-2"><CalendarIcon className="h-5 w-5" /> {t("pro.bookingCalendar")}</h2>
        <div className="mb-10 grid gap-6 lg:grid-cols-[auto_1fr]">
          <Card className="w-fit">
            <CardContent className="p-4">
              <Calendar
                mode="single"
                selected={selectedCalDate}
                onSelect={(d) => d && setSelectedCalDate(d)}
                modifiers={{ booked: datesWithBookings, blocked: datesWithBlocks }}
                modifiersClassNames={{ booked: "bg-primary/20 font-bold", blocked: "bg-destructive/15 ring-1 ring-destructive/30" }}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm text-muted-foreground">
                  {format(selectedCalDate, "EEEE, MMMM d, yyyy")}
                </CardTitle>
                <Dialog open={blockDialogOpen} onOpenChange={setBlockDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Ban className="mr-1 h-3 w-3" /> {t("pro.blockTime")}
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader><DialogTitle>{t("pro.blockTimeOn")} {format(selectedCalDate, "MMM d, yyyy")}</DialogTitle></DialogHeader>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label>{t("pro.startTime")}</Label>
                          <Select value={blockForm.startTime} onValueChange={(v) => setBlockForm({ ...blockForm, startTime: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {TIME_OPTIONS.map(opt => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label>{t("pro.endTime")}</Label>
                          <Select value={blockForm.endTime} onValueChange={(v) => setBlockForm({ ...blockForm, endTime: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {TIME_OPTIONS.map(opt => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <div>
                        <Label>{t("pro.reasonOptional")}</Label>
                        <Input value={blockForm.reason} onChange={e => setBlockForm({ ...blockForm, reason: e.target.value })} placeholder={t("pro.reasonPlaceholder")} />
                      </div>
                      <Button onClick={saveBlockedTime} className="w-full">{t("pro.blockTime")}</Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              {/* Blocked times on this date */}
              {blockedOnDate.length > 0 && (
                <div className="mb-4 space-y-2">
                  {blockedOnDate.map((bt) => (
                    <div key={bt.id} className="flex items-center justify-between rounded-lg border border-destructive/20 bg-destructive/5 p-3">
                      <div className="flex items-center gap-2">
                        <Ban className="h-4 w-4 text-destructive" />
                        <div>
                          <p className="text-sm font-medium text-destructive">{t("pro.blocked")}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(bt.start_time), "h:mm a")} – {format(new Date(bt.end_time), "h:mm a")}
                            {bt.reason && ` · ${bt.reason}`}
                          </p>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => deleteBlockedTime(bt.id)} className="text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              {bookingsOnDate.length === 0 && blockedOnDate.length === 0 ? (
                <p className="py-8 text-center text-muted-foreground">{t("pro.noEventsThisDay")}</p>
              ) : bookingsOnDate.length > 0 ? (
                <div className="space-y-3">
                  {bookingsOnDate
                    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
                    .map((b) => (
                      <div key={b.id} className="flex items-center justify-between rounded-lg border p-3">
                        <div>
                          <p className="font-semibold">{b.services?.name || t("common.service")}</p>
                          <p className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {format(new Date(b.scheduled_at), "h:mm a")}
                            {" · "}
                            {b.services?.duration_minutes || 60} {t("common.min")}
                          </p>
                          <BookingExtras booking={b} canMarkSession onChange={fetchData} />
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">€{b.total_amount}</span>
                          <Badge variant={b.status === "cancelled" ? "destructive" : b.status === "completed" ? "default" : b.payment_status === "paid" ? "default" : "secondary"}>
                            {b.status === "cancelled" ? tStatus("cancelled") : b.status === "completed" ? tStatus("completed") : tStatus(b.payment_status)}
                          </Badge>
                          {b.status === "pending" && (
                            <div className="flex gap-1">
                              <Button size="sm" variant="default" className="h-7 text-xs" onClick={async () => {
                                await supabase.from("bookings").update({ status: "confirmed" }).eq("id", b.id);
                                toast({ title: t("booking.confirmed") }); fetchData();
                              }}><Check className="h-3 w-3 mr-1" /> {t("booking.confirmShort")}</Button>
                              <Button size="sm" variant="destructive" className="h-7 text-xs"
                                onClick={() => {
                                  if (confirm(t("booking.cancelPrompt"))) {
                                    cancelBookingWithRefund(b.id);
                                  }
                                }}><X className="h-3 w-3" /></Button>
                            </div>
                          )}
                          {b.status === "confirmed" && (
                            <div className="flex gap-1">
                              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={async () => {
                                await supabase.from("bookings").update({ status: "completed" }).eq("id", b.id);
                                toast({ title: t("booking.completed") }); fetchData();
                              }}>{t("booking.complete")}</Button>
                              <Button size="sm" variant="destructive" className="h-7 text-xs"
                                onClick={() => {
                                  if (confirm(t("booking.cancelPromptConfirmed"))) {
                                    cancelBookingWithRefund(b.id);
                                  }
                                }}><X className="h-3 w-3" /></Button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        {/* Services */}
        <h2 className="mb-4 text-xl font-semibold font-serif">{t("pro.yourServices")}</h2>
        {services.length === 0 ? (
          <Card className="py-12 text-center"><p className="text-muted-foreground">{t("pro.noServices")}</p></Card>
        ) : (
          <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map(s => (
              <Card key={s.id}>
                <CardContent className="p-5">
                  <div className="mb-2 flex items-start justify-between">
                    <Badge variant={s.is_active ? "secondary" : "outline"} className="text-xs">{s.category}</Badge>
                    <div className="flex gap-1">
                      <button onClick={() => toggleServiceActive(s.id, !!s.is_active)} title={s.is_active ? "Pause service (hide from clients)" : "Reactivate service"} className={`rounded p-1 ${s.is_active ? "text-muted-foreground hover:text-foreground" : "text-muted-foreground/60 hover:text-foreground"}`}>
                        {s.is_active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                      <button onClick={() => openEdit(s)} className="rounded p-1 text-muted-foreground hover:text-foreground"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => deleteService(s.id)} className="rounded p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  {!s.is_active && <Badge variant="secondary" className="mb-2 text-[10px]">Paused</Badge>}
                  <h3 className="font-semibold">{s.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{s.description}</p>
                  <div className="mt-3 flex items-center gap-3 text-sm">
                    <span className="flex items-center gap-1 font-semibold text-primary"><DollarSign className="h-3 w-3" />{s.price}</span>
                    <span className="text-muted-foreground">{s.duration_minutes} {t("common.min")}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Analytics */}
        <div className="mb-10">
          <ProfessionalAnalytics bookings={bookings} services={services} />
        </div>

        {/* Recent Bookings List */}
        <h2 className="mb-4 text-xl font-semibold font-serif">{t("pro.allBookings")}</h2>
        {bookings.length === 0 ? (
          <Card className="py-12 text-center"><p className="text-muted-foreground">{t("pro.noBookings")}</p></Card>
        ) : (
          <div className="space-y-3">
            {bookings.map(b => (
              <Card key={b.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">{b.services?.name || t("common.service")}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <CalendarIcon className="h-3 w-3" />
                      {b.scheduled_at
                        ? format(new Date(b.scheduled_at), "MMM d, yyyy · h:mm a")
                        : new Date(b.created_at).toLocaleDateString()}
                    </p>
                    <BookingExtras booking={b} canMarkSession onChange={fetchData} />
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">€{b.total_amount}</span>
                    <Badge variant={b.status === "cancelled" ? "destructive" : b.status === "completed" ? "default" : b.payment_status === "paid" ? "default" : "secondary"}>
                      {b.status === "cancelled" ? tStatus("cancelled") : b.status === "completed" ? tStatus("completed") : tStatus(b.payment_status)}
                    </Badge>
                    {b.status === "pending" && (
                      <div className="flex gap-1">
                        <Button size="sm" variant="default" className="h-7 text-xs" onClick={async () => {
                          await supabase.from("bookings").update({ status: "confirmed" }).eq("id", b.id);
                          toast({ title: t("booking.confirmed") }); fetchData();
                        }}><Check className="h-3 w-3 mr-1" /> {t("booking.confirmShort")}</Button>
                        <Button size="sm" variant="destructive" className="h-7 text-xs"
                          onClick={() => {
                            if (confirm(t("booking.cancelPrompt"))) {
                              cancelBookingWithRefund(b.id);
                            }
                          }}><X className="h-3 w-3" /></Button>
                      </div>
                    )}
                    {b.status === "confirmed" && (
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={async () => {
                          await supabase.from("bookings").update({ status: "completed" }).eq("id", b.id);
                          toast({ title: t("booking.completed") }); fetchData();
                        }}>{t("booking.complete")}</Button>
                        <Button size="sm" variant="destructive" className="h-7 text-xs"
                          onClick={() => {
                            if (confirm(t("booking.cancelPromptConfirmed"))) {
                              cancelBookingWithRefund(b.id);
                            }
                          }}><X className="h-3 w-3" /></Button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProfessionalDashboard;
