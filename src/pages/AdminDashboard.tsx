import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarPicker } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Users, DollarSign, Calendar, TrendingUp, Activity, ShieldCheck, CreditCard, UserCheck, Search, Download, CheckCircle, XCircle, FileClock, FileText, CalendarIcon, RotateCcw, Trash2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from "recharts";
import jsPDF from "jspdf";
import autoTable, { __createTable, __drawTable } from "jspdf-autotable";
import { format, subDays, subWeeks, subMonths, startOfDay, endOfDay, startOfWeek, startOfMonth, isAfter } from "date-fns";
import type { Database, Json } from "@/integrations/supabase/types";

type AdminBooking = {
  id: string;
  status: string;
  payment_status: string | null;
  total_amount: number;
  platform_fee: number;
  created_at: string;
  scheduled_at: string | null;
  client_id: string;
  professional_id: string;
  services: { name: string | null; price: number | null; category: string | null } | null;
  client_name: string;
  professional_name: string;
};

type AdminUser = {
  id: string | null;
  user_id: string | null;
  full_name: string | null;
  phone: string | null;
  created_at: string | null;
  role: string;
  role_id?: string;
};

type AdminProfessional = {
  id: string | null;
  title: string | null;
  specialty: string | null;
  location: string | null;
  experience_years: number | null;
  is_verified: boolean | null;
  license_verified: boolean | null;
  license_body: string | null;
  license_number: string | null;
  stripe_onboarding_complete: boolean | null;
  created_at: string | null;
  user_id: string | null;
};

type AdminService = {
  id: string;
  name: string;
  category: string;
  price: number;
  duration_minutes: number | null;
  is_active: boolean | null;
  created_at: string | null;
};

type AdminRole = { id: string; user_id: string; role: string };

type AuditEntry = {
  id: string;
  action: string;
  actor_id: string | null;
  target_table: string | null;
  target_user_id: string | null;
  old_value: Json | null;
  new_value: Json | null;
  metadata: Json | null;
  created_at: string;
};

type GdprRequest = {
  id: string;
  user_id: string;
  request_type: string;
  status: string;
  created_at: string;
};

type AuditRange = "all" | "24h" | "7d" | "30d" | "90d" | "custom";

const isRecord = (v: Json | null | undefined): v is Record<string, Json | undefined> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const jsonStr = (v: Json | undefined): string | undefined =>
  typeof v === "string" ? v : undefined;

const jsonNum = (v: Json | undefined): number | undefined =>
  typeof v === "number" ? v : undefined;

