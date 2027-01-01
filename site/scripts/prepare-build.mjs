#!/usr/bin/env node
/**
 * Post-build step: copies data/family.json and every published media file
 * into dist/, preserving repo-relative paths. The result stays a plain
 * static folder that any host can serve — GitHub Pages project paths or
 * Cloudflare Pages at a domain root (issue #1: host-neutral build).
 */
import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toSlimTree } from '../src/lib/slimTree.js';

const siteDir = fileURLToPath(new URL('..', import.meta.url));
const repoRoot = path.resolve(siteDir, '..');
const distDir = path.join(siteDir, 'dist');

async function isLfsPointer(filePath) {
  const content = await readFile(filePath, 'utf8').catch(() => null);
  return content !== null && content.startsWith('version https://git-lfs');
}

const family = JSON.parse(await readFile(path.join(repoRoot, 'data', 'family.json'), 'utf8'));

await mkdir(path.join(distDir, 'data'), { recursive: true });
await cp(path.join(repoRoot, 'data', 'family.json'), path.join(distDir, 'data', 'family.json'));

// The slim tree payload the chart renders from on first paint (~30 KB raw,
// ~5 KB gzipped) — chart-first loading (issue #15).
await writeFile(path.join(distDir, 'data', 'tree.json'), JSON.stringify(toSlimTree(family)));

let copied = 0;
let skippedMissing = 0;
let skippedPointer = 0;
let bytes = 0;

for (const media of family.media) {
  if (!media.available || !media.path) {
    continue;
  }
  const source = path.join(repoRoot, media.path);
  const info = await stat(source).catch(() => null);
  if (!info) {
    skippedMissing += 1;
    console.warn(`  missing on disk: ${media.path}`);
    continue;
  }
  if (info.size < 512 && (await isLfsPointer(source))) {
    skippedPointer += 1;
    console.warn(`  Git LFS pointer, run \`git lfs pull\`: ${media.path}`);
    continue;
  }
  const target = path.join(distDir, media.path);
  await mkdir(path.dirname(target), { recursive: true });
  await cp(source, target);
  copied += 1;
  bytes += info.size;
}

console.log(
  `prepare-build: copied data/family.json and ${copied} media files (${(bytes / 1e6).toFixed(1)} MB) into dist/`,
);
if (skippedMissing > 0 || skippedPointer > 0) {
  console.warn(
    `prepare-build: skipped ${skippedMissing} missing and ${skippedPointer} LFS-pointer media files; ` +
      'CI checks out with LFS, so deploys are unaffected.',
  );
}
