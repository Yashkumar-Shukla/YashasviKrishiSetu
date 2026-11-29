const crypto = require('crypto');
const config = require('../config');
const db = require('../db');

const b64 = (b) => Buffer.from(b).toString('base64url');
const sign = (p) => crypto.createHmac('sha256', config.tokenSecret).update(p).digest('base64url');

function issueToken(user) {
  const payload = b64(JSON.stringify({ uid: user.id, exp: Date.now() + config.tokenTtlDays * 864e5 }));
  return `${payload}.${sign(payload)}`;
}
function verifyToken(token) {
  const [payload, sig] = (token || '').split('.');
  if (!payload || !sig) return null;
  const expected = sign(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return d.exp > Date.now() ? d : null;
  } catch { return null; }
}
const hashOtp = (phone, code) => crypto.createHmac('sha256', config.tokenSecret).update(`${phone}:${code}`).digest('hex');

async function sendOtp(phone) {
  const existing = db.prepare('SELECT expires_at FROM otps WHERE phone=?').get(phone);
  if (existing && existing.expires_at - 4 * 60e3 > Date.now()) { // 60s resend throttle
    const e = new Error('Please wait a minute before requesting another OTP'); e.status = 429; throw e;
  }
  const code = String(crypto.randomInt(100000, 1000000));
  db.prepare(`INSERT INTO otps(phone,code_hash,expires_at,attempts) VALUES(?,?,?,0)
    ON CONFLICT(phone) DO UPDATE SET code_hash=excluded.code_hash, expires_at=excluded.expires_at, attempts=0`)
    .run(phone, hashOtp(phone, code), Date.now() + 5 * 60e3);

  if (config.otpProvider === 'msg91') {
    const r = await fetch('https://control.msg91.com/api/v5/otp?' + new URLSearchParams({
      template_id: config.msg91TemplateId, mobile: '91' + phone, authkey: config.msg91AuthKey, otp: code }), { method: 'POST' });
    if (!r.ok) { const e = new Error('Could not send OTP'); e.status = 502; throw e; }
    return {};
  }
  console.log(`[otp:dev] ${phone} -> ${code}`);
  return config.nodeEnv === 'production' ? {} : { dev_otp: code };
}

function verifyOtp(phone, code) {
  const row = db.prepare('SELECT * FROM otps WHERE phone=?').get(phone);
  if (!row || row.expires_at < Date.now()) return false;
  if (row.attempts >= 5) return false;
  db.prepare('UPDATE otps SET attempts=attempts+1 WHERE phone=?').run(phone);
  const a = Buffer.from(row.code_hash), b = Buffer.from(hashOtp(phone, String(code)));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  db.prepare('DELETE FROM otps WHERE phone=?').run(phone);
  return true;
}

function farmerCode() {
  for (;;) {
    const c = 'KS' + crypto.randomInt(100000, 1000000);
    if (!db.prepare('SELECT 1 FROM users WHERE farmer_code=?').get(c)) return c;
  }
}

function requireAuth(req, res, next) {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const d = verifyToken(t);
  const user = d && db.prepare('SELECT * FROM users WHERE id=?').get(d.uid);
  if (!user) return res.status(401).json({ error: 'Login required' });
  req.user = user; next();
}
const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Not allowed for your role' });

function requireAdmin(req, res, next) {
  const k = req.headers['x-admin-key'];
  if (!config.adminKey || !k || k.length !== config.adminKey.length ||
      !crypto.timingSafeEqual(Buffer.from(k), Buffer.from(config.adminKey))) return res.status(403).json({ error: 'Admin only' });
  next();
}

module.exports = { verifyToken, issueToken, sendOtp, verifyOtp, farmerCode, requireAuth, requireRole, requireAdmin };
