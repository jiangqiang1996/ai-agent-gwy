import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { inlineHtmlResources } from "../scripts/vendor/inline.bundle.mjs";

test("inlines local images, CSS urls and scripts", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-inline-"));
  try {
    writeFileSync(join(root, "pic.png"), Buffer.from("fake-png"));
    writeFileSync(join(root, "bg.png"), Buffer.from("fake-bg"));
    writeFileSync(join(root, "style.css"), "body { background: url(bg.png); }", "utf8");
    writeFileSync(join(root, "app.js"), 'window.__gwy = 1; const s = "</script>";', "utf8");
    writeFileSync(join(root, "index.html"), `<!doctype html>
<html><head><link rel="stylesheet" href="style.css"></head>
<body><img src="pic.png"><script src="app.js"></script></body></html>`, "utf8");

    const result = await inlineHtmlResources(join(root, "index.html"), {
      allowedRoots: [root],
    });

    assert.equal(existsSync(result.inlinedPath), true);
    const html = readFileSync(result.inlinedPath, "utf8");
    assert.match(html, /data:image\/png;base64/);
    assert.match(html, /<style>/);
    assert.match(html, /window\.__gwy = 1/);
    assert.equal(html.includes("<\\/script>"), true);
    assert.doesNotMatch(html, /href="style\.css"/);
    assert.doesNotMatch(html, /src="pic\.png"/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("fails without leaving a partial file when a resource is missing", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-inline-"));
  try {
    writeFileSync(join(root, "index.html"), '<img src="missing.png">', "utf8");
    await assert.rejects(
      () => inlineHtmlResources(join(root, "index.html"), { allowedRoots: [root] }),
      /资源验证失败/,
    );
    assert.equal(existsSync(join(root, "index-inlined.html")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("inlines @import url, style blocks and query strings", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-inline-"));
  try {
    writeFileSync(join(root, "pic.png"), Buffer.from("fake-png"));
    writeFileSync(join(root, "deeper.css"), "p { color: red; }", "utf8");
    writeFileSync(join(root, "nested.css"), '@import url("deeper.css") screen;\nbody { background: url("pic.png?v=1"); }', "utf8");
    writeFileSync(join(root, "index.html"), `<!doctype html>
<html><head><link rel="stylesheet" href="nested.css?v=1"><style>p { background: url(pic.png#x); }</style></head>
<body>ok</body></html>`, "utf8");

    const result = await inlineHtmlResources(join(root, "index.html"), { allowedRoots: [root] });
    const html = readFileSync(result.inlinedPath, "utf8");
    assert.doesNotMatch(html, /nested\.css|deeper\.css|pic\.png/);
    assert.match(html, /data:text\/css;base64/);
    assert.match(html, /\) screen;/);
    assert.match(html, /data:image\/png;base64/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("leaves non-file URLs untouched", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-inline-"));
  const scheme = "https:";
  const blobUrl = `blob:${scheme}//example.com/1`;
  try {
    writeFileSync(join(root, "index.html"), `<!doctype html><html><body><img src="${blobUrl}"></body></html>`, "utf8");
    const result = await inlineHtmlResources(join(root, "index.html"), { allowedRoots: [root] });
    const html = readFileSync(result.inlinedPath, "utf8");
    assert.equal(html.includes(blobUrl), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("blocks nested remote resources that point at private addresses", async () => {
  const root = mkdtempSync(join(tmpdir(), "gwy-inline-"));
  const calls = [];
  const originalFetch = globalThis.fetch;
  const scheme = "http:";
  const remoteStyle = `${scheme}//example.com/style.css`;
  const privateStyle = `${scheme}//127.0.0.1/secret.css`;
  try {
    writeFileSync(join(root, "index.html"), `<!doctype html><html><head><link rel="stylesheet" href="${remoteStyle}"></head><body>ok</body></html>`, "utf8");
    globalThis.fetch = async (url, options = {}) => {
      calls.push(String(url));
      return {
        ok: true,
        status: 200,
        headers: { get: () => "text/css" },
        text: async () => (String(url) === remoteStyle
          ? `@import url("${privateStyle}");`
          : "body{color:red}"),
        arrayBuffer: async () => new ArrayBuffer(0),
      };
    };

    await assert.rejects(
      () => inlineHtmlResources(join(root, "index.html"), { allowedRoots: [root] }),
      /被阻止的目标地址/,
    );
    assert.equal(calls.some((url) => url.includes("127.0.0.1")), false);
    assert.equal(existsSync(join(root, "index-inlined.html")), false);
  } finally {
    globalThis.fetch = originalFetch;
    rmSync(root, { recursive: true, force: true });
  }
});
