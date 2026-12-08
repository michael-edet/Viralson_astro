import { defineType, defineField, defineArrayMember } from "sanity";

const CATEGORY_OPTIONS = [
  { title: "News", value: "news" }, { title: "Entertainment", value: "entertainment" }, { title: "Technology", value: "technology" },
  { title: "Sports", value: "sports" }, { title: "Lifestyle", value: "lifestyle" }, { title: "Community", value: "community" },
];
const TOPIC_OPTIONS = [
  { title: "News: World & Politics", value: "world" }, { title: "News: Climate & Nature", value: "climate" },
  { title: "News: Business & Markets", value: "business" }, { title: "News: Science & Health", value: "science" },
  { title: "Tech: Artificial Intelligence", value: "ai" }, { title: "Tech: Smartphones & Hardware", value: "hardware" },
  { title: "Tech: Software & Web", value: "software" }, { title: "Tech: Cybersecurity", value: "security" },
  { title: "Entertainment: Music Festivals", value: "festivals" }, { title: "Entertainment: Music Releases", value: "music" },
  { title: "Entertainment: Movies & TV", value: "movies" }, { title: "Entertainment: Interviews", value: "interviews" },
  { title: "Lifestyle: Productivity", value: "productivity" }, { title: "Lifestyle: Mindfulness & Minimalism", value: "mindfulness" },
  { title: "Lifestyle: Health & Sleep", value: "health" }, { title: "Lifestyle: Travel & Living", value: "travel" },
];

export const post = defineType({
  name: "post", title: "Post", type: "document",
  groups: [{ name: "content", title: "Content", default: true }, { name: "seo", title: "SEO & images" }, { name: "meta", title: "Display & extras" }],
  fields: [
    defineField({ name: "aiGenerated", title: "AI draft", type: "boolean", readOnly: true, hidden: ({ value }) => !value, group: "meta" }),
    defineField({ name: "aiEditorNotes", title: "Editor: things to verify before publishing", type: "text", rows: 4, readOnly: true, hidden: ({ value }) => !value, group: "content" }),
    defineField({ name: "title", type: "string", validation: (r) => r.required().max(120), group: "content" }),
    defineField({ name: "slug", type: "slug", options: { source: "title", maxLength: 80 }, validation: (r) => r.required(), group: "content" }),
    defineField({ name: "category", type: "string", options: { list: CATEGORY_OPTIONS, layout: "radio" }, validation: (r) => r.required(), group: "content" }),
    defineField({ name: "badge", title: "Badge label", description: 'Small coloured label on cards, e.g. "Gadgets" or "Match Report"', type: "string", group: "content" }),
    defineField({ name: "topic", title: "Filter topic", description: "Used by the filter pills on category pages", type: "string", options: { list: TOPIC_OPTIONS }, group: "content" }),
    defineField({ name: "sport", type: "string", options: { list: ["football", "basketball", "tennis", "motorsport", "athletics"] }, hidden: ({ document }) => document?.category !== "sports", group: "content" }),
    defineField({ name: "excerpt", title: "Lead / excerpt", type: "text", rows: 3, validation: (r) => r.required().max(220), group: "content" }),
    defineField({ name: "author", type: "reference", to: [{ type: "author" }], group: "content" }),
    defineField({ name: "publishedAt", type: "datetime", initialValue: () => new Date().toISOString(), validation: (r) => r.required(), group: "content" }),
    defineField({
      name: "body", type: "array", group: "content",
      of: [
        defineArrayMember({
          type: "block",
          styles: [{ title: "Paragraph", value: "normal" }, { title: "Heading 2", value: "h2" }, { title: "Heading 3", value: "h3" }, { title: "Quote", value: "blockquote" }],
          lists: [{ title: "Bullets", value: "bullet" }, { title: "Numbered", value: "number" }],
          marks: {
            decorators: [{ title: "Bold", value: "strong" }, { title: "Italic", value: "em" }],
            annotations: [{ name: "link", type: "object", title: "Link", fields: [{ name: "href", type: "url", validation: (r) => r.uri({ scheme: ["http", "https", "mailto"] }) }] }],
          },
        }),
        defineArrayMember({ type: "image", options: { hotspot: true }, fields: [{ name: "alt", type: "string", title: "Alt text" }, { name: "caption", type: "string" }] }),
        // Locked: preserves the original music-player/release layouts. Editors cannot type raw HTML (read-only), so layout can't be altered from the dashboard.
        defineArrayMember({ name: "htmlBlock", title: "Locked layout block (do not edit)", type: "object", fields: [{ name: "html", type: "text", rows: 6, readOnly: true }], preview: { prepare: () => ({ title: "Locked layout block (original design)" }) } }),
      ],
    }),
    defineField({ name: "tags", type: "array", of: [{ type: "string" }], options: { layout: "tags" }, group: "content" }),
    defineField({ name: "mainImage", title: "Featured image", type: "image", options: { hotspot: true }, fields: [{ name: "alt", type: "string", title: "Alt text" }], group: "seo" }),
    defineField({ name: "imageUrl", title: "Featured image URL (alternative to upload)", type: "url", group: "seo" }),
    defineField({ name: "imageAlt", title: "Image alt text (for URL images)", type: "string", validation: (r) => r.max(125), group: "seo" }),
    defineField({ name: "imageCaption", type: "string", group: "seo" }),
    defineField({
      name: "seo", title: "SEO", type: "object", group: "seo",
      fields: [
        { name: "metaTitle", type: "string", title: "SEO title", description: "Aim for 50-60 characters", validation: (r) => r.max(65) },
        { name: "metaDescription", type: "text", rows: 3, title: "Meta description", description: "Aim for 140-155 characters", validation: (r) => r.max(160) },
      ],
    }),
    defineField({ name: "readTime", title: "Read time (minutes)", type: "number", group: "meta" }),
    defineField({ name: "views", title: "Views label", description: 'Shown in trending lists, e.g. "14.2K"', type: "string", group: "meta" }),
    defineField({ name: "downloadUrl", type: "url", group: "meta" }),
  ],
  orderings: [{ title: "Newest", name: "new", by: [{ field: "publishedAt", direction: "desc" }] }],
  preview: { select: { title: "title", subtitle: "category", media: "mainImage" } },
});

