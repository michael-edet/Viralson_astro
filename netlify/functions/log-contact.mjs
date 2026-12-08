// Stores a copy of each contact-form message in Sanity (the email itself is sent by Web3Forms).
import { sanity, json } from "./_lib.mjs";

export default async (req) => {
  const h = { "Content-Type": "application/json" };
  if (req.method !== "POST") return json(405, { error: "POST only" }, h);
  try {
    const b = await req.json();
    const s = (v, n) => String(v || "").slice(0, n);
    if (!b.email || !b.message) return json(400, { error: "Missing fields" }, h);
    await sanity.create({
      _type: "contactMessage", name: s(b.name, 200), email: s(b.email, 200), phone: s(b.phone, 60),
      subject: s(b.subject, 80), message: s(b.message, 5000), page: s(b.page, 200),
      receivedAt: new Date().toISOString(), reviewed: false,
    });
    return json(200, { ok: true }, h);
  } catch (e) {
    console.error(e); return json(500, { error: "log failed" }, h);
  }
};
