// Builds dist-single/index.html: the homepage as ONE self-contained HTML file
// (stylesheets, scripts and latin font files inlined). Run after `npm run build`.
import fs from 'node:fs'; import path from 'node:path';
// Usage: node scripts/single-file.mjs [page]   e.g. `clients` → dist-single/clients.html with links to sibling .html files
const page = process.argv[2] || 'index';
const dist = 'dist'; let html = fs.readFileSync(path.join(dist, page + '.html'), 'utf8');
const read = (p) => fs.readFileSync(path.join(dist, p.replace(/^\//, '')));
// 1. inline stylesheets
html = html.replace(/<link rel="stylesheet" href="(\/_astro\/[^"]+\.css)"[^>]*>/g, (_, href) => {
  let css = read(href).toString('utf8');
  // inline latin woff2 fonts as data URIs; drop other subsets' @font-face blocks
  css = css.replace(/@font-face\{[^}]*\}/g, (block) => {
    const m = block.match(/url\((\/_astro\/[^)]+?\.woff2)\)/);
    if (!m) return '';
    const file = m[1];
    const isLatin = /-latin-(?!ext)/.test(file) || /latin-wght/.test(file) && !/latin-ext/.test(file);
    if (!isLatin) return '';
    const b64 = read(file).toString('base64');
    // keep only the woff2 src
    return block.replace(/src:[^;]+;/, `src:url(data:font/woff2;base64,${b64}) format("woff2");`);
  });
  return `<style>${css}</style>`;
});
// 2. inline module scripts
html = html.replace(/<script type="module" src="(\/_astro\/[^"]+\.js)"><\/script>/g, (_, src) => `<script type="module">${read(src).toString('utf8')}</script>`);
// 3. inline favicon + touch icon + OG stays absolute
html = html.replace('href="/favicon.svg"', `href="data:image/svg+xml;base64,${read('/favicon.svg').toString('base64')}"`);
html = html.replace('href="/apple-touch-icon.png"', `href="data:image/png;base64,${read('/apple-touch-icon.png').toString('base64')}"`);
// 3b. inline images
html = html.replace(/src="(\/[^"]+\.(webp|jpg|png))"/g, (_, s, ext) => `src="data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,${read(s).toString('base64')}"`);
// 4. make inner links absolute to the live domain so the single file still navigates
if (page === 'index') html = html.replace(/href="\/(?!\/)([^"#]*)"/g, (m, p) => p.startsWith('_astro') ? m : `href="https://www.visionqode.com/${p}"`);
else html = html.replace(/<link rel="(canonical|sitemap)"[^>]*>/g, '').replace(/href="\/(?!\/)([^"#]*)(#[^"]*)?"/g, (m, p, h = '') => p === '' ? `href="index.html${h}"` : /\.[a-z0-9]+$/i.test(p) ? `href="${p}${h}"` : `href="${p}.html${h}"`);
fs.mkdirSync('dist-single', { recursive: true });
const outFile = `dist-single/${page}.html`;
fs.writeFileSync(outFile, html);
console.log(outFile, (fs.statSync(outFile).size / 1024).toFixed(0) + ' KB');
