// Scheduled Monday 07:00 UTC: kicks off the background audit (15 min budget) so the 30s scheduled limit is not hit.
export async function triggerAudit() {
  const base = process.env.URL || process.env.PUBLIC_SITE_URL;
  await fetch(`${base}/.netlify/functions/audit-background`, { method: "POST", headers: { "x-ai-desk-secret": process.env.AI_DESK_SECRET || "" } });
  return { message: "Weekly audit started. The report appears under AI Reports within a few minutes." };
}
export default async () => { await triggerAudit(); };
export const config = { schedule: "0 7 * * 1" };
