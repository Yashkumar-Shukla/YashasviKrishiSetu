const express = require('express');
const db = require('../db');
const config = require('../config');
const auth = require('../services/auth');
const geo = require('../services/geo');
const mandi = require('../services/mandi');
const pooling = require('../services/pooling');
const exportSvc = require('../services/export');

const r = express.Router();
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const num = (v) => (v === undefined || v === '' ? NaN : Number(v));
const bad = (msg) => { const e = new Error(msg); e.status = 400; return e; };
const PHONE = /^[6-9]\d{9}$/;
const publicUser = (u) => u && ({ id: u.id, farmer_code: u.farmer_code, phone: u.phone, name: u.name, role: u.role, lang: u.lang, state: u.state, district: u.district, village: u.village, lat: u.lat, lng: u.lng, address: u.address, has_location: u.lat != null });

// ---------- Public config ----------
r.get('/config', (req, res) => res.json({ googleMapsBrowserKey: config.googleMapsBrowserKey || null, commodities: ['Wheat', 'Rice', 'Maize'], liveMandiData: !!config.dataGovKey, mandiLastSync: db.getMeta('mandi_last_sync') || null }));

// ---------- Auth ----------
r.post('/auth/send-otp', wrap(async (req, res) => {
  const phone = String(req.body.phone || '').trim();
  if (!PHONE.test(phone)) throw bad('Enter a valid 10-digit Indian mobile number');
  res.json({ ok: true, ...(await auth.sendOtp(phone)) });
}));
r.post('/auth/verify-otp', wrap(async (req, res) => {
  const phone = String(req.body.phone || '').trim();
  const role = ['farmer', 'buyer', 'partner'].includes(req.body.role) ? req.body.role : 'farmer';
  if (!PHONE.test(phone) || !auth.verifyOtp(phone, req.body.otp)) throw bad('Invalid or expired OTP');
  let u = db.prepare('SELECT * FROM users WHERE phone=?').get(phone);
  if (!u) {
    const id = Number(db.prepare('INSERT INTO users(phone,role,farmer_code,name,lang) VALUES(?,?,?,?,?)')
      .run(phone, role, role === 'farmer' ? auth.farmerCode() : null, String(req.body.name || '').slice(0, 80) || null, req.body.lang === 'en' ? 'en' : 'hi').lastInsertRowid);
    u = db.prepare('SELECT * FROM users WHERE id=?').get(id);
  }
  res.json({ token: auth.issueToken(u), user: publicUser(u) });
}));
r.get('/me', auth.requireAuth, (req, res) => res.json(publicUser(req.user)));
r.put('/me', auth.requireAuth, (req, res) => {
  const { name, lang, state, district, village } = req.body;
  db.prepare('UPDATE users SET name=COALESCE(?,name),lang=COALESCE(?,lang),state=COALESCE(?,state),district=COALESCE(?,district),village=COALESCE(?,village) WHERE id=?')
    .run(name?.slice(0, 80) ?? null, lang === 'en' || lang === 'hi' ? lang : null, state?.slice(0, 60) ?? null, district?.slice(0, 60) ?? null, village?.slice(0, 60) ?? null, req.user.id);
  res.json(publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)));
});

// ---------- Location (browser Geolocation → saved, reverse geocoded if Google key present) ----------
r.put('/me/location', auth.requireAuth, wrap(async (req, res) => {
  const lat = num(req.body.lat), lng = num(req.body.lng);
  if (!geo.validLatLng(lat, lng)) throw bad('Location must be within India');
  let place = null;
  try { place = await geo.reverseGeocode(lat, lng); } catch (e) { console.warn('[geocode]', e.message); }
  db.prepare(`UPDATE users SET lat=?,lng=?,location_accuracy=?,address=COALESCE(?,address),state=COALESCE(?,state),district=COALESCE(?,district),village=COALESCE(?,village),location_updated_at=datetime('now') WHERE id=?`)
    .run(lat, lng, num(req.body.accuracy) || null, place?.address ?? null, place?.state ?? null, place?.district ?? null, place?.village ?? null, req.user.id);
  res.json(publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(req.user.id)));
}));

// ---------- Produce ----------
r.get('/produce', auth.requireAuth, (req, res) => res.json(db.prepare('SELECT * FROM produce WHERE farmer_id=? ORDER BY id DESC').all(req.user.id)));
r.post('/produce', auth.requireAuth, auth.requireRole('farmer'), (req, res) => {
  const b = req.body, q = num(b.quantity_qtl);
  if (!['Wheat', 'Rice', 'Maize'].includes(b.crop)) throw bad('Choose Wheat, Rice or Maize');
  if (!(q > 0 && q <= 100000)) throw bad('Enter quantity in quintals');
  const id = db.prepare('INSERT INTO produce(farmer_id,crop,variety,grade,quantity_qtl,moisture,harvest_year,expected_price) VALUES(?,?,?,?,?,?,?,?)')
    .run(req.user.id, b.crop, String(b.variety || '').slice(0, 60), ['A', 'B', 'C'].includes(b.grade) ? b.grade : null, q, num(b.moisture) || null, num(b.harvest_year) || new Date().getFullYear(), num(b.expected_price) || null).lastInsertRowid;
  res.status(201).json(db.prepare('SELECT * FROM produce WHERE id=?').get(id));
});
r.delete('/produce/:id', auth.requireAuth, (req, res) => {
  const x = db.prepare(`DELETE FROM produce WHERE id=? AND farmer_id=? AND status='available'`).run(req.params.id, req.user.id);
  res.json({ deleted: Number(x.changes) });
});

