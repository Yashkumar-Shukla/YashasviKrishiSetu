// Pooling engine: finds nearby farmers with compatible produce, and manages pool membership.
const db = require('../db');
const { haversineKm, bbox, roadKm } = require('./geo');
const crypto = require('crypto');

// Candidates = other farmers' available produce, same crop/(grade), within radius of origin.
function nearbyCompatible({ lat, lng, radiusKm, crop, variety, grade, excludeFarmerId }) {
  const b = bbox(lat, lng, radiusKm);
  const rows = db.prepare(`
    SELECT p.id produce_id, p.crop, p.variety, p.grade, p.quantity_qtl, p.moisture, p.expected_price,
           u.id farmer_id, u.farmer_code, u.name, u.village, u.district, u.state, u.lat, u.lng, u.is_demo
    FROM produce p JOIN users u ON u.id=p.farmer_id
    WHERE p.status='available' AND p.crop=? AND u.lat BETWEEN ? AND ? AND u.lng BETWEEN ? AND ?
      ${grade ? 'AND p.grade=?' : ''} ${excludeFarmerId ? 'AND u.id<>?' : ''}`)
    .all(...[crop, b.minLat, b.maxLat, b.minLng, b.maxLng, ...(grade ? [grade] : []), ...(excludeFarmerId ? [excludeFarmerId] : [])]);
  return rows
    .map((r) => ({ ...r, distance_km: +haversineKm(lat, lng, r.lat, r.lng).toFixed(1),
      // Privacy: buyers/other farmers see village-level area only, never exact coordinates
      lat: undefined, lng: undefined, approx_lat: +r.lat.toFixed(2), approx_lng: +r.lng.toFixed(2),
      same_variety: variety ? (r.variety || '').toLowerCase() === variety.toLowerCase() : null }))
    .filter((r) => r.distance_km <= radiusKm)
    .sort((a, b) => a.distance_km - b.distance_km);
}

function poolView(pool) {
  const members = db.prepare(`SELECT pm.*, u.name, u.farmer_code, u.village FROM pool_members pm JOIN users u ON u.id=pm.farmer_id WHERE pm.pool_id=?`).all(pool.id);
  const consented = members.filter((m) => m.consent);
  return { ...pool, members: members.map((m) => ({ farmer_code: m.farmer_code, name: m.name, village: m.village, quantity_qtl: m.quantity_qtl, consent: !!m.consent })),
    total_qtl: members.reduce((s, m) => s + m.quantity_qtl, 0), consented_qtl: consented.reduce((s, m) => s + m.quantity_qtl, 0), member_count: members.length };
}

function createPool(user, { produce_id, radius_km = 25, target_qtl, collection_center_id, testing_center_id }) {
  const pr = db.prepare(`SELECT * FROM produce WHERE id=? AND farmer_id=? AND status='available'`).get(produce_id, user.id);
  if (!pr) { const e = new Error('Produce not found or already pooled'); e.status = 404; throw e; }
  if (user.lat == null) { const e = new Error('Set your location first'); e.status = 400; throw e; }
  const code = 'POOL-' + crypto.randomBytes(3).toString('hex').toUpperCase();
  return db.tx(() => {
    const id = Number(db.prepare(`INSERT INTO pools(code,crop,variety,grade,center_lat,center_lng,radius_km,target_qtl,collection_center_id,testing_center_id,created_by)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`).run(code, pr.crop, pr.variety, pr.grade, user.lat, user.lng, radius_km, target_qtl || null, collection_center_id || null, testing_center_id || null, user.id).lastInsertRowid);
    db.prepare('INSERT INTO pool_members(pool_id,produce_id,farmer_id,quantity_qtl,consent) VALUES(?,?,?,?,1)').run(id, pr.id, user.id, pr.quantity_qtl);
    db.prepare(`UPDATE produce SET status='pooled' WHERE id=?`).run(pr.id);
    return poolView(db.prepare('SELECT * FROM pools WHERE id=?').get(id));
  });
}

function joinPool(user, poolId, produceId, consent) {
  if (!consent) { const e = new Error('Consent is required to join a pool'); e.status = 400; throw e; }
  const pool = db.prepare(`SELECT * FROM pools WHERE id=? AND status='open'`).get(poolId);
  if (!pool) { const e = new Error('Pool not open'); e.status = 404; throw e; }
  const pr = db.prepare(`SELECT * FROM produce WHERE id=? AND farmer_id=? AND status='available' AND crop=?`).get(produceId, user.id, pool.crop);
  if (!pr) { const e = new Error('Produce not eligible for this pool'); e.status = 400; throw e; }
  if (pool.grade && pr.grade !== pool.grade) { const e = new Error(`Pool needs grade ${pool.grade}`); e.status = 400; throw e; }
  if (user.lat != null && haversineKm(user.lat, user.lng, pool.center_lat, pool.center_lng) > pool.radius_km) {
    const e = new Error('Your location is outside this pool radius'); e.status = 400; throw e;
  }
  db.tx(() => {
    db.prepare('INSERT INTO pool_members(pool_id,produce_id,farmer_id,quantity_qtl,consent) VALUES(?,?,?,?,1)').run(poolId, pr.id, user.id, pr.quantity_qtl);
    db.prepare(`UPDATE produce SET status='pooled' WHERE id=?`).run(pr.id);
  });
  return poolView(pool);
}

function leavePool(user, poolId) {
  const pool = db.prepare('SELECT * FROM pools WHERE id=?').get(poolId);
  if (!pool || pool.status === 'closed') { const e = new Error('Pool not found'); e.status = 404; throw e; }
  if (pool.status === 'listed') { const e = new Error('Pool already listed to buyers; withdrawal needs admin approval'); e.status = 409; throw e; }
  db.tx(() => {
    const m = db.prepare('SELECT produce_id FROM pool_members WHERE pool_id=? AND farmer_id=?').all(poolId, user.id);
    db.prepare('DELETE FROM pool_members WHERE pool_id=? AND farmer_id=?').run(poolId, user.id);
    m.forEach((x) => db.prepare(`UPDATE produce SET status='available' WHERE id=?`).run(x.produce_id));
  });
}

module.exports = { nearbyCompatible, poolView, createPool, joinPool, leavePool };
