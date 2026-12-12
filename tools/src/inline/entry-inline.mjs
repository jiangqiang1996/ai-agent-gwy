import { readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, normalize, resolve } from "node:path";
import * as cheerio from "cheerio";

import { buildManifest, expandCssTransitiveRefs } from "../render/manifest.mjs";
import { safeFetch, validateResources } from "../render/validator.mjs";

function cssEscape(str) {
  return str.replace(/([\\"])/g, "\\$1");
}

function isSkippableRef(src) {
  return /^(?:data|blob|mailto|tel):/i.test(String(src).trim());
}

function isRemoteUrl(src) {
  return /^(?:https?:)?\/\//i.test(src.trim());
}

function normalizeRemoteUrl(src) {
  const trimmed = src.trim();
  return trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
}

function stripQueryAndHash(src) {
  return src.replace(/[?#].*$/, "");
}

function escapeScriptClose(text) {
  return text.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
}

function escapeStyleClose(text) {
  return text.replace(/<\/style/gi, "<\\/style");
}

function localPathFor(src, baseDir) {
  return normalize(resolve(baseDir, stripQueryAndHash(src).replace(/^[/\\]+/, "")));
}

async function readLocalAsBase64(filePath) {
  const buf = await readFile(filePath);
  return buf.toString("base64");
}

function guessMimeType(filePath) {
  const ext = filePath.split(".").pop()?.toLowerCase() ?? "";
  const mimeMap = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    svg: "image/svg+xml",
    webp: "image/webp",
    ico: "image/x-icon",
    bmp: "image/bmp",
    css: "text/css",
    js: "application/javascript",
    mjs: "application/javascript",
    woff: "font/woff",
    woff2: "font/woff2",
    ttf: "font/ttf",
    otf: "font/otf",
    eot: "application/vnd.ms-fontobject",
    json: "application/json",
    html: "text/html",
    mp4: "video/mp4",
    webm: "video/webm",
    mp3: "audio/mpeg",
    wav: "audio/wav",
  };
  return mimeMap[ext] ?? "application/octet-stream";
}

async function fetchRemoteAsDataUrl(url, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await safeFetch(normalizeRemoteUrl(url), { method: "GET", signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const contentType = response.headers.get("content-type") ?? "application/octet-stream";
    const buf = Buffer.from(await response.arrayBuffer());
    return `data:${contentType};base64,${buf.toString("base64")}`;
  } finally {
    clearTimeout(timer);
  }
}

function localDataUrl(filePath, cache) {
  let cached = cache.get(filePath);
  if (!cached) {
    cached = readLocalAsBase64(filePath).then((b64) => `data:${guessMimeType(filePath)};base64,${b64}`);
    cache.set(filePath, cached);
  }
  return cached;
}

function remoteDataUrl(url, cache, timeout) {
  let cached = cache.get(url);
  if (!cached) {
    cached = fetchRemoteAsDataUrl(url, timeout);
    cache.set(url, cached);
  }
  return cached;
}

const CSS_URL_RE = /url\(\s*(['"]?)(.*?)\1\s*\)/g;
const CSS_IMPORT_RE = /@import\s+(?:url\(\s*(['"]?)(.*?)\1\s*\)|(['"])(.*?)\3)\s*([^;]*);/g;

function absoluteRef(urlStr, base) {
  if (isRemoteUrl(urlStr)) return normalizeRemoteUrl(urlStr);
  if (isRemoteUrl(base)) return new URL(urlStr, base).href;
  return localPathFor(urlStr, base);
}

async function fetchRemoteText(url, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await safeFetch(normalizeRemoteUrl(url), { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

async function inlineCssRefs(cssText, base, localCache, remoteTimeout, stack = new Set()) {
  const tasks = [];

  CSS_IMPORT_RE.lastIndex = 0;
  const importMatches = [...cssText.matchAll(CSS_IMPORT_RE)];
  const importRanges = importMatches.map((match) => [match.index, match.index + match[0].length]);

  for (const match of importMatches) {
    const urlStr = (match[2] || match[4])?.trim();
    if (!urlStr || isSkippableRef(urlStr)) continue;
    const media = (match[5] || "").trim();
    const target = absoluteRef(urlStr, base);
    if (stack.has(target)) continue;
    const nextStack = new Set(stack);
    nextStack.add(target);
    const start = match.index;
    const end = start + match[0].length;
    tasks.push({
      start,
      end,
      replacement: (async () => {
        let nested;
        if (isRemoteUrl(target)) {
          nested = await fetchRemoteText(target, remoteTimeout);
          nested = await inlineCssRefs(nested, target, localCache, remoteTimeout, nextStack);
        } else {
          nested = await readFile(target, "utf8");
          nested = await inlineCssRefs(nested, dirname(target), localCache, remoteTimeout, nextStack);
        }
        const suffix = media ? ` ${media}` : "";
        return `@import url("data:text/css;base64,${Buffer.from(nested, "utf8").toString("base64")}")${suffix};`;
      })(),
    });
  }

  CSS_URL_RE.lastIndex = 0;
  for (const match of cssText.matchAll(CSS_URL_RE)) {
    const urlStr = match[2]?.trim();
    if (!urlStr || isSkippableRef(urlStr)) continue;
    const start = match.index;
    if (importRanges.some(([rangeStart, rangeEnd]) => start >= rangeStart && start < rangeEnd)) continue;
    const end = start + match[0].length;
    const target = absoluteRef(urlStr, base);
    const isRemote = isRemoteUrl(target);
    tasks.push({
      start,
      end,
      replacement: (isRemote
        ? remoteDataUrl(target, localCache, remoteTimeout)
        : localDataUrl(target, localCache)
      ).then((dataUrl) => `url("${dataUrl}")`),
    });
  }

  if (tasks.length === 0) return cssText;

  const replacements = await Promise.all(tasks.map((task) => task.replacement));
  const sorted = tasks
    .map((task, index) => ({ ...task, replacement: replacements[index] }))
    .sort((a, b) => b.start - a.start);

  let result = cssText;
  for (const task of sorted) {
    result = result.slice(0, task.start) + task.replacement + result.slice(task.end);
  }
  return result;
}

async function loadCss(href, htmlDir, remoteTimeout) {
  if (isRemoteUrl(href)) {
    return { cssText: await fetchRemoteText(href, remoteTimeout), base: normalizeRemoteUrl(href) };
  }

  const resolved = localPathFor(href, htmlDir);
  return { cssText: await readFile(resolved, "utf8"), base: dirname(resolved) };
}

export async function inlineHtmlResources(htmlFilePath, options = {}) {
  const htmlDir = dirname(htmlFilePath);
  const remoteTimeout = options.remoteTimeout ?? 10000;
  const allowedRoots = options.allowedRoots ?? [htmlDir];
  const htmlContent = await readFile(htmlFilePath, "utf8");

  const manifest = buildManifest(htmlContent, { worktree: htmlDir });
  await expandCssTransitiveRefs(manifest);

  const report = await validateResources(manifest, {
    allowedRoots,
    remoteTimeout,
  });

  if (!report.valid) {
    const lines = report.failures.map((failure) => `  - ${failure.reason}（引用自: ${failure.referringSurfaces[0] || "未知"}）`);
    throw new Error(`资源验证失败，共 ${report.failures.length} 项:\n${lines.join("\n")}`);
  }

  const $ = cheerio.load(htmlContent);
  const localCache = new Map();

  for (const element of $("style").toArray()) {
    const cssText = $(element).html() ?? "";
    if (!cssText.trim()) continue;
    const inlinedCss = await inlineCssRefs(cssText, htmlDir, localCache, remoteTimeout);
    if (inlinedCss !== cssText) $(element).text(escapeStyleClose(inlinedCss));
  }

  const imgSrcs = new Set();
  $("img[src]").each((_index, element) => {
    const src = $(element).attr("src") ?? "";
    if (!src || isSkippableRef(src)) return;
    imgSrcs.add(src);
  });

  for (const src of imgSrcs) {
    let dataUrl;
    if (isRemoteUrl(src)) {
      dataUrl = await remoteDataUrl(src, localCache, remoteTimeout);
    } else {
      dataUrl = await localDataUrl(localPathFor(src, htmlDir), localCache);
    }
    $(`img[src="${cssEscape(src)}"]`).attr("src", dataUrl);
  }

  const linkHrefs = new Set();
  $('link[rel="stylesheet"][href]').each((_index, element) => {
    const href = $(element).attr("href") ?? "";
    if (!href || isSkippableRef(href)) return;
    linkHrefs.add(href);
  });

  for (const href of linkHrefs) {
    const { cssText, base } = await loadCss(href, htmlDir, remoteTimeout);
    const inlinedCss = await inlineCssRefs(cssText, base, localCache, remoteTimeout);
    $('link[rel="stylesheet"][href]').each((_index, element) => {
      if ($(element).attr("href") === href) {
        $(element).replaceWith(`<style>${escapeStyleClose(inlinedCss)}</style>`);
      }
    });
  }

  const scriptSrcs = new Set();
  $("script[src]").each((_index, element) => {
    const src = $(element).attr("src") ?? "";
    if (!src || isSkippableRef(src)) return;
    scriptSrcs.add(src);
  });

  for (const src of scriptSrcs) {
    const jsText = isRemoteUrl(src)
      ? await fetchRemoteText(src, remoteTimeout)
      : await readFile(localPathFor(src, htmlDir), "utf8");

    $(`script[src="${cssEscape(src)}"]`).each((_index, element) => {
      $(element).removeAttr("src");
      $(element).text(escapeScriptClose(jsText));
    });
  }

  const sourceSrcs = new Set();
  $("source[src]").each((_index, element) => {
    const src = $(element).attr("src") ?? "";
    if (!src || isSkippableRef(src)) return;
    sourceSrcs.add(src);
  });

  for (const src of sourceSrcs) {
    let dataUrl;
    if (isRemoteUrl(src)) {
      dataUrl = await remoteDataUrl(src, localCache, remoteTimeout);
    } else {
      dataUrl = await localDataUrl(localPathFor(src, htmlDir), localCache);
    }
    $(`source[src="${cssEscape(src)}"]`).attr("src", dataUrl);
  }

  const inlinedHtml = $.html();
  const baseName = basename(htmlFilePath);
  const dotIndex = baseName.lastIndexOf(".");
  const stem = dotIndex > 0 ? baseName.slice(0, dotIndex) : baseName;
  const ext = dotIndex > 0 ? baseName.slice(dotIndex) : ".html";
  const inlinedPath = join(htmlDir, `${stem}-inlined${ext}`);

  try {
    await writeFile(inlinedPath, inlinedHtml, "utf8");
  } catch (error) {
    await rm(inlinedPath, { force: true });
    throw error;
  }

  const originalStat = await stat(htmlFilePath);
  if (!originalStat.isFile()) {
    await rm(inlinedPath, { force: true });
    throw new Error("原始文件不是普通文件");
  }

  return { inlinedPath, originalPath: htmlFilePath };
}
