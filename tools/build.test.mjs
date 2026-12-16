import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {build} from './build.mjs';
import {faqEntries, page, root, siteConfig, src} from './page.mjs';

const out = mkdtempSync(path.join(tmpdir(), 'dopafit-site-'));
process.on('exit', () => rmSync(out, {recursive: true, force: true}));
const published = build(out);
const files = dir => readdirSync(dir, {recursive: true}).map(String).filter(f => statSync(path.join(dir, f)).isFile() && path.basename(f) !== '.DS_Store').sort();
const text = f => readFileSync(path.join(out, f), 'utf8');

// The same rule as service-dopafit/scripts/deploy-legal.sh, which refuses anything else.
test('every asset is named <name>.<hash of its bytes>.<ext>', () => {
  for (const f of files(path.join(out, 'assets'))) {
    const match = /^landing\/[a-z0-9-]+\.([0-9a-f]{10})\.(webp|jpg|png|mp4|glb|js|css|svg|woff2)$/.exec(f);
    assert.ok(match, f);
    assert.ok(createHash('sha256').update(readFileSync(path.join(out, 'assets', f))).digest('hex').startsWith(match[1]), f);
  }
});

test('every published reference exists, and no source path is left', () => {
  for (const f of files(out).filter(f => /\.(html|js|css|svg)$/.test(f))) {
    for (const [ref] of text(f).matchAll(/\/assets\/landing\/[\w.-]+/g)) assert.ok(existsSync(path.join(out, ref)), `${f} → ${ref}`);
    if (f.startsWith('assets') || f === 'index.html') assert.doesNotMatch(text(f), /["'`(]\/(?:sections|shared|phone|mobile|vendor)\/[\w./-]+\.\w+["'`)#]/, f);
  }
});

test('every file in src/ is published or assembled into the page', () => {
  const unused = files(src).map(f => `/${f}`).filter(f => !f.endsWith('.html') && !published.has(f));
  assert.deepEqual(unused, []);
  const shell = readFileSync(path.join(src, 'index.html'), 'utf8');
  assert.deepEqual(files(src).filter(f => f.endsWith('.html') && f !== 'index.html' && !shell.includes(`include: /${f} `)), []);
});

test('the legal and support pages are copied unchanged', () => {
  for (const f of files(path.join(root, 'public'))) assert.deepEqual(readFileSync(path.join(out, f)), readFileSync(path.join(root, 'public', f)), f);
  for (const f of ['404.html', 'style.css', 'terms/index.html', 'privacy/index.html', 'support/index.html']) assert.ok(existsSync(path.join(out, f)), f);
});

test('the same source gives the same files', () => {
  const again = mkdtempSync(path.join(tmpdir(), 'dopafit-site-'));
  try {
    build(again);
    assert.deepEqual(files(again), files(out));
    assert.equal(readFileSync(path.join(again, 'index.html'), 'utf8'), text('index.html'));
  } finally { rmSync(again, {recursive: true, force: true}); }
});

test('a missing asset or a computed path stops the build', () => {
  const broken = mkdtempSync(path.join(tmpdir(), 'dopafit-site-'));
  const add = markup => page().replace('</body>', () => `${markup}</body>`);
  try {
    assert.throws(() => build(broken, add('<img src="/shared/media/nope.png">')), /nope\.png, which is not in src/);
    assert.throws(() => build(broken, add('<script>x=`/shared/media/${i}.png`</script>')), /write the full path/);
    for (const markup of [`<script>x='/shared/media/'+n+'.png'</script>`, '<img src="/shared/media/share.png?v=2">', '<img srcset="/shared/media/share.png 1x, /shared/media/nope.png 2x">',
      '<img src=/shared/media/nope.png>', '<i style="background:url( /shared/media/nope.png )"></i>', '<i style="background:url(&quot;/shared/media/nope.png&quot;)"></i>',
      '<img src="/shared/media/nope.jpeg">', '<img src="shared/media/share.png">', '<img src="nope.png">', '<script type="module">import "./nope.js"</script>', '<script>x=`${base}/shared/media/share.png`</script>'])
      assert.throws(() => build(broken, add(markup)), Error, markup);
  } finally { rmSync(broken, {recursive: true, force: true}); }
});

test('metadata names the public site and matches the FAQ on the page', () => {
  const html = text('index.html'), {url} = siteConfig();
  assert.ok(html.includes(`<link rel="canonical" href="${url}">`));
  assert.match(html, /property="og:image" content="https:\/\/dopafit\.app\/assets\/landing\/share\.[0-9a-f]{10}\.png"/);
  const data = JSON.parse(/id="dopafit-structured-data">([\s\S]*?)<\/script>/.exec(html)[1]);
  assert.equal(data['@graph'][2].mainEntity.length, faqEntries().length);
  assert.equal(faqEntries().length, 6);
  assert.ok(text('robots.txt').includes(`${url}sitemap.xml`));
  assert.ok(page().includes('id="design-canvas"'));
});
