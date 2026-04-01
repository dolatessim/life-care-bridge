import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const Terms = () => {
  useEffect(() => {
    document.title = "Terms of Service | HealthConnect";
  }, []);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto max-w-3xl px-4 py-12">
        <Link to="/" className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
        <h1 className="text-3xl font-bold font-display mb-8">Terms of Service</h1>

        <div className="prose prose-sm max-w-none text-muted-foreground space-y-6">
          <section>
            <h2 className="text-lg font-semibold text-foreground">1. Acceptance of Terms</h2>
            <p>By accessing and using HealthConnect, you agree to be bound by these Terms of Service. If you do not agree, please do not use our platform.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">2. Description of Service</h2>
            <p>HealthConnect is an online marketplace that connects clients with verified health professionals for booking consultations, therapy sessions, and other health-related services.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">3. User Accounts</h2>
            <p>You must provide accurate information when creating an account. You are responsible for maintaining the confidentiality of your account credentials and for all activities under your account.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">4. Bookings and Payments</h2>
            <p>All bookings are subject to availability. Payments are processed securely through our payment provider. A platform fee may apply to each transaction.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">5. Cancellations and Refunds</h2>
            <p>Cancellation policies may vary by professional. Refunds are processed according to our refund policy and the specific terms of each booking.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">6. Professional Responsibilities</h2>
            <p>Health professionals on the platform are independent contractors. HealthConnect does not provide medical advice and is not responsible for the quality of services provided by professionals.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">7. Limitation of Liability</h2>
            <p>HealthConnect is provided "as is" without warranties. We are not liable for any indirect, incidental, or consequential damages arising from your use of the platform.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">8. Changes to Terms</h2>
            <p>We reserve the right to modify these terms at any time. Continued use of the platform after changes constitutes acceptance of the updated terms.</p>
          </section>

          <p className="text-xs text-muted-foreground pt-4 border-t">Last updated: April 2026</p>
        </div>
      </div>
    </div>
  );
};

export default Terms;
