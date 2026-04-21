// Atomic claim of a globally unique review hash.
// - POST { hash, category }       -> { ok: true } or { ok: false, reason: "taken" }
// - POST { check: true, hash }    -> { taken: boolean }
//
// Insertion is performed with the service role and the table's PRIMARY KEY
// guarantees that two users can never claim the same hash, even under
// concurrent requests.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isValidHash(h: unknown): h is string {
  return typeof h === "string" && /^h[a-z0-9]+_\d+$/.test(h) && h.length <= 64;
}

const VALID_CATEGORIES = new Set([
  "Marriage",
  "Birthday",
  "Engagement",
  "Corporate Event",
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!SUPABASE_URL || !SERVICE_KEY) {
    return json({ error: "Server not configured" }, 500);
  }
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // --- READ MODE ---------------------------------------------------------
  if (body.check === true) {
    const hashes = Array.isArray(body.hashes)
      ? body.hashes.filter(isValidHash)
      : isValidHash(body.hash)
        ? [body.hash]
        : [];

    if (hashes.length === 0) {
      return json({ error: "No valid hash(es) provided" }, 400);
    }
    if (hashes.length > 200) {
      return json({ error: "Too many hashes (max 200)" }, 400);
    }

    const { data, error } = await admin
      .from("consumed_reviews")
      .select("hash")
      .in("hash", hashes);

    if (error) {
      console.error("check select error:", error);
      return json({ error: "Lookup failed" }, 500);
    }

    const taken = new Set((data ?? []).map((r) => r.hash));
    return json({
      taken: hashes.length === 1 ? taken.has(hashes[0]) : Array.from(taken),
    });
  }

  // --- CLAIM MODE --------------------------------------------------------
  const hash = body.hash;
  const category = body.category;

  if (!isValidHash(hash)) {
    return json({ error: "Invalid hash" }, 400);
  }
  if (typeof category !== "string" || !VALID_CATEGORIES.has(category)) {
    return json({ error: "Invalid category" }, 400);
  }

  const { error } = await admin
    .from("consumed_reviews")
    .insert({ hash, category });

  if (error) {
    // 23505 = unique_violation -> already claimed by someone else.
    if ((error as { code?: string }).code === "23505") {
      return json({ ok: false, reason: "taken" }, 200);
    }
    console.error("claim insert error:", error);
    return json({ error: "Claim failed" }, 500);
  }

  return json({ ok: true });
});
