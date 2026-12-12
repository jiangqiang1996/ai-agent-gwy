import { readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, normalize, resolve } from "node:path";
import * as cheerio from "cheerio";

import { buildManifest, expandCssTransitiveRefs } from "../render/manifest.mjs";
import { validateResources } from "../render/validator.mjs";

function cssEscape(str) {
  return str.replace(/([\\"])/g, "\\$1");
}

function isDataUrl(src) {
  return /^data:/i.test(src.trim());
}

function isRemoteUrl(src) {
  return /^https?:\/\//i.test(src.trim());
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
    const response = await fetch(url, { method: "GET", signal: controller.signal, redirect: "follow" });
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
const CSS_IMPORT_STRING_RE = /@import\s+(['"])(.*?)\1\s*;/g;

function absoluteRef(urlStr, base) {
  if (isRemoteUrl(urlStr)) return urlStr;
  if (isRemoteUrl(base)) return new URL(urlStr, base).href;
  return normalize(resolve(base, urlStr.replace(/^[/\\]+/, "")));
}

async function inlineCssRefs(cssText, base, localCache, remoteTimeout, visited = new Set()) {
  const tasks = [];
  const baseIsUrl = isRemoteUrl(base);

  for (const match of cssText.matchAll(CSS_IMPORT_STRING_RE)) {
    const urlStr = match[2]?.trim();
    if (!urlStr || isDataUrl(urlStr)) continue;
    const target = absoluteRef(urlStr, base);
    const key = `import:${target}`;
    if (visited.has(key)) continue;
    visited.add(key);
    const start = match.index;
    const end = start + match[0].length;
    tasks.push({
      start,
      end,
      replacement: (async () => {
        let nested;
        if (isRemoteUrl(target)) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), remoteTimeout);
          try {
            const response = await fetch(target, { signal: controller.signal, redirect: "follow" });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            nested = await response.text();
          } finally {
            clearTimeout(timer);
          }
          const inlined = await inlineCssRefs(nested, target, localCache, remoteTimeout, visited);
          return `@import url("data:text/css;base64,${Buffer.from(inlined, "utf8").toString("base64")}");`;
        }
        nested = await readFile(target, "utf8");
        const inlined = await inlineCssRefs(nested, dirname(target), localCache, remoteTimeout, visited);
        return `@import url("data:text/css;base64,${Buffer.from(inlined, "utf8").toString("base64")}");`;
      })(),
    });
  }

  for (const match of cssText.matchAll(CSS_URL_RE)) {
    const urlStr = match[2]?.trim();
    if (!urlStr || isDataUrl(urlStr)) continue;
    const start = match.index;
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
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), remoteTimeout);
    try {
      const response = await fetch(href, { signal: controller.signal, redirect: "follow" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return { cssText: await response.text(), base: href };
    } finally {
      clearTimeout(timer);
    }
  }

  const resolved = normalize(resolve(htmlDir, href.replace(/^[/\\]+/, "")));
  return { cssText: await readFile(resolved, "utf8"), base: dirname(resolved) };
}

export async function inlineHtmlResources(htmlFilePath, options) {
  const htmlDir = dirname(htmlFilePath);
  const remoteTimeout = options.remoteTimeout ?? 10000;
  const htmlContent = await readFile(htmlFilePath, "utf8");

  const manifest = buildManifest(htmlContent, { worktree: htmlDir });
  await expandCssTransitiveRefs(manifest);

  const report = await validateResources(manifest, {
    allowedRoots: options.allowedRoots,
    remoteTimeout,
  });

  if (!report.valid) {
    const lines = report.failures.map((failure) => `  - ${failure.reason}（引用自: ${failure.referringSurfaces[0] || "未知"}）`);
    throw new Error(`资源验证失败，共 ${report.failures.length} 项:\n${lines.join("\n")}`);
  }

  const $ = cheerio.load(htmlContent);
  const localCache = new Map();

  const imgSrcs = new Set();
  $("img[src]").each((_index, element) => {
    const src = $(element).attr("src") ?? "";
    if (!src || isDataUrl(src)) return;
    imgSrcs.add(src);
  });

  for (const src of imgSrcs) {
    let dataUrl;
    if (isRemoteUrl(src)) {
      dataUrl = await remoteDataUrl(src, localCache, remoteTimeout);
    } else {
      const resolved = normalize(resolve(htmlDir, src.replace(/^[/\\]+/, "")));
      dataUrl = await localDataUrl(resolved, localCache);
    }
    $(`img[src="${cssEscape(src)}"]`).attr("src", dataUrl);
  }

  const linkHrefs = new Set();
  $('link[rel="stylesheet"][href]').each((_index, element) => {
    const href = $(element).attr("href") ?? "";
    if (!href || isDataUrl(href)) return;
    linkHrefs.add(href);
  });

  for (const href of linkHrefs) {
    const { cssText, base } = await loadCss(href, htmlDir, remoteTimeout);
    const inlinedCss = await inlineCssRefs(cssText, base, localCache, remoteTimeout);
    $('link[rel="stylesheet"][href]').each((_index, element) => {
      if ($(element).attr("href") === href) {
        $(element).replaceWith(`<style>${inlinedCss}</style>`);
      }
    });
  }

  const scriptSrcs = new Set();
  $("script[src]").each((_index, element) => {
    const src = $(element).attr("src") ?? "";
    if (!src || isDataUrl(src)) return;
    scriptSrcs.add(src);
  });

  for (const src of scriptSrcs) {
    let jsText;
    if (isRemoteUrl(src)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), remoteTimeout);
      try {
        const response = await fetch(src, { signal: controller.signal, redirect: "follow" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        jsText = await response.text();
      } finally {
        clearTimeout(timer);
      }
    } else {
      const resolved = normalize(resolve(htmlDir, src.replace(/^[/\\]+/, "")));
      jsText = await readFile(resolved, "utf8");
    }

    $(`script[src="${cssEscape(src)}"]`).each((_index, element) => {
      $(element).removeAttr("src");
      $(element).text(jsText);
    });
  }

  const sourceSrcs = new Set();
  $("source[src]").each((_index, element) => {
    const src = $(element).attr("src") ?? "";
    if (!src || isDataUrl(src)) return;
    sourceSrcs.add(src);
  });

  for (const src of sourceSrcs) {
    let dataUrl;
    if (isRemoteUrl(src)) {
      dataUrl = await remoteDataUrl(src, localCache, remoteTimeout);
    } else {
      const resolved = normalize(resolve(htmlDir, src.replace(/^[/\\]+/, "")));
      dataUrl = await localDataUrl(resolved, localCache);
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
