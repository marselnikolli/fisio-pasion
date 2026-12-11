/*
 * Local dev server for the Fisiopasion site. No dependencies, Node 18+.
 *   npm start            then open http://localhost:4173
 *
 * - Serves the static site (index.html, css/, js/, assets/).
 * - POST /api/booking validates a booking request and appends it to data/bookings.jsonl.
 * - Optional: set NOTIFY_WEBHOOK_URL to also POST a short text summary to Slack, Make, Zapier, ntfy, etc.
 *
 * Services, opening hours, team and answer lists are read from js/data.js and js/i18n.js,
 * so the form and the server always agree.
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = __dirname;
const PORT = +process.env.PORT || 4173;
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.join(ROOT, 'data');
const BOOKINGS = path.join(DATA_DIR, 'bookings.jsonl');
const NOTIFY = process.env.NOTIFY_WEBHOOK_URL || '';

/* ---------- shared data ---------- */
function loadBrowserFile(rel) {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  return sandbox.window;
}
const DATA = loadBrowserFile('js/data.js').FISIO_DATA;
const LISTS = loadBrowserFile('js/i18n.js').FISIO_LISTS;
const ids = (list) => list.map((x) => x.id).filter(Boolean);
const OK = {
  service: Object.fromEntries(DATA.services.map((s) => [s.id, s])),
  team: DATA.team,
  flags: ids(LISTS.flags), areas: ids(LISTS.areas), since: ids(LISTS.since), yesno: ids(LISTS.yesno),
  conds: ids(LISTS.conds), via: ids(LISTS.via)
};

/* ---------- helpers ---------- */
function tiranaToday() {
  const p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Tirane', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });
  return `${p.year}-${p.month}-${p.day}`;
}
function parseDate(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null;
}
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const arr = (v, allowed) => (Array.isArray(v) ? [...new Set(v.filter((x) => allowed.includes(x)))] : []);
function makeRef() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let r = 'FP-';
  for (let i = 0; i < 6; i++) r += a[crypto.randomInt(a.length)];
  return r;
}

/* ---------- validation ---------- */
function validate(b) {
  const errors = {};
  const out = {};
  const intake = (b && b.intake) || {};
  const contact = (b && b.contact) || {};

  out.lang = b && b.lang === 'en' ? 'en' : 'sq';

  const svc = OK.service[b && b.service];
  if (!svc) errors.service = 'invalid'; else out.service = svc.id;

  out.therapist = str(b && b.therapist, 80);
  if (out.therapist && !OK.team.includes(out.therapist)) errors.therapist = 'invalid';

  const date = parseDate(str(b && b.date, 10));
  const hours = date && DATA.hours[date.getUTCDay()];
  if (!date || !hours || b.date < tiranaToday() || b.date > new Date(Date.parse(tiranaToday()) + 120 * 864e5).toISOString().slice(0, 10)) {
    errors.date = 'invalid';
  } else out.date = b.date;

  const tm = /^(\d{2}):(\d{2})$/.exec(str(b && b.time, 5));
  if (!tm || !hours || !svc) errors.time = 'invalid';
  else {
    const m = +tm[1] * 60 + +tm[2];
    if (m < hours[0] || m + svc.min > hours[1] || (m - hours[0]) % DATA.slotStep !== 0) errors.time = 'invalid';
    else out.time = tm[0];
  }

  out.intake = {
    flags: arr(intake.flags, OK.flags),
    areas: arr(intake.areas, OK.areas),
    since: OK.since.includes(intake.since) ? intake.since : '',
    severity: Number.isInteger(intake.severity) && intake.severity >= 0 && intake.severity <= 10 ? intake.severity : null,
    describe: str(intake.describe, 600),
    imaging: OK.yesno.includes(intake.imaging) ? intake.imaging : '',
    previousPhysio: OK.yesno.includes(intake.previousPhysio) ? intake.previousPhysio : '',
    conditions: arr(intake.conditions, OK.conds),
    goal: str(intake.goal, 300)
  };
  if (!out.intake.areas.length) errors.area = 'invalid';
  if (!out.intake.since) errors.since = 'invalid';
  if (out.intake.severity === null) errors.severity = 'invalid';

  const phone = str(contact.phone, 24);
  out.contact = {
    fullName: str(contact.fullName, 80),
    phone,
    email: str(contact.email, 120),
    via: OK.via.includes(contact.via) ? contact.via : 'whatsapp',
    returning: contact.returning === true
  };
  if (out.contact.fullName.length < 2) errors.fullName = 'invalid';
  if (!/^\+?[\d\s().-]{6,24}$/.test(phone) || phone.replace(/\D/g, '').length < 7 || phone.replace(/\D/g, '').length > 15) errors.phone = 'invalid';
  if (out.contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.contact.email)) errors.email = 'invalid';
  if (b && b.consent !== true) errors.consent = 'invalid';

  out.flagged = out.intake.flags.length > 0;
  return { errors, value: out };
}

