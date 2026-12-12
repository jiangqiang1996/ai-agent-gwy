import { escapeHtml, renderMarkdown } from "./markdown.mjs";
import { CSS_TEMPLATE, SCRATCHPAD_CSS } from "./css.mjs";
import { buildClientScripts } from "./client.mjs";
import { buildRuntimeAssetRefs } from "./runtime.mjs";

export async function buildHtmlDocument(title, content, options = {}) {
  const { runtimeMode = "bundle", cdnBase, includeRuntime = true } = options;
  const result = options.rendered ?? await renderMarkdown(content);
  const { html, toc, features } = result;
  const bodyClass = toc.length >= 2 ? "has-toc" : "no-toc";
  const largeMarkmapClass = features.hasMarkmap && html.includes("markmap-large") ? " has-large-markmap" : "";

  const tocHtml = toc.length >= 2
    ? `<nav class="toc"><div class="toc-title">目录</div><ul>${toc
        .map((entry) => `<li class="toc-depth-${entry.depth}"><a href="#${escapeHtml(entry.id)}">${escapeHtml(entry.text)}</a></li>`)
        .join("")}</ul></nav>`
    : "";

  const runtimeAssets = includeRuntime
    ? buildRuntimeAssetRefs(features, options.assetRelDir || ".", runtimeMode, cdnBase)
    : { styles: "", scripts: "" };
  const clientScript = buildClientScripts(features);
  const fullCss = features.hasScratchpad ? `${CSS_TEMPLATE}\n${SCRATCHPAD_CSS}` : CSS_TEMPLATE;

  return {
    html: `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  ${runtimeAssets.styles}
  <style>${fullCss}</style>
</head>
<body class="${bodyClass}${largeMarkmapClass}">
  ${tocHtml}
  <main><article>${html}</article></main>
  ${runtimeAssets.scripts}
  ${clientScript}
</body>
</html>`,
    toc,
    features,
  };
}
