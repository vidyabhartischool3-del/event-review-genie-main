import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Star, Gem, ArrowRight, Heart, Cake, Gift, Briefcase, Check } from "lucide-react";
import {
  BUSINESS_NAME,
  BUSINESS_TAGLINE,
  REVIEW_CATEGORIES,
  storageKey,
  type ReviewCategory,
} from "@/lib/reviewConfig";

const CATEGORY_ICONS: Record<ReviewCategory, React.ComponentType<{ className?: string }>> = {
  Marriage: Heart,
  Birthday: Cake,
  Engagement: Gift,
  "Corporate Event": Briefcase,
};

const CATEGORY_HINTS: Record<ReviewCategory, string> = {
  Marriage: "Wedding, reception, sangeet",
  Birthday: "Kids, family, milestone parties",
  Engagement: "Ring ceremony, sagai",
  "Corporate Event": "Offsite, conference, launch",
};

const Index = () => {
  const navigate = useNavigate();
  const [selected, setSelected] = useState<ReviewCategory | null>(null);

  const handleContinue = () => {
    if (!selected) return;
    try {
      localStorage.setItem(storageKey("lastCategory"), selected);
    } catch {
      /* noop */
    }
    navigate(`/review?category=${encodeURIComponent(selected)}`);
  };

  return (
    <main className="min-h-[100dvh] flex items-center justify-center px-4 sm:px-6 py-6 sm:py-10 safe-bottom safe-top">
      <div className="w-full max-w-[460px] mx-auto text-center">
        <div className="anim-pop inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-gold/40 bg-gold/10 mb-6 sm:mb-7">
          <Gem className="w-3.5 h-3.5 text-gold" />
          <span className="text-[10px] sm:text-[11px] tracking-[0.22em] uppercase text-gold font-bold">
            {BUSINESS_NAME}
          </span>
        </div>

        <div className="stagger flex justify-center gap-1 mb-5 sm:mb-6">
          {[...Array(5)].map((_, i) => (
            <Star
              key={i}
              className="w-6 h-6 sm:w-7 sm:h-7 fill-current text-gold anim-stars"
              style={{
                ["--i" as never]: i,
                animationDelay: `${i * 80}ms, ${600 + i * 120}ms`,
              }}
            />
          ))}
        </div>

        <h1 className="anim-fade-up text-[1.85rem] sm:text-[2.25rem] leading-[1.05] font-bold mb-3 tracking-tight font-display text-foreground">
          Thank you for
          <br />
          <span className="text-gradient-gold">celebrating with us</span>
        </h1>

        <p className="anim-fade-up text-[13px] sm:text-sm text-muted-foreground italic mb-1.5" style={{ animationDelay: "120ms" }}>
          {BUSINESS_TAGLINE}
        </p>
        <p className="anim-fade-up text-[13px] sm:text-sm text-foreground/80 font-medium mb-6 sm:mb-7" style={{ animationDelay: "180ms" }}>
          What were you celebrating with us?
        </p>

        <div className="stagger grid grid-cols-2 gap-2.5 sm:gap-3 mb-6 sm:mb-7 text-left">
          {REVIEW_CATEGORIES.map((cat, idx) => {
            const Icon = CATEGORY_ICONS[cat];
            const isSelected = selected === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelected(cat)}
                style={{ ["--i" as never]: idx + 2 }}
                className={`press-scale smooth-200 relative min-h-[92px] p-3.5 sm:p-4 rounded-2xl border-2 ${
                  isSelected
                    ? "border-gold bg-gold/10 shadow-gold"
                    : "border-border bg-card/70 active:bg-card"
                }`}
                aria-pressed={isSelected}
              >
                {isSelected && (
                  <span className="absolute top-2 right-2 w-4 h-4 rounded-full bg-gold flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 text-primary-foreground" strokeWidth={3.5} />
                  </span>
                )}
                <Icon className="w-5 h-5 text-gold mb-2" />
                <div className="text-[13.5px] sm:text-sm font-bold text-foreground leading-tight">
                  {cat}
                </div>
                <div className="text-[11px] text-muted-foreground mt-1 leading-snug">
                  {CATEGORY_HINTS[cat]}
                </div>
              </button>
            );
          })}
        </div>

        <button
          onClick={handleContinue}
          disabled={!selected}
          className={`anim-fade-up press-scale group inline-flex items-center justify-center gap-2.5 font-bold text-base px-7 py-4 rounded-full w-full max-w-[340px] mx-auto min-h-[52px] ${
            selected
              ? "bg-gradient-gold text-primary-foreground shadow-glow"
              : "bg-muted text-muted-foreground cursor-not-allowed opacity-60"
          }`}
          style={{ animationDelay: "260ms" }}
        >
          Continue
          <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-0.5" />
        </button>

        <p className="anim-fade-up text-[11px] text-muted-foreground mt-6 tracking-wide" style={{ animationDelay: "340ms" }}>
          Takes ~10 seconds · One-tap copy &amp; post
        </p>
      </div>
    </main>
  );
};

export default Index;
