import { mkdir, stat, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";

import { buildHtmlDocument } from "./html.mjs";
import { renderMarkdown } from "./markdown.mjs";
import { collectLocalImages, normalizeProtocolRelativeRefs, rewriteImageRefsToAssetDir } from "./assets.mjs";
import { buildManifest, expandCssTransitiveRefs } from "./manifest.mjs";
import { validateResources } from "./validator.mjs";
import { publishBundle } from "./bundler.mjs";
import { getRuntimeAssetPaths, getRuntimeDir, getRuntimeExtraFiles } from "./runtime.mjs";

export function buildTimestamp() {
  return new Date().toISOString().replace(/[:T]/g, "-").replace(/\.\d{3}Z$/, "Z");
}

function sanitizeExportTitle(raw) {
  const title = String(raw ?? "").trim() || "学习笔记";
  const sanitized = title
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/[. ]+$/g, "")
    .replace(/^[-. ]+/g, "")
    .slice(0, 120);
  return sanitized || "学习笔记";
}

async function pathExists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function buildUniqueStem(outputDir, baseName) {
  const timestamp = buildTimestamp();
  for (let index = 0; index < 100; index += 1) {
    const suffix = index === 0 ? "" : `-${index}`;
    const stem = `${baseName}-${timestamp}${suffix}`;
    const htmlPath = join(outputDir, `${stem}.html`);
    const assetDir = join(outputDir, `${stem}-assets`);
    if (!(await pathExists(htmlPath)) && !(await pathExists(assetDir))) return stem;
  }
  throw new Error("无法生成唯一的导出文件路径，请重试");
}

/**
 * Render Markdown into an HTML file + optional sibling asset directory.
 *
 * runtimeMode:
 * - "bundle" (default): copy local runtime libraries into <stem>-assets/runtime/
 * - "cdn": reference pinned jsDelivr URLs, no runtime copy
 */
export async function renderToHtmlBundle(input) {
  const {
    worktree,
    outputDir,
    markdownContent,
    safeTitle,
    runtimeMode = "bundle",
    cdnBase,
    validateRemote = true,
    contentBaseDir,
  } = input;

  if (!markdownContent || markdownContent.trim() === "") {
    throw new Error("导出内容不能为空");
  }

  const mode = runtimeMode === "cdn" ? "cdn" : "bundle";
  const contentBase = contentBaseDir || worktree;
  const safeTitleText = sanitizeExportTitle(safeTitle);
  await mkdir(outputDir, { recursive: true });
  const stem = await buildUniqueStem(outputDir, safeTitleText);
  const htmlPath = join(outputDir, `${stem}.html`);
  const assetDirPath = join(outputDir, `${stem}-assets`);
  const assetRelDir = `./${stem}-assets`;

  const rendered = await renderMarkdown(markdownContent);

  // Build a draft without runtime refs so the manifest only validates content
  // resources (images, user CSS/JS), not paths that do not exist yet.
  const draftHtml = await buildHtmlDocument(safeTitleText, markdownContent, {
    rendered,
    runtimeMode: mode,
    cdnBase,
    assetRelDir,
    includeRuntime: false,
  });

  const localImages = collectLocalImages(draftHtml.html, contentBase);
  const manifest = buildManifest(draftHtml.html, { worktree: contentBase });
  await expandCssTransitiveRefs(manifest);

  if (!validateRemote) {
    manifest.entries = manifest.entries.filter((entry) => entry.resourceClass !== "remote");
  }

  const report = await validateResources(manifest, {
    allowedRoots: [worktree, contentBase, getRuntimeDir()],
    remoteTimeout: 5000,
  });

  if (!report.valid) {
    const lines = report.failures.map((failure) => `  - ${failure.reason}（引用自: ${failure.referringSurfaces[0] || "未知"}）`);
    throw new Error(`资源验证失败，共 ${report.failures.length} 项:\n${lines.join("\n")}`);
  }

  const finalHtml = await buildHtmlDocument(safeTitleText, markdownContent, {
    rendered,
    runtimeMode: mode,
    cdnBase,
    assetRelDir,
    includeRuntime: true,
  });

  const rewrittenHtml = rewriteImageRefsToAssetDir(
    normalizeProtocolRelativeRefs(finalHtml.html),
    localImages,
    assetRelDir,
  );

  const runtimeCopies = mode === "bundle"
    ? [...getRuntimeAssetPaths(rendered.features), ...getRuntimeExtraFiles(rendered.features)].map((asset) => ({
        srcAbsPath: asset.localPath,
        destRelPath: asset.relPath,
      }))
    : [];

  const localCopies = localImages.map((image) => ({
    srcAbsPath: image.resolvedPath,
    destRelPath: image.destRelPath,
  }));

  const hasAssets = runtimeCopies.length > 0 || localCopies.length > 0;

  if (hasAssets) {
    await publishBundle({
      htmlContent: rewrittenHtml,
      htmlPath,
      assetDir: assetDirPath,
      runtimeAssets: runtimeCopies,
      localImages: localCopies,
    });
  } else {
    await writeFile(htmlPath, rewrittenHtml, "utf8");
  }

  const result = {
    absolutePath: htmlPath,
    relativePath: relative(worktree, htmlPath).replace(/\\/g, "/"),
    runtimeMode: mode,
    features: rendered.features,
  };

  if (hasAssets) {
    result.assetDir = {
      absolutePath: assetDirPath,
      relativePath: relative(worktree, assetDirPath).replace(/\\/g, "/"),
    };
  }

  return result;
}
