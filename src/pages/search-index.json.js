// Generated at build time from Sanity; powers the site-wide search modal (same JSON shape as the original).
import { getAllPostsForIndex, fmtDate } from "../lib/sanity.js";

export async function GET() {
  const posts = await getAllPostsForIndex();
  const out = posts.map((p) => ({
    title: p.title,
    url: p.url,
    category: p.category,
    excerpt: p.excerpt || "",
    tags: p.tags || [],
    date: fmtDate(p.publishedAt),
  }));
  return new Response(JSON.stringify(out), { headers: { "Content-Type": "application/json" } });
}