// ---------- Nearby: farmers, testing centres, collection centres, logistics ----------
function origin(req) {
  let lat = num(req.query.lat), lng = num(req.query.lng);
  if (!Number.isFinite(lat) && req.user?.lat != null) { lat = req.user.lat; lng = req.user.lng; }
  if (!geo.validLatLng(lat, lng)) throw bad('Share your location first');
  return { lat, lng, radius: Math.min(Math.max(num(req.query.radius) || 25, 1), 200) };
}
const optAuth = (req, res, next) => {
  const d = auth.verifyToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  if (d) req.user = db.prepare('SELECT * FROM users WHERE id=?').get(d.uid);
  next();
};

r.get('/nearby/farmers', auth.requireAuth, (req, res) => {
  const o = origin(req);
  const crop = req.query.crop; if (!crop) throw bad('crop required');
  res.json({ origin: { lat: o.lat, lng: o.lng }, radius_km: o.radius,
    farmers: pooling.nearbyCompatible({ lat: o.lat, lng: o.lng, radiusKm: o.radius, crop, variety: req.query.variety, grade: req.query.grade, excludeFarmerId: req.user.id }) });
});

r.get('/nearby/:type(testing|collection|logistics)', optAuth, wrap(async (req, res) => {
  const o = origin(req), type = req.params.type, b = geo.bbox(o.lat, o.lng, o.radius);
  const local = db.prepare('SELECT * FROM partners WHERE type=? AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?').all(type, b.minLat, b.maxLat, b.minLng, b.maxLng)
    .map((p) => ({ id: p.id, source: 'krishisetu', type, name: p.name, address: p.address, district: p.district, state: p.state, lat: p.lat, lng: p.lng, phone: p.phone, services: p.services,
      capacity: p.capacity, rate_per_qtl_km: p.rate_per_qtl_km, verified: !!p.verified, is_demo: !!p.is_demo, distance_km: +geo.haversineKm(o.lat, o.lng, p.lat, p.lng).toFixed(2) }))
    .filter((p) => p.distance_km <= o.radius);
  let google = [];
  if (req.query.google !== '0') google = await geo.googlePlacesNearby(type, o.lat, o.lng, o.radius).catch(() => []);
  // Google results that duplicate a registered partner (within 150 m) are dropped
  google = google.filter((g) => !local.some((l) => geo.haversineKm(l.lat, l.lng, g.lat, g.lng) < 0.15));
  const all = [...local, ...google].sort((a, b) => a.distance_km - b.distance_km)
    .map((p) => ({ ...p, road_km: +geo.roadKm(p.distance_km).toFixed(1), directions_url: geo.directionsUrl(p.lat, p.lng),
      ...(type === 'logistics' ? { est_cost_per_qtl: Math.round(geo.roadKm(p.distance_km) * (p.rate_per_qtl_km || config.defaultTransportRate)) } : {}) }));
  res.json({ origin: { lat: o.lat, lng: o.lng }, radius_km: o.radius, google_enabled: !!config.googleMapsKey, results: all });
}));

// Partner self-registration (listed after admin verification)
r.post('/partners', auth.requireAuth, (req, res) => {
  const b = req.body, lat = num(b.lat), lng = num(b.lng);
  if (!['testing', 'collection', 'logistics'].includes(b.type)) throw bad('Invalid type');
  if (!b.name || !geo.validLatLng(lat, lng)) throw bad('Name and a valid location are required');
  const id = db.prepare('INSERT INTO partners(type,name,address,district,state,lat,lng,phone,services,capacity,rate_per_qtl_km,owner_id,verified) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,0)')
    .run(b.type, String(b.name).slice(0, 100), b.address?.slice(0, 200), b.district?.slice(0, 60), b.state?.slice(0, 60), lat, lng, b.phone?.slice(0, 15), b.services?.slice(0, 200), b.capacity?.slice(0, 60), num(b.rate_per_qtl_km) || null, req.user.id).lastInsertRowid;
  res.status(201).json({ id, verified: false, note: 'Submitted. It appears in search after admin verification.' });
});

