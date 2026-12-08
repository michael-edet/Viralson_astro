import { defineCliConfig } from "sanity/cli";

export default defineCliConfig({
  api: {
    projectId: process.env.SANITY_STUDIO_PROJECT_ID || "INSERT_SANITY_PROJECT_ID_HERE",
    dataset: process.env.SANITY_STUDIO_DATASET || "production",
  },
});
