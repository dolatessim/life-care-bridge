import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, DollarSign, Calendar, Briefcase } from "lucide-react";

const AdminDashboard = () => {
  const [stats, setStats] = useState({ users: 0, professionals: 0, services: 0, bookings: 0, revenue: 0, fees: 0 });
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const [profilesRes, profsRes, servicesRes, bookingsRes] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("professional_profiles").select("id", { count: "exact", head: true }),
        supabase.from("services").select("id", { count: "exact", head: true }),
        supabase.from("bookings").select("*, services(name)").order("created_at", { ascending: false }).limit(20),
      ]);

      const bks = bookingsRes.data || [];
      const totalRevenue = bks.reduce((s, b) => s + Number(b.total_amount), 0);
      const totalFees = bks.reduce((s, b) => s + Number(b.platform_fee), 0);

      setStats({
        users: profilesRes.count || 0,
        professionals: profsRes.count || 0,
        services: servicesRes.count || 0,
        bookings: bks.length,
        revenue: totalRevenue,
        fees: totalFees,
      });
      setBookings(bks);
      setLoading(false);
    };
    fetch();
  }, []);

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold font-serif">Admin Dashboard</h1>
        <p className="mb-8 text-muted-foreground">Platform overview and management</p>

        <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><Users className="h-4 w-4" /> Total Users</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{stats.users}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><Briefcase className="h-4 w-4" /> Professionals</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">{stats.professionals}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><DollarSign className="h-4 w-4" /> Total Revenue</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold">${stats.revenue.toFixed(2)}</p></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-muted-foreground"><DollarSign className="h-4 w-4" /> Platform Fees (10%)</CardTitle></CardHeader>
            <CardContent><p className="text-3xl font-bold text-primary">${stats.fees.toFixed(2)}</p></CardContent></Card>
        </div>

        <h2 className="mb-4 text-xl font-semibold font-serif">Recent Bookings</h2>
        {bookings.length === 0 ? (
          <Card className="py-12 text-center"><p className="text-muted-foreground">No bookings yet.</p></Card>
        ) : (
          <div className="space-y-3">
            {bookings.map(b => (
              <Card key={b.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">{b.services?.name || "Service"}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(b.created_at).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="font-semibold">${b.total_amount}</p>
                      <p className="text-xs text-muted-foreground">Fee: ${b.platform_fee}</p>
                    </div>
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

export default AdminDashboard;
