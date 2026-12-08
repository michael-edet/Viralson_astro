// Runs every day (06:00 UTC). Summarises contact messages + newsletter signups of the last 24h
// into an "aiReport" document in Sanity (and optionally emails it via Web3Forms).
import { sanity, claude, key } from "./_lib.mjs";

export async function buildDailyReport() {
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const [messages, signups] = await Promise.all([
    sanity.fetch(`*[_type=="contactMessage" && receivedAt>=$s]|order(receivedAt desc){name,email,subject,message,page}`, { s: since }),
    sanity.fetch(`*[_type=="newsletterSignup" && subscribedAt>=$s]|order(subscribedAt desc){email,source,page}`, { s: since }),
  ]);
  // Cross-check with Kit so signups made outside the site's forms are not missed.
  let kitNew = null;
  if (process.env.KIT_API_KEY) {
    try {
      const r = await fetch(`https://api.kit.com/v4/subscribers?created_after=${encodeURIComponent(since)}&per_page=100`, { headers: { "X-Kit-Api-Key": process.env.KIT_API_KEY, Accept: "application/json" } });
      if (r.ok) {
        const j = await r.json();
        kitNew = (j.subscribers || []).map((x) => (x.email_address || "").toLowerCase());
        const known = new Set(signups.map((x) => (x.email || "").toLowerCase()));
        for (const email of kitNew) if (email && !known.has(email)) signups.push({ email, source: "kit-direct", page: "" });
      }
    } catch (e) { console.warn("Kit check failed", e.message); }
  }
  const bySource = signups.reduce((a, s) => ((a[s.source] = (a[s.source] || 0) + 1), a), {});
  let summary = "No new contact messages or newsletter signups in the last 24 hours.";
  if (messages.length || signups.length) {
    summary = await claude(
      "You are the editor's assistant at Viral Son. Write a concise daily briefing in plain text (no markdown tables). Do not invent anything.",
      `Contact messages (${messages.length}): ${JSON.stringify(messages)}\nNewsletter signups: ${signups.length}, by source: ${JSON.stringify(bySource)}
Write: 1) one-line headline of the day, 2) messages grouped by department with sender, gist and a SUGGESTED reply (draft only - never sent), flag anything urgent/legal/press, 3) signup count and notable sources.`, 2000);
  }
  const date = new Date().toISOString().slice(0, 10);
  await sanity.createOrReplace({
    _id: `aiReport-daily-${date}`, _type: "aiReport", reportType: "daily", title: `Daily summary ${date}`, reportDate: date,
    summary, stats: [{ _key: key(), label: "Contact messages", value: String(messages.length) }, { _key: key(), label: "Newsletter signups", value: String(signups.length) }, { _key: key(), label: "Kit new subscribers (verified)", value: kitNew ? String(kitNew.length) : "n/a" }],
  });
  if (process.env.EMAIL_DAILY_REPORT === "true" && process.env.PUBLIC_WEB3FORMS_ACCESS_KEY) {
    try {
      await fetch("https://api.web3forms.com/submit", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_key: process.env.PUBLIC_WEB3FORMS_ACCESS_KEY, subject: `Viral Son daily summary ${date}`, from_name: "Viral Son AI Desk", message: summary }) });
    } catch (e) { console.warn("email failed", e.message); }
  }
  return { message: "Daily summary saved under AI Reports.", messages: messages.length, signups: signups.length };
}

export default async () => { await buildDailyReport(); };
export const config = { schedule: "0 6 * * *" };