export const author = defineType({
  name: "author", title: "Author", type: "document",
  fields: [
    { name: "name", type: "string", validation: (r) => r.required() },
    { name: "slug", type: "slug", options: { source: "name" } },
    { name: "role", type: "string" }, { name: "location", type: "string" },
    { name: "bio", type: "text", rows: 3 }, { name: "bioExtended", type: "text", rows: 6 },
    { name: "avatar", type: "image", options: { hotspot: true } }, { name: "avatarUrl", type: "url" },
    { name: "twitter", type: "url" }, { name: "linkedin", type: "url" }, { name: "website", type: "url" }, { name: "github", type: "url" },
  ],
  preview: { select: { title: "name", subtitle: "role" } },
});

export const siteSettings = defineType({
  name: "siteSettings", title: "Homepage settings", type: "document",
  fields: [
    defineField({ name: "hotStory", title: "HOT STORY (ticker link)", type: "reference", to: [{ type: "post" }] }),
    defineField({ name: "heroTicker", title: "HOT STORY ticker text", type: "string", validation: (r) => r.max(160) }),
    defineField({ name: "featuredPosts", title: "Featured Articles (3)", type: "array", of: [{ type: "reference", to: [{ type: "post" }] }], validation: (r) => r.max(3) }),
    defineField({
      name: "trendingPosts", title: "Trending Now (4)", type: "array", validation: (r) => r.max(6),
      of: [defineArrayMember({
        name: "trendingItem", type: "object",
        fields: [{ name: "post", type: "reference", to: [{ type: "post" }] }, { name: "metaLabel", title: "Label", type: "string" }, { name: "metaStat", title: "Stat", description: 'e.g. "14.2K views"', type: "string" }],
        preview: { select: { title: "post.title", subtitle: "metaStat" } },
      })],
    }),
    defineField({ name: "sportsHeadline", title: "Sports page HEADLINE banner", type: "string" }),
    defineField({ name: "contactEmail", title: "Footer contact email", type: "string" }),
  ],
  preview: { prepare: () => ({ title: "Homepage settings" }) },
});

