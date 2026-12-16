// Builds dist/, the folder service-dopafit/scripts/deploy-legal.sh publishes (LEGAL_DIR=<this repo>/dist).
//   /index.html, /robots.txt, /sitemap.xml   generated
//   /terms/ /privacy/ /support/ ...          copied from public/ unchanged
//   /assets/landing/<name>.<hash>.<ext>      every file of src/ the page reaches, and nothing else
// The hash covers the final bytes, so a changed file always gets a new URL and the one-year cache is safe.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {cpSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {page, root, siteConfig, src} from './page.mjs';

const EXTENSIONS = 'webp|jpg|png|mp4|glb|js|css|svg|woff2';
// In src/ an asset is written as its full path from src/: "/sections/intro/media/phone-poster.webp".
const REFERENCE = new RegExp(`(["'\`(])(https?://[\\w.-]+)?(/[\\w./-]+\\.(?:${EXTENSIONS}))(?=["'\`)#])`, 'g');
// Third-party ES modules keep their own relative imports.
const RELATIVE_IMPORT = /(\bfrom\s*)(["'])(\.\.?\/[\w./-]+\.js)\2/g;
const COMPUTED = new RegExp(`["'\`]/[^"'\`\\s]*\\$\\{[^"'\`]*\\.(?:${EXTENSIONS})`);

// Whatever REFERENCE could not read would be a dead link in production. Stop instead of publishing it.
const LEFT = /(?<![\w.-])\/?(?:sections|shared|phone|mobile|vendor)\/[^\s"'`)]*|\b(?:from|import)\s*\(?\s*["'`]\.[^"'`]*/;
const LINK = /[\s"'](?:src|href|poster|srcset|data-src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
export function assertNothingLeft(text, file) {
  const code = file.endsWith('.js') ? text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}])\/\/.*$/gm, '$1')
    : text.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '');
  const left = LEFT.exec(code);
  if (left) throw new Error(`${file}: the build cannot read this path, write it in full and in quotes: ${left[0]}`);
  if (file.endsWith('.css')) for (const [, url] of code.matchAll(/url\(\s*(?:&quot;|["'])?([^"')&]*)/g)) checkLink(url, file);
  if (!file.endsWith('.html')) return;
  for (const [, url] of code.matchAll(/url\(\s*(?:&quot;|["'])?([^"')&]*)/g)) checkLink(url, file);
  for (const [, a, b, c] of code.matchAll(LINK)) checkLink(a ?? b ?? c, file);
}
function checkLink(url, file) {
  if (/^(?:#|https?:|mailto:|data:|\/assets\/landing\/[\w-]+\.[0-9a-f]{10}\.\w+$|\/favicon\.ico$|\/(?:terms|privacy|support)\/$|\/$)/.test(url)) return;
  throw new Error(`${file}: not a published file or page: ${url}`);
}

export function build(out = path.join(root, 'dist'), html = page()) {
  const config = siteConfig();
  const origin = new URL(config.url).origin;
  const published = new Map(); // source path → URL
  const open = [];

  function publish(file, from) {
    if (published.has(file)) return published.get(file);
    if (open.includes(file)) throw new Error(`circular reference: ${[...open, file].join(' → ')}`);
    const source = path.join(src, file);
    if (!existsSync(source)) throw new Error(`${from} uses ${file}, which is not in src/`);
    open.push(file);
    let bytes = readFileSync(source);
    if (/\.(js|css|svg)$/.test(file)) bytes = Buffer.from(rewrite(bytes.toString('utf8'), file));
    open.pop();
    const {name, ext} = path.parse(file);
    const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 10);
    const url = `/assets/landing/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${hash}${ext}`;
    writeFileSync(path.join(out, url), bytes);
    published.set(file, url);
    return url;
  }

  function rewrite(text, file) {
    const computed = COMPUTED.exec(text);
    if (computed) throw new Error(`${file}: write the full path instead of building it: ${computed[0]}`);
    const result = text
      .replace(RELATIVE_IMPORT, (_, from, quote, target) => from + quote + publish(path.posix.join(path.posix.dirname(file), target), file) + quote)
      .replace(REFERENCE, (match, open, host, target) => {
        if (host && host !== origin) return match;
        if (target.startsWith('/assets/landing/')) return match; // already published
        return open + (host ?? '') + publish(target, file);
      });
    assertNothingLeft(result, file);
    return result;
  }

  rmSync(out, {recursive: true, force: true});
  mkdirSync(path.join(out, 'assets/landing'), {recursive: true});
  cpSync(path.join(root, 'public'), out, {recursive: true, filter: f => path.basename(f) !== '.DS_Store'});
  writeFileSync(path.join(out, 'index.html'), rewrite(html, '/index.html'));
  writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', config.url)}\n`);
  const pages = ['/', '/support/', '/terms/', '/privacy/'].map(p => `<url><loc>${new URL(p, config.url)}</loc></url>`);
  writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.join('')}</urlset>\n`);
  return published;
}

if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) {
  const published = build();
  // deploy-legal.sh refuses a build that is not from the commit it is publishing.
  const git = (...args) => execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'}).trim();
  const commit = git('rev-parse', 'HEAD') + (git('status', '--porcelain') ? '-uncommitted' : '');
  writeFileSync(path.join(root, 'dist/.build-commit'), `${commit}\n`);
  console.log(`dist/ is ready: ${published.size} assets.`);
}
