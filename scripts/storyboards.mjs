// Serves the storyboards and keeps the answers sent from them.
// Run: npm run storyboards, then open http://localhost:5200/
// A storyboard's "Send my answers" button posts to /answers/<board>, written to docs/storyboards/answers/<board>.json.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../docs/storyboards');
const answers = path.join(root, 'answers');
const port = Number(process.env.PORT ?? 5200);
const name = (s) => /^[a-z0-9-]+$/.test(s) ? s : null;

http.createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  if (req.method === 'POST' && url.pathname.startsWith('/answers/')) {
    const board = name(url.pathname.slice('/answers/'.length));
    if (!board) { res.writeHead(400).end('bad board name'); return; }
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        fs.mkdirSync(answers, { recursive: true });
        fs.writeFileSync(path.join(answers, `${board}.json`), JSON.stringify({ ...data, sent: new Date().toISOString() }, null, 2));
        res.writeHead(200, { 'content-type': 'text/plain' }).end('saved');
      } catch { res.writeHead(400).end('bad json'); }
    });
    return;
  }
  if (url.pathname === '/') {
    const list = fs.readdirSync(root).filter((f) => f.endsWith('.html')).sort();
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<!DOCTYPE html><meta charset="utf-8"><title>Storyboards</title><body style="font:16px system-ui;background:#0d1117;color:#e6edf3;padding:24px"><h1>Storyboards</h1>${list.map((f) => `<p><a style="color:#7ff3ff" href="/${f}">${f}</a></p>`).join('')}</body>`);
    return;
  }
  // The game's people, for storyboards that show them.
  if (url.pathname === '/people/people.glb') { res.writeHead(200, { 'content-type': 'model/gltf-binary' }).end(fs.readFileSync(path.resolve(root, '../../public/people/people.glb'))); return; }
  const file = path.join(root, path.normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, ''));
  if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
  const type = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.png': 'image/png' }[path.extname(file)] ?? 'application/octet-stream';
  res.writeHead(200, { 'content-type': type }).end(fs.readFileSync(file));
}).listen(port, () => console.log(`storyboards on http://localhost:${port}/`));
