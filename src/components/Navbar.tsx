import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Heart, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";
import NotificationBell from "@/components/NotificationBell";

const Navbar = () => {
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const getDashboardLink = () => {
    if (role === "admin") return "/admin";
    if (role === "professional") return "/professional";
    return "/dashboard";
  };

  return (
    <nav className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-xl">
      <div className="container mx-auto flex items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg gradient-hero">
            <Heart className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="text-lg font-bold font-display text-foreground">HealthConnect</span>
        </Link>

        {/* Desktop */}
        <div className="hidden items-center gap-1 md:flex">
          <Link to="/services">
            <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
              Browse Services
            </Button>
          </Link>
          {user ? (
            <>
              <Link to={getDashboardLink()}>
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
                  Dashboard
                </Button>
              </Link>
              <NotificationBell />
              <div className="ml-2 h-5 w-px bg-border" />
              <Button variant="ghost" size="sm" onClick={handleSignOut} className="ml-2 text-muted-foreground hover:text-foreground">
                <LogOut className="mr-1.5 h-4 w-4" /> Sign Out
              </Button>
            </>
          ) : (
            <>
              <div className="ml-2 h-5 w-px bg-border" />
              <Link to="/auth?mode=login" className="ml-2">
                <Button variant="ghost" size="sm">Sign In</Button>
              </Link>
              <Link to="/auth?mode=signup">
                <Button size="sm" className="ml-1 font-semibold">Get Started</Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile toggle */}
        <button className="rounded-lg p-2 hover:bg-muted md:hidden" onClick={() => setMobileOpen(!mobileOpen)}>
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="border-t bg-background p-4 md:hidden animate-fade-in" style={{ animationDuration: "0.2s" }}>
          <div className="flex flex-col gap-1">
            <Link to="/services" onClick={() => setMobileOpen(false)}>
              <Button variant="ghost" size="sm" className="w-full justify-start">Browse Services</Button>
            </Link>
            {user ? (
              <>
                <Link to={getDashboardLink()} onClick={() => setMobileOpen(false)}>
                  <Button variant="ghost" size="sm" className="w-full justify-start">Dashboard</Button>
                </Link>
                <Button variant="ghost" size="sm" className="w-full justify-start text-destructive" onClick={() => { handleSignOut(); setMobileOpen(false); }}>
                  <LogOut className="mr-1.5 h-4 w-4" /> Sign Out
                </Button>
              </>
            ) : (
              <>
                <Link to="/auth?mode=login" onClick={() => setMobileOpen(false)}>
                  <Button variant="ghost" size="sm" className="w-full justify-start">Sign In</Button>
                </Link>
                <Link to="/auth?mode=signup" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" className="w-full mt-1">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;