// Frontend client for the global, cross-user "consumed reviews" ledger.
//
// All claims/checks go through the `claim-review` edge function so the
// PRIMARY KEY on `consumed_reviews.hash` can atomically guarantee that
// the same review is never used twice across the entire system.

import { supabase } from "@/integrations/supabase/client";
import type { ReviewCategory } from "./reviewConfig";

type CheckResponse = { taken: boolean | string[] } | { error: string };
type ClaimResponse = { ok: true } | { ok: false; reason: "taken" } | { error: string };

/** Returns the subset of hashes already claimed globally. */
export async function checkTakenHashes(hashes: string[]): Promise<Set<string>> {
  if (hashes.length === 0) return new Set();
  const { data, error } = await supabase.functions.invoke<CheckResponse>(
    "claim-review",
    { body: { check: true, hashes } },
  );
  if (error || !data || "error" in data) return new Set();
  const taken = data.taken;
  if (Array.isArray(taken)) return new Set(taken);
  return new Set();
}

/** Returns true if a single hash is already claimed globally. */
export async function isHashTaken(hash: string): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke<CheckResponse>(
    "claim-review",
    { body: { check: true, hash } },
  );
  if (error || !data || "error" in data) return false;
  return data.taken === true;
}

/**
 * Atomically claim a hash globally.
 * - "claimed" => this user is the first and ONLY one to ever post this review.
 * - "taken"   => someone else got there first; caller should regenerate.
 * - "error"   => network/server problem; caller decides how to handle.
 */
export async function claimReviewHash(
  hash: string,
  category: ReviewCategory,
): Promise<"claimed" | "taken" | "error"> {
  const { data, error } = await supabase.functions.invoke<ClaimResponse>(
    "claim-review",
    { body: { hash, category } },
  );
  if (error || !data) return "error";
  if ("error" in data) return "error";
  if (data.ok === true) return "claimed";
  if (data.ok === false && data.reason === "taken") return "taken";
  return "error";
}
