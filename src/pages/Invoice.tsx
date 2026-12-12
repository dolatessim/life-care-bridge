import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

type InvoiceBooking = {
  id: string;
  invoice_number: string | null;
  invoice_issued_at: string | null;
  created_at: string;
  billing_name: string | null;
  client_nif: string | null;
  total_amount: number;
  sessions_total: number;
  scheduled_at: string | null;
  professional_id: string;
  services: { name: string | null; sessions_count: number | null } | null;
};

type InvoicePro = {
  user_id: string | null;
  title: string | null;
  license_body: string | null;
  license_number: string | null;
  location: string | null;
  full_name?: string | null;
};

const Invoice = () => {
  const { id } = useParams();
  const [b, setB] = useState<InvoiceBooking | null>(null);
  const [pro, setPro] = useState<InvoicePro | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("bookings").select("*, services(name, sessions_count)").eq("id", id!).maybeSingle();
      setB(data);
      if (data) {
        const { data: p } = await supabase.from("professional_profiles_public")
          .select("user_id, title, license_body, license_number, location").eq("id", data.professional_id).maybeSingle();
        const { data: n } = p ? await supabase.from("profiles_public").select("full_name").eq("user_id", p.user_id).maybeSingle() : { data: null };
        setPro({ ...p, full_name: n?.full_name });
      }
      setLoading(false);
    })();
  }, [id]);

  if (loading) return <div className="p-8 text-center text-muted-foreground">…</div>;
  if (!b || !b.invoice_number) return <div className="p-8 text-center text-muted-foreground">Invoice not available</div>;

  const total = Number(b.total_amount);
  return (
    <div className="container mx-auto max-w-2xl px-4 py-10">
      <div className="mb-4 flex justify-end print:hidden">
        <Button onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" /> Print / PDF</Button>
      </div>
      <div className="rounded-lg border bg-card p-8 text-sm">
        <div className="mb-6 flex justify-between">
          <div>
            <h1 className="text-2xl font-bold font-display">Recibo / Receipt</h1>
            <p className="text-muted-foreground">Nº {b.invoice_number}</p>
          </div>
          <div className="text-right text-muted-foreground">
            <p>{new Date(b.invoice_issued_at || b.created_at).toLocaleDateString("pt-PT")}</p>
          </div>
        </div>
        <div className="mb-6 grid grid-cols-2 gap-6">
          <div>
            <p className="font-semibold">Prestador</p>
            <p>{pro?.full_name}</p>
            <p className="text-muted-foreground">{pro?.title}</p>
            {pro?.license_number && <p className="text-muted-foreground">{pro.license_body} · Cédula {pro.license_number}</p>}
            {pro?.location && <p className="text-muted-foreground">{pro.location}</p>}
          </div>
          <div>
            <p className="font-semibold">Cliente</p>
            <p>{b.billing_name || "Consumidor final"}</p>
            <p className="text-muted-foreground">NIF: {b.client_nif || "—"}</p>
          </div>
        </div>
        <table className="w-full">
          <thead><tr className="border-b text-left"><th className="py-2">Descrição</th><th className="py-2 text-right">Valor</th></tr></thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2">{b.services?.name}{b.sessions_total > 1 ? ` (${b.sessions_total} sessões)` : ""}{b.scheduled_at ? ` — ${new Date(b.scheduled_at).toLocaleString("pt-PT")}` : ""}</td>
              <td className="py-2 text-right">€{total.toFixed(2)}</td>
            </tr>
          </tbody>
          <tfoot><tr><td className="py-2 font-semibold">Total</td><td className="py-2 text-right font-semibold">€{total.toFixed(2)}</td></tr></tfoot>
        </table>
        <p className="mt-6 text-xs text-muted-foreground">Serviço de saúde. Documento emitido pela plataforma KURAMOS. como comprovativo de pagamento. A fatura fiscal certificada é emitida pelo prestador.</p>
      </div>
    </div>
  );
};

export default Invoice;
