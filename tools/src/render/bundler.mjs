import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export async function publishBundle(plan) {
  await mkdir(plan.assetDir, { recursive: true });

  try {
    for (const asset of plan.runtimeAssets) {
      const dest = join(plan.assetDir, "runtime", asset.destRelPath);
      await mkdir(dirname(dest), { recursive: true });
      await copyFile(asset.srcAbsPath, dest);
    }

    for (const image of plan.localImages) {
      const dest = join(plan.assetDir, "content", image.destRelPath);
      await mkdir(dirname(dest), { recursive: true });
      await copyFile(image.srcAbsPath, dest);
    }

    await writeFile(plan.htmlPath, plan.htmlContent, "utf8");
  } catch (error) {
    await cleanupBundle(plan.htmlPath, plan.assetDir);
    throw error;
  }
}

export async function cleanupBundle(htmlPath, assetDir) {
  await Promise.allSettled([
    rm(assetDir, { recursive: true, force: true }),
    rm(htmlPath, { force: true }),
  ]);
}
