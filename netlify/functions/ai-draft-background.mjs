// AI Desk backend. EVERYTHING it writes goes to Sanity as a DRAFT (id "drafts.*") or an internal report.
// Nothing is published or sent anywhere; you review and press Publish in Studio.
import { sanity, claude, parseJson, mdToPortable, key } from "./_lib.mjs";

const STYLE = `You write for "Viral Son", a modern blogging platform covering News, Entertainment, Technology, Sports, Lifestyle and Community.
House style: confident, clear, energetic but credible. Opening lead paragraph (2 sentences) that frames why it matters; then 3-4 sections with "## " headings; use "- **Bold lead-in:** explanation" bullet lists where helpful; at most one "> " pull quote with attribution line; close with a forward-looking paragraph. 280-450 words. Short badge label (e.g. "Gadgets", "Festival", "Match Report").
HARD RULES: Never invent quotes, statistics, names, scores or events. Use only facts from the editor's notes. Where a fact is needed but missing write [VERIFY: ...]. List every claim needing a human check in "verify".`;

const TOPICS = {
  news: ["world", "climate", "business", "science"],
  technology: ["ai", "hardware", "software", "security"],
  entertainment: ["festivals", "music", "movies", "interviews"],
  lifestyle: ["productivity", "mindfulness", "health", "travel"],
  sports: [], community: [],
};
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
const draftOf = async (id) => {
  const base = id.replace(/^drafts\./, "");
  const draft = await sanity.getDocument("drafts." + base);
  if (draft) return draft;
  const pub = await sanity.getDocument(base);
  if (!pub) throw new Error("Post not found");
  return { ...pub, _id: "drafts." + base };
};

