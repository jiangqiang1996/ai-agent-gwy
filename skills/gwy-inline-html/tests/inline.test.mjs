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
    writeFileSync(join(root, "app.js"), "window.__gwy = 1;", "utf8");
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
