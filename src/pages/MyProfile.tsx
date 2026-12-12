import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { User, Mail, Phone, Loader2, Shield, Download, Trash2, Receipt } from "lucide-react";
import { isValidNif } from "@/lib/nif";
import { z } from "zod";
import AvatarUpload from "@/components/AvatarUpload";

const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name must be less than 100 characters"),
  phone: z.string().trim().max(20, "Phone number too long").regex(/^[\d\s\-\+\(\)]*$/, "Invalid phone format").optional().or(z.literal("")),
});

const MyProfile = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState({ full_name: "", phone: "", avatar_url: "", nif: "", marketing_consent: false });
  const [pendingDeletion, setPendingDeletion] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (!user) return;
    const fetchProfile = async () => {
      const { data } = await supabase.from("profiles_self").select("full_name, phone, avatar_url, nif, marketing_consent").eq("user_id", user.id).maybeSingle();
      if (data) setProfile({ full_name: data.full_name || "", phone: data.phone || "", avatar_url: data.avatar_url || "", nif: data.nif || "", marketing_consent: !!data.marketing_consent });
      const { data: reqs } = await supabase.from("gdpr_requests").select("id").eq("user_id", user.id).eq("request_type", "deletion").eq("status", "pending");
      setPendingDeletion(!!reqs?.length);
      setLoading(false);
    };
    fetchProfile();
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = profileSchema.safeParse(profile);
    if (!result.success) {
      toast({ title: "Validation Error", description: result.error.issues[0]?.message, variant: "destructive" });
      return;
    }
    if (profile.nif.trim() && !isValidNif(profile.nif)) {
      toast({ title: "Validation Error", description: "Invalid NIF", variant: "destructive" });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("profiles")
      .update({ full_name: profile.full_name.trim(), phone: profile.phone.trim() || null, nif: profile.nif.trim() || null, marketing_consent: profile.marketing_consent })
      .eq("user_id", user!.id);
    if (error) {
      console.error("Profile update failed", error);
      toast({ title: "Error", description: "We could not save your profile. Please try again.", variant: "destructive" });
    }
    else toast({ title: "Profile updated!" });
    setSaving(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast({ title: "Password too short", description: "Must be at least 8 characters.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      console.error("Password change failed", error);
      toast({ title: "Error", description: "We could not change your password. Please try again.", variant: "destructive" });
    }
    else {
      setNewPassword("");
      setConfirmPassword("");
      toast({ title: "Password updated!", description: "Use your new password next time you sign in." });
    }
    setChangingPassword(false);
  };

  if (loading) return <div className="flex min-h-[50vh] items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;

  return (
    <div className="min-h-[calc(100vh-64px)] bg-background">
      <div className="container mx-auto max-w-lg px-4 py-12">
        <div className="mb-8">
          <h1 className="text-3xl font-bold font-display">My Profile</h1>
          <p className="text-muted-foreground">Manage your personal information</p>
        </div>

        <Card className="shadow-elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg"><User className="h-5 w-5 text-primary" /> Personal Details</CardTitle>
            <CardDescription>Update your name and contact information</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6 flex justify-center">
              <AvatarUpload
                currentUrl={profile.avatar_url || null}
                onUploaded={(url) => setProfile({ ...profile, avatar_url: url })}
              />
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <Label htmlFor="email" className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 text-muted-foreground" /> Email</Label>
                <Input id="email" value={user?.email || ""} disabled className="mt-1 bg-muted/50" />
                <p className="mt-1 text-xs text-muted-foreground">Email cannot be changed</p>
              </div>
              <div>
                <Label htmlFor="full_name" className="flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-muted-foreground" /> Full Name</Label>
                <Input id="full_name" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} placeholder="Your full name" maxLength={100} required className="mt-1" />
              </div>
              <div>
                <Label htmlFor="phone" className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 text-muted-foreground" /> Phone (optional)</Label>
                <Input id="phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} placeholder="+351 912 345 678" maxLength={20} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="nif" className="flex items-center gap-1.5"><Receipt className="h-3.5 w-3.5 text-muted-foreground" /> NIF (optional)</Label>
                <Input id="nif" inputMode="numeric" maxLength={9} value={profile.nif} onChange={(e) => setProfile({ ...profile, nif: e.target.value.replace(/\D/g, "") })} placeholder="123456789" className="mt-1" />
                <p className="mt-1 text-xs text-muted-foreground">Used to prefill your invoices for IRS deductions.</p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={profile.marketing_consent} onChange={(e) => setProfile({ ...profile, marketing_consent: e.target.checked })} />
                I agree to receive news and offers by email
              </label>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving...</> : "Save Changes"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg"><Shield className="h-5 w-5 text-primary" /> Security</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div>
                <Label htmlFor="newPassword">New Password</Label>
                <Input id="newPassword" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required placeholder="••••••••" minLength={8} maxLength={128} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input id="confirmPassword" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required placeholder="••••••••" minLength={8} maxLength={128} className="mt-1" />
              </div>
              <Button variant="outline" className="w-full" disabled={changingPassword}>
                {changingPassword ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating...</> : "Change Password"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="mt-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg"><Shield className="h-5 w-5 text-primary" /> Privacy & data (GDPR)</CardTitle>
            <CardDescription>Download a copy of your data or ask us to delete your account.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button variant="outline" className="w-full" onClick={async () => {
              const [p, b, r, f] = await Promise.all([
                supabase.from("profiles_self").select("*").eq("user_id", user!.id),
                supabase.from("bookings").select("*").eq("client_id", user!.id),
                supabase.from("reviews").select("*").eq("client_id", user!.id),
                supabase.from("favorites").select("*").eq("user_id", user!.id),
              ]);
              const blob = new Blob([JSON.stringify({ email: user!.email, profile: p.data, bookings: b.data, reviews: r.data, favorites: f.data, exported_at: new Date().toISOString() }, null, 2)], { type: "application/json" });
              const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "my-healthconnect-data.json"; a.click();
              await supabase.from("gdpr_requests").insert({ user_id: user!.id, request_type: "export", status: "pending" });
            }}><Download className="mr-2 h-4 w-4" /> Download my data</Button>
            <Button variant="outline" className="w-full text-destructive" disabled={pendingDeletion} onClick={async () => {
              if (!window.confirm("Request permanent deletion of your account and data?")) return;
              const { error } = await supabase.from("gdpr_requests").insert({ user_id: user!.id, request_type: "deletion", status: "pending" });
              if (error) { console.error("Deletion request failed", error); toast({ title: "Error", description: "We could not send your request. Please try again.", variant: "destructive" }); }
              else { setPendingDeletion(true); toast({ title: "Request received", description: "Our team will delete your data within 30 days." }); }
            }}><Trash2 className="mr-2 h-4 w-4" /> {pendingDeletion ? "Deletion requested" : "Delete my account"}</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default MyProfile;