const tasks = {
  async article({ category, brief, notes, sport }) {
    if (!TOPICS[category]) throw new Error("Unknown category");
    const examples = await sanity.fetch(
      `*[_type=="post" && category==$c]|order(publishedAt desc)[0...2]{title,badge,excerpt,"body":pt::text(body)}`, { c: category });
    const out = await claude(STYLE,
`Category: ${category}${sport ? " / " + sport : ""}
Topic options: ${TOPICS[category].join(", ") || "n/a"}
Brief: ${brief}
Source notes / facts supplied by the editor:
${notes || "(none supplied - keep the piece general and use [VERIFY] placeholders)"}

Existing published examples (match tone & format, do NOT copy):
${JSON.stringify(examples)}

Return ONLY JSON: {"title","badge","excerpt" (<=200 chars),"topic","tags":[4-5 PascalCase],"markdown","imageAlt" (<=125 chars, descriptive),"imageCaption","metaTitle" (<=60),"metaDescription" (<=155),"verify":[strings]}`, 4500);
    const a = parseJson(out);
    const id = `drafts.post-ai-${Date.now().toString(36)}`;
    const doc = {
      _id: id, _type: "post", title: a.title, slug: { _type: "slug", current: slugify(a.title) },
      category, badge: a.badge, topic: TOPICS[category].includes(a.topic) ? a.topic : undefined, sport: category === "sports" ? sport || "football" : undefined,
      excerpt: a.excerpt, tags: a.tags, imageAlt: a.imageAlt, imageCaption: a.imageCaption,
      body: mdToPortable(a.markdown), seo: { metaTitle: a.metaTitle, metaDescription: a.metaDescription },
      readTime: Math.max(1, Math.ceil(a.markdown.split(/\s+/).length / 200)),
      aiGenerated: true, aiEditorNotes: (a.verify || []).join("\n"),
    };
    await sanity.createOrReplace(doc);
    return { message: "Draft created. Open Posts > Needs review, add an image + author, check the VERIFY notes, then Publish.", id };
  },

  async seo({ postId }) {
    const d = await draftOf(postId);
    const text = (d.body || []).filter((b) => b._type === "block").map((b) => b.children.map((c) => c.text).join("")).join("\n").slice(0, 6000);
    const a = parseJson(await claude(
      "You are an SEO editor for Viral Son. Be accurate; never add facts not in the article.",
      `Title: ${d.title}\nCategory: ${d.category}\nArticle:\n${text}\n\nReturn ONLY JSON {"metaTitle" (<=60 chars, ends with nothing extra),"metaDescription" (<=155 chars, active voice),"imageAlt" (<=125 chars, describes the image for a screen-reader)}`, 800));
    await sanity.createOrReplace({ ...d, seo: { metaTitle: a.metaTitle, metaDescription: a.metaDescription }, imageAlt: a.imageAlt,
      mainImage: d.mainImage ? { ...d.mainImage, alt: a.imageAlt } : d.mainImage });
    return { message: "SEO title, meta description and alt text saved to the DRAFT. Review and Publish.", id: d._id };
  },

  async homepage() {
    const posts = await sanity.fetch(`*[_type=="post" && defined(slug.current)]|order(publishedAt desc)[0...25]{_id,title,category,badge,views,publishedAt}`);
    const cur = await sanity.fetch(`*[_type=="siteSettings"][0]`);
    const a = parseJson(await claude(
      "You are the homepage editor for Viral Son. Pick from the supplied posts only.",
      `Posts (newest first): ${JSON.stringify(posts)}
Rules: featured = exactly 3 posts from different categories where possible, strongest and most recent. trending = exactly 4 posts mixing categories and weighting views and recency. hotStory = the single biggest story. heroTicker = one punchy sentence <=140 chars about it, factual only.
Return ONLY JSON {"featured":[_id x3],"trending":[{"id":_id,"metaLabel":"short category label","metaStat":"e.g. 14.2K views"} x4],"hotStory":_id,"heroTicker":"...","why":"2 sentences"}`, 1200));
    const base = cur || { _id: "siteSettings", _type: "siteSettings" };
    await sanity.createOrReplace({
      ...base, _id: "drafts.siteSettings", _type: "siteSettings",
      featuredPosts: a.featured.map((id) => ({ _type: "reference", _ref: id, _key: key() })),
      trendingPosts: a.trending.map((t) => ({ _type: "trendingItem", _key: key(), post: { _type: "reference", _ref: t.id }, metaLabel: t.metaLabel, metaStat: t.metaStat })),
      hotStory: { _type: "reference", _ref: a.hotStory }, heroTicker: a.heroTicker,
    });
    return { message: `Draft of Homepage Settings created. ${a.why}`, id: "drafts.siteSettings" };
  },

  async digest({ hours = 36 }) {
    const since = new Date(Date.now() - hours * 3600e3).toISOString();
    let posts = await sanity.fetch(`*[_type=="post" && publishedAt>=$s]|order(publishedAt desc)[0...8]{_id,title,"slug":slug.current,category,excerpt}`, { s: since });
    if (posts.length < 3) posts = await sanity.fetch(`*[_type=="post"]|order(publishedAt desc)[0...5]{_id,title,"slug":slug.current,category,excerpt}`);
    const site = process.env.PUBLIC_SITE_URL || "https://viralson.com";
    const a = parseJson(await claude(
      `You write the "Daily Viral Dispatch" newsletter for Viral Son. Warm, punchy, credible. Use ONLY the supplied excerpts; invent nothing.`,
      `Posts: ${JSON.stringify(posts)}\nReturn ONLY JSON {"subject" (<=60),"preheader" (<=90),"intro" (2 sentences),"items":[{"id":_id,"blurb":"1-2 sentences"}],"outro":"1 sentence"}`, 1500));
    const byId = Object.fromEntries(posts.map((p) => [p._id, p]));
    const items = a.items.filter((i) => byId[i.id]);
    const html = `<h1>${a.subject}</h1><p>${a.intro}</p>` + items.map((i) => `<h3><a href="${site}/posts/${byId[i.id].slug}/">${byId[i.id].title}</a></h3><p>${i.blurb}</p>`).join("") + `<p>${a.outro}</p>`;
    const doc = {
      _id: `drafts.digest-${new Date().toISOString().slice(0, 10)}-${Date.now().toString(36)}`, _type: "newsletterDigest",
      subject: a.subject, preheader: a.preheader, intro: a.intro, outro: a.outro, digestDate: new Date().toISOString().slice(0, 10),
      items: items.map((i) => ({ _type: "digestItem", _key: key(), post: { _type: "reference", _ref: i.id }, blurb: i.blurb })), html,
    };
    await sanity.createOrReplace(doc);
    return { message: "Newsletter digest draft created. Review it, then copy the HTML into a Kit broadcast.", id: doc._id };
  },

  async report() { return (await import("./daily-report.mjs")).buildDailyReport(); },
  async audit() { return (await import("./weekly-audit.mjs")).triggerAudit(); },
};

export default async (req) => {
  // Background function (15 min budget). Only callable with the shared secret (from ai-draft / scheduled functions).
  if (!process.env.AI_DESK_SECRET || req.headers.get("x-ai-desk-secret") !== process.env.AI_DESK_SECRET) return new Response("unauthorized", { status: 401 });
  const body = await req.json();
  const jobId = body.jobId ? `aiJob-${body.jobId}` : null;
  const finish = (patch) => (jobId ? sanity.createIfNotExists({ _id: jobId, _type: "aiJob" }).then(() => sanity.patch(jobId).set(patch).commit()) : null);
  try {
    const fn = tasks[body.task];
    if (!fn) throw new Error("Unknown task");
    const result = await fn(body);
    await finish({ status: "done", message: result.message, docId: result.id || "", finishedAt: new Date().toISOString() });
  } catch (e) {
    console.error(e);
    await finish({ status: "error", message: e.message, finishedAt: new Date().toISOString() });
  }
  return new Response("ok", { status: 200 });
};
