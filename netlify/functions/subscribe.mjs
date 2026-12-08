// Newsletter signup -> Kit (v4 API) + a copy in Sanity for the daily summary.
import { sanity, json } from "./_lib.mjs";

export default async (req) => {
  const h = { "Content-Type": "application/json" };
  if (req.method !== "POST") return json(405, { error: "POST only" }, h);
  let body;
  try { body = await req.json(); } catch { return json(400, { error: "Invalid JSON" }, h); }
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "Invalid email" }, h);

  const kitKey = process.env.KIT_API_KEY;
  if (!kitKey) return json(500, { error: "KIT_API_KEY is not set" }, h);
  const kitHeaders = { "X-Kit-Api-Key": kitKey, "Content-Type": "application/json", Accept: "application/json" };

  let kitStatus = "ok";
  try {
    const r = await fetch("https://api.kit.com/v4/subscribers", {
      method: "POST", headers: kitHeaders, body: JSON.stringify({ email_address: email, state: "active" }),
    });
    if (!r.ok) throw new Error(`create subscriber ${r.status}`);
    if (process.env.KIT_FORM_ID) {
      const f = await fetch(`https://api.kit.com/v4/forms/${process.env.KIT_FORM_ID}/subscribers`, {
        method: "POST", headers: kitHeaders, body: JSON.stringify({ email_address: email }),
      });
      if (!f.ok) throw new Error(`add to form ${f.status}`);
    }
  } catch (e) {
    console.error("Kit error", e.message);
    return json(502, { error: "Kit request failed" }, h);
  }

  try {
    if (process.env.SANITY_API_WRITE_TOKEN) {
      await sanity.create({
        _type: "newsletterSignup", email, source: body.source || "site", page: body.page || "",
        subscribedAt: new Date().toISOString(), kitStatus,
      });
    }
  } catch (e) { console.warn("Sanity log failed", e.message); }

  return json(200, { ok: true }, h);
};
