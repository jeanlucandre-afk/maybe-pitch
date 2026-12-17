// Small helpers shared by the trial's voice endpoints (api/katrin-whisper.js). No dependencies.

function originAllowed(origin) {
  const allowed = new Set(['https://maybe-pitch.vercel.app']);
  for (const name of ['VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL']) {
    if (process.env[name]) allowed.add(`https://${process.env[name]}`);
  }
  if (allowed.has(origin)) return true;
  return process.env.VERCEL_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin || '');
}

// Best-effort per-instance throttle, not a distributed security boundary.
function throttle(limitPerMinute) {
  const requests = new Map();
  return function tooMany(req) {
    const now = Date.now();
    for (const [ip, record] of requests) if (record.until <= now) requests.delete(ip);
    const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || 'unknown').split(',')[0].trim();
    const record = requests.get(ip) || { count: 0, until: now + 60000 };
    record.count += 1;
    requests.set(ip, record);
    return record.count > limitPerMinute;
  };
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

// Vercel parses JSON bodies into req.body; a plain Node server leaves the stream. Both work here.
async function readJson(req, maxBytes = 64 * 1024) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  let raw = '';
  if (typeof req.body === 'string') raw = req.body;
  else if (Buffer.isBuffer(req.body)) raw = req.body.toString('utf8');
  else if (typeof req.on === 'function') {
    raw = await new Promise((resolve, reject) => {
      let data = '';
      req.on('data', (chunk) => {
        data += chunk;
        if (data.length > maxBytes) { reject(Object.assign(new Error('Body too large'), { code: 'too_large' })); req.destroy && req.destroy(); }
      });
      req.on('end', () => resolve(data));
      req.on('error', reject);
    });
  }
  if (raw.length > maxBytes) throw Object.assign(new Error('Body too large'), { code: 'too_large' });
  return raw ? JSON.parse(raw) : {};
}

module.exports = { originAllowed, throttle, sendJson, readJson };
