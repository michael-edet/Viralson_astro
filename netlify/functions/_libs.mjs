// Shared helpers for Netlify functions (Sanity write client, AI call, CORS).
import { createClient } from "@sanity/client";

export const sanity = createClient({
  projectId: process.env.PUBLIC_SANITY_PROJECT_ID,
  dataset: process.env.PUBLIC_SANITY_DATASET || "production",
  apiVersion: "2024-10-01",
  token: process.env.SANITY_API_WRITE_TOKEN,
  useCdn: false,
  perspective: "raw",
});

export function cors(extra = {}) {
  return {
    "Access-Control-Allow-Origin": process.env.STUDIO_ORIGIN || "*",
    "Access-Control-Allow-Headers": "Content-Type, x-ai-desk-secret",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    ...extra,
  };
}
export const json = (status, body, headers = cors()) => new Response(JSON.stringify(body), { status, headers });

export async function claude(system, user, maxTokens = 4000) {
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: {
        "x-goog-api-key": process.env.GEMINI_API_KEY,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: user }] }],
        generationConfig: {
          maxOutputTokens: maxTokens,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini API ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
}

export function parseJson(text) {
  const clean = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");
  return JSON.parse(clean.slice(start, end + 1));
}

let k = 0;
export const key = () => `k${Date.now().toString(36)}${(k++).toString(36)}`;

// Minimal markdown -> Portable Text (## h2, ### h3, > quote, - bullets, **bold**, *em*, [text](url)).
export function mdToPortable(md) {
  const out = [];
  const inline = (text) => {
    const children = [];
    const markDefs = [];
    const re = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
    let last = 0, m;
    const push = (t, marks = []) => t && children.push({ _type: "span", _key: key(), text: t, marks });
    while ((m = re.exec(text))) {
      push(text.slice(last, m.index));
      const tok = m[0];
      if (tok.startsWith("**")) push(tok.slice(2, -2), ["strong"]);
      else if (tok.startsWith("*")) push(tok.slice(1, -1), ["em"]);
      else {
        const [, label, href] = tok.match(/\[([^\]]+)\]\(([^)]+)\)/);
        const mk = key();
        markDefs.push({ _key: mk, _type: "link", href });
        push(label, [mk]);
      }
      last = m.index + tok.length;
    }
    push(text.slice(last));
    return { children, markDefs };
  };
  for (const raw of md.split(/\n{2,}/)) {
    const lines = raw.split("\n");
    const first = lines[0].trim();
    if (!first) continue;
    if (/^#{2,3} /.test(first)) {
      const { children, markDefs } = inline(first.replace(/^#{2,3} /, ""));
      out.push({ _type: "block", _key: key(), style: first.startsWith("###") ? "h3" : "h2", children, markDefs });
    } else if (first.startsWith("> ")) {
      const { children, markDefs } = inline(lines.map((l) => l.replace(/^> ?/, "")).join("\n"));
      out.push({ _type: "block", _key: key(), style: "blockquote", children, markDefs });
    } else if (/^[-*] /.test(first)) {
      for (const l of lines.filter((x) => /^[-*] /.test(x))) {
        const { children, markDefs } = inline(l.replace(/^[-*] /, ""));
        out.push({ _type: "block", _key: key(), style: "normal", listItem: "bullet", level: 1, children, markDefs });
      }
    } else {
      const { children, markDefs } = inline(lines.join(" "));
      out.push({ _type: "block", _key: key(), style: "normal", children, markDefs });
    }
  }
  return out;
}