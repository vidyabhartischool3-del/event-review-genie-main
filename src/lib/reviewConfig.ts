// Diamond-Resort-Review configuration.

export const PROJECT_ID = "Diamond-Resort-Review";
export const STORAGE_NAMESPACE = "Diamond-Resort-Review";
export const BUSINESS_NAME = "Diamond Resort";
export const BUSINESS_TAGLINE = "Where every stay feels like a celebration";

export const GOOGLE_REVIEW_URL =
  "https://search.google.com/local/writereview?placeid=ChIJSpgs0wCN8jkRIo1zPTxjVL8";

export const REQUIRED_LOCATIONS = ["Bihar, Nalanda", "Biharsharif"] as const;
export const REQUIRED_PHRASES = [
  "best resort in Bihar",
  "best resort in Nalanda",
  "best resort in Biharsharif",
] as const;

export type ReviewCategory = "Marriage" | "Birthday" | "Engagement" | "Corporate Event";
export const REVIEW_CATEGORIES: ReviewCategory[] = [
  "Marriage",
  "Birthday",
  "Engagement",
  "Corporate Event",
];

export function hasRequiredLocation(text: string): boolean {
  const t = text.toLowerCase();
  return REQUIRED_LOCATIONS.some((l) => t.includes(l.toLowerCase()));
}

export function hasRequiredPhrase(text: string): boolean {
  const t = text.toLowerCase();
  return REQUIRED_PHRASES.some((p) => t.includes(p.toLowerCase()));
}

export function isReviewValid(text: string): boolean {
  return hasRequiredLocation(text) && hasRequiredPhrase(text);
}

export function storageKey(name: string): string {
  return `${STORAGE_NAMESPACE}:${name}`;
}

/* ---------- Consumed (used) review tracking — global across categories ---------- */

const CONSUMED_KEY = storageKey("consumedReviews");

/** Stable, lightweight hash used to fingerprint reviews. */
export function reviewHash(text: string): string {
  const normalized = text
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]+/gu, " ")
    .trim();
  let h = 5381;
  for (let i = 0; i < normalized.length; i++) {
    h = ((h << 5) + h + normalized.charCodeAt(i)) | 0;
  }
  return `h${(h >>> 0).toString(36)}_${normalized.length}`;
}

export function getConsumed(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(CONSUMED_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function isConsumed(text: string): boolean {
  return getConsumed().has(reviewHash(text));
}

export function markConsumed(text: string): void {
  if (typeof window === "undefined") return;
  try {
    const set = getConsumed();
    set.add(reviewHash(text));
    localStorage.setItem(CONSUMED_KEY, JSON.stringify(Array.from(set)));
  } catch {
    /* noop */
  }
}

export function consumedCount(): number {
  return getConsumed().size;
}

export function resetConsumed(): void {
  try {
    localStorage.removeItem(CONSUMED_KEY);
  } catch {
    /* noop */
  }
}
