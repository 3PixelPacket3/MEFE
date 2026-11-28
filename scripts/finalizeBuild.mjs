import fs from 'node:fs';
import path from 'node:path';

/**
 * Post-build production sanitizer:
 * Strips any `.map` source map files from `dist/` after optional Sentry CLI upload
 * so source maps are never exposed publicly on Firebase Hosting CDN.
 */
const distDir = path.resolve(process.cwd(), 'dist');

function stripMapsRecursively(dir) {
  if (!fs.existsSync(dir)) return 0;
  let removed = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removed += stripMapsRecursively(full);
    } else if (entry.isFile() && entry.name.endsWith('.map')) {
      fs.unlinkSync(full);
      removed++;
    }
  }
  return removed;
}

const count = stripMapsRecursively(distDir);
if (count > 0) {
  console.log(`[MEFE Build] Stripped ${count} source map file(s) from public dist/ bundle.`);
}
