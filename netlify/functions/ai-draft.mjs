// AI Desk entry point (fast): checks the secret, creates a job record, hands the slow AI work to
// ai-draft-background (15 min budget) and returns immediately. Studio polls the job for the result.
import { sanity, cors, json } from "./_lib.mjs";

const TASKS = ["article", "seo", "homepage", "digest", "report", "audit"];

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors() });
  if (req.method !== "POST") return json(405, { error: "POST only" });
  if (!process.env.AI_DESK_SECRET || req.headers.get("x-ai-desk-secret") !== process.env.AI_DESK_SECRET) return json(401, { error: "Unauthorized" });
  try {
    const body = await req.json();
    if (!TASKS.includes(body.task)) return json(400, { error: "Unknown task" });
    const jobId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    await sanity.create({ _id: `aiJob-${jobId}`, _type: "aiJob", task: body.task, status: "running", startedAt: new Date().toISOString() });
    const base = process.env.URL || process.env.PUBLIC_SITE_URL;
    await fetch(`${base}/.netlify/functions/ai-draft-background`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-ai-desk-secret": process.env.AI_DESK_SECRET },
      body: JSON.stringify({ ...body, jobId }),
    });
    return json(200, { jobId });
  } catch (e) {
    console.error(e);
    return json(500, { error: e.message });
  }
};
