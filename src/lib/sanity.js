// Sanity client + GROQ queries + render helpers for the Viral Son Astro site.
import { createClient } from "@sanity/client";
import imageUrlBuilder from "@sanity/image-url";
import { toHTML } from "@portabletext/to-html";

export const client = createClient({
  projectId: import.meta.env.SANITY_PROJECT_ID || import.meta.env.PUBLIC_SANITY_PROJECT_ID,
  dataset: import.meta.env.SANITY_DATASET || import.meta.env.PUBLIC_SANITY_DATASET || "production",
  apiVersion: "2024-10-01",
  useCdn: false, // build-time fetch: always fresh published content. Drafts are never returned (no token / perspective).
  perspective: "published",
});

const builder = imageUrlBuilder(client);

export const CATEGORIES = {
  news: { title: "News", cls: "news" },
  entertainment: { title: "Entertainment", cls: "ent" },
  technology: { title: "Technology", cls: "tech" },
  sports: { title: "Sports", cls: "" },
  lifestyle: { title: "Lifestyle", cls: "life" },
  community: { title: "Community", cls: "" },
};

// Shared projection: every card/list uses the same fields.
const CARD = `{
  _id, title, "slug": slug.current, category, badge, topic, excerpt, sport,
  publishedAt, readTime, views, "tags": tags,
  imageUrl, "image": mainImage, "alt": coalesce(mainImage.alt, imageAlt, title),
  "author": author->name
}`;

export async function getSettings() {
  try {
    return await client.fetch(`*[_type=="siteSettings"][0]{
      contactEmail, heroTicker, sportsHeadline,
      "hotStory": hotStory->{title,"slug":slug.current},
      "featured": featuredPosts[]->${CARD},
      "trending": trendingPosts[]{ "post": post->${CARD}, metaLabel, metaStat }
    }`);
  } catch (e) {
    console.warn("[sanity] settings unavailable:", e.message);
    return null;
  }
}

export async function getPosts(category, limit = 60) {
  const filter = category ? `&& category == "${category}"` : "";
  return client.fetch(`*[_type=="post" && defined(slug.current) ${filter}] | order(publishedAt desc)[0...${limit}] ${CARD}`);
}

export async function getAllPostsForIndex() {
  return client.fetch(`*[_type=="post" && defined(slug.current)] | order(publishedAt desc){
    title, "url": "/posts/" + slug.current + "/", "category": select(category=="news"=>"News",category=="entertainment"=>"Entertainment",category=="technology"=>"Technology",category=="sports"=>"Sports",category=="lifestyle"=>"Lifestyle",category=="community"=>"Community",category),
    excerpt, tags, publishedAt
  }`);
}

export async function getPost(slug) {
  return client.fetch(`*[_type=="post" && slug.current==$slug][0]{
    ..., "slug": slug.current, "image": mainImage, "alt": coalesce(mainImage.alt, imageAlt, title),
    "author": author->{name, role, location, bio, bioExtended, "avatar": avatar, avatarUrl, twitter, linkedin, website, github, "slug": slug.current}
  }`, { slug });
}

export async function getAllSlugs() {
  return client.fetch(`*[_type=="post" && defined(slug.current)]{ "slug": slug.current }`);
}

export async function getCategoryCounts() {
  return client.fetch(`{
    "news": count(*[_type=="post" && category=="news"]),
    "technology": count(*[_type=="post" && category=="technology"]),
    "entertainment": count(*[_type=="post" && category=="entertainment"]),
    "lifestyle": count(*[_type=="post" && category=="lifestyle"]),
    "downloads": count(*[_type=="post" && defined(downloadUrl)])
  }`);
}

// ---------- helpers ----------
export function img(post, w = 600) {
  if (post?.image?.asset) return builder.image(post.image).width(w).auto("format").quality(80).url();
  if (post?.imageUrl) return post.imageUrl.replace(/w=\d+/, `w=${w}`);
  return "";
}
export function avatar(author, w = 300) {
  if (author?.avatar?.asset) return builder.image(author.avatar).width(w).height(w).fit("crop").auto("format").url();
  return author?.avatarUrl || "";
}
export function fmtDate(d) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}
export function readTime(post) {
  return post?.readTime ? `${post.readTime} min read` : "";
}
export function badgeClass(post) {
  return CATEGORIES[post.category]?.cls || "";
}
export function dataTags(post) {
  const t = [...(post.tags || []), post.topic, post.category, post.sport].filter(Boolean);
  return t.map((x) => String(x).toLowerCase().replace(/[^a-z0-9]+/g, "-")).join(" ");
}

export function renderBody(blocks = []) {
  return toHTML(blocks, {
    components: {
      types: {
        image: ({ value }) => {
          const src = value?.asset ? builder.image(value).width(1200).auto("format").url() : value?.url;
          if (!src) return "";
          const alt = (value.alt || "").replace(/"/g, "&quot;");
          return `<figure><img src="${src}" alt="${alt}" loading="lazy">${value.caption ? `<figcaption>${value.caption}</figcaption>` : ""}</figure>`;
        },
      },
      marks: {
        link: ({ children, value }) => {
          const href = value?.href || "#";
          const ext = /^https?:/.test(href);
          return `<a href="${href}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ""}>${children}</a>`;
        },
      },
    },
  });
}
