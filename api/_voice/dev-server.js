// Local server for the trial with its voice endpoints, no Vercel account needed.
// Serves the repo as static files and runs api/<name>.js like Vercel does (req.query, req.body, res.status().json()).
// Reads .env.local and .env from the repo root into the environment. It never prints a value, only whether the key is set.
// Run: node api/_voice/dev-server.js   then open http://localhost:3010/app/trial/   (PORT=xxxx to change the port)

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..', '..');
const PORT = Number(process.env.PORT) || 3010;

function loadEnv(file) {
  let text;
  try { text = fs.readFileSync(path.join(ROOT, file), 'utf8'); } catch (error) { return false; }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    let value = m[2];
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, '');
    if (value !== '') process.env[m[1]] = value;
  }
  return true;
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.gif': 'image/gif', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.pdf': 'application/pdf', '.vtt': 'text/vtt',
};

function sendFile(res, file) {
  fs.stat(file, (error, stat) => {
    if (error) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); return; }
    if (stat.isDirectory()) { sendFile(res, path.join(file, 'index.html')); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
}

function vercelish(req, res, url) {
  req.query = Object.fromEntries(url.searchParams);
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); return res; };
  res.send = (body) => { res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); return res; };
}

async function readBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) { size += chunk.length; if (size > 1024 * 1024) break; chunks.push(chunk); }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return undefined;
  if (/application\/json/.test(req.headers['content-type'] || '')) { try { return JSON.parse(raw); } catch (error) { return raw; } }
  return raw;
}

function serve() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const api = url.pathname.match(/^\/api\/([a-z0-9-]+)\/?$/i);
    if (api) {
      const file = path.join(ROOT, 'api', `${api[1]}.js`);
      if (!fs.existsSync(file)) { res.writeHead(404, { 'Content-Type': 'application/json' }); res.end('{"error":"Not found"}'); return; }
      try {
        vercelish(req, res, url);
        const body = await readBody(req);
        if (body !== undefined) req.body = body;
        await require(file)(req, res);
      } catch (error) {
        console.warn(`[dev] ${api[1]} threw ${error.name}`);
        if (!res.headersSent) { res.writeHead(500, { 'Content-Type': 'application/json' }); res.end('{"error":"Server error"}'); }
      }
      return;
    }
    const target = path.normalize(path.join(ROOT, decodeURIComponent(url.pathname)));
    if ((target !== ROOT && !target.startsWith(ROOT + path.sep)) || /[\\/]\.(env|git|claude)/.test(target.slice(ROOT.length))) { res.writeHead(403); res.end(); return; }
    sendFile(res, target);
  });
  // This computer only: anyone else on the network could otherwise start calls on your key.
  server.listen(PORT, process.env.HOST || '127.0.0.1', () => {
    console.log(`MAYBE trial on http://localhost:${PORT}/app/trial/  ·  OPENAI_API_KEY ${process.env.OPENAI_API_KEY ? 'set' : 'NOT set (calls use the script)'}`);
  });
  return server;
}

if (require.main === module) {
  loadEnv('.env.local');
  loadEnv('.env');
  serve();
}

module.exports = { serve, loadEnv };
