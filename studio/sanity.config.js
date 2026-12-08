import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { visionTool } from "@sanity/vision";
import { schemaTypes } from "./schemaTypes";
import { structure } from "./structure";
import { aiDeskTool } from "./tools/aiDesk.jsx";

export default defineConfig({
  name: "viralson",
  title: "Viral Son Dashboard",
  projectId: process.env.SANITY_STUDIO_PROJECT_ID || "INSERT_SANITY_PROJECT_ID_HERE",
  dataset: process.env.SANITY_STUDIO_DATASET || "production",
  plugins: [structureTool({ structure }), aiDeskTool(), visionTool()],
  schema: {
    types: schemaTypes,
    // Singletons: no "new" button for siteSettings
    templates: (t) => t.filter(({ schemaType }) => schemaType !== "siteSettings"),
  },
  document: {
    actions: (prev, { schemaType }) => (schemaType === "siteSettings" ? prev.filter(({ action }) => !["unpublish", "delete", "duplicate"].includes(action)) : prev),
  },
});
