import * as NodePath from "node:path";
import { mergeConfig } from "vite-plus";
import base from "../../snapshot/site/vite.config.ts";

const here = import.meta.dirname;
export default async (env) => {
  const config = typeof base === "function" ? await base(env) : base;
  const merged = mergeConfig(config, { root: here });
  merged.plugins = merged.plugins.filter(
    (plugin) => plugin?.name !== "t3code:chunk-cycle-guard" && plugin?.name !== "t3code:bootstrap-title",
  );
  merged.build = { ...merged.build, outDir: NodePath.resolve(here, "../../dist-personas"), emptyOutDir: true, sourcemap: false,
    rolldownOptions: { input: [NodePath.resolve(here, "index.html")] } };
  return merged;
};
