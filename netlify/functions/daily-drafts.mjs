// Every day 06:30 UTC: prepares the newsletter digest and a Trending/Featured proposal as DRAFTS for your approval.
// Nothing is published or sent.
export default async () => {
  const base = process.env.URL || process.env.PUBLIC_SITE_URL;
  for (const task of ["digest", "homepage"]) {
    await fetch(`${base}/.netlify/functions/ai-draft-background`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-ai-desk-secret": process.env.AI_DESK_SECRET || "" },
      body: JSON.stringify({ task }),
    });
  }
};
export const config = { schedule: "30 6 * * *" };
