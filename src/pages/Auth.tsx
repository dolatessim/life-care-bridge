import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { Heart, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

type AppRole = "client" | "professional";

const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name must be less than 100 characters"),
  email: z.string().trim().email("Invalid email address").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(128, "Password must be less than 128 characters"),
});

const signInSchema = z.object({
  email: z.string().trim().email("Invalid email address").max(255),
  password: z.string().min(1, "Password is required").max(128),
});

const Auth = () => {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get("mode") === "signup" ? "signup" : "login";
  const initialRole = (searchParams.get("role") as AppRole) || "client";

  const [mode, setMode] = useState<"login" | "signup">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<AppRole>(initialRole);
  const [submitting, setSubmitting] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const { signUp, signIn, user, role: currentRole } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (user && currentRole) {
      if (currentRole === "admin") navigate("/admin");
      else if (currentRole === "professional") navigate("/professional");
      else navigate("/dashboard");
    }
  }, [user, currentRole, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    // Validate inputs
    try {
      if (mode === "signup") {
        if (!acceptTerms) {
          toast({ title: "Consent required", description: "Please accept the Terms and Privacy Policy.", variant: "destructive" });
          setSubmitting(false);
          return;
        }
        const result = signUpSchema.safeParse({ fullName, email, password });
        if (!result.success) {
          const firstError = result.error.errors[0]?.message || "Invalid input";
          toast({ title: "Validation Error", description: firstError, variant: "destructive" });
          setSubmitting(false);
          return;
        }
      } else {
        const result = signInSchema.safeParse({ email, password });
        if (!result.success) {
          const firstError = result.error.errors[0]?.message || "Invalid input";
          toast({ title: "Validation Error", description: firstError, variant: "destructive" });
          setSubmitting(false);
          return;
        }
      }
    } catch {
      setSubmitting(false);
      return;
    }

    if (mode === "signup") {
      const { error } = await signUp(email.trim(), password, fullName.trim(), role);
      if (error) {
        // Neutral response: never reveal whether this address already has an account.
        console.error("Sign up failed", error);
        toast({ title: "Check your email", description: "If we can create an account for this address, you'll receive a verification link shortly." });
      } else {
        if (role === "professional") {
          toast({ title: "Account created!", description: "Redirecting you to set up payments..." });
          const waitForProfile = async () => {
            for (let i = 0; i < 10; i++) {
              await new Promise(r => setTimeout(r, 1000));
              const { data: session } = await supabase.auth.getSession();
              if (session?.session) {
                const { data: roleRow } = await supabase
                  .from("user_roles").select("role")
                  .eq("user_id", session.session.user.id).eq("role", "professional").maybeSingle();
                if (!roleRow) continue; // role not assigned yet, retry
                try {
                  const { data } = await supabase.functions.invoke("create-connect-account");
                  if (data?.url) {
                    window.location.href = data.url;
                    return;
                  }
                } catch {
                  // fall through to retry / dashboard message
                }
              }
            }
            toast({ title: "Check your email", description: "Please verify your email, then complete Stripe onboarding from your dashboard." });
          };
          waitForProfile();
        } else {
          toast({ title: "Check your email", description: "We've sent you a verification link. Please verify your email to continue." });
        }
      }
    } else {
      const { error } = await signIn(email.trim(), password);
      if (error) {
        console.error("Sign in failed", error);
        toast({ title: "Sign in failed", description: "Incorrect email or password.", variant: "destructive" });
      }
    }
    setSubmitting(false);
  };

  return (
    <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md shadow-elevated border">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl gradient-hero">
            <Heart className="h-6 w-6 text-primary-foreground" />
          </div>
          <CardTitle className="text-2xl font-display">
            {mode === "login" ? "Welcome Back" : "Create Account"}
          </CardTitle>
          <CardDescription>
            {mode === "login" ? "Sign in to your account" : "Join KURAMOS. today"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="Dr. Jane Smith" maxLength={100} />
                </div>
                <div>
                  <Label>I am a</Label>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    {(["client", "professional"] as AppRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`rounded-lg border p-3 text-sm font-medium transition-all ${
                          role === r
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border bg-card text-muted-foreground hover:border-primary/50"
                        }`}
                      >
                        {r === "client" ? "Client" : "Health Professional"}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" maxLength={255} />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required placeholder="••••••••" minLength={8} maxLength={128} />
              {mode === "signup" && (
                <p className="mt-1 text-xs text-muted-foreground">Minimum 8 characters</p>
              )}
            </div>
            {mode === "signup" && (
              <label className="flex items-start gap-2 text-xs text-muted-foreground">
                <input type="checkbox" className="mt-0.5" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} />
                <span>I accept the <a href="/terms" className="underline">Terms</a> and <a href="/privacy" className="underline">Privacy Policy</a>, including processing of my data under the GDPR.</span>
              </label>
            )}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Please wait...</> : mode === "login" ? "Sign In" : "Create Account"}
            </Button>
          </form>
          {mode === "login" && (
            <div className="mt-2 text-center">
              <button onClick={() => navigate("/reset-password")} className="text-sm text-muted-foreground hover:text-primary">
                Forgot your password?
              </button>
            </div>
          )}
          <div className="mt-4 text-center text-sm text-muted-foreground">
            {mode === "login" ? (
              <>Don't have an account?{" "}
                <button onClick={() => setMode("signup")} className="font-medium text-primary hover:underline">Sign up</button>
              </>
            ) : (
              <>Already have an account?{" "}
                <button onClick={() => setMode("login")} className="font-medium text-primary hover:underline">Sign in</button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
