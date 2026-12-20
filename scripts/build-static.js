const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PUBLIC_DIR = path.join(ROOT, 'public');

const ROOT_FILES = [
  'index.html',
  '404.html',
  'styles.css',
  'intro.css',
  'redesign.css',
  'app.js',
  'intro.js',
  'subha.jpeg',
  'subham.jpeg',
];

const ROOT_DIRS = [
  'certificates',
  'gallery',
];

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry.startsWith('.')) continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function main() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  // 1. Copy root portfolio files
  for (const file of ROOT_FILES) {
    const src = path.join(ROOT, file);
    if (fs.existsSync(src)) {
      copyRecursive(src, path.join(DIST, file));
    } else {
      console.warn(`[build-static] Warning: missing root file ${file}`);
    }
  }

  // 2. Copy root media directories (certificates, gallery)
  for (const dir of ROOT_DIRS) {
    const src = path.join(ROOT, dir);
    if (fs.existsSync(src)) {
      copyRecursive(src, path.join(DIST, dir));
    } else {
      console.warn(`[build-static] Warning: missing root dir ${dir}`);
    }
  }

  // 3. Merge everything inside public/ directly into dist/ root
  if (fs.existsSync(PUBLIC_DIR)) {
    for (const entry of fs.readdirSync(PUBLIC_DIR)) {
      if (entry.startsWith('.')) continue;
      copyRecursive(path.join(PUBLIC_DIR, entry), path.join(DIST, entry));
    }
  }

  // 4. Write Netlify security & cache headers for dist/
  const headersContent = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN

/*.html
  Cache-Control: no-cache

/assets/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/certificates/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/gallery/*
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/*.webp
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/*.jpeg
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400

/*.png
  Cache-Control: public, max-age=604800, stale-while-revalidate=86400
`;
  fs.writeFileSync(path.join(DIST, '_headers'), headersContent, 'utf8');

  // 5. Verify every local asset referenced in index.html & app.js exists in dist/
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(DIST, 'app.js'), 'utf8');
  const refs = new Set();

  for (const m of html.matchAll(/(?:src|srcset|href)="([^"]+)"/gi)) {
    const val = m[1].trim();
    if (!val || val.startsWith('http') || val.startsWith('#') || val.startsWith('mailto:') || val.startsWith('tel:') || val.startsWith('data:')) {
      continue;
    }
    refs.add(val.split('?')[0].replace(/^\/+/, ''));
  }

  for (const m of appJs.matchAll(/(?:src|img|image|photo)\s*:\s*["']([^"']+)["']/g)) {
    const val = m[1].trim();
    if (!val || val.startsWith('http') || val.startsWith('data:')) continue;
    refs.add(val.split('?')[0].replace(/^\/+/, ''));
  }

  const missing = [...refs].filter((rel) => !fs.existsSync(path.join(DIST, rel)));
  if (missing.length > 0) {
    console.error('[build-static] Missing assets in dist/:', missing);
    process.exit(1);
  }

  console.log(`[build-static] Built dist/ successfully — verified ${refs.size} local assets present (0 missing).`);
}

main();
