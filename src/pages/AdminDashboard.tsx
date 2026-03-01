import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Users, DollarSign, Calendar, Briefcase, TrendingUp, Activity, ShieldCheck, ArrowUpRight, ArrowDownRight, CreditCard, UserCheck, Clock } from "lucide-react";

const AdminDashboard = () => {
  const { role, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    users: 0, professionals: 0, services: 0, bookings: 0,
    revenue: 0, fees: 0, paidBookings: 0, unpaidBookings: 0,
    verifiedPros: 0, avgServicePrice: 0, totalServiceValue: 0,
  });
  const [bookings, setBookings] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [professionals, setProfessionals] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && role !== "admin") {
      navigate("/");
    }
  }, [role, authLoading, navigate]);

  useEffect(() => {
    const fetchAll = async () => {
      const [profilesRes, profsRes, servicesRes, bookingsRes, rolesRes] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("professional_profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("services").select("*, professional_profiles(title, user_id)").order("created_at", { ascending: false }),
        supabase.from("bookings").select("*, services(name, price, category)").order("created_at", { ascending: false }),
        supabase.from("user_roles").select("*"),
      ]);

      const allUsers = profilesRes.data || [];
      const allProfs = profsRes.data || [];
      const allServices = servicesRes.data || [];
      const allBookings = bookingsRes.data || [];
      const allRoles = rolesRes.data || [];

      // Enrich users with roles
      const enrichedUsers = allUsers.map((u: any) => {
        const userRole = allRoles.find((r: any) => r.user_id === u.user_id);
        return { ...u, role: userRole?.role || "client" };
      });

      const totalRevenue = allBookings.reduce((s: number, b: any) => s + Number(b.total_amount || 0), 0);
      const totalFees = allBookings.reduce((s: number, b: any) => s + Number(b.platform_fee || 0), 0);
      const paidCount = allBookings.filter((b: any) => b.payment_status === "paid").length;
      const verifiedCount = allProfs.filter((p: any) => p.is_verified).length;
      const avgPrice = allServices.length > 0 ? allServices.reduce((s: number, svc: any) => s + Number(svc.price || 0), 0) / allServices.length : 0;

      setStats({
        users: allUsers.length,
        professionals: allProfs.length,
        services: allServices.length,
        bookings: allBookings.length,
        revenue: totalRevenue,
        fees: totalFees,
        paidBookings: paidCount,
        unpaidBookings: allBookings.length - paidCount,
        verifiedPros: verifiedCount,
        avgServicePrice: avgPrice,
        totalServiceValue: allServices.reduce((s: number, svc: any) => s + Number(svc.price || 0), 0),
      });
      setBookings(allBookings);
      setUsers(enrichedUsers);
      setProfessionals(allProfs);
      setServices(allServices);
      setLoading(false);
    };
    if (role === "admin") fetchAll();
  }, [role]);

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (role !== "admin") return null;

  const paymentRate = stats.bookings > 0 ? (stats.paidBookings / stats.bookings) * 100 : 0;
  const proVerifyRate = stats.professionals > 0 ? (stats.verifiedPros / stats.professionals) * 100 : 0;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-1">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <h1 className="text-3xl font-bold font-serif">Admin Dashboard</h1>
          </div>
          <p className="text-muted-foreground">Platform overview, analytics, and management</p>
        </div>

        {/* KPI Cards */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Users</CardTitle>
              <Users className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{stats.users}</p>
              <p className="text-xs text-muted-foreground mt-1">{stats.professionals} professionals • {stats.users - stats.professionals} clients</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Bookings</CardTitle>
              <Calendar className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{stats.bookings}</p>
              <div className="flex items-center gap-1 mt-1">
                <Badge variant="default" className="text-[10px] px-1.5 py-0">{stats.paidBookings} paid</Badge>
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">{stats.unpaidBookings} unpaid</Badge>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Revenue</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">${stats.revenue.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground mt-1">From {stats.paidBookings} transactions</p>
            </CardContent>
          </Card>

          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-primary">Platform Fees (20%)</CardTitle>
              <TrendingUp className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-primary">${stats.fees.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground mt-1">Net earnings</p>
            </CardContent>
          </Card>
        </div>

        {/* Secondary stats */}
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><CreditCard className="h-4 w-4" /> Payment Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xl font-bold">{paymentRate.toFixed(0)}%</span>
                <span className="text-xs text-muted-foreground">{stats.paidBookings}/{stats.bookings}</span>
              </div>
              <Progress value={paymentRate} className="h-2" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><UserCheck className="h-4 w-4" /> Verified Professionals</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xl font-bold">{proVerifyRate.toFixed(0)}%</span>
                <span className="text-xs text-muted-foreground">{stats.verifiedPros}/{stats.professionals}</span>
              </div>
              <Progress value={proVerifyRate} className="h-2" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground flex items-center gap-2"><Activity className="h-4 w-4" /> Marketplace</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stats.services}</p>
              <p className="text-xs text-muted-foreground">Active services • Avg price: ${stats.avgServicePrice.toFixed(2)}</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="transactions" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="transactions">Transactions</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="professionals">Professionals</TabsTrigger>
            <TabsTrigger value="services">Services</TabsTrigger>
          </TabsList>

          {/* Transactions Tab */}
          <TabsContent value="transactions">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Recent Transactions</CardTitle>
                <CardDescription>{bookings.length} total bookings</CardDescription>
              </CardHeader>
              <CardContent>
                {bookings.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No transactions yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Service</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Scheduled</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Fee</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Payment</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bookings.slice(0, 50).map((b: any) => (
                        <TableRow key={b.id}>
                          <TableCell className="font-medium">{b.services?.name || "—"}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[10px]">{b.services?.category || "—"}</Badge></TableCell>
                          <TableCell className="text-sm text-muted-foreground">{new Date(b.created_at).toLocaleDateString()}</TableCell>
                          <TableCell className="text-sm">
                            {b.scheduled_at ? new Date(b.scheduled_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}
                          </TableCell>
                          <TableCell className="text-right font-medium">${Number(b.total_amount).toFixed(2)}</TableCell>
                          <TableCell className="text-right text-primary font-medium">${Number(b.platform_fee).toFixed(2)}</TableCell>
                          <TableCell>
                            <Badge variant={b.status === "confirmed" ? "default" : b.status === "cancelled" ? "destructive" : "secondary"} className="text-[10px]">
                              {b.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={b.payment_status === "paid" ? "default" : "secondary"} className="text-[10px]">
                              {b.payment_status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">All Users</CardTitle>
                <CardDescription>{users.length} registered users</CardDescription>
              </CardHeader>
              <CardContent>
                {users.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No users yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Joined</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {users.map((u: any) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                          <TableCell>
                            <Badge variant={u.role === "admin" ? "destructive" : u.role === "professional" ? "default" : "secondary"} className="text-[10px]">
                              {u.role}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{u.phone || "—"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{new Date(u.created_at).toLocaleDateString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Professionals Tab */}
          <TabsContent value="professionals">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Professionals</CardTitle>
                <CardDescription>{professionals.length} registered professionals • {stats.verifiedPros} verified</CardDescription>
              </CardHeader>
              <CardContent>
                {professionals.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No professionals yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Specialty</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Experience</TableHead>
                        <TableHead>Stripe</TableHead>
                        <TableHead>Verified</TableHead>
                        <TableHead>Joined</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {professionals.map((p: any) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium">{p.title || "—"}</TableCell>
                          <TableCell>{p.specialty || "—"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{p.location || "—"}</TableCell>
                          <TableCell className="text-sm">{p.experience_years || 0} yrs</TableCell>
                          <TableCell>
                            <Badge variant={p.stripe_onboarding_complete ? "default" : "secondary"} className="text-[10px]">
                              {p.stripe_onboarding_complete ? "Connected" : "Pending"}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {p.is_verified
                              ? <Badge className="text-[10px] bg-green-500/10 text-green-600 border-green-200">Verified</Badge>
                              : <Badge variant="secondary" className="text-[10px]">Unverified</Badge>
                            }
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Services Tab */}
          <TabsContent value="services">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">All Services</CardTitle>
                <CardDescription>{services.length} services on the marketplace</CardDescription>
              </CardHeader>
              <CardContent>
                {services.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No services yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Duration</TableHead>
                        <TableHead className="text-right">Price</TableHead>
                        <TableHead>Active</TableHead>
                        <TableHead>Created</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {services.map((s: any) => (
                        <TableRow key={s.id}>
                          <TableCell className="font-medium">{s.name}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[10px]">{s.category}</Badge></TableCell>
                          <TableCell className="text-sm">{s.duration_minutes} min</TableCell>
                          <TableCell className="text-right font-medium">${Number(s.price).toFixed(2)}</TableCell>
                          <TableCell>
                            {s.is_active
                              ? <Badge className="text-[10px] bg-green-500/10 text-green-600 border-green-200">Active</Badge>
                              : <Badge variant="secondary" className="text-[10px]">Inactive</Badge>
                            }
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{new Date(s.created_at).toLocaleDateString()}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
