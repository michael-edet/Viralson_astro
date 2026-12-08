import React, { useState, useEffect } from "react";
import { useClient } from "sanity";
import { Card, Stack, Text, Button, Select, TextArea, TextInput, Flex, Heading, Box } from "@sanity/ui";
import { SparklesIcon } from "@sanity/icons";

const SITE = (process.env.SANITY_STUDIO_SITE_URL || "").replace(/\/$/, "");
const CATEGORIES = ["news", "entertainment", "technology", "sports", "lifestyle", "community"];

function AiDesk() {
  const [secret, setSecret] = useState(() => localStorage.getItem("vsAiSecret") || "");
  const [category, setCategory] = useState("news");
  const [brief, setBrief] = useState("");
  const [notes, setNotes] = useState("");
  const [postId, setPostId] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const client = useClient({ apiVersion: "2024-10-01" });
  const [posts, setPosts] = useState([]);
  useEffect(() => {
    client.fetch(`*[_type=="post"]|order(_updatedAt desc)[0...80]{_id,title,"isDraft":_id in path("drafts.**")}`).then((rows) => {
      const seen = new Set();
      setPosts(rows.filter((r) => { const b = r._id.replace("drafts.", ""); if (seen.has(b)) return false; seen.add(b); return true; }).map((r) => ({ ...r, _id: r._id.replace("drafts.", "") })));
    }).catch(() => {});
  }, [client]);

  const waitForJob = async (jobId) => {
    for (let i = 0; i < 90; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      const job = await client.fetch(`*[_id==$id][0]{status,message}`, { id: `aiJob-${jobId}` });
      if (job?.status === "done") return `✔ ${job.message}`;
      if (job?.status === "error") return `✖ ${job.message}`;
    }
    return "✖ Timed out waiting. Check AI reports / Netlify function logs.";
  };

  const run = async (task, extra = {}) => {
    setBusy(true); setMsg("Working… this can take a minute or two. You can leave this page open.");
    localStorage.setItem("vsAiSecret", secret);
    try {
      const res = await fetch(`${SITE}/.netlify/functions/ai-draft`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-ai-desk-secret": secret },
        body: JSON.stringify({ task, ...extra }),
      });
      const data = await res.json();
      setMsg(res.ok ? await waitForJob(data.jobId) : `✖ ${data.error}`);
    } catch (e) { setMsg(`✖ ${e.message}`); }
    setBusy(false);
  };

  return (
    <Card padding={5}>
      <Stack space={5} style={{ maxWidth: 720 }}>
        <Heading size={3}>AI Desk</Heading>
        <Text muted size={1}>Everything here creates a <strong>draft</strong> only. Nothing goes live until you review it and press Publish in the Posts list.</Text>
        <Stack space={2}><Text size={1} weight="semibold">AI Desk secret (set once)</Text><TextInput type="password" value={secret} onChange={(e) => setSecret(e.currentTarget.value)} /></Stack>

        <Card padding={4} border radius={2}><Stack space={3}>
          <Text weight="semibold">1. Draft a new article</Text>
          <Select value={category} onChange={(e) => setCategory(e.currentTarget.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
          <TextInput placeholder="Brief: what is the story about?" value={brief} onChange={(e) => setBrief(e.currentTarget.value)} />
          <TextArea rows={5} placeholder="Facts, sources, quotes you can verify (the AI will not invent any)" value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
          <Button icon={SparklesIcon} text="Create article draft" tone="primary" disabled={busy || !brief} onClick={() => run("article", { category, brief, notes })} />
        </Stack></Card>

        <Card padding={4} border radius={2}><Stack space={3}>
          <Text weight="semibold">2. SEO title, meta description & image alt text</Text>
          <Select value={postId} onChange={(e) => setPostId(e.currentTarget.value)}>
            <option value="">Choose a post…</option>
            {posts.map((p) => <option key={p._id} value={p._id}>{p.title}{p.isDraft ? " (draft)" : ""}</option>)}
          </Select>
          <Button text="Write SEO pack into the draft" disabled={busy || !postId} onClick={() => run("seo", { postId })} />
        </Stack></Card>

        <Card padding={4} border radius={2}><Stack space={3}>
          <Text weight="semibold">3. Homepage: Trending Now & Featured</Text>
          <Button text="Propose an update (draft)" disabled={busy} onClick={() => run("homepage")} />
        </Stack></Card>

        <Card padding={4} border radius={2}><Stack space={3}>
          <Text weight="semibold">4. Daily newsletter digest</Text>
          <Button text="Draft today's digest" disabled={busy} onClick={() => run("digest", {})} />
        </Stack></Card>

        <Card padding={4} border radius={2}><Stack space={3}>
          <Text weight="semibold">5. Reports (also run automatically)</Text>
          <Flex gap={2}>
            <Button text="Daily summary now" disabled={busy} onClick={() => run("report")} />
            <Button text="Weekly site check now" disabled={busy} onClick={() => run("audit")} />
          </Flex>
        </Stack></Card>

        {msg && <Card padding={3} tone={msg.startsWith("✖") ? "critical" : "positive"} radius={2}><Text size={1}>{msg}</Text></Card>}
      </Stack>
    </Card>
  );
}

export const aiDeskTool = () => ({
  title: "AI Desk",
  icon: SparklesIcon,
  name: "ai-desk",
  component: AiDesk,
});