const AdminDashboard = () => {
  const { role, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState({
    users: 0, professionals: 0, services: 0, bookings: 0,
    revenue: 0, fees: 0, paidBookings: 0, unpaidBookings: 0,
    verifiedPros: 0, avgServicePrice: 0, totalServiceValue: 0,
  });
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [professionals, setProfessionals] = useState<AdminProfessional[]>([]);
  const [services, setServices] = useState<AdminService[]>([]);
  const [allRoles, setAllRoles] = useState<AdminRole[]>([]);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [gdprRequests, setGdprRequests] = useState<GdprRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [chartRange, setChartRange] = useState<"7d" | "30d" | "90d">("30d");
  const AUDIT_FILTERS_KEY = "admin.auditFilters.v1";
  const loadAuditFilters = () => {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(AUDIT_FILTERS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  };
  const _saved = loadAuditFilters();
  const [auditActionFilter, setAuditActionFilter] = useState<string>(_saved?.action ?? "all");
  const [auditRangeFilter, setAuditRangeFilter] = useState<AuditRange>(_saved?.range ?? "all");
  const [auditDateFrom, setAuditDateFrom] = useState<Date | undefined>(_saved?.from ? new Date(_saved.from) : undefined);
  const [auditDateTo, setAuditDateTo] = useState<Date | undefined>(_saved?.to ? new Date(_saved.to) : undefined);
  const [auditSearch, setAuditSearch] = useState<string>(_saved?.search ?? "");

  useEffect(() => {
      try {
      window.localStorage.setItem(AUDIT_FILTERS_KEY, JSON.stringify({
        action: auditActionFilter,
        range: auditRangeFilter,
        from: auditDateFrom ? auditDateFrom.toISOString() : null,
        to: auditDateTo ? auditDateTo.toISOString() : null,
        search: auditSearch,
      }));
    } catch { /* localStorage unavailable (private mode) — filters simply won't persist */ }
  }, [auditActionFilter, auditRangeFilter, auditDateFrom, auditDateTo, auditSearch]);

  // Route protection handled by ProtectedRoute component

  const fetchAll = async () => {
    const [profilesRes, profsRes, servicesRes, bookingsRes, rolesRes, auditRes, gdprRes] = await Promise.all([
      supabase.from("profiles_admin").select("*").order("created_at", { ascending: false }),
      supabase.from("professional_profiles_admin").select("*").order("created_at", { ascending: false }),
      supabase.from("services").select("*, professional_profiles(title, user_id)").order("created_at", { ascending: false }),
      supabase.from("bookings").select("*, services(name, price, category)").order("created_at", { ascending: false }),
      supabase.from("user_roles").select("*"),
      supabase.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(1000),
      supabase.from("gdpr_requests").select("*").order("created_at", { ascending: false }),
    ]);

    const allUsers = profilesRes.data || [];
    const allProfs = profsRes.data || [];
    const allServices = servicesRes.data || [];
    const allBookings = bookingsRes.data || [];
    const roles = rolesRes.data || [];

    const enrichedUsers = allUsers.map((u) => {
      const userRole = roles.find((r) => r.user_id === u.user_id);
      return { ...u, role: userRole?.role || "client", role_id: userRole?.id };
    });

    const paidBookingsAll = allBookings.filter((b) => b.payment_status === "paid");
    const totalRevenue = paidBookingsAll.reduce((s: number, b) => s + Number(b.total_amount || 0), 0);
    const totalFees = paidBookingsAll.reduce((s: number, b) => s + Number(b.platform_fee || 0), 0);
    const paidCount = paidBookingsAll.length;
    const verifiedCount = allProfs.filter((p) => p.is_verified).length;
    const avgPrice = allServices.length > 0 ? allServices.reduce((s: number, svc) => s + Number(svc.price || 0), 0) / allServices.length : 0;

    setStats({
      users: allUsers.length, professionals: allProfs.length, services: allServices.length,
      bookings: allBookings.length, revenue: totalRevenue, fees: totalFees,
      paidBookings: paidCount, unpaidBookings: allBookings.length - paidCount,
      verifiedPros: verifiedCount, avgServicePrice: avgPrice,
      totalServiceValue: allServices.reduce((s: number, svc) => s + Number(svc.price || 0), 0),
    });
    const nameByUser = new Map(allUsers.map((u) => [u.user_id, u.full_name]));
    const profById = new Map(allProfs.map((p) => [p.id, p]));
    setBookings(allBookings.map((b) => {
      const prof = profById.get(b.professional_id);
      return {
        ...b,
        client_name: (b.client_id && nameByUser.get(b.client_id)) || "",
        professional_name: (prof && ((prof.user_id && nameByUser.get(prof.user_id)) || prof.title)) || "",
      };
    }));
    setUsers(enrichedUsers);
    setProfessionals(allProfs);
    setServices(allServices);
    setAllRoles(roles);
    setAuditLog(auditRes.data || []);
    setGdprRequests(gdprRes.data || []);
    setLoading(false);
  };

  useEffect(() => { if (role === "admin") fetchAll(); }, [role]);

  // Revenue chart data
  const chartData = useMemo(() => {
    const now = new Date();
    const daysBack = chartRange === "7d" ? 7 : chartRange === "30d" ? 30 : 90;
    const cutoff = subDays(now, daysBack);
    const paidBookings = bookings.filter((b) => b.payment_status === "paid" && isAfter(new Date(b.created_at), cutoff));

    const buckets: Record<string, { revenue: number; fees: number; count: number }> = {};
    paidBookings.forEach((b) => {
      const key = chartRange === "7d"
        ? format(new Date(b.created_at), "EEE")
        : format(new Date(b.created_at), "MMM d");
      if (!buckets[key]) buckets[key] = { revenue: 0, fees: 0, count: 0 };
      buckets[key].revenue += Number(b.total_amount || 0);
      buckets[key].fees += Number(b.platform_fee || 0);
      buckets[key].count++;
    });

    return Object.entries(buckets).map(([date, data]) => ({ date, ...data }));
  }, [bookings, chartRange]);

  // Filtered data
  const filteredBookings = useMemo(() => {
    if (!searchTerm) return bookings;
    const q = searchTerm.toLowerCase();
    return bookings.filter((b) => b.services?.name?.toLowerCase().includes(q) || b.status?.toLowerCase().includes(q) || b.payment_status?.toLowerCase().includes(q) || b.client_name?.toLowerCase().includes(q) || b.professional_name?.toLowerCase().includes(q));
  }, [bookings, searchTerm]);

  const filteredUsers = useMemo(() => {
    if (!searchTerm) return users;
    const q = searchTerm.toLowerCase();
    return users.filter((u) => u.full_name?.toLowerCase().includes(q) || u.role?.toLowerCase().includes(q));
  }, [users, searchTerm]);

  const filteredProfessionals = useMemo(() => {
    if (!searchTerm) return professionals;
    const q = searchTerm.toLowerCase();
    return professionals.filter((p) => p.title?.toLowerCase().includes(q) || p.specialty?.toLowerCase().includes(q) || p.location?.toLowerCase().includes(q));
  }, [professionals, searchTerm]);

  const auditActions = useMemo(() => {
    const set = new Set<string>();
    auditLog.forEach((a) => a.action && set.add(a.action));
    return Array.from(set).sort();
  }, [auditLog]);

  const filteredAuditLog = useMemo(() => {
    let data = auditLog;
    if (auditActionFilter !== "all") {
      data = data.filter((a) => a.action === auditActionFilter);
    }
    if (auditRangeFilter === "custom") {
      if (auditDateFrom) {
        const from = startOfDay(auditDateFrom).getTime();
        data = data.filter((a) => new Date(a.created_at).getTime() >= from);
      }
      if (auditDateTo) {
        const to = endOfDay(auditDateTo).getTime();
        data = data.filter((a) => new Date(a.created_at).getTime() <= to);
      }
    } else if (auditRangeFilter !== "all") {
      const hours = auditRangeFilter === "24h" ? 24 : auditRangeFilter === "7d" ? 24 * 7 : auditRangeFilter === "30d" ? 24 * 30 : 24 * 90;
      const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
      data = data.filter((a) => new Date(a.created_at) >= cutoff);
    }
    const q = auditSearch.trim().toLowerCase();
    if (q) {
      data = data.filter((a) => {
        const actor = users.find((u) => u.user_id === a.actor_id);
        const target = users.find((u) => u.user_id === a.target_user_id);
        return (
          (actor?.full_name?.toLowerCase().includes(q)) ||
          (target?.full_name?.toLowerCase().includes(q)) ||
          (a.action?.toLowerCase().includes(q)) ||
          (a.actor_id?.toLowerCase().includes(q)) ||
          (a.target_user_id?.toLowerCase().includes(q))
        );
      });
    }
    return data;
  }, [auditLog, auditActionFilter, auditRangeFilter, auditDateFrom, auditDateTo, auditSearch, users]);

  const resetAuditFilters = () => {
    setAuditActionFilter("all");
    setAuditRangeFilter("all");
    setAuditDateFrom(undefined);
    setAuditDateTo(undefined);
    setAuditSearch("");
  };
  const clearSavedAuditFilters = () => {
    try { window.localStorage.removeItem(AUDIT_FILTERS_KEY); } catch { /* ignore */ }
    resetAuditFilters();
    toast({ title: "Saved filters cleared", description: "Audit log filters reset to defaults." });
  };
  const hasSavedAuditFilters = (() => {
    try { return !!window.localStorage.getItem(AUDIT_FILTERS_KEY); } catch { return false; }
  })();
  const auditFiltersActive = auditActionFilter !== "all" || auditRangeFilter !== "all" || !!auditDateFrom || !!auditDateTo || !!auditSearch.trim();

  // Actions
  const toggleVerify = async (profId: string, currentStatus: boolean) => {
    const { error } = await supabase.rpc("admin_set_professional_verified", {
      prof_id: profId,
      verified: !currentStatus,
    });
    if (error) {
      console.error("toggleVerify failed", error);
      toast({ title: "Error", description: "Could not update verification. Please try again.", variant: "destructive" });
    } else { toast({ title: currentStatus ? "Professional unverified" : "Professional verified" }); fetchAll(); }
  };

  const toggleLicense = async (profId: string, current: boolean) => {
    const { error } = await supabase.rpc("admin_set_license_verified", {
      prof_id: profId,
      verified: !current,
    });
    if (error) {
      console.error("toggleLicense failed", error);
      toast({ title: "Error", description: "Could not update the licence status. Please try again.", variant: "destructive" });
    } else { toast({ title: current ? "Licence unverified" : "Licence verified" }); fetchAll(); }
  };

  const updateGdprRequest = async (id: string, status: "completed" | "rejected") => {
    const { error } = await supabase.from("gdpr_requests").update({ status }).eq("id", id);
    if (error) {
      console.error("updateGdprRequest failed", error);
      toast({ title: "Error", description: "Could not update the request. Please try again.", variant: "destructive" });
    } else { toast({ title: `Request ${status}` }); fetchAll(); }
  };

  const changeUserRole = async (userId: string, newRole: string, roleId?: string) => {
    if (roleId) {
      const { error } = await supabase.from("user_roles").update({ role: newRole as Database["public"]["Enums"]["app_role"] }).eq("id", roleId);
      if (error) {
        console.error("changeUserRole failed", error);
        toast({ title: "Error", description: "Could not update the role. Please try again.", variant: "destructive" });
      } else { toast({ title: "Role updated" }); fetchAll(); }
    }
  };

  const exportTransactionsPDF = () => {
    const rows = bookings.map((b) => ({
      service: b.services?.name || "—",
      client: b.client_name || "—",
      professional: b.professional_name || "—",
      status: b.status || "—",
      payment: b.payment_status || "—",
      amount: Number(b.total_amount || 0).toFixed(2),
      fee: Number(b.platform_fee || 0).toFixed(2),
      date: b.created_at ? new Date(b.created_at).toLocaleDateString() : "—",
      scheduled: b.scheduled_at ? new Date(b.scheduled_at).toLocaleString() : "—",
    }));
    if (rows.length === 0) {
      toast({ title: "Nothing to export", description: "There are no transactions to include in the report." });
      return;
    }
    const totalAmount = rows.reduce((s, r) => s + Number(r.amount), 0);
    const totalFees = rows.reduce((s, r) => s + Number(r.fee), 0);
    const paidCount = rows.filter((r) => r.payment === "paid").length;

    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(16);
    doc.text("KURAMOS — Transactions Report", 14, 15);
    doc.setFontSize(9);
    doc.setTextColor(110);
    doc.text(`Generated ${new Date().toLocaleString()} · ${rows.length} transactions · ${paidCount} paid`, 14, 22);

    autoTable(doc, {
      startY: 27,
      head: [["Service", "Client", "Professional", "Status", "Payment", "Amount (€)", "Fee (€)", "Date", "Scheduled"]],
      body: rows.map((r) => [r.service, r.client, r.professional, r.status, r.payment, r.amount, r.fee, r.date, r.scheduled]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [41, 128, 185], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: { 5: { halign: "right" }, 6: { halign: "right" } },
      didDrawPage: () => {
        const page = doc.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(130);
        doc.text(`Page ${page}`, doc.internal.pageSize.getWidth() - 20, doc.internal.pageSize.getHeight() - 8);
      },
    });

    const table = __createTable(doc, {
      startY: 27,
      head: [["Service", "Client", "Professional", "Status", "Payment", "Amount (€)", "Fee (€)", "Date", "Scheduled"]],
      body: rows.map((r) => [r.service, r.client, r.professional, r.status, r.payment, r.amount, r.fee, r.date, r.scheduled]),
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [41, 128, 185], textColor: 255 },
      alternateRowStyles: { fillColor: [245, 247, 250] },
      columnStyles: { 5: { halign: "right" }, 6: { halign: "right" } },
      didDrawPage: () => {
        const page = doc.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(130);
        doc.text(`Page ${page}`, doc.internal.pageSize.getWidth() - 20, doc.internal.pageSize.getHeight() - 8);
      },
    });
    __drawTable(doc, table);
    const finalY = table.finalY ?? 27;
    doc.setFontSize(10);
    doc.setTextColor(30);
    doc.text(`Total revenue: €${totalAmount.toFixed(2)}   |   Total platform fees: €${totalFees.toFixed(2)}`, 14, finalY + 10);

    doc.save(`transactions-${format(new Date(), "yyyy-MM-dd")}.pdf`);
    toast({ title: "PDF downloaded", description: "The transactions report was saved to your downloads." });
  };

  const exportCSV = (data: Record<string, unknown>[], filename: string) => {
    if (data.length === 0) return;
    const headers = Object.keys(data[0]).filter(k => typeof data[0][k] !== "object");
    const csvRows = [headers.join(",")];
    data.forEach((row) => {
      csvRows.push(headers.map((h) => `"${String(row[h] ?? "").replace(/"/g, '""')}"`).join(","));
    });
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `${filename}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  if (authLoading || loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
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
              <p className="text-3xl font-bold">€{stats.revenue.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground mt-1">From {stats.paidBookings} transactions</p>
            </CardContent>
          </Card>
          <Card className="border-primary/20 bg-primary/5">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-primary">Platform Fees (20%)</CardTitle>
              <TrendingUp className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-primary">€{stats.fees.toFixed(2)}</p>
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
              <p className="text-xs text-muted-foreground">Active services • Avg price: €{stats.avgServicePrice.toFixed(2)}</p>
            </CardContent>
          </Card>
        </div>

        {/* Revenue Chart */}
        <Card className="mb-8">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg">Revenue Trends</CardTitle>
                <CardDescription>Revenue and platform fees over time</CardDescription>
              </div>
              <Select value={chartRange} onValueChange={(v) => setChartRange(v as typeof chartRange)}>
                <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="90d">Last 90 days</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <p className="py-12 text-center text-muted-foreground">No revenue data for this period.</p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis className="text-xs" tick={{ fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(v) => `€${v}`} />
                  <Tooltip
                    contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }}
                    labelStyle={{ color: 'hsl(var(--foreground))' }}
                    formatter={(value: number) => [`€${value.toFixed(2)}`]}
                  />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Revenue" />
                  <Bar dataKey="fees" fill="hsl(var(--accent))" radius={[4, 4, 0, 0]} name="Platform Fee" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Search & Export */}
        <div className="mb-4 flex items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9" />
          </div>
          <Button variant="outline" size="sm" onClick={() => exportCSV(bookings.map(b => ({ service: b.services?.name, client: b.client_name, professional: b.professional_name, status: b.status, payment: b.payment_status, amount: b.total_amount, fee: b.platform_fee, date: b.created_at, scheduled: b.scheduled_at })), "transactions")}>
            <Download className="mr-1 h-4 w-4" /> Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportTransactionsPDF}>
            <FileText className="mr-1 h-4 w-4" /> Export PDF
          </Button>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="transactions" className="space-y-4">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="transactions">Transactions</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="professionals">Professionals</TabsTrigger>
            <TabsTrigger value="services">Services</TabsTrigger>
            <TabsTrigger value="gdpr">GDPR Requests</TabsTrigger>
            <TabsTrigger value="audit">Audit Log</TabsTrigger>
          </TabsList>

          {/* Transactions Tab */}
          <TabsContent value="transactions">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Recent Transactions</CardTitle>
                <CardDescription>{filteredBookings.length} bookings</CardDescription>
              </CardHeader>
              <CardContent>
                {filteredBookings.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No transactions found.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Service</TableHead>
                        <TableHead>Client</TableHead>
                        <TableHead>Professional</TableHead>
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
                      {filteredBookings.slice(0, 50).map((b) => (
                        <TableRow key={b.id}>
                          <TableCell className="font-medium">{b.services?.name || "—"}</TableCell>
                          <TableCell className="text-sm">{b.client_name || "—"}</TableCell>
                          <TableCell className="text-sm">{b.professional_name || "—"}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[10px]">{b.services?.category || "—"}</Badge></TableCell>
                          <TableCell className="text-sm text-muted-foreground">{new Date(b.created_at).toLocaleDateString()}</TableCell>
                          <TableCell className="text-sm">
                            {b.scheduled_at ? new Date(b.scheduled_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"}
                          </TableCell>
                          <TableCell className="text-right font-medium">€{Number(b.total_amount).toFixed(2)}</TableCell>
                          <TableCell className="text-right text-primary font-medium">€{Number(b.platform_fee).toFixed(2)}</TableCell>
                          <TableCell>
                            <Badge variant={b.status === "confirmed" ? "default" : b.status === "cancelled" ? "destructive" : b.status === "completed" ? "default" : "secondary"} className="text-[10px]">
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
                <CardDescription>{filteredUsers.length} registered users</CardDescription>
              </CardHeader>
              <CardContent>
                {filteredUsers.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No users found.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Phone</TableHead>
                        <TableHead>Joined</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                          <TableCell>
                            <Badge variant={u.role === "admin" ? "destructive" : u.role === "professional" ? "default" : "secondary"} className="text-[10px]">
                              {u.role}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{u.phone || "—"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{new Date(u.created_at).toLocaleDateString()}</TableCell>
                          <TableCell>
                            <Select
                              value={u.role}
                              onValueChange={(newRole) => changeUserRole(u.user_id, newRole, u.role_id)}
                            >
                              <SelectTrigger className="w-[130px] h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="client">Client</SelectItem>
                                <SelectItem value="professional">Professional</SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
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
                <CardDescription>{filteredProfessionals.length} registered • {stats.verifiedPros} verified</CardDescription>
              </CardHeader>
              <CardContent>
                {filteredProfessionals.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No professionals found.</p>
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
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredProfessionals.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-medium">{p.title || "—"}</TableCell>
                          <TableCell>
                            <div>{p.specialty || "—"}</div>
                            {p.license_number && (
                              <button type="button" onClick={() => toggleLicense(p.id, !!p.license_verified)} className="mt-1 text-[10px] text-muted-foreground underline" title="Toggle licence verification">
                                {p.license_body} · {p.license_number} — {p.license_verified ? "✓ licence verified" : "verify licence"}
                              </button>
                            )}
                          </TableCell>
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
                          <TableCell>
                            <Button
                              variant={p.is_verified ? "outline" : "default"}
                              size="sm"
                              onClick={() => toggleVerify(p.id, !!p.is_verified)}
                              className="text-xs"
                            >
                              {p.is_verified ? <><XCircle className="mr-1 h-3 w-3" /> Unverify</> : <><CheckCircle className="mr-1 h-3 w-3" /> Verify</>}
                            </Button>
                          </TableCell>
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
                      {services.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="font-medium">{s.name}</TableCell>
                          <TableCell><Badge variant="outline" className="text-[10px]">{s.category}</Badge></TableCell>
                          <TableCell className="text-sm">{s.duration_minutes} min</TableCell>
                          <TableCell className="text-right font-medium">€{Number(s.price).toFixed(2)}</TableCell>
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

          {/* GDPR Requests Tab */}
          <TabsContent value="gdpr">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">GDPR Requests</CardTitle>
                <CardDescription>Data export and account deletion requests from users</CardDescription>
              </CardHeader>
              <CardContent>
                {gdprRequests.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No GDPR requests yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Requested</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {gdprRequests.map((r) => {
                        const user = users.find((u) => u.user_id === r.user_id);
                        return (
                          <TableRow key={r.id}>
                            <TableCell className="font-medium">{user?.full_name || r.user_id?.slice(0, 8)}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px]">{r.request_type}</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={r.status === "pending" ? "secondary" : r.status === "completed" ? "default" : "destructive"} className="text-[10px]">{r.status}</Badge>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</TableCell>
                            <TableCell>
                              {r.status === "pending" && (
                                <div className="flex gap-1">
                                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateGdprRequest(r.id, "completed")}>
                                    <CheckCircle className="mr-1 h-3 w-3" /> Complete
                                  </Button>
                                  <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => updateGdprRequest(r.id, "rejected")}>
                                    <XCircle className="mr-1 h-3 w-3" /> Reject
                                  </Button>
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Audit Log Tab */}
          <TabsContent value="audit">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <FileClock className="h-5 w-5" /> Admin Audit Log
                    </CardTitle>
                    <CardDescription>
                      Showing {filteredAuditLog.length} of {auditLog.length} entries
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search actor, target, action…"
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        className="pl-8 h-9 w-[220px]"
                      />
                    </div>
                    <Select value={auditActionFilter} onValueChange={setAuditActionFilter}>
                      <SelectTrigger className="w-[180px] h-9"><SelectValue placeholder="Action type" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All actions</SelectItem>
                        {auditActions.map((a) => (
                          <SelectItem key={a} value={a}>{a}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={auditRangeFilter}
                      onValueChange={(v) => {
                        setAuditRangeFilter(v as AuditRange);
                        if (v !== "custom") {
                          setAuditDateFrom(undefined);
                          setAuditDateTo(undefined);
                        }
                      }}
                    >
                      <SelectTrigger className="w-[150px] h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All time</SelectItem>
                        <SelectItem value="24h">Last 24 hours</SelectItem>
                        <SelectItem value="7d">Last 7 days</SelectItem>
                        <SelectItem value="30d">Last 30 days</SelectItem>
                        <SelectItem value="90d">Last 90 days</SelectItem>
                        <SelectItem value="custom">Custom range</SelectItem>
                      </SelectContent>
                    </Select>
                    {auditRangeFilter === "custom" && (
                      <>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className={cn("h-9 justify-start font-normal", !auditDateFrom && "text-muted-foreground")}
                            >
                              <CalendarIcon className="mr-1 h-4 w-4" />
                              {auditDateFrom ? format(auditDateFrom, "MMM d, yyyy") : "From"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <CalendarPicker
                              mode="single"
                              selected={auditDateFrom}
                              onSelect={setAuditDateFrom}
                              disabled={(d) => (auditDateTo ? d > auditDateTo : false) || d > new Date()}
                              initialFocus
                              className={cn("p-3 pointer-events-auto")}
                            />
                          </PopoverContent>
                        </Popover>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              size="sm"
                              className={cn("h-9 justify-start font-normal", !auditDateTo && "text-muted-foreground")}
                            >
                              <CalendarIcon className="mr-1 h-4 w-4" />
                              {auditDateTo ? format(auditDateTo, "MMM d, yyyy") : "To"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <CalendarPicker
                              mode="single"
                              selected={auditDateTo}
                              onSelect={setAuditDateTo}
                              disabled={(d) => (auditDateFrom ? d < auditDateFrom : false) || d > new Date()}
                              initialFocus
                              className={cn("p-3 pointer-events-auto")}
                            />
                          </PopoverContent>
                        </Popover>
                      </>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={resetAuditFilters}
                      disabled={!auditFiltersActive}
                    >
                      <RotateCcw className="mr-1 h-4 w-4" /> Reset
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearSavedAuditFilters}
                      disabled={!hasSavedAuditFilters && !auditFiltersActive}
                      title="Remove saved filter preferences and reset to defaults"
                    >
                      <Trash2 className="mr-1 h-4 w-4" /> Clear saved
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => exportCSV(
                        filteredAuditLog.map(a => ({
                          when: a.created_at,
                          action: a.action,
                          actor_id: a.actor_id,
                          target_user_id: a.target_user_id,
                          old: a.old_value ? JSON.stringify(a.old_value) : "",
                          new: a.new_value ? JSON.stringify(a.new_value) : "",
                        })),
                        "audit-log"
                      )}
                    >
                      <Download className="mr-1 h-4 w-4" /> Export
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {filteredAuditLog.length === 0 ? (
                  <p className="py-8 text-center text-muted-foreground">No audit entries match these filters.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>When</TableHead>
                        <TableHead>Action</TableHead>
                        <TableHead>Actor</TableHead>
                        <TableHead>Target user</TableHead>
                        <TableHead>Change</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAuditLog.map((entry) => {
                        const actor = users.find((u) => u.user_id === entry.actor_id);
                        const target = users.find((u) => u.user_id === entry.target_user_id);
                        const oldValue = isRecord(entry.old_value) ? entry.old_value : undefined;
                        const newValue = isRecord(entry.new_value) ? entry.new_value : undefined;
                        const metadata = isRecord(entry.metadata) ? entry.metadata : undefined;
                        const oldRole = jsonStr(oldValue?.role);
                        const newRole = jsonStr(newValue?.role);
                        return (
                          <TableRow key={entry.id}>
                            <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                              {new Date(entry.created_at).toLocaleString()}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px]">{entry.action}</Badge>
                            </TableCell>
                            <TableCell className="text-sm">
                              {actor?.full_name || <span className="text-muted-foreground">{entry.actor_id?.slice(0, 8) || "system"}</span>}
                            </TableCell>
                            <TableCell className="text-sm">
                              {target?.full_name || <span className="text-muted-foreground">{entry.target_user_id?.slice(0, 8) || "—"}</span>}
                            </TableCell>
                            <TableCell className="text-sm">
                              {entry.target_table === 'user_roles' && (oldRole || newRole) ? (
                                oldRole && newRole ? (
                                  <span><Badge variant="secondary" className="text-[10px]">{oldRole}</Badge> → <Badge className="text-[10px]">{newRole}</Badge></span>
                                ) : newRole ? (
                                  <Badge className="text-[10px]">{newRole}</Badge>
                                ) : (
                                  <Badge variant="secondary" className="text-[10px]">removed: {oldRole}</Badge>
                                )
                              ) : entry.action === 'professional_verified' || entry.action === 'professional_unverified' ? (
                                <span className="text-muted-foreground">
                                  {jsonStr(newValue?.title) ? <span className="font-medium text-foreground">{jsonStr(newValue?.title)}: </span> : null}
                                  <Badge variant={entry.action === 'professional_verified' ? 'default' : 'secondary'} className="text-[10px]">
                                    {entry.action === 'professional_verified' ? 'verified' : 'unverified'}
                                  </Badge>
                                </span>
                              ) : entry.action === 'service_deleted' ? (
                                <span className="text-muted-foreground">
                                  <span className="font-medium text-foreground">{jsonStr(oldValue?.name) || '—'}</span>
                                  {jsonNum(oldValue?.price) != null && <> • €{Number(jsonNum(oldValue?.price)).toFixed(2)}</>}
                                  {jsonStr(oldValue?.category) && <> • {jsonStr(oldValue?.category)}</>}
                                </span>
                              ) : entry.action === 'booking_rescheduled' ? (
                                <span className="text-muted-foreground">
                                  {jsonStr(metadata?.service_name) && (
                                    <span className="font-medium text-foreground">{jsonStr(metadata?.service_name)}: </span>
                                  )}
                                  <Badge variant="outline" className="text-[10px] mr-1">rescheduled</Badge>
                                  {jsonStr(oldValue?.scheduled_at) && (
                                    <span className="text-xs">
                                      {new Date(jsonStr(oldValue?.scheduled_at)!).toLocaleString()} → {jsonStr(newValue?.scheduled_at) ? new Date(jsonStr(newValue?.scheduled_at)!).toLocaleString() : '—'}
                                    </span>
                                  )}
                                </span>
                              ) : entry.action?.startsWith('booking_payment_') ? (
                                <span className="text-muted-foreground">
                                  {jsonStr(metadata?.service_name) && (
                                    <span className="font-medium text-foreground">{jsonStr(metadata?.service_name)}: </span>
                                  )}
                                  <Badge variant="outline" className="text-[10px] mr-1">payment</Badge>
                                  {jsonStr(oldValue?.payment_status) && (
                                    <>
                                      <Badge variant="secondary" className="text-[10px]">{jsonStr(oldValue?.payment_status)}</Badge>{' → '}
                                    </>
                                  )}
                                  <Badge
                                    variant={
                                      jsonStr(newValue?.payment_status) === 'paid' ? 'default'
                                      : jsonStr(newValue?.payment_status) === 'refunded' ? 'destructive'
                                      : 'secondary'
                                    }
                                    className="text-[10px]"
                                  >
                                    {jsonStr(newValue?.payment_status) || '—'}
                                  </Badge>
                                </span>
                              ) : entry.action?.startsWith('booking_') ? (
                                <span className="text-muted-foreground">
                                  {jsonStr(metadata?.service_name) && (
                                    <span className="font-medium text-foreground">{jsonStr(metadata?.service_name)}: </span>
                                  )}
                                  {jsonStr(oldValue?.status) && (
                                    <>
                                      <Badge variant="secondary" className="text-[10px]">{jsonStr(oldValue?.status)}</Badge>{' → '}
                                    </>
                                  )}
                                  <Badge
                                    variant={
                                      jsonStr(newValue?.status) === 'completed' ? 'default'
                                      : jsonStr(newValue?.status) === 'cancelled' ? 'destructive'
                                      : 'secondary'
                                    }
                                    className="text-[10px]"
                                  >
                                    {jsonStr(newValue?.status) || entry.action.replace('booking_', '')}
                                  </Badge>
                                </span>
                              ) : entry.action === 'service_created' ? (
                                <span className="text-muted-foreground">
                                  <Badge variant="default" className="text-[10px] mr-1">new</Badge>
                                  <span className="font-medium text-foreground">{jsonStr(newValue?.name) || '—'}</span>
                                  {jsonNum(newValue?.price) != null && <> • €{Number(jsonNum(newValue?.price)).toFixed(2)}</>}
                                  {jsonStr(newValue?.category) && <> • {jsonStr(newValue?.category)}</>}
                                </span>
                              ) : entry.action === 'service_updated' ? (
                                <span className="text-muted-foreground">
                                  <span className="font-medium text-foreground">{jsonStr(newValue?.name) || '—'}</span>
                                  {isRecord(newValue?.changes) && (
                                    <span className="ml-1 text-xs">
                                      {Object.keys(newValue.changes).slice(0, 3).map((k) => (
                                        <Badge key={k} variant="secondary" className="text-[10px] ml-1">{k}</Badge>
                                      ))}
                                      {Object.keys(newValue.changes).length > 3 && <span className="ml-1">+{Object.keys(newValue.changes).length - 3}</span>}
                                    </span>
                                  )}
                                </span>
                              ) : entry.action === 'professional_profile_updated' || entry.action === 'professional_stripe_changed' ? (
                                <span className="text-muted-foreground">
                                  {entry.action === 'professional_stripe_changed' && (
                                    <Badge variant="destructive" className="text-[10px] mr-1">stripe</Badge>
                                  )}
                                  {isRecord(newValue?.changes) && Object.keys(newValue.changes).slice(0, 4).map((k) => (
                                    <Badge key={k} variant="secondary" className="text-[10px] ml-1">{k}</Badge>
                                  ))}
                                  {isRecord(newValue?.changes) && Object.keys(newValue.changes).length > 4 && (
                                    <span className="ml-1 text-xs">+{Object.keys(newValue.changes).length - 4}</span>
                                  )}
                                </span>
                              ) : "—"}
                            </TableCell>
                          </TableRow>
                        );
                      })}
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
