import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const RUNTIME_DIR = fileURLToPath(new URL("./runtime/", import.meta.url));
const CDN_BASE = "https://cdn.jsdelivr.net/npm";

const VERSIONS = {
  katex: "0.16.45",
  mermaid: "11",
  chart: "4",
  d3: "7",
  markmap: "0.18",
};

export function getRuntimeDir() {
  return RUNTIME_DIR;
}

export function getRuntimeAssetPaths(features) {
  const assets = [];

  if (features.hasKatex) {
    assets.push({ relPath: "katex.min.css", localPath: join(RUNTIME_DIR, "katex.min.css"), label: "katex-css", kind: "style" });
  }

  if (features.hasMermaid) {
    assets.push({ relPath: "mermaid.min.js", localPath: join(RUNTIME_DIR, "mermaid.min.js"), label: "mermaid-js", kind: "script" });
  }

  if (features.hasCharts) {
    assets.push({ relPath: "chart.umd.min.js", localPath: join(RUNTIME_DIR, "chart.umd.min.js"), label: "chart-js", kind: "script" });
  }

  if (features.hasMarkmap) {
    assets.push({ relPath: "d3.min.js", localPath: join(RUNTIME_DIR, "d3.min.js"), label: "d3-js", kind: "script" });
    assets.push({ relPath: "markmap-view.js", localPath: join(RUNTIME_DIR, "markmap-view.js"), label: "markmap-view-js", kind: "script" });
    assets.push({ relPath: "markmap-toolbar.js", localPath: join(RUNTIME_DIR, "markmap-toolbar.js"), label: "markmap-toolbar-js", kind: "script" });
    assets.push({ relPath: "markmap-toolbar.css", localPath: join(RUNTIME_DIR, "markmap-toolbar.css"), label: "markmap-toolbar-css", kind: "style" });
  }

  return assets;
}

function cdn(path) {
  return `${CDN_BASE}/${path}`;
}

export function getRuntimeExtraFiles(features) {
  const extras = [];
  if (!features.hasKatex) return extras;

  const fontsDir = join(RUNTIME_DIR, "fonts");
  if (!existsSync(fontsDir)) return extras;

  for (const name of readdirSync(fontsDir)) {
    if (!/\.(woff2?|ttf|otf|eot)$/i.test(name)) continue;
    extras.push({
      relPath: `fonts/${name}`,
      localPath: join(fontsDir, name),
      label: "katex-font",
      kind: "font",
    });
  }

  return extras;
}

export function buildRuntimeAssetRefs(features, assetRelDir, mode, cdnBase = CDN_BASE) {
  const styles = [];
  const scripts = [];
  const base = mode === "cdn" ? cdnBase : `${assetRelDir}/runtime`;

  if (features.hasKatex) {
    styles.push(`<link rel="stylesheet" href="${base}${mode === "cdn" ? `/katex@${VERSIONS.katex}/dist/katex.min.css` : "/katex.min.css"}">`);
  }

  if (features.hasMarkmap) {
    styles.push(`<link rel="stylesheet" href="${base}${mode === "cdn" ? `/markmap-toolbar@${VERSIONS.markmap}/dist/style.css` : "/markmap-toolbar.css"}">`);
  }

  if (features.hasMermaid) {
    scripts.push(`<script src="${base}${mode === "cdn" ? `/mermaid@${VERSIONS.mermaid}/dist/mermaid.min.js` : "/mermaid.min.js"}"></script>`);
  }

  if (features.hasCharts) {
    scripts.push(`<script src="${base}${mode === "cdn" ? `/chart.js@${VERSIONS.chart}/dist/chart.umd.min.js` : "/chart.umd.min.js"}"></script>`);
  }

  if (features.hasMarkmap) {
    scripts.push(`<script src="${base}${mode === "cdn" ? `/d3@${VERSIONS.d3}/dist/d3.min.js` : "/d3.min.js"}"></script>`);
    scripts.push(`<script src="${base}${mode === "cdn" ? `/markmap-view@${VERSIONS.markmap}/dist/browser/index.js` : "/markmap-view.js"}"></script>`);
    scripts.push(`<script src="${base}${mode === "cdn" ? `/markmap-toolbar@${VERSIONS.markmap}/dist/index.js` : "/markmap-toolbar.js"}"></script>`);
  }

  return { styles: styles.join("\n"), scripts: scripts.join("\n") };
}
