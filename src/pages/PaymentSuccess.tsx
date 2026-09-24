import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";

const PaymentSuccess = () => (
  <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-background px-4">
    <div className="text-center">
      <CheckCircle className="mx-auto mb-4 h-16 w-16 text-primary" />
      <h1 className="mb-2 text-3xl font-bold font-serif">Payment Successful!</h1>
      <p className="mb-2 text-muted-foreground">Your booking has been confirmed. You'll receive a confirmation email shortly.</p>
      <p className="mb-6 text-sm text-muted-foreground">Paid by Multibanco reference? Your booking is confirmed automatically as soon as the payment clears.</p>
      <Link to="/dashboard"><Button>Go to Dashboard</Button></Link>
    </div>
  </div>
);

export default PaymentSuccess;
