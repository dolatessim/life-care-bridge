import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";
import { format, subMonths, startOfMonth, endOfMonth, eachMonthOfInterval, isSameMonth } from "date-fns";
import { TrendingUp, BarChart3, PieChart as PieChartIcon } from "lucide-react";

interface AnalyticsService {
  name?: string | null;
}

interface AnalyticsBooking {
  status: string | null;
  scheduled_at: string | null;
  payment_status: string | null;
  total_amount: number | string | null;
  platform_fee: number | string | null;
  services?: AnalyticsService | null;
}

interface ProfessionalAnalyticsProps {
  bookings: AnalyticsBooking[];
  services: AnalyticsService[];
}

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--chart-2, 173 58% 39%))",
  "hsl(var(--chart-3, 197 37% 24%))",
  "hsl(var(--chart-4, 43 74% 66%))",
  "hsl(var(--chart-5, 27 87% 67%))",
];

const revenueConfig: ChartConfig = {
  revenue: { label: "Revenue", color: "hsl(var(--primary))" },
};

const bookingsConfig: ChartConfig = {
  bookings: { label: "Bookings", color: "hsl(var(--primary))" },
};

const ProfessionalAnalytics = ({ bookings, services }: ProfessionalAnalyticsProps) => {
  const [period] = useState(6);

  const months = useMemo(() => {
    const end = new Date();
    const start = startOfMonth(subMonths(end, period - 1));
    return eachMonthOfInterval({ start, end: endOfMonth(end) });
  }, [period]);

  // Revenue by month
  const revenueData = useMemo(() => {
    return months.map((month) => {
      const monthBookings = bookings.filter(
        (b) =>
          b.payment_status === "paid" &&
          b.scheduled_at &&
          isSameMonth(new Date(b.scheduled_at), month)
      );
      const revenue = monthBookings.reduce(
        (sum, b) => sum + Number(b.total_amount) - Number(b.platform_fee),
        0
      );
      return {
        month: format(month, "MMM"),
        revenue: Math.round(revenue * 100) / 100,
      };
    });
  }, [bookings, months]);

  // Booking count by month
  const bookingTrendData = useMemo(() => {
    return months.map((month) => {
      const count = bookings.filter(
        (b) =>
          b.status !== "cancelled" &&
          b.scheduled_at &&
          isSameMonth(new Date(b.scheduled_at), month)
      ).length;
      return { month: format(month, "MMM"), bookings: count };
    });
  }, [bookings, months]);

  // Status breakdown
  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    bookings.forEach((b) => {
      const s = b.status || "pending";
      counts[s] = (counts[s] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [bookings]);

  // Top services by booking count
  const serviceData = useMemo(() => {
    const counts: Record<string, number> = {};
    bookings.forEach((b) => {
      const name = b.services?.name || "Unknown";
      counts[name] = (counts[name] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);
  }, [bookings]);

  // Summary stats
  const totalRevenue = bookings
    .filter((b) => b.payment_status === "paid")
    .reduce((sum, b) => sum + Number(b.total_amount) - Number(b.platform_fee), 0);

  const completedCount = bookings.filter((b) => b.status === "completed").length;
  const cancelledCount = bookings.filter((b) => b.status === "cancelled").length;
  const conversionRate = bookings.length > 0 ? Math.round((completedCount / bookings.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-semibold font-serif flex items-center gap-2">
        <BarChart3 className="h-5 w-5" /> Analytics
      </h2>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Total Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-primary">€{totalRevenue.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{completedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Cancelled</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{cancelledCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Completion Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{conversionRate}%</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="revenue" className="w-full">
        <TabsList className="w-full sm:w-auto">
          <TabsTrigger value="revenue" className="gap-1">
            <TrendingUp className="h-3 w-3" /> Revenue
          </TabsTrigger>
          <TabsTrigger value="bookings" className="gap-1">
            <BarChart3 className="h-3 w-3" /> Bookings
          </TabsTrigger>
          <TabsTrigger value="breakdown" className="gap-1">
            <PieChartIcon className="h-3 w-3" /> Breakdown
          </TabsTrigger>
        </TabsList>

        <TabsContent value="revenue">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Monthly Revenue (Last {period} months)</CardTitle>
            </CardHeader>
            <CardContent>
              {revenueData.every((d) => d.revenue === 0) ? (
                <p className="py-12 text-center text-muted-foreground">No revenue data yet</p>
              ) : (
                <ChartContainer config={revenueConfig} className="h-[300px] w-full">
                  <BarChart data={revenueData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="month" className="text-xs" />
                    <YAxis className="text-xs" tickFormatter={(v) => `$${v}`} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ChartContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bookings">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Booking Trends (Last {period} months)</CardTitle>
            </CardHeader>
            <CardContent>
              {bookingTrendData.every((d) => d.bookings === 0) ? (
                <p className="py-12 text-center text-muted-foreground">No booking data yet</p>
              ) : (
                <ChartContainer config={bookingsConfig} className="h-[300px] w-full">
                  <LineChart data={bookingTrendData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="month" className="text-xs" />
                    <YAxis className="text-xs" allowDecimals={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line
                      type="monotone"
                      dataKey="bookings"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      dot={{ fill: "hsl(var(--primary))" }}
                    />
                  </LineChart>
                </ChartContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="breakdown">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Booking Status</CardTitle>
              </CardHeader>
              <CardContent>
                {statusData.length === 0 ? (
                  <p className="py-12 text-center text-muted-foreground">No data yet</p>
                ) : (
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={80}
                          paddingAngle={4}
                          dataKey="value"
                          label={({ name, value }) => `${name} (${value})`}
                        >
                          {statusData.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Top Services</CardTitle>
              </CardHeader>
              <CardContent>
                {serviceData.length === 0 ? (
                  <p className="py-12 text-center text-muted-foreground">No data yet</p>
                ) : (
                  <div className="space-y-3">
                    {serviceData.map((s, i) => (
                      <div key={s.name} className="flex items-center gap-3">
                        <div
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: COLORS[i % COLORS.length] }}
                        />
                        <span className="text-sm flex-1 truncate">{s.name}</span>
                        <span className="text-sm font-semibold">{s.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ProfessionalAnalytics;
