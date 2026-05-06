import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from "@/i18n";

const FLAGS: Record<SupportedLanguage, string> = {
  en: "🇬🇧",
  pt: "🇵🇹",
  fr: "🇫🇷",
  es: "🇪🇸",
};

const LanguageSwitcher = () => {
  const { i18n, t } = useTranslation();
  const current = (i18n.resolvedLanguage || i18n.language || "en").slice(0, 2) as SupportedLanguage;
  const safeCurrent: SupportedLanguage = (SUPPORTED_LANGUAGES as readonly string[]).includes(current)
    ? current
    : "en";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t("nav.language")}
          className="h-9 gap-1.5 px-2"
        >
          <span className="text-base leading-none">{FLAGS[safeCurrent]}</span>
          <span className="text-xs font-semibold uppercase tracking-wide">{safeCurrent}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {SUPPORTED_LANGUAGES.map((lng) => (
          <DropdownMenuItem
            key={lng}
            onClick={() => i18n.changeLanguage(lng)}
            className={safeCurrent === lng ? "bg-accent font-semibold" : ""}
          >
            <span className="mr-2">{FLAGS[lng]}</span>
            <span className="mr-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {lng}
            </span>
            {t(`languages.${lng}`)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default LanguageSwitcher;
