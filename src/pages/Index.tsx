import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Heart, Shield, Users, ArrowRight, Stethoscope, Brain, Apple } from "lucide-react";
import heroImage from "@/assets/hero-health.jpg";

const categories = [
  { icon: Stethoscope, label: "Doctors", desc: "General & specialist physicians" },
  { icon: Brain, label: "Psychologists", desc: "Mental health & therapy" },
  { icon: Apple, label: "Nutritionists", desc: "Diet & wellness plans" },
  { icon: Heart, label: "Physiotherapy", desc: "Recovery & rehabilitation" },
];

const Index = () => {
  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroImage} alt="Health professionals" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-foreground/80 to-foreground/40" />
        </div>
        <div className="container relative mx-auto px-4 py-28 md:py-40">
          <div className="max-w-xl animate-fade-in">
            <h1 className="mb-6 text-4xl font-bold leading-tight text-primary-foreground md:text-5xl lg:text-6xl">
              Your Health, <br />Your Choice
            </h1>
            <p className="mb-8 text-lg text-primary-foreground/80">
              Connect with verified health professionals. Book consultations, therapy sessions, nutrition plans, and more — all in one place.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link to="/services">
                <Button size="lg" className="gradient-hero border-0 text-primary-foreground shadow-elevated">
                  Find a Professional <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link to="/auth?mode=signup&role=professional">
                <Button size="lg" variant="outline" className="border-primary-foreground/30 text-primary-foreground hover:bg-primary-foreground/10">
                  Join as Professional
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="container mx-auto px-4 py-20">
        <div className="mb-12 text-center">
          <h2 className="mb-3 text-3xl font-bold">Find the Right Specialist</h2>
          <p className="text-muted-foreground">Browse health professionals by specialty</p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map(({ icon: Icon, label, desc }) => (
            <Link
              key={label}
              to={`/services?category=${label.toLowerCase()}`}
              className="group rounded-xl border bg-card p-6 text-center shadow-card transition-all hover:shadow-elevated hover:-translate-y-1"
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <Icon className="h-7 w-7" />
              </div>
              <h3 className="mb-1 font-semibold text-card-foreground">{label}</h3>
              <p className="text-sm text-muted-foreground">{desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Trust */}
      <section className="gradient-warm">
        <div className="container mx-auto px-4 py-20">
          <div className="grid items-center gap-12 md:grid-cols-3">
            {[
              { icon: Shield, title: "Verified Professionals", desc: "Every professional is vetted and verified before joining the platform." },
              { icon: Heart, title: "Secure Payments", desc: "Pay securely through Stripe. Your financial data is always protected." },
              { icon: Users, title: "Community Trust", desc: "Read reviews and ratings from real clients before booking." },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="text-center">
                <Icon className="mx-auto mb-4 h-10 w-10 text-primary" />
                <h3 className="mb-2 text-xl font-semibold">{title}</h3>
                <p className="text-sm text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 py-20 text-center">
        <h2 className="mb-4 text-3xl font-bold">Ready to Get Started?</h2>
        <p className="mx-auto mb-8 max-w-md text-muted-foreground">
          Whether you're seeking care or offering it, HealthConnect makes it simple.
        </p>
        <div className="flex justify-center gap-4">
          <Link to="/auth?mode=signup">
            <Button size="lg">Sign Up Free</Button>
          </Link>
          <Link to="/services">
            <Button size="lg" variant="outline">Browse Services</Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-card">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
            <div className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-primary" />
              <span className="font-serif font-semibold">HealthConnect</span>
            </div>
            <p className="text-sm text-muted-foreground">© 2026 HealthConnect. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
