import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Plus, Pencil, Trash2, DollarSign, Calendar as CalendarIcon, Clock, ChevronLeft, ChevronRight, History, CalendarCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format, isSameDay, startOfMonth, endOfMonth, isAfter, isBefore } from "date-fns";

const CATEGORIES = ["Doctors", "Psychologists", "Nutritionists", "Physiotherapy"];

const ProfessionalDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [profile, setProfile] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<any>(null);
  const [form, setForm] = useState({ name: "", description: "", price: "", duration_minutes: "60", category: "Doctors" });
  const [selectedCalDate, setSelectedCalDate] = useState<Date>(new Date());

  // Profile form
  const [profileForm, setProfileForm] = useState({ title: "", bio: "", specialty: "", location: "", experience_years: "0" });
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);

    const { data: prof } = await supabase
      .from("professional_profiles")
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
      });

      const { data: svcs } = await supabase
        .from("services")
        .select("*")
        .eq("professional_id", prof.id)
        .order("created_at", { ascending: false });
      setServices(svcs || []);

      const { data: bks } = await supabase
        .from("bookings")
        .select("*, services(name, duration_minutes)")
        .eq("professional_id", prof.id)
        .order("scheduled_at", { ascending: true });
      setBookings(bks || []);
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [user]);

  // Stats
  const now = new Date();
  const pastBookings = useMemo(() => bookings.filter(b => {
    if (!b.scheduled_at) return true; // no date = treat as past
    return isBefore(new Date(b.scheduled_at), now);
  }), [bookings]);

  const futureConfirmed = useMemo(() => bookings.filter(b => {
    if (!b.scheduled_at) return false;
    return isAfter(new Date(b.scheduled_at), now) && b.status !== "cancelled";
  }), [bookings]);

  // Calendar helpers
  const bookingsOnDate = useMemo(() => {
    return bookings.filter(b => b.scheduled_at && isSameDay(new Date(b.scheduled_at), selectedCalDate));
  }, [bookings, selectedCalDate]);

  const datesWithBookings = useMemo(() => {
    return bookings
      .filter(b => b.scheduled_at)
      .map(b => new Date(b.scheduled_at));
  }, [bookings]);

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
      })
      .eq("id", profile.id);
    toast({ title: "Profile updated" });
    setProfileDialogOpen(false);
    fetchData();
  };

  const saveService = async () => {
    if (!profile) return;
    const payload = {
      name: form.name,
      description: form.description,
      price: parseFloat(form.price),
      duration_minutes: parseInt(form.duration_minutes),
      category: form.category,
      professional_id: profile.id,
    };

    if (editingService) {
      await supabase.from("services").update(payload).eq("id", editingService.id);
      toast({ title: "Service updated" });
    } else {
      await supabase.from("services").insert(payload);
      toast({ title: "Service created" });
    }
    setDialogOpen(false);
    setEditingService(null);
    setForm({ name: "", description: "", price: "", duration_minutes: "60", category: "Doctors" });
    fetchData();
  };

  const deleteService = async (id: string) => {
    await supabase.from("services").delete().eq("id", id);
    toast({ title: "Service deleted" });
    fetchData();
  };

  const openEdit = (s: any) => {
    setEditingService(s);
    setForm({
      name: s.name,
      description: s.description || "",
      price: String(s.price),
      duration_minutes: String(s.duration_minutes),
      category: s.category,
    });
    setDialogOpen(true);
  };

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto px-4 py-12">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold font-serif">Professional Dashboard</h1>
            <p className="text-muted-foreground">Manage your services and appointments</p>
          </div>
          <div className="flex gap-2">
            <Dialog open={profileDialogOpen} onOpenChange={setProfileDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline"><Pencil className="mr-1 h-4 w-4" /> Edit Profile</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Edit Profile</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>Title</Label><Input value={profileForm.title} onChange={e => setProfileForm({...profileForm, title: e.target.value})} placeholder="e.g. Clinical Psychologist" /></div>
                  <div><Label>Specialty</Label><Input value={profileForm.specialty} onChange={e => setProfileForm({...profileForm, specialty: e.target.value})} placeholder="e.g. Cognitive Behavioral Therapy" /></div>
                  <div><Label>Location</Label><Input value={profileForm.location} onChange={e => setProfileForm({...profileForm, location: e.target.value})} placeholder="e.g. New York, NY" /></div>
                  <div><Label>Years of Experience</Label><Input type="number" value={profileForm.experience_years} onChange={e => setProfileForm({...profileForm, experience_years: e.target.value})} /></div>
                  <div><Label>Bio</Label><Textarea value={profileForm.bio} onChange={e => setProfileForm({...profileForm, bio: e.target.value})} placeholder="Tell clients about yourself..." /></div>
                  <Button onClick={saveProfile} className="w-full">Save Profile</Button>
                </div>
              </DialogContent>
            </Dialog>
            <Dialog open={dialogOpen} onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditingService(null); }}>
              <DialogTrigger asChild>
                <Button><Plus className="mr-1 h-4 w-4" /> Add Service</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>{editingService ? "Edit Service" : "Add Service"}</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>Name</Label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="e.g. Initial Consultation" /></div>
                  <div><Label>Description</Label><Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="Describe this service..." /></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><Label>Price ($)</Label><Input type="number" value={form.price} onChange={e => setForm({...form, price: e.target.value})} placeholder="0.00" /></div>
                    <div><Label>Duration (min)</Label><Input type="number" value={form.duration_minutes} onChange={e => setForm({...form, duration_minutes: e.target.value})} /></div>
                  </div>
                  <div>
                    <Label>Category</Label>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {CATEGORIES.map(c => (
                        <button key={c} type="button" onClick={() => setForm({...form, category: c})}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${form.category === c ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                        >{c}</button>
                      ))}
                    </div>
                  </div>
                  <Button onClick={saveService} className="w-full">{editingService ? "Update" : "Create"} Service</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Stats */}
        <div className="mb-10 grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><History className="h-4 w-4" /> Past Bookings</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{pastBookings.length}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarCheck className="h-4 w-4" /> Upcoming</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{futureConfirmed.length}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Active Services</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{services.filter(s => s.is_active).length}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">Revenue</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold text-primary">${bookings.filter(b => b.payment_status === "paid").reduce((sum, b) => sum + Number(b.total_amount) - Number(b.platform_fee), 0).toFixed(2)}</p></CardContent>
          </Card>
        </div>

        {/* Calendar Section */}
        <h2 className="mb-4 text-xl font-semibold font-serif flex items-center gap-2"><CalendarIcon className="h-5 w-5" /> Booking Calendar</h2>
        <div className="mb-10 grid gap-6 lg:grid-cols-[auto_1fr]">
          <Card className="w-fit">
            <CardContent className="p-4">
              <Calendar
                mode="single"
                selected={selectedCalDate}
                onSelect={(d) => d && setSelectedCalDate(d)}
                modifiers={{ booked: datesWithBookings }}
                modifiersClassNames={{ booked: "bg-primary/20 font-bold" }}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">
                {format(selectedCalDate, "EEEE, MMMM d, yyyy")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {bookingsOnDate.length === 0 ? (
                <p className="py-8 text-center text-muted-foreground">No bookings on this day</p>
              ) : (
                <div className="space-y-3">
                  {bookingsOnDate
                    .sort((a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime())
                    .map((b) => (
                      <div key={b.id} className="flex items-center justify-between rounded-lg border p-3">
                        <div>
                          <p className="font-semibold">{b.services?.name || "Service"}</p>
                          <p className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {format(new Date(b.scheduled_at), "h:mm a")}
                            {" · "}
                            {b.services?.duration_minutes || 60} min
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">${b.total_amount}</span>
                          <Badge variant={b.status === "cancelled" ? "destructive" : b.payment_status === "paid" ? "default" : "secondary"}>
                            {b.status === "cancelled" ? "cancelled" : b.payment_status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Services */}
        <h2 className="mb-4 text-xl font-semibold font-serif">Your Services</h2>
        {services.length === 0 ? (
          <Card className="py-12 text-center"><p className="text-muted-foreground">No services yet. Add your first service to get started.</p></Card>
        ) : (
          <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map(s => (
              <Card key={s.id}>
                <CardContent className="p-5">
                  <div className="mb-2 flex items-start justify-between">
                    <Badge variant="secondary" className="text-xs">{s.category}</Badge>
                    <div className="flex gap-1">
                      <button onClick={() => openEdit(s)} className="rounded p-1 text-muted-foreground hover:text-foreground"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => deleteService(s.id)} className="rounded p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <h3 className="font-semibold">{s.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{s.description}</p>
                  <div className="mt-3 flex items-center gap-3 text-sm">
                    <span className="flex items-center gap-1 font-semibold text-primary"><DollarSign className="h-3 w-3" />{s.price}</span>
                    <span className="text-muted-foreground">{s.duration_minutes} min</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Recent Bookings List */}
        <h2 className="mb-4 text-xl font-semibold font-serif">All Bookings</h2>
        {bookings.length === 0 ? (
          <Card className="py-12 text-center"><p className="text-muted-foreground">No bookings yet.</p></Card>
        ) : (
          <div className="space-y-3">
            {bookings.map(b => (
              <Card key={b.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">{b.services?.name || "Service"}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <CalendarIcon className="h-3 w-3" />
                      {b.scheduled_at
                        ? format(new Date(b.scheduled_at), "MMM d, yyyy · h:mm a")
                        : new Date(b.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold">${b.total_amount}</span>
                    <Badge variant={b.payment_status === "paid" ? "default" : "secondary"}>{b.payment_status}</Badge>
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
