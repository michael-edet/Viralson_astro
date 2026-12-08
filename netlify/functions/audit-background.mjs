// Background function (runs up to 15 min). Checks broken links, missing images, missing alt/SEO and outdated content.
// Read-only: it never edits posts; it writes one "aiReport" for you to review.
import { sanity, key } from "./_lib.mjs";

async function check(url) {
  for (const method of ["HEAD", "GET"]) {
    try {
      const r = await fetch(url, { method, redirect: "follow", signal: AbortSignal.timeout(8000), headers: { "User-Agent": "ViralSonLinkCheck/1.0" } });
      if (r.ok) return null;
      if (method === "GET" || r.status === 404 || r.status === 410) return `HTTP ${r.status}`;
    } catch (e) { if (method === "GET") return e.name === "TimeoutError" ? "timeout" : "unreachable"; }
  }
  return null;
}
async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const it = items[i++]; out.push(await fn(it)); } }));
  return out;
}

export default async (req) => {
  if (req.headers.get("x-ai-desk-secret") !== process.env.AI_DESK_SECRET) return new Response("unauthorized", { status: 401 });
  const posts = await sanity.fetch(`*[_type=="post" && defined(slug.current)]{_id,title,"slug":slug.current,category,publishedAt,imageUrl,"hasImage":defined(mainImage.asset),
    "alt":coalesce(mainImage.alt,imageAlt),excerpt,seo,body,"text":pt::text(body)}`);
  const issues = [];
  const add = (type, post, detail) => issues.push({ _key: key(), issueType: type, postTitle: post.title, postSlug: post.slug, detail });
  const now = Date.now();
  const checks = [];
  for (const p of posts) {
    if (!p.hasImage && !p.imageUrl) add("missing-image", p, "No featured image");
    if (!p.alt) add("missing-alt", p, "Featured image has no alt text");
    if (!p.seo?.metaTitle || !p.seo?.metaDescription) add("missing-seo", p, "SEO title or meta description is empty");
    if (!p.excerpt) add("missing-excerpt", p, "No excerpt");
    const ageDays = (now - new Date(p.publishedAt)) / 864e5;
    const fast = ["news", "sports"].includes(p.category);
    const oldYear = /\b20(1\d|2[0-4])\b/.test(p.text || "");
    if ((fast && ageDays > 90) || ageDays > 730 || (oldYear && ageDays > 365)) add("outdated", p, `${Math.round(ageDays)} days old${oldYear ? ", mentions an older year" : ""}; consider updating or archiving`);
    if (p.imageUrl) checks.push({ p, url: p.imageUrl, kind: "broken-image" });
    const urls = new Set();
    for (const b of p.body || []) {
      for (const d of b.markDefs || []) if (/^https?:/.test(d.href || "")) urls.add(d.href);
      if (b._type === "htmlBlock") for (const m of (b.html || "").matchAll(/(?:href|src)="(https?:[^"]+)"/g)) urls.add(m[1]);
    }
    for (const u of urls) checks.push({ p, url: u, kind: "broken-link" });
  }
  const results = await pool(checks.slice(0, 400), 8, async (c) => ({ c, err: await check(c.url) }));
  for (const { c, err } of results) if (err) add(c.kind, c.p, `${c.url} (${err})`);

  const date = new Date().toISOString().slice(0, 10);
  const counts = issues.reduce((a, i) => ((a[i.issueType] = (a[i.issueType] || 0) + 1), a), {});
  await sanity.createOrReplace({
    _id: `aiReport-weekly-${date}`, _type: "aiReport", reportType: "weekly", title: `Weekly site check ${date}`, reportDate: date,
    summary: issues.length ? `Checked ${posts.length} posts and ${Math.min(checks.length, 400)} links/images. ${issues.length} issue(s) found.` : `Checked ${posts.length} posts and ${Math.min(checks.length, 400)} links/images. All clear.`,
    stats: Object.entries(counts).map(([label, value]) => ({ _key: key(), label, value: String(value) })), issues,
  });
  return new Response("done", { status: 200 });
};