// ---------- Pools ----------
r.get('/pools/open', auth.requireAuth, (req, res) => {
  const o = origin(req), b = geo.bbox(o.lat, o.lng, o.radius + 50);
  const pools = db.prepare(`SELECT * FROM pools WHERE status='open' AND center_lat BETWEEN ? AND ? AND center_lng BETWEEN ? AND ?`).all(b.minLat, b.maxLat, b.minLng, b.maxLng)
    .map((p) => ({ ...pooling.poolView(p), distance_km: +geo.haversineKm(o.lat, o.lng, p.center_lat, p.center_lng).toFixed(1) }))
    .filter((p) => p.distance_km <= p.radius_km + o.radius).sort((a, b) => a.distance_km - b.distance_km);
  res.json(pools);
});
r.get('/pools/mine', auth.requireAuth, (req, res) => {
  const ids = db.prepare('SELECT DISTINCT pool_id FROM pool_members WHERE farmer_id=?').all(req.user.id).map((x) => x.pool_id);
  res.json(ids.map((id) => pooling.poolView(db.prepare('SELECT * FROM pools WHERE id=?').get(id))));
});
r.post('/pools', auth.requireAuth, auth.requireRole('farmer'), (req, res) => res.status(201).json(pooling.createPool(req.user, req.body)));
r.post('/pools/:id/join', auth.requireAuth, auth.requireRole('farmer'), (req, res) => res.json(pooling.joinPool(req.user, Number(req.params.id), Number(req.body.produce_id), req.body.consent === true)));
r.post('/pools/:id/leave', auth.requireAuth, (req, res) => { pooling.leavePool(req.user, Number(req.params.id)); res.json({ ok: true }); });

// ---------- Mandi prices ----------
r.get('/prices/commodities', (req, res) => res.json(db.prepare('SELECT DISTINCT commodity FROM mandi_prices ORDER BY commodity').all().map((x) => x.commodity)));
r.get('/prices/latest', optAuth, (req, res) => {
  const c = req.query.commodity || 'Wheat';
  const lat = num(req.query.lat), lng = num(req.query.lng);
  const useLoc = geo.validLatLng(lat, lng) ? { lat, lng } : (req.user?.lat != null ? { lat: req.user.lat, lng: req.user.lng } : {});
  res.json({ commodity: c, unit: '₹/quintal', prices: mandi.latestPrices(c, { state: req.query.state, ...useLoc, transportRate: num(req.query.transport_rate) || undefined }), summary: mandi.marketSummary(c) });
});
r.get('/prices/history', (req, res) => {
  const ids = String(req.query.mandis || '').split(',').map(Number).filter(Boolean).slice(0, 8);
  res.json(mandi.history(req.query.commodity || 'Wheat', ids, Math.min(num(req.query.days) || 60, 365)));
});
r.get('/prices/correlation', (req, res) => {
  const out = mandi.correlation(req.query.commodity || 'Wheat', Number(req.query.mandi), Math.min(num(req.query.days) || 60, 365));
  if (!out) throw bad('No price history for this mandi/commodity');
  res.json(out);
});
r.get('/prices/nearby', optAuth, (req, res) => {
  const o = origin(req);
  res.json({ origin: { lat: o.lat, lng: o.lng }, radius_km: o.radius, unit: '₹/quintal', mandis: mandi.nearbyMandis(o.lat, o.lng, o.radius, req.query.commodity) });
});
// ---------- Export prices vs domestic mandi prices ----------
r.get('/export/prices', wrap(async (req, res) => res.json(await exportSvc.list())));
r.get('/export/compare', optAuth, wrap(async (req, res) => {
  if (!req.query.commodity) throw bad('commodity required');
  const o = origin(req);
  res.json(await exportSvc.compare({ commodity: req.query.commodity, lat: o.lat, lng: o.lng, radiusKm: o.radius, transportRate: num(req.query.transport_rate) || config.defaultTransportRate }));
}));
r.get('/mandis', (req, res) => res.json(db.prepare('SELECT id,name,district,state,lat,lng FROM mandis ORDER BY state,name').all()));

// ---------- Admin ----------
r.post('/admin/export-prices', auth.requireAdmin, (req, res) => {
  const b = req.body, fob = num(b.fob_usd_mt);
  if (!b.commodity || !b.product || !(fob > 0)) throw bad('commodity, product and fob_usd_mt required');
  db.prepare(`INSERT INTO export_prices(commodity,product,destination,fob_usd_mt,price_date,source,note,processing_cost,port_cost,exporter_margin_pct) VALUES(?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(commodity,product,destination) DO UPDATE SET fob_usd_mt=excluded.fob_usd_mt,price_date=excluded.price_date,source=excluded.source,note=excluded.note,processing_cost=excluded.processing_cost,port_cost=excluded.port_cost,exporter_margin_pct=excluded.exporter_margin_pct`)
    .run(b.commodity, b.product, b.destination || 'Global', fob, b.price_date || new Date().toISOString().slice(0, 10), b.source || 'manual', b.note || null, num(b.processing_cost) || null, num(b.port_cost) || null, num(b.exporter_margin_pct) || null);
  res.json({ ok: true });
});
r.post('/admin/mandi-sync', auth.requireAdmin, wrap(async (req, res) => res.json(await mandi.syncLive())));
r.get('/admin/partners/pending', auth.requireAdmin, (req, res) => res.json(db.prepare('SELECT * FROM partners WHERE verified=0').all()));
r.post('/admin/partners/:id/verify', auth.requireAdmin, (req, res) => { db.prepare('UPDATE partners SET verified=1 WHERE id=?').run(req.params.id); res.json({ ok: true }); });

module.exports = r;
