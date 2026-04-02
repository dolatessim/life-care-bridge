import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Heart, Shield, Users, ArrowRight, Stethoscope, Brain, Apple, Dumbbell, CheckCircle2 } from "lucide-react";
import heroImage from "@/assets/hero-health.jpg";

const categories = [
  { icon: Stethoscope, label: "Doctors", desc: "General & specialist physicians", color: "bg-blue-500/10 text-blue-600 dark:text-blue-400" },
  { icon: Brain, label: "Psychologists", desc: "Mental health & therapy", color: "bg-purple-500/10 text-purple-600 dark:text-purple-400" },
  { icon: Apple, label: "Nutritionists", desc: "Diet & wellness plans", color: "bg-green-500/10 text-green-600 dark:text-green-400" },
  { icon: Heart, label: "Physiotherapy", desc: "Recovery & rehabilitation", color: "bg-rose-500/10 text-rose-600 dark:text-rose-400" },
  { icon: Dumbbell, label: "Personal Trainers", desc: "Fitness & strength coaching", color: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
];

const stats = [
  { value: "500+", label: "Professionals" },
  { value: "10k+", label: "Consultations" },
  { value: "4.9", label: "Avg Rating" },
];

const Index = () => {
  return (
    <div className="min-h-screen">
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img src={heroImage} alt="Health professionals" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-br from-[hsl(224,30%,12%)]/95 via-[hsl(224,30%,12%)]/80 to-[hsl(245,58%,51%)]/60" />
        </div>
        <div className="container relative mx-auto px-4 py-24 md:py-36 lg:py-44">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-4 py-1.5 text-sm text-primary-foreground/90 backdrop-blur-sm animate-fade-in">
              <CheckCircle2 className="h-4 w-4" /> Trusted by thousands of patients
            </div>
            <h1 className="mb-6 text-4xl font-extrabold leading-[1.1] tracking-tight text-primary-foreground md:text-5xl lg:text-6xl font-display animate-fade-in" style={{ animationDelay: "0.1s" }}>
              Your Health,{" "}
              <span className="bg-gradient-to-r from-purple-300 to-pink-300 bg-clip-text text-transparent">
                Simplified
              </span>
            </h1>
            <p className="mb-10 max-w-lg text-lg leading-relaxed text-primary-foreground/75 animate-fade-in" style={{ animationDelay: "0.2s" }}>
              Connect with verified health professionals. Book consultations, therapy sessions, nutrition plans, and more — all in one place.
            </p>
            <div className="flex flex-wrap gap-4 animate-fade-in" style={{ animationDelay: "0.3s" }}>
              <Link to="/services">
                <Button size="lg" className="gradient-hero border-0 px-8 text-base font-semibold text-primary-foreground shadow-elevated hover:opacity-90 transition-opacity">
                  Find a Professional <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link to="/auth?mode=signup&role=professional">
                <Button size="lg" variant="outline" className="border-primary-foreground/40 px-8 text-base text-primary-foreground bg-primary-foreground/10 hover:bg-primary-foreground/20">
                  Join as Professional
                </Button>
              </Link>
            </div>
            {/* Stats */}
            <div className="mt-14 flex gap-10 animate-fade-in" style={{ animationDelay: "0.4s" }}>
              {stats.map(({ value, label }) => (
                <div key={label}>
                  <p className="text-2xl font-bold text-primary-foreground">{value}</p>
                  <p className="text-sm text-primary-foreground/60">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="container mx-auto px-4 py-24">
        <div className="mb-14 max-w-lg">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary">Specialties</p>
          <h2 className="mb-3 text-3xl font-bold font-display">Find the Right Specialist</h2>
          <p className="text-muted-foreground">Browse health professionals by specialty and book in minutes.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {categories.map(({ icon: Icon, label, desc, color }) => (
            <Link
              key={label}
              to={`/services?category=${label.toLowerCase()}`}
              className="group relative rounded-2xl border bg-card p-6 shadow-card transition-all duration-300 hover:shadow-elevated hover:-translate-y-1"
            >
              <div className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${color} transition-transform duration-300 group-hover:scale-110`}>
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="mb-1 font-semibold text-card-foreground">{label}</h3>
              <p className="text-sm text-muted-foreground">{desc}</p>
              <ArrowRight className="absolute right-5 top-6 h-4 w-4 text-muted-foreground/0 transition-all group-hover:text-muted-foreground/60 group-hover:translate-x-1" />
            </Link>
          ))}
        </div>
      </section>

      {/* Trust */}
      <section className="gradient-warm border-y">
        <div className="container mx-auto px-4 py-24">
          <div className="mb-14 text-center">
            <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-primary">Why HealthConnect</p>
            <h2 className="text-3xl font-bold font-display">Built on Trust</h2>
          </div>
          <div className="grid gap-8 md:grid-cols-3">
            {[
              { icon: Shield, title: "Verified Professionals", desc: "Every professional is vetted and verified before joining the platform." },
              { icon: Heart, title: "Secure Payments", desc: "Pay securely through encrypted payment processing. Your data is always protected." },
              { icon: Users, title: "Community Trust", desc: "Read reviews and ratings from real clients before booking." },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl bg-card p-8 shadow-card text-center">
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
                  <Icon className="h-7 w-7 text-primary" />
                </div>
                <h3 className="mb-2 text-lg font-semibold font-display">{title}</h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 py-24 text-center">
        <div className="mx-auto max-w-xl">
          <h2 className="mb-4 text-3xl font-bold font-display">Ready to Get Started?</h2>
          <p className="mx-auto mb-10 max-w-md text-muted-foreground">
            Whether you're seeking care or offering it, HealthConnect makes it simple.
          </p>
          <div className="flex justify-center gap-4">
            <Link to="/auth?mode=signup">
              <Button size="lg" className="px-8 font-semibold">Sign Up Free</Button>
            </Link>
            <Link to="/services">
              <Button size="lg" variant="outline" className="px-8">Browse Services</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-card">
        <div className="container mx-auto px-4 py-8">
          <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg gradient-hero">
                <Heart className="h-4 w-4 text-primary-foreground" />
              </div>
              <span className="font-display font-bold text-lg">HealthConnect</span>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <Link to="/terms" className="hover:text-foreground transition-colors">Terms</Link>
              <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy</Link>
              <span>© 2026 HealthConnect</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;