/* ---------- rate limit: 5 requests per IP per 10 minutes ---------- */
const hits = new Map();
function limited(ip) {
  const now = Date.now(), win = 10 * 60 * 1000;
  const list = (hits.get(ip) || []).filter((t) => now - t < win);
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < win)) hits.delete(k);
  return list.length > 5;
}

/* ---------- storage and notification ---------- */
function save(rec) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.appendFileSync(BOOKINGS, JSON.stringify(rec) + '\n', { mode: 0o600 });
}
function summary(rec) {
  const s = OK.service[rec.service];
  return `New booking ${rec.ref}: ${s.name.sq}, ${rec.date} ${rec.time}, ${rec.contact.fullName} ${rec.contact.phone}` +
    (rec.therapist ? `, with ${rec.therapist}` : '') + (rec.flagged ? ' [URGENT SIGNS TICKED]' : '');
}
function notify(rec) {
  if (!NOTIFY || typeof fetch !== 'function') return;
  fetch(NOTIFY, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: summary(rec) }) })
    .catch((e) => console.error('notify failed:', e.message));
}

/* ---------- http ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.ico': 'image/x-icon' };
const PUBLIC_DIRS = ['css', 'js', 'assets'];

function send(res, code, body, type, extra) {
  res.writeHead(code, Object.assign({ 'Content-Type': type || 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'Cache-Control': 'no-cache' }, extra));
  res.end(body);
}
const json = (res, code, obj) => send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8');

function serveStatic(req, res) {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return send(res, 400, 'Bad request'); }
  if (rel === '/') rel = '/index.html';
  const parts = rel.split('/').filter(Boolean);
  const allowed = rel === '/index.html' || PUBLIC_DIRS.includes(parts[0]);
  const file = path.join(ROOT, path.normalize(rel));
  if (!allowed || parts.some((p) => p.startsWith('.')) || !file.startsWith(ROOT + path.sep)) return send(res, 404, 'Not found');
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Not found');
    send(res, 200, buf, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
}

function handleBooking(req, res) {
  const ip = req.socket.remoteAddress || 'unknown';
  if (limited(ip)) return json(res, 429, { ok: false, error: 'rate_limited' });
  if (!/application\/json/i.test(req.headers['content-type'] || '')) return json(res, 415, { ok: false, error: 'json_required' });
  let size = 0; const chunks = [];
  req.on('data', (c) => { size += c.length; if (size > 64 * 1024) { json(res, 413, { ok: false, error: 'too_large' }); req.destroy(); } else chunks.push(c); });
  req.on('end', () => {
    if (res.writableEnded) return;
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return json(res, 400, { ok: false, error: 'bad_json' }); }
    if (body && typeof body.website === 'string' && body.website) return json(res, 200, { ok: true, ref: 'FP-000000' }); // honeypot
    const { errors, value } = validate(body);
    if (Object.keys(errors).length) return json(res, 400, { ok: false, errors });
    const rec = Object.assign({ ref: makeRef(), receivedAt: new Date().toISOString() }, value);
    try { save(rec); } catch (e) { console.error('save failed:', e.message); return json(res, 500, { ok: false, error: 'save_failed' }); }
    console.log(summary(rec));
    notify(rec);
    json(res, 200, { ok: true, ref: rec.ref });
  });
}

const server = http.createServer((req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  if (p === '/api/booking') return req.method === 'POST' ? handleBooking(req, res) : json(res, 405, { ok: false, error: 'method_not_allowed' });
  if (p === '/api/health') return json(res, 200, { ok: true });
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
  serveStatic(req, res);
});

if (require.main === module) {
  server.listen(PORT, HOST, () => console.log(`Fisiopasion running at http://${HOST === '127.0.0.1' ? 'localhost' : HOST}:${PORT}`));
}
module.exports = { server, validate };