export const contactMessage = defineType({
  name: "contactMessage", title: "Contact message", type: "document",
  fields: [
    { name: "name", type: "string" }, { name: "email", type: "string" }, { name: "phone", type: "string" }, { name: "subject", type: "string" },
    { name: "message", type: "text" }, { name: "page", type: "string" }, { name: "receivedAt", type: "datetime" }, { name: "reviewed", type: "boolean" },
  ],
  orderings: [{ title: "Newest", name: "n", by: [{ field: "receivedAt", direction: "desc" }] }],
  preview: { select: { title: "name", subtitle: "subject" } },
});

export const newsletterSignup = defineType({
  name: "newsletterSignup", title: "Newsletter signup", type: "document",
  fields: [{ name: "email", type: "string" }, { name: "source", type: "string" }, { name: "page", type: "string" }, { name: "subscribedAt", type: "datetime" }, { name: "kitStatus", type: "string" }],
  orderings: [{ title: "Newest", name: "n", by: [{ field: "subscribedAt", direction: "desc" }] }],
  preview: { select: { title: "email", subtitle: "source" } },
});

export const newsletterDigest = defineType({
  name: "newsletterDigest", title: "Newsletter digest", type: "document",
  fields: [
    { name: "subject", type: "string" }, { name: "preheader", type: "string" }, { name: "digestDate", type: "date" },
    { name: "intro", type: "text", rows: 3 },
    { name: "items", type: "array", of: [{ name: "digestItem", type: "object", fields: [{ name: "post", type: "reference", to: [{ type: "post" }] }, { name: "blurb", type: "text", rows: 2 }], preview: { select: { title: "post.title", subtitle: "blurb" } } }] },
    { name: "outro", type: "text", rows: 2 },
    { name: "html", title: "Ready-to-paste HTML for Kit", type: "text", rows: 12 },
  ],
  preview: { select: { title: "subject", subtitle: "digestDate" } },
});

export const aiReport = defineType({
  name: "aiReport", title: "AI report", type: "document",
  fields: [
    { name: "title", type: "string" }, { name: "reportType", type: "string", options: { list: ["daily", "weekly"] } }, { name: "reportDate", type: "date" },
    { name: "summary", type: "text", rows: 14 },
    { name: "stats", type: "array", of: [{ type: "object", fields: [{ name: "label", type: "string" }, { name: "value", type: "string" }], preview: { select: { title: "label", subtitle: "value" } } }] },
    { name: "issues", type: "array", of: [{ type: "object", fields: [{ name: "issueType", type: "string" }, { name: "postTitle", type: "string" }, { name: "postSlug", type: "string" }, { name: "detail", type: "string" }], preview: { select: { title: "issueType", subtitle: "detail" } } }] },
  ],
  orderings: [{ title: "Newest", name: "n", by: [{ field: "reportDate", direction: "desc" }] }],
  preview: { select: { title: "title", subtitle: "reportType" } },
});

export const aiJob = defineType({
  name: "aiJob", title: "AI job", type: "document",
  fields: [{ name: "task", type: "string" }, { name: "status", type: "string" }, { name: "message", type: "text" }, { name: "docId", type: "string" }, { name: "startedAt", type: "datetime" }, { name: "finishedAt", type: "datetime" }],
});

export const schemaTypes = [aiJob, post, author, siteSettings, contactMessage, newsletterSignup, newsletterDigest, aiReport];
