import { normalize, resolve, sep } from "node:path";
import { stat } from "node:fs/promises";

const IS_WINDOWS = sep === "\\";

function isPathWithinRoot(filePath, root) {
  const np = normalize(resolve(filePath));
  const nr = normalize(resolve(root));
  if (IS_WINDOWS) {
    const npLow = np.toLowerCase();
    const nrLow = nr.toLowerCase();
    if (npLow === nrLow) return true;
    return npLow.startsWith(`${nrLow}\\`);
  }
  if (np === nr) return true;
  return np.startsWith(`${nr}/`);
}

export function isBlockedHostname(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");

  if (h === "localhost") return true;
  if (h.endsWith(".localhost")) return true;
  if (h === "0.0.0.0" || h === "[::]" || h === "::") return true;
  if (h === "::1") return true;

  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 0 || a === 127) return true;
    if (a === 10) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true;
  }

  if (h.startsWith("fe80:") || h.startsWith("[fe80:")) return true;
  if (/^f[cd]/.test(h) || h.startsWith("[fc") || h.startsWith("[fd")) return true;

  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(h);
  if (mapped && isBlockedHostname(mapped[1])) return true;

  return false;
}

export function validateRemoteUrlSafety(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { safe: false, reason: `无效的 URL: ${url}` };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { safe: false, reason: `不允许的协议: ${parsed.protocol}` };
  }

  if (!parsed.hostname) {
    return { safe: false, reason: "URL 缺少主机名" };
  }

  if (isBlockedHostname(parsed.hostname)) {
    return { safe: false, reason: `被阻止的目标地址: ${parsed.hostname}` };
  }

  return { safe: true, reason: "" };
}

async function validateLocal(entry, allowedRoots) {
  if (!entry.localPath) {
    return { resourceKey: entry.key, reason: "本地资源缺少路径", referringSurfaces: [...entry.referringSurfaces] };
  }

  if (entry.resourceClass !== "runtime") {
    const within = allowedRoots.some((root) => isPathWithinRoot(entry.localPath, root));
    if (!within) {
      return { resourceKey: entry.key, reason: `本地路径超出允许范围: ${entry.localPath}`, referringSurfaces: [...entry.referringSurfaces] };
    }
  }

  try {
    const info = await stat(entry.localPath);
    if (!info.isFile()) {
      return { resourceKey: entry.key, reason: `路径不是文件: ${entry.localPath}`, referringSurfaces: [...entry.referringSurfaces] };
    }
  } catch {
    return { resourceKey: entry.key, reason: `本地文件不存在或不可读: ${entry.localPath}`, referringSurfaces: [...entry.referringSurfaces] };
  }

  return null;
}

async function tryFetchUrl(url, method, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await safeFetch(url, { method, signal: controller.signal });
    if (response.ok) return { ok: true, reason: "" };
    return { ok: false, reason: `HTTP ${response.status}` };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return { ok: false, reason: "请求超时" };
    }
    if (error instanceof TypeError && /redirect/i.test(error.message)) {
      return { ok: false, reason: "重定向次数过多或循环" };
    }
    return { ok: false, reason: error instanceof Error ? error.message : "网络请求失败" };
  } finally {
    clearTimeout(timer);
  }
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

function normalizeRemoteUrl(url) {
  const trimmed = String(url).trim();
  return trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
}

export async function safeFetch(url, options = {}) {
  const maxRedirects = Number.isInteger(options.maxRedirects) ? options.maxRedirects : 5;
  const { maxRedirects: _ignored, ...fetchOptions } = options;
  let current = normalizeRemoteUrl(url);

  for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
    const safety = validateRemoteUrlSafety(current);
    if (!safety.safe) throw new Error(safety.reason);

    const response = await fetch(current, { ...fetchOptions, redirect: "manual" });
    if (!REDIRECT_STATUSES.has(response.status)) return response;

    const location = response.headers.get("location");
    if (!location) return response;
    current = new URL(location, current).href;
  }

  throw new Error("重定向次数过多或循环");
}

async function checkReachability(url, timeout) {
  const head = await tryFetchUrl(url, "HEAD", timeout);
  if (head.ok) return head;
  return tryFetchUrl(url, "GET", timeout);
}

async function validateRemote(entry, timeout) {
  if (!entry.remoteUrl) {
    return { resourceKey: entry.key, reason: "远程资源缺少 URL", referringSurfaces: [...entry.referringSurfaces] };
  }

  const safety = validateRemoteUrlSafety(entry.remoteUrl);
  if (!safety.safe) {
    return { resourceKey: entry.key, reason: safety.reason, referringSurfaces: [...entry.referringSurfaces] };
  }

  const reach = await checkReachability(entry.remoteUrl, timeout);
  if (!reach.ok) {
    return { resourceKey: entry.key, reason: `远程资源不可达: ${reach.reason}`, referringSurfaces: [...entry.referringSurfaces] };
  }

  return null;
}

export async function validateResources(manifest, options) {
  const { allowedRoots, remoteTimeout = 5000 } = options;
  const failures = [];

  const localEntries = manifest.entries.filter((entry) => entry.resourceClass === "local" || entry.resourceClass === "runtime");
  const remoteEntries = manifest.entries.filter((entry) => entry.resourceClass === "remote");

  const [localResults, remoteResults] = await Promise.all([
    Promise.all(localEntries.map((entry) => validateLocal(entry, allowedRoots))),
    Promise.all(remoteEntries.map((entry) => validateRemote(entry, remoteTimeout))),
  ]);

  for (const failure of localResults) {
    if (failure) failures.push(failure);
  }
  for (const failure of remoteResults) {
    if (failure) failures.push(failure);
  }

  return { valid: failures.length === 0, failures, checkedCount: manifest.entries.length };
}
