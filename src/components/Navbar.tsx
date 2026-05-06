import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Heart, LogOut, Menu, X, User } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import NotificationBell from "@/components/NotificationBell";
import DarkModeToggle from "@/components/DarkModeToggle";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const Navbar = () => {
  const { user, role, signOut } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => { await signOut(); navigate("/"); };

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

        <div className="hidden items-center gap-1 md:flex">
          <Link to="/services">
            <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">{t("nav.browse")}</Button>
          </Link>
          <LanguageSwitcher />
          <DarkModeToggle />
          {user ? (
            <>
              <Link to={getDashboardLink()}>
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">{t("nav.dashboard")}</Button>
              </Link>
              <NotificationBell />
              <div className="ml-2 h-5 w-px bg-border" />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="ml-1 text-muted-foreground hover:text-foreground">
                    <User className="mr-1.5 h-4 w-4" /> {t("nav.account")}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onClick={() => navigate("/profile")}><User className="mr-2 h-4 w-4" /> {t("nav.profile")}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/favorites")}><Heart className="mr-2 h-4 w-4" /> {t("nav.favorites")}</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate(getDashboardLink())}>{t("nav.dashboard")}</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleSignOut} className="text-destructive focus:text-destructive">
                    <LogOut className="mr-2 h-4 w-4" /> {t("nav.signOut")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          ) : (
            <>
              <div className="ml-2 h-5 w-px bg-border" />
              <Link to="/auth?mode=login" className="ml-2"><Button variant="ghost" size="sm">{t("nav.signIn")}</Button></Link>
              <Link to="/auth?mode=signup"><Button size="sm" className="ml-1 font-semibold">{t("nav.getStarted")}</Button></Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 md:hidden">
          <LanguageSwitcher />
          <DarkModeToggle />
          <button className="rounded-lg p-2 hover:bg-muted" onClick={() => setMobileOpen(!mobileOpen)}>
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t bg-background p-4 md:hidden animate-fade-in" style={{ animationDuration: "0.2s" }}>
          <div className="flex flex-col gap-1">
            <Link to="/services" onClick={() => setMobileOpen(false)}>
              <Button variant="ghost" size="sm" className="w-full justify-start">{t("nav.browse")}</Button>
            </Link>
            {user ? (
              <>
                <Link to={getDashboardLink()} onClick={() => setMobileOpen(false)}>
                  <Button variant="ghost" size="sm" className="w-full justify-start">{t("nav.dashboard")}</Button>
                </Link>
                <Link to="/profile" onClick={() => setMobileOpen(false)}>
                  <Button variant="ghost" size="sm" className="w-full justify-start"><User className="mr-1.5 h-4 w-4" /> {t("nav.profile")}</Button>
                </Link>
                <Link to="/favorites" onClick={() => setMobileOpen(false)}>
                  <Button variant="ghost" size="sm" className="w-full justify-start"><Heart className="mr-1.5 h-4 w-4" /> {t("nav.favorites")}</Button>
                </Link>
                <Button variant="ghost" size="sm" className="w-full justify-start text-destructive" onClick={() => { handleSignOut(); setMobileOpen(false); }}>
                  <LogOut className="mr-1.5 h-4 w-4" /> {t("nav.signOut")}
                </Button>
              </>
            ) : (
              <>
                <Link to="/auth?mode=login" onClick={() => setMobileOpen(false)}>
                  <Button variant="ghost" size="sm" className="w-full justify-start">{t("nav.signIn")}</Button>
                </Link>
                <Link to="/auth?mode=signup" onClick={() => setMobileOpen(false)}>
                  <Button size="sm" className="w-full mt-1">{t("nav.getStarted")}</Button>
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
