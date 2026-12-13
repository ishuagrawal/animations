// Builds the real standalone Wrapped site with its data reads swapped for invented ones.
import * as NodePath from "node:path";
import { mergeConfig } from "vite-plus";
import base from "../snapshot/site/vite.config.ts";

const here = import.meta.dirname;
const web = process.env.SITE_DIR ?? NodePath.resolve(here, "../snapshot/site");
const SWAPS = {
  "state/usage": "mock-usage.ts",
  "state/wrappedHistory": "mock-history.ts",
  "state/entities": "mock-entities.ts",
  "state/assets": "mock-assets.ts",
};

const demoData = {
  name: "showcase-demo-data",
  enforce: "pre",
  async resolveId(source, importer) {
    if (!importer) return null;
    const from = importer.split("?")[0];
    if (from.startsWith(here) && !source.startsWith(".")) {
      return this.resolve(source, `${web}/src/wrappedSiteMain.tsx`, { skipSelf: true });
    }
    if (from.includes("/src/components/wrapped/")) {
      for (const [suffix, file] of Object.entries(SWAPS)) {
        if (source.endsWith(suffix)) return `${here}/${file}`;
      }
    }
    if (from.endsWith("/src/wrappedSiteMain.tsx") && source.endsWith("state/presentation")) {
      return `${here}/mock-presentation.ts`;
    }
    return null;
  },
};

export default async (env) => {
  const config = typeof base === "function" ? await base(env) : base;
  const merged = mergeConfig(config, {
    root: web,
    plugins: [demoData],
  });
  merged.plugins = merged.plugins.filter(
    (plugin) => plugin?.name !== "t3code:chunk-cycle-guard" && plugin?.name !== "t3code:bootstrap-title",
  );
  merged.build = {
    ...merged.build,
    outDir: NodePath.resolve(here, "../dist"),
    emptyOutDir: true,
    sourcemap: false,
    rolldownOptions: { input: [`${web}/index.html`] },
  };
  return merged;
};
