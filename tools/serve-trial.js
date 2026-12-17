// Local server for the trial app with its API, like Vercel: static files from the repo root and /api/<name>
// from api/<name>.js. Reads .env.local and .env (never prints them). No dependencies.
//   node tools/serve-trial.js [port]      then open http://localhost:8792/app/trial/

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.argv[2] || process.env.PORT || 8792);

function loadEnv() {
  for (const file of ['.env.local', '.env']) {
    const full = path.join(ROOT, file);
    if (!fs.existsSync(full)) continue;
    for (const line of fs.readFileSync(full, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && m[2].trim() && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2');
    }
  }
}
loadEnv();
process.env.VERCEL_ENV = process.env.VERCEL_ENV || 'development';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.ico': 'image/x-icon' };

function vercelish(res) {
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (body) => { if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(body)); return res; };
  res.send = (body) => { res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); return res; };
  return res;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname.startsWith('/api/')) {
    if (!process.env.OPENAI_API_KEY) loadEnv(); // a key added while the server runs is picked up without a restart
    const name = url.pathname.slice(5).replace(/\.js$/, '');
    if (!/^[a-z0-9-]+$/.test(name)) { res.statusCode = 404; return res.end('Not found'); }
    const file = path.join(ROOT, 'api', `${name}.js`);
    if (!fs.existsSync(file)) { res.statusCode = 404; return res.end('Not found'); }
    try {
      req.query = Object.fromEntries(url.searchParams);
      // dev server: always load the current code of api/ (no restart after an edit)
      for (const k of Object.keys(require.cache)) if (k.startsWith(path.join(ROOT, 'api'))) delete require.cache[k];
      const handler = require(file);
      await handler(req, vercelish(res));
    } catch (error) {
      console.error(`[api/${name}]`, error);
      if (!res.headersSent) { res.statusCode = 500; res.end('Server error'); }
    }
    return;
  }
  let file = path.join(ROOT, decodeURIComponent(url.pathname));
  if (!file.startsWith(ROOT)) { res.statusCode = 403; return res.end('Forbidden'); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) && fs.existsSync(`${file}.html`)) file = `${file}.html`;
  if (!fs.existsSync(file) || /[\\/]\.env/.test(file)) { res.statusCode = 404; return res.end('Not found'); }
  res.setHeader('Content-Type', TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'no-store');
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, () => console.log(`Trial on http://localhost:${PORT}/app/trial/ · OpenAI key ${process.env.OPENAI_API_KEY ? 'loaded' : 'missing (rule-based fallback)'}`));
