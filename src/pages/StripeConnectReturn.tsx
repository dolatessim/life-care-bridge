import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2, XCircle } from "lucide-react";

const StripeConnectReturn = () => {
  const [status, setStatus] = useState<"loading" | "success" | "incomplete">("loading");
  const navigate = useNavigate();

  useEffect(() => {
    const checkStatus = async () => {
      const { data, error } = await supabase.functions.invoke("check-connect-status");
      if (error || !data?.onboarded) {
        setStatus("incomplete");
      } else {
        setStatus("success");
      }
    };
    checkStatus();
  }, []);

  return (
    <div className="flex min-h-[calc(100vh-64px)] items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-md shadow-elevated border text-center">
        <CardHeader>
          {status === "loading" && <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />}
          {status === "success" && <CheckCircle className="mx-auto h-12 w-12 text-primary" />}
          {status === "incomplete" && <XCircle className="mx-auto h-12 w-12 text-destructive" />}
          <CardTitle className="text-2xl font-display mt-4">
            {status === "loading" && "Verifying your account..."}
            {status === "success" && "You're all set!"}
            {status === "incomplete" && "Onboarding incomplete"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {status === "success" && (
            <>
              <p className="text-muted-foreground">Your Stripe account is connected. You can now start offering services and receiving payments.</p>
              <Button onClick={() => navigate("/professional")} className="w-full">Go to Dashboard</Button>
            </>
          )}
          {status === "incomplete" && (
            <>
              <p className="text-muted-foreground">Your Stripe onboarding isn't complete yet. Please finish setting up your account to receive payments.</p>
              <Button onClick={async () => {
                try {
                  const { data, error } = await supabase.functions.invoke("create-connect-account");
                  if (data?.url) window.location.href = data.url;
                  else if (error) alert("Payment setup is only available for professional accounts.");
                } catch {
                  alert("Could not start payment setup. Please try again.");
                }
              }} className="w-full">
                Continue Onboarding
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default StripeConnectReturn;
