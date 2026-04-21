import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Copy,
  ExternalLink,
  Sparkles,
  RefreshCw,
  Check,
  Gem,
  AlertCircle,
  ArrowLeft,
  Loader2,
} from "lucide-react";
import {
  generateUniqueReview,
  generateGloballyUniqueReview,
} from "@/lib/reviewTemplates";
import {
  BUSINESS_NAME,
  REVIEW_CATEGORIES,
  isReviewValid,
  hasRequiredLocation,
  hasRequiredPhrase,
  storageKey,
  markConsumed,
  reviewHash,
  type ReviewCategory,
} from "@/lib/reviewConfig";
import { claimReviewHash } from "@/lib/reviewClaim";
import { openResortInNativeMaps } from "@/lib/openMaps";
import { toast } from "sonner";

function isCategory(v: unknown): v is ReviewCategory {
  return typeof v === "string" && (REVIEW_CATEGORIES as string[]).includes(v);
}

function copyToClipboardSync(text: string): boolean {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "0";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

const Review = () => {
  const [params] = useSearchParams();
  const raw = params.get("category");
  const category: ReviewCategory = isCategory(raw) ? raw : "Marriage";

  const sessionSeen = useRef<Set<string>>(new Set());

  // Synchronous initial seed so the UI never shows an empty box.
  const initial = useMemo(
    () => generateUniqueReview(category, false, sessionSeen.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [category],
  );

  const [review, setReview] = useState<string>(initial.review ?? "");
  const [exhausted, setExhausted] = useState<boolean>(initial.exhausted);
  const [editedReview, setEditedReview] = useState<string>(initial.review ?? "");
  const [withEmoji, setWithEmoji] = useState(false);
  const [posted, setPosted] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const editedRef = useRef(initial.review ?? "");

  /** Generate a globally-unique review and update state. */
  const refreshGlobal = useCallback(
    async (emoji: boolean) => {
      setVerifying(true);
      const r = await generateGloballyUniqueReview(
        category,
        emoji,
        sessionSeen.current,
      );
      if (r.review) sessionSeen.current.add(reviewHash(r.review));
      setReview(r.review ?? "");
      setExhausted(r.exhausted);
      setEditedReview(r.review ?? "");
      setExpanded(false);
      setPosted(false);
      setVerifying(false);
    },
    [category],
  );

  // On first mount / category change, fetch a globally-verified review.
  useEffect(() => {
    if (initial.review) sessionSeen.current.add(reviewHash(initial.review));
    refreshGlobal(withEmoji);
    try {
      localStorage.setItem(storageKey("lastCategory"), category);
    } catch {
      /* noop */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  useEffect(() => {
    editedRef.current = editedReview;
  }, [editedReview]);

  const valid = useMemo(() => isReviewValid(editedReview), [editedReview]);
  const missingLocation = !hasRequiredLocation(editedReview);
  const missingPhrase = !hasRequiredPhrase(editedReview);

  const regenerate = useCallback(() => {
    refreshGlobal(withEmoji);
  }, [withEmoji, refreshGlobal]);

  const toggleEmoji = useCallback(() => {
    const next = !withEmoji;
    setWithEmoji(next);
    refreshGlobal(next);
  }, [withEmoji, refreshGlobal]);

  const copyAndPost = useCallback(async () => {
    const text = editedRef.current;
    if (!text || !isReviewValid(text) || submitting) return;

    setSubmitting(true);
    const hash = reviewHash(text);
    const result = await claimReviewHash(hash, category);

    if (result === "taken") {
      toast.error("Someone else just used this review. Generating a new one…");
      setSubmitting(false);
      await refreshGlobal(withEmoji);
      return;
    }
    if (result === "error") {
      toast.error("Couldn't reach the server. Please try again.");
      setSubmitting(false);
      return;
    }

    // Globally claimed. Now copy + open Google.
    copyToClipboardSync(text);
    try {
      navigator.clipboard?.writeText(text);
    } catch {
      /* noop */
    }
    try {
      localStorage.setItem(storageKey("lastReview"), text);
    } catch {
      /* noop */
    }
    markConsumed(text);
    setPosted(true);
    setSubmitting(false);
    openResortInNativeMaps();
  }, [category, refreshGlobal, submitting, withEmoji]);

  const isLong = review.length > 180;
  const display = isLong && !expanded ? review.slice(0, 180).trimEnd() + "…" : review;

  return (
    <main className="min-h-[100dvh] flex items-center justify-center px-5 sm:px-6 py-8 sm:py-12 safe-bottom safe-top">
      <div className="w-full max-w-[460px] mx-auto flex flex-col items-center">
        {/* Header */}
        <div className="text-center mb-5 sm:mb-6 w-full">
          <div className="anim-pop inline-flex items-center gap-2 px-3 py-1 rounded-full border border-gold/40 bg-gold/10 mb-2">
            <Gem className="w-3 h-3 text-gold" />
            <span className="text-[10px] tracking-[0.22em] uppercase text-gold font-bold">
              {BUSINESS_NAME}
            </span>
          </div>
          <h1 className="anim-fade-up text-[1.25rem] sm:text-[1.5rem] leading-tight font-bold mb-1 font-display text-foreground">
            Almost done
          </h1>
          <p
            className="anim-fade-up text-[11.5px] sm:text-[12.5px] text-muted-foreground px-2"
            style={{ animationDelay: "100ms" }}
          >
            One unique review for your{" "}
            <span className="text-gold font-bold">{category}</span>. One tap to copy &amp; post.
          </p>

          <Link
            to="/"
            className="anim-fade-up inline-flex items-center gap-1.5 mt-1.5 text-[11px] text-muted-foreground hover:text-gold smooth-200 font-semibold"
            style={{ animationDelay: "160ms" }}
          >
            <ArrowLeft className="w-3 h-3" />
            Change event type
          </Link>
        </div>

        {/* Single review card */}
        {exhausted || !review ? (
          <div className="anim-fade-up w-full bg-gradient-card border border-border rounded-2xl p-5 shadow-card mb-4 text-center">
            <AlertCircle className="w-5 h-5 mx-auto text-gold mb-2" />
            <p className="text-sm font-bold text-foreground mb-1">No fresh reviews available</p>
            <p className="text-[12px] text-muted-foreground leading-relaxed">
              Every available review for this category has already been used by someone, somewhere. Try Shuffle, or pick a different event.
            </p>
            <button
              onClick={regenerate}
              className="press-scale mt-3 inline-flex items-center gap-1.5 text-xs text-gold font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Try again
            </button>
          </div>
        ) : (
          <div className="anim-fade-up w-full p-4 rounded-2xl border-2 border-gold bg-gold/10 shadow-gold mb-4 relative">
            {verifying && (
              <div className="absolute top-2 right-2 inline-flex items-center gap-1 text-[10px] text-gold font-bold">
                <Loader2 className="w-3 h-3 animate-spin" />
                Verifying
              </div>
            )}
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5 min-w-[18px] w-[18px] h-[18px] rounded-full bg-gold flex items-center justify-center">
                <Check className="w-2.5 h-2.5 text-primary-foreground" strokeWidth={3.5} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] sm:text-sm text-foreground leading-relaxed font-medium">
                  {display}
                </p>
                {isLong && (
                  <button
                    onClick={() => setExpanded((v) => !v)}
                    className="inline-block mt-1.5 text-[11px] font-bold text-gold underline-offset-2 hover:underline"
                  >
                    {expanded ? "Read less" : "Read more"}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Edit + controls */}
        <div className="anim-fade-up bg-gradient-card border border-border rounded-2xl p-3.5 sm:p-4 shadow-card mb-4 w-full">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground tracking-[0.15em] uppercase font-bold">
              <Sparkles className="w-3 h-3 text-gold" />
              Edit if you'd like
            </div>
            <button
              onClick={regenerate}
              disabled={verifying}
              className="press-scale text-xs text-gold flex items-center gap-1 smooth-200 font-bold min-h-[32px] px-1 disabled:opacity-50"
            >
              {verifying ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              Shuffle
            </button>
          </div>

          <textarea
            value={editedReview}
            onChange={(e) => setEditedReview(e.target.value)}
            rows={4}
            className="w-full bg-background/60 border border-border rounded-xl p-3 text-foreground text-[14px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-gold resize-none"
          />

          {!valid && editedReview && (
            <div className="mt-2.5 flex items-start gap-2 text-[11px] text-destructive bg-destructive/10 border border-destructive/30 rounded-lg p-2.5">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
              <div className="leading-relaxed">
                Review must include
                {missingLocation && (
                  <>
                    {" "}
                    a location (
                    <span className="font-semibold">Bihar, Nalanda</span> or{" "}
                    <span className="font-semibold">Biharsharif</span>)
                  </>
                )}
                {missingLocation && missingPhrase && " and"}
                {missingPhrase && (
                  <>
                    {" "}
                    a phrase like{" "}
                    <span className="font-semibold">
                      "best resort in Bihar/Nalanda/Biharsharif"
                    </span>
                  </>
                )}
                .
              </div>
            </div>
          )}

          <label className="flex items-center gap-2 mt-2.5 text-[11px] text-muted-foreground select-none">
            <input
              type="checkbox"
              checked={withEmoji}
              onChange={toggleEmoji}
              disabled={verifying}
              className="w-3.5 h-3.5 rounded accent-[hsl(var(--gold))]"
            />
            Add emojis ✨
          </label>
        </div>

        <button
          type="button"
          disabled={!valid || submitting || verifying}
          onClick={copyAndPost}
          className={`press-scale anim-fade-up w-full font-bold text-base py-4 rounded-full flex items-center justify-center gap-2.5 select-none min-h-[54px] ${
            valid && !submitting && !verifying
              ? "bg-gradient-gold text-primary-foreground shadow-glow"
              : "bg-muted text-muted-foreground cursor-not-allowed opacity-60"
          }`}
        >
          {submitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Claiming…
            </>
          ) : posted ? (
            <>
              <Check className="w-5 h-5" />
              Opening Google…
            </>
          ) : (
            <>
              <Copy className="w-[18px] h-[18px]" />
              Copy &amp; Post Review
              <ExternalLink className="w-3.5 h-3.5 opacity-70" />
            </>
          )}
        </button>

        <p className="anim-fade-up text-center text-[11.5px] text-muted-foreground mt-4 mb-2 leading-relaxed px-4 font-medium">
          On Google: tap the review box →{" "}
          <span className="text-gold font-bold">Paste</span> → tap{" "}
          <span className="text-gold font-bold">Post</span>.
        </p>
      </div>
    </main>
  );
};

export default Review;
