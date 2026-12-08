import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

// Fully static output. Set PUBLIC_SITE_URL in Netlify (e.g. https://viralson.com).
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || "https://viralson.com",
  output: "static",
  trailingSlash: "always",
  build: { format: "directory" },
  integrations: [sitemap()],
});
