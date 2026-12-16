// Local server. `node tools/serve.mjs src [port]` serves the source (reload to see an edit);
// `node tools/serve.mjs dist [port]` serves the build the way dopafit.app does.
import http from 'node:http';
import {createReadStream, statSync} from 'node:fs';
import path from 'node:path';
import {page, root} from './page.mjs';

const mode = process.argv[2] === 'dist' ? 'dist' : 'src';
const port = Number(process.argv[3]) || 8097;
const folders = (mode === 'dist' ? ['dist'] : ['public', 'src']).map(f => path.join(root, f));
const types = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.glb': 'model/gltf-binary', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml'};

function find(pathname, from = folders) {
  for (const folder of from) {
    const file = path.join(folder, pathname.endsWith('/') ? pathname + 'index.html' : pathname);
    if (!file.startsWith(folder + path.sep)) continue;
    const stat = statSync(file, {throwIfNoEntry: false});
    if (stat?.isFile()) return {file, size: stat.size};
  }
}

function send(req, res, status, {file, size}) {
  const headers = {'Content-Type': types[path.extname(file)] ?? 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache'};
  let start = 0, end = size - 1;
  const range = status === 200 && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && (range[1] || range[2])) { // Safari plays video only from a server that answers ranges.
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); }
    else start = Math.max(0, size - Number(range[2]));
    if (start > end) return res.writeHead(416, {'Content-Range': `bytes */${size}`}).end();
    status = 206;
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`;
  }
  res.writeHead(status, {...headers, 'Content-Length': end - start + 1});
  if (req.method === 'HEAD' || !size) res.end();
  else createReadStream(file, {start, end}).pipe(res);
}

function respond(req, res) {
  let pathname, encoded;
  try { encoded = new URL(req.url, 'http://localhost').pathname; pathname = decodeURIComponent(encoded); } catch { return res.writeHead(400).end(); }
  if (mode === 'src' && pathname === '/') {
    try { return res.writeHead(200, {'Content-Type': types['.html'], 'Cache-Control': 'no-cache'}).end(page()); }
    catch (error) { console.error(error); return res.writeHead(500, {'Content-Type': 'text/plain'}).end(error.message); }
  }
  // Same as the CloudFront function: /privacy → /privacy/
  if (!pathname.endsWith('/') && !path.extname(pathname)) return res.writeHead(301, {Location: encoded + '/'}).end();
  const found = find(pathname);
  if (found) return send(req, res, 200, found);
  send(req, res, 404, find('/404.html'));
}

http.createServer((req, res) => {
  try { respond(req, res); } catch { if (!res.headersSent) res.writeHead(400); res.end(); }
}).listen(port, '127.0.0.1', () => console.log(`Dopafit site (${mode}): http://127.0.0.1:${port}/`));
