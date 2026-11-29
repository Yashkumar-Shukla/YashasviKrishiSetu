const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 13)) {
  console.error(`\nERROR: Node ${process.versions.node} is too old. YashasvikrishiSetu needs Node 22.13 or newer (built-in SQLite).\nInstall the LTS from https://nodejs.org , then run: node -v\n`);
  process.exit(1);
}
const express = require('express');
const path = require('path');
const config = require('./config');
const db = require('./db');
const api = require('./routes/api');
const mandi = require('./services/mandi');
const { seedDemo } = require('./services/seed');

if (config.nodeEnv === 'production' && (config.tokenSecret === 'dev-only-change-me' || config.tokenSecret.length < 32)) {
  console.error('Refusing to start: set a strong TOKEN_SECRET (32+ chars) in production.'); process.exit(1);
}
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));

// Security headers
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(self)',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https://*.googleapis.com https://*.gstatic.com https://*.google.com https://*.tile.openstreetmap.org; " +
      "script-src 'self' https://maps.googleapis.com https://unpkg.com; style-src 'self' 'unsafe-inline' https://unpkg.com; connect-src 'self' https://maps.googleapis.com; frame-src https://www.google.com",
  });
  if (config.nodeEnv === 'production') res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});

// Tiny in-memory rate limiter (per IP): stricter on OTP
const hits = new Map();
const limiter = (max, windowMs) => (req, res, next) => {
  const k = req.ip + req.baseUrl + req.path, now = Date.now(), h = (hits.get(k) || []).filter((t) => now - t < windowMs);
  if (h.length >= max) return res.status(429).json({ error: 'Too many requests, try later' });
  h.push(now); hits.set(k, h); next();
};
setInterval(() => hits.clear(), 3600e3).unref();
app.use('/api', limiter(300, 60e3));
app.use('/api/auth', limiter(10, 10 * 60e3));

app.use('/api', api);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Frontend is served by the same server (one deployment, one domain)
const web = path.join(__dirname, '..', '..', 'frontend');
app.use(express.static(web, { extensions: ['html'], maxAge: config.nodeEnv === 'production' ? '1h' : 0 }));
app.get('*', (req, res) => res.sendFile(path.join(web, 'index.html')));

app.use((err, req, res, next) => {
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });
  console.error(err); res.status(500).json({ error: 'Server error' });
});

if (config.seedDemo) seedDemo();
app.listen(config.port, () => console.log(`YashasvikrishiSetu running on :${config.port} (${config.nodeEnv})`));

// Periodic live mandi sync (no-op without DATA_GOV_IN_API_KEY)
if (config.dataGovKey) {
  mandi.syncLive().then((r) => console.log('[mandi] sync', r)).catch(console.error);
  setInterval(() => mandi.syncLive().catch(console.error), config.mandiSyncHours * 3600e3).unref();
}
