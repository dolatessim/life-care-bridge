import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

const Privacy = () => {
  useEffect(() => {
    document.title = "Privacy Policy | HealthConnect";
  }, []);

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto max-w-3xl px-4 py-12">
        <Link to="/" className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>
        <h1 className="text-3xl font-bold font-display mb-8">Privacy Policy</h1>

        <div className="prose prose-sm max-w-none text-muted-foreground space-y-6">
          <section>
            <h2 className="text-lg font-semibold text-foreground">1. Information We Collect</h2>
            <p>We collect information you provide directly, such as your name, email, phone number, and booking details. We also collect usage data to improve our services.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">2. How We Use Your Information</h2>
            <p>Your information is used to provide and improve our services, process payments, communicate with you about bookings, and ensure platform security.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">3. Data Sharing</h2>
            <p>We share necessary booking information between clients and professionals. We do not sell your personal data to third parties. Payment data is processed by our secure payment provider.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">4. Data Security</h2>
            <p>We implement industry-standard security measures including encryption, secure authentication, and row-level security to protect your data.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">5. Cookies</h2>
            <p>We use essential cookies for authentication and session management. No tracking cookies are used without your consent.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">6. Your Rights</h2>
            <p>You have the right to access, correct, or delete your personal data. Contact us to exercise these rights.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-foreground">7. Contact</h2>
            <p>For privacy-related questions, please contact us through the platform.</p>
          </section>

          <p className="text-xs text-muted-foreground pt-4 border-t">Last updated: April 2026</p>
        </div>
      </div>
    </div>
  );
};

export default Privacy;
