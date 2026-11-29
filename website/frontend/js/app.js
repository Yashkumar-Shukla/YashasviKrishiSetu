(() => {
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: (k) => { try { localStorage.removeItem(k); } catch {} } };

let lang = store.get('ks_lang') || 'hi';
let token = store.get('ks_token');
let me = null, cfg = {};
const t = (k) => (I18N[lang][k] ?? I18N.en[k] ?? k);
const CHI = { Wheat: 'गेहूँ', Rice: 'चावल', Maize: 'मक्का', 'Paddy(Dhan)(Common)': 'धान', 'Bajra(Pearl Millet/Cumbu)': 'बाजरा', 'Jowar(Sorghum)': 'ज्वार', Gram: 'चना', Mustard: 'सरसों', Soyabean: 'सोयाबीन', 'Arhar (Tur/Red Gram)(Whole)': 'अरहर/तुअर' };
const cname = (c) => (lang === 'hi' && CHI[c] ? `${CHI[c]} (${c.split('(')[0].trim()})` : c);
const copts = (list, sel) => list.map((c) => `<option value="${esc(c)}" ${c === sel ? 'selected' : ''}>${esc(cname(c))}</option>`).join('');
const fmt = (n) => (n == null ? '–' : '₹' + Math.round(n).toLocaleString('en-IN'));

async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && token) { logout(true); }
  if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
  return j;
}
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 3500); }
const guard = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message); } };

function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  $('#authBtn').textContent = me ? t('logout') : t('login');
  $('#authBtn').href = me ? '#/' : '#/login';
}
function logout(silent) { token = null; me = null; store.del('ks_token'); applyLang(); if (!silent) location.hash = '#/'; }
$('#authBtn').addEventListener('click', (e) => { if (me) { e.preventDefault(); logout(); } });
$('#langBtn').addEventListener('click', () => { lang = lang === 'hi' ? 'en' : 'hi'; store.set('ks_lang', lang); applyLang(); route(); });

// ---------- Location ----------
function getPosition() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej(new Error(t('loc_denied')));
    navigator.geolocation.getCurrentPosition((p) => res(p.coords), () => rej(new Error(t('loc_denied'))), { enableHighAccuracy: true, timeout: 15000 });
  });
}
async function shareLocation() {
  if (!me) throw new Error(t('login_first'));
  const c = await getPosition();
  me = await api('/me/location', { method: 'PUT', body: { lat: c.latitude, lng: c.longitude, accuracy: c.accuracy } });
  toast(t('loc_saved'));
}

// ---------- Maps (Leaflet + OpenStreetMap tiles; "Directions" links open Google Maps) ----------
let map, layer;
function drawMap(origin, pts, radiusKm) {
  if (!window.L) return;
  if (map) { map.remove(); map = null; }
  map = L.map('map').setView([origin.lat, origin.lng], radiusKm > 60 ? 8 : radiusKm > 20 ? 10 : 11);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(map);
  layer = L.layerGroup().addTo(map);
  L.circle([origin.lat, origin.lng], { radius: radiusKm * 1000, color: '#1b7a3d', weight: 1, fillOpacity: .05 }).addTo(map);
  L.circleMarker([origin.lat, origin.lng], { radius: 9, color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 1 }).addTo(map).bindTooltip('You');
  pts.forEach((p) => {
    const lat = p.lat ?? p.approx_lat, lng = p.lng ?? p.approx_lng; if (lat == null) return;
    L.circleMarker([lat, lng], { radius: 8, color: '#fff', weight: 2, fillColor: p.source === 'google' ? '#2563eb' : '#1b7a3d', fillOpacity: .95 }).addTo(layer).bindPopup(`<b>${esc(p.name)}</b><br>${p.distance_km} km`);
  });
}

// ---------- Charts (inline SVG) ----------
const COLORS = ['#1b7a3d', '#2563eb', '#d97706', '#9333ea', '#dc2626', '#0891b2', '#65a30d', '#be185d'];
function lineChart(series) {
  const W = 640, H = 240, P = { l: 48, r: 10, t: 12, b: 24 };
  const all = series.flatMap((s) => s.points.map((p) => p.p)); if (!all.length) return '';
  const lo = Math.min(...all) - 10, hi = Math.max(...all) + 10;
  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => p.d)))].sort();
  const x = (d) => P.l + (dates.indexOf(d) / Math.max(dates.length - 1, 1)) * (W - P.l - P.r);
  const y = (v) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = lo + ((hi - lo) * i) / 4; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" opacity=".12"/><text x="${P.l - 6}" y="${y(v) + 4}" font-size="10" text-anchor="end" fill="currentColor" opacity=".7">${Math.round(v)}</text>`; }
  g += `<text x="${P.l}" y="${H - 6}" font-size="10" fill="currentColor" opacity=".7">${dates[0]}</text><text x="${W - P.r}" y="${H - 6}" font-size="10" text-anchor="end" fill="currentColor" opacity=".7">${dates.at(-1)}</text>`;
  series.forEach((s, i) => { g += `<polyline fill="none" stroke="${COLORS[i % 8]}" stroke-width="2" points="${s.points.map((p) => `${x(p.d).toFixed(1)},${y(p.p).toFixed(1)}`).join(' ')}"/>`; });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t('trend')}">${g}</svg><div class="legend">${series.map((s, i) => `<span><i style="background:${COLORS[i % 8]}"></i>${esc(s.name)}</span>`).join('')}</div>`;
}

// ---------- Views ----------
const views = {};
const app = $('#app');

views.home = () => {
  app.innerHTML = `
  <section class="hero"><img src="/img/logo.png" alt="" width="96" height="96" style="border-radius:50%;float:right;margin:0 0 8px 12px"><h1>${t('hero_h')}</h1><p>${t('hero_p')}</p>
    <a class="btn" href="#/prices">${t('cta_prices')}</a><a class="btn ghost" href="${me ? '#/dashboard' : '#/login'}">${t('cta_start')}</a></section>
  <section class="grid">
    ${[['💹', 'f1', '#/prices'], ['🧑‍🌾', 'f2', '#/nearby'], ['🧪', 'f3', '#/nearby'], ['🚚', 'f4', '#/nearby']].map(([i, k, h]) => `<a class="card" style="text-decoration:none;color:inherit" href="${h}"><h3>${i} ${t(k + '_t')}</h3><p class="mut">${t(k + '_d')}</p></a>`).join('')}
  </section>
  <section class="card" style="margin-top:16px"><h3>${t('how')}</h3>
    <div class="flow">${(lang === 'hi' ? ['किसान', 'गुणवत्ता जाँच', 'पूलिंग', 'खरीदार बोली', 'समझौता', 'डिलीवरी', 'भुगतान'] : ['Farmer', 'Quality test', 'Pooling', 'Buyer bidding', 'Agreement', 'Delivery', 'Settlement']).map((s) => `<span>${s}</span>`).join('→')}</div></section>`;
};

views.login = () => {
  app.innerHTML = `<div class="card" style="max-width:420px;margin:20px auto"><h2>${t('login')}</h2>
    <label>${t('role')}</label><select id="role"><option value="farmer">${t('farmer')}</option><option value="buyer">${t('buyer')}</option><option value="partner">${t('partner')}</option></select>
    <label>${t('name')}</label><input id="name" maxlength="80" autocomplete="name">
    <label>${t('phone')}</label><input id="phone" inputmode="numeric" maxlength="10" autocomplete="tel" placeholder="98XXXXXXXX">
    <p><button id="sendOtp">${t('send_otp')}</button></p>
    <div id="otpBox" hidden><label>${t('otp')}</label><input id="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"><p><button id="verify">${t('verify')}</button></p></div></div>`;
  $('#sendOtp').onclick = guard(async () => {
    const r = await api('/auth/send-otp', { method: 'POST', body: { phone: $('#phone').value.trim() } });
    $('#otpBox').hidden = false; toast(r.dev_otp ? `${t('dev_otp')}: ${r.dev_otp}` : t('otp_sent'));
  });
  $('#verify').onclick = guard(async () => {
    const r = await api('/auth/verify-otp', { method: 'POST', body: { phone: $('#phone').value.trim(), otp: $('#otp').value.trim(), role: $('#role').value, name: $('#name').value, lang } });
    token = r.token; me = r.user; store.set('ks_token', token); applyLang(); toast(t('welcome')); location.hash = '#/dashboard';
  });
};

function needLogin() { if (!me) { location.hash = '#/login'; toast(t('login_first')); return true; } }

views.dashboard = async () => {
  if (needLogin()) return;
  const produce = await api('/produce');
  const locHtml = me.has_location ? `<p>📍 ${esc(me.address || [me.village, me.district, me.state].filter(Boolean).join(', ') || `${me.lat.toFixed(3)}, ${me.lng.toFixed(3)}`)}</p>` : '';
  app.innerHTML = `<h2>${esc(me.name || me.phone)} <span class="tag">${esc(me.farmer_code || me.role)}</span></h2>
  <div class="card"><button id="loc">${t('share_loc')}</button>${locHtml}<p class="mut">${t('privacy_loc')}</p></div>
  ${me.role === 'farmer' ? `<div class="split" style="margin-top:14px"><div class="card"><h3>${t('add_produce')}</h3>
    <label>${t('crop')}</label><select id="crop"><option value="Wheat">${t('wheat')}</option><option value="Rice">${t('rice')}</option><option value="Maize">${t('maize')}</option></select>
    <label>${t('variety')}</label><input id="variety" maxlength="60">
    <div class="row"><div><label>${t('grade')}</label><select id="grade"><option>A</option><option>B</option><option>C</option></select></div><div><label>${t('moisture')}</label><input id="moist" type="number" step="0.1" min="0" max="40"></div></div>
    <div class="row"><div><label>${t('qty')}</label><input id="qty" type="number" min="1" step="0.5"></div><div><label>${t('exp_price')}</label><input id="price" type="number" min="0"></div></div>
    <p><button id="addP">${t('save')}</button></p></div>
    <div class="card"><h3>${t('my_produce')}</h3><div class="list">${produce.map((p) => `<div class="item"><h4>${esc(p.crop)} ${esc(p.variety)} <span class="tag">${esc(p.status)}</span></h4><div class="mut">${t('grade')} ${esc(p.grade || '-')} · ${p.quantity_qtl} qtl · ${p.expected_price ? fmt(p.expected_price) : ''}</div></div>`).join('') || `<p class="mut">${t('none')}</p>`}</div></div></div>` : ''}`;
  $('#loc').onclick = guard(async () => { await shareLocation(); views.dashboard(); });
  const add = $('#addP'); if (add) add.onclick = guard(async () => {
    await api('/produce', { method: 'POST', body: { crop: $('#crop').value, variety: $('#variety').value, grade: $('#grade').value, moisture: $('#moist').value, quantity_qtl: $('#qty').value, expected_price: $('#price').value } });
    toast(t('saved')); views.dashboard();
  });
};

views.nearby = async () => {
  if (needLogin()) return;
  let tab = 'farmers', radius = 30, crop = 'Wheat';
  app.innerHTML = `<h2>${t('nav_nearby')}</h2>
  <div class="card"><div class="row"><div><button id="loc">${t('share_loc')}</button></div>
  <div><label>${t('radius')}</label><select id="rad">${[10, 25, 30, 50, 100].map((r) => `<option ${r === radius ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
  <div id="cropBox"><label>${t('crop')}</label><select id="crop"><option value="Wheat">${t('wheat')}</option><option value="Rice">${t('rice')}</option><option value="Maize">${t('maize')}</option></select></div></div></div>
  <div class="tabs" id="tabs">${['farmers', 'testing', 'collection', 'logistics'].map((k) => `<button data-k="${k}">${t('t_' + k)}</button>`).join('')}</div>
  <div class="split"><div id="map"></div><div class="list" id="res"></div></div>`;
  const load = guard(async () => {
    $('#cropBox').hidden = tab !== 'farmers';
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.k === tab));
    if (!me.has_location) { $('#res').innerHTML = `<p class="mut">${t('loc_need')}</p>`; return; }
    const d = await api(tab === 'farmers' ? `/nearby/farmers?crop=${crop}&radius=${radius}` : `/nearby/${tab}?radius=${radius}`);
    const items = tab === 'farmers' ? d.farmers : d.results;
    drawMap(d.origin, items, radius);
    $('#res').innerHTML = (tab !== 'farmers' && !d.google_enabled ? `<div class="notice">${t('google_off')}</div>` : '') + (items.map((p) => tab === 'farmers'
      ? `<div class="item"><h4>${esc(p.name || p.farmer_code)} ${p.is_demo ? '<span class="tag demo">Demo</span>' : ''}<span class="tag">${p.distance_km} ${t('away')}</span></h4><div class="mut">${esc(p.village || '')}, ${esc(p.district || '')} · ${esc(p.variety || '')} · ${t('grade')} ${esc(p.grade || '-')}</div><b>${p.quantity_qtl} qtl</b></div>`
      : `<div class="item"><h4>${esc(p.name)} ${p.is_demo ? '<span class="tag demo">Demo</span>' : ''}${p.source === 'google' ? '<span class="tag g">Google</span>' : p.verified ? '<span class="tag">✔</span>' : ''}<span class="tag">${p.distance_km} ${t('away')}</span></h4>
         <div class="mut">${esc(p.address || '')}${p.services ? ' · ' + esc(p.services) : ''}</div>
         <div class="mut">${t('road')} ${p.road_km} km${p.est_cost_per_qtl != null ? ` · ${t('est_cost')}: <b>${fmt(p.est_cost_per_qtl)}</b> ${t('per_qtl')}` : ''}</div>
         <p style="margin:6px 0 0"><a class="btn small" target="_blank" rel="noopener" href="${esc(p.directions_url)}">${t('directions')}</a> ${p.phone ? `<a class="btn small ghost" href="tel:${esc(p.phone)}">${t('call')}</a>` : ''}</p></div>`).join('') || `<p class="mut">${t('none')}</p>`);
  });
  $('#tabs').onclick = (e) => { if (e.target.dataset.k) { tab = e.target.dataset.k; load(); } };
  $('#rad').onchange = (e) => { radius = +e.target.value; load(); };
  $('#crop').onchange = (e) => { crop = e.target.value; load(); };
  $('#loc').onclick = guard(async () => { await shareLocation(); load(); });
  load();
};

views.pools = async () => {
  if (needLogin()) return;
  const [mine, produce] = await Promise.all([api('/pools/mine'), me.role === 'farmer' ? api('/produce') : []]);
  let open = [];
  if (me.has_location) open = await api('/pools/open?radius=50');
  const avail = produce.filter((p) => p.status === 'available');
  const poolHtml = (p, joinable) => `<div class="item"><h4>${esc(p.code)} · ${esc(p.crop)} ${esc(p.variety || '')} <span class="tag">${t('grade')} ${esc(p.grade || '-')}</span></h4>
    <div class="mut">${t('pool_total')}: <b>${p.total_qtl} qtl</b> · ${p.member_count} ${t('members')}${p.distance_km != null ? ` · ${p.distance_km} ${t('away')}` : ''}</div>
    <div class="bar"><i style="width:${p.target_qtl ? Math.min(100, (p.total_qtl / p.target_qtl) * 100) : 100}%"></i></div>
    <div class="mut">${p.members.map((m) => esc(m.village || m.farmer_code) + ' ' + m.quantity_qtl).join(' · ')}</div>
    ${joinable ? `<label style="font-weight:400"><input type="checkbox" class="cons" style="width:auto;min-height:0"> ${t('consent')}</label><p><button data-join="${p.id}">${t('join_pool')}</button></p>` : `<p><button class="ghost" data-leave="${p.id}">${t('leave')}</button></p>`}</div>`;
  const mineIds = new Set(mine.map((p) => p.id));
  app.innerHTML = `<h2>${t('nav_pools')}</h2>
  ${me.role === 'farmer' ? `<div class="card"><h3>${t('create_pool')}</h3><div class="row"><div><label>${t('my_produce')}</label><select id="pp">${avail.map((p) => `<option value="${p.id}">${esc(p.crop)} ${esc(p.variety)} – ${p.quantity_qtl} qtl (${t('grade')} ${esc(p.grade || '-')})</option>`).join('')}</select></div>
  <div><label>${t('radius')}</label><select id="pr"><option>15</option><option selected>25</option><option>50</option></select></div><div><button id="mk" ${avail.length && me.has_location ? '' : 'disabled'}>${t('create_pool')}</button></div></div>${me.has_location ? '' : `<p class="mut">${t('loc_need')}</p>`}</div>` : ''}
  <div class="split" style="margin-top:14px"><div><h3>${t('my_pools')}</h3><div class="list">${mine.map((p) => poolHtml(p, false)).join('') || `<p class="mut">${t('none')}</p>`}</div></div>
  <div><h3>${t('open_pools')}</h3><div class="list" id="openp">${open.filter((p) => !mineIds.has(p.id)).map((p) => poolHtml(p, me.role === 'farmer')).join('') || `<p class="mut">${t('none')}</p>`}</div></div></div>`;
  const mk = $('#mk'); if (mk) mk.onclick = guard(async () => { await api('/pools', { method: 'POST', body: { produce_id: +$('#pp').value, radius_km: +$('#pr').value } }); toast(t('saved')); views.pools(); });
  app.onclick = guard(async (e) => {
    const j = e.target.dataset.join, l = e.target.dataset.leave;
    if (j) {
      const cons = e.target.closest('.item').querySelector('.cons').checked;
      const sel = avail[0]; if (!sel) throw new Error(t('none'));
      await api(`/pools/${j}/join`, { method: 'POST', body: { produce_id: sel.id, consent: cons } }); toast(t('saved')); views.pools();
    }
    if (l) { await api(`/pools/${l}/leave`, { method: 'POST' }); views.pools(); }
  });
};

views.prices = async () => {
  let commodity = 'Wheat', baseId = null, days = 60;
  app.innerHTML = `<h2>${t('nav_prices')}</h2><div id="demo"></div>
  <div class="card"><div class="row"><div><label>${t('crop')}</label><select id="c">${copts(await api('/prices/commodities'), commodity)}</select></div>
  <div><label>${t('days')}</label><select id="d"><option>30</option><option selected>60</option><option>90</option></select></div></div><div id="sum"></div></div>
  <div class="card" style="margin-top:14px"><h3>${t('mandi')} · ${t('net')}</h3><div class="tbl" id="tbl"></div></div>
  <div class="card" style="margin-top:14px"><h3>${t('corr_t')}</h3><p class="mut">${t('corr_d')}</p><div class="row"><div><label>${t('base_mandi')}</label><select id="base"></select></div></div><div id="chart"></div><div class="tbl" id="corr"></div></div>`;
  const load = guard(async () => {
    const d = await api(`/prices/latest?commodity=${encodeURIComponent(commodity)}`);
    const rows = d.prices, hasNet = rows.some((r) => r.net_price != null);
    $('#demo').innerHTML = rows.some((r) => r.source === 'demo') ? `<div class="notice">${t('demo_notice')}</div>` : '';
    const s = d.summary;
    $('#sum').innerHTML = s ? `<p class="mut">${t('mandis_n')}: <b>${s.mandis}</b> · ${t('avg')}: <b>${fmt(s.avg)}</b> · ${t('highest')}: <b>${esc(s.highest.name)} ${fmt(s.highest.modal_price)}</b> · ${t('lowest')}: <b>${esc(s.lowest.name)} ${fmt(s.lowest.modal_price)}</b></p>` : '';
    const bestNet = hasNet ? Math.max(...rows.map((r) => r.net_price ?? -1)) : null;
    $('#tbl').innerHTML = `<table><tr><th>${t('mandi')}</th><th>${t('minp')}</th><th>${t('modal')}</th><th>${t('maxp')}</th>${hasNet ? `<th>${t('dist')}</th><th>${t('transport')}</th><th>${t('net')}</th>` : ''}<th>${t('date')}</th></tr>` +
      rows.slice(0, 60).map((r) => `<tr class="${r.net_price === bestNet && hasNet ? 'best' : ''}"><td>${esc(r.name)}, ${esc(r.state)}</td><td>${fmt(r.min_price)}</td><td>${fmt(r.modal_price)}</td><td>${fmt(r.max_price)}</td>${hasNet ? `<td>${r.distance_km ?? '–'} km</td><td>${fmt(r.est_transport_per_qtl)}</td><td>${fmt(r.net_price)}</td>` : ''}<td>${esc(r.arrival_date)}</td></tr>`).join('') + '</table>' +
      (hasNet ? '' : `<p class="mut">${t('loc_need')} → ${t('nav_dashboard')}</p>`);
    const sel = $('#base'); sel.innerHTML = rows.map((r) => `<option value="${r.mandi_id}">${esc(r.name)}, ${esc(r.state)}</option>`).join('');
    if (!rows.some((r) => r.mandi_id === baseId)) baseId = rows[0]?.mandi_id; sel.value = baseId;
    await loadCorr();
  });
  const loadCorr = guard(async () => {
    if (!baseId) return;
    const c = await api(`/prices/correlation?commodity=${encodeURIComponent(commodity)}&mandi=${baseId}&days=${days}`);
    const top = c.results.slice(0, 4);
    const h = await api(`/prices/history?commodity=${encodeURIComponent(commodity)}&mandis=${[baseId, ...top.map((x) => x.mandi_id)].join(',')}&days=${days}`);
    $('#chart').innerHTML = lineChart(h.map((x) => ({ name: `${x.name}, ${x.state}`, points: x.points })));
    const cls = (v) => (v == null ? '' : v >= 0.6 ? 'pos' : v < 0.2 ? 'neg' : '');
    $('#corr').innerHTML = `<table><tr><th>${t('mandi')}</th><th>${t('chg_corr')}</th><th>${t('lvl_corr')}</th><th>${t('spread')}</th><th>${t('dist')}</th></tr>` +
      c.results.slice(0, 25).map((r) => `<tr><td>${esc(r.name)}, ${esc(r.state)}</td><td class="${cls(r.change_correlation)}">${r.change_correlation ?? '–'}</td><td>${r.level_correlation}</td><td>${r.avg_spread > 0 ? '+' : ''}${r.avg_spread}</td><td>${r.distance_km ?? '–'} km</td></tr>`).join('') + '</table>';
  });
  $('#c').onchange = (e) => { commodity = e.target.value; baseId = null; load(); };
  $('#d').onchange = (e) => { days = +e.target.value; loadCorr(); };
  $('#base').onchange = (e) => { baseId = +e.target.value; loadCorr(); };
  load();
};


views.mandi = async () => {
  if (needLogin()) return;
  let radius = 50, crop = '';
  const commodities = await api('/prices/commodities');
  app.innerHTML = `<h2>${t('mandi_h')}</h2><p class="mut">${t('mandi_sub')}</p><div id="demo"></div>
  <div class="card"><div class="row"><div><button id="loc">${t('share_loc')}</button></div>
  <div><label>${t('radius')}</label><select id="rad">${[25, 50, 100, 200].map((r) => `<option ${r === radius ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
  <div><label>${t('crop')}</label><select id="crop"><option value="">${t('all_crops')}</option>${copts(commodities)}</select></div></div></div>
  <div class="split" style="margin-top:14px"><div id="map"></div><div class="list" id="res" style="max-height:620px"></div></div>`;
  const load = guard(async () => {
    if (!me.has_location) { $('#res').innerHTML = `<p class="mut">${t('loc_need')}</p>`; return; }
    const d = await api(`/prices/nearby?radius=${radius}${crop ? '&commodity=' + encodeURIComponent(crop) : ''}`);
    drawMap(d.origin, d.mandis, radius);
    $('#demo').innerHTML = d.mandis.some((m) => m.prices.some((p) => p.source === 'demo')) ? `<div class="notice">${t('demo_notice')}</div>` : '';
    // highest modal price per commodity across nearby mandis
    const best = {};
    d.mandis.forEach((m) => m.prices.forEach((p) => { if (!best[p.commodity] || p.modal_price > best[p.commodity]) best[p.commodity] = p.modal_price; }));
    $('#res').innerHTML = d.mandis.map((m) => `<div class="item"><h4>${esc(m.name)} <span class="tag">${m.distance_km} ${t('away')}</span></h4>
      <div class="mut">${esc(m.district)}, ${esc(m.state)} · <a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}">${t('directions')}</a></div>
      <div class="tbl"><table><tr><th>${t('crop')}</th><th>${t('minp')}</th><th>${t('modal')}</th><th>${t('maxp')}</th></tr>${m.prices.map((p) => `<tr class="${p.modal_price === best[p.commodity] && d.mandis.length > 1 ? 'best' : ''}"><td>${esc(cname(p.commodity))}${p.variety ? ' · ' + esc(p.variety) : ''}</td><td>${fmt(p.min_price)}</td><td>${fmt(p.modal_price)}</td><td>${fmt(p.max_price)}</td></tr>`).join('')}</table></div>
      <div class="mut">${t('date')}: ${esc(m.prices[0].arrival_date)}</div></div>`).join('') || `<p class="mut">${t('no_mandi')}</p>`;
  });
  $('#rad').onchange = (e) => { radius = +e.target.value; load(); };
  $('#crop').onchange = (e) => { crop = e.target.value; load(); };
  $('#loc').onclick = guard(async () => { await shareLocation(); load(); });
  load();
};

views.export = async () => {
  if (needLogin()) return;
  const all = await api('/export/prices');
  const commodities = [...new Set(all.prices.map((p) => p.commodity))];
  let crop = commodities[0], radius = 100;
  app.innerHTML = `<h2>${t('exp_h')}</h2><p class="mut">${t('exp_sub')}</p><div class="notice">${t('exp_warn')}</div><div id="demo"></div>
  <div class="card"><div class="row"><div><button id="loc">${t('share_loc')}</button></div>
  <div><label>${t('crop')}</label><select id="crop">${copts(commodities, crop)}</select></div>
  <div><label>${t('radius')}</label><select id="rad">${[50, 100, 200].map((r) => `<option ${r === radius ? 'selected' : ''}>${r}</option>`).join('')}</select></div></div>
  <p class="mut">${t('usd_rate')}: ₹${all.usd_inr}${all.usd_inr_live ? '' : ' (fixed)'}</p></div>
  <div id="out"></div>
  <div class="card" style="margin-top:14px"><h3>${t('exp_price_t')}</h3><div class="tbl"><table><tr><th>${t('crop')}</th><th>${t('product')}</th><th>${t('dest')}</th><th>${t('fob')}</th><th>${t('exp_inr')}</th></tr>${all.prices.map((p) => `<tr><td>${esc(cname(p.commodity))}</td><td>${esc(p.product)}</td><td>${esc(p.destination)}</td><td>$${p.fob_usd_mt}</td><td>${fmt(p.export_price_inr_qtl)}</td></tr>`).join('')}</table></div></div>`;
  if (all.prices.some((p) => p.source === 'demo')) $('#demo').innerHTML = `<div class="notice">${t('exp_demo')}</div>`;
  const load = guard(async () => {
    if (!me.has_location) { $('#out').innerHTML = `<p class="mut">${t('loc_need')}</p>`; return; }
    const d = await api(`/export/compare?commodity=${encodeURIComponent(crop)}&radius=${radius}`);
    const dom = d.domestic.best_mandi;
    if (!d.export.length || !dom) { $('#out').innerHTML = `<div class="card"><p>${t(d.export.length ? 'no_mandi' : 'no_export')}</p></div>`; return; }
    const ref = dom.net_price;
    $('#out').innerHTML = d.export.map((e, i) => `<div class="card" style="margin-top:14px" data-i="${i}"><h3>${esc(e.product)} → ${esc(e.destination)}</h3>
      ${e.note ? `<p class="mut">ℹ ${esc(e.note)}</p>` : ''}
      <div class="grid"><div><div class="mut">${t('exp_price_t')}</div><b>$${e.fob_usd_mt}/MT</b> = <b>${fmt(e.export_price_inr_qtl)}</b>/qtl</div>
        <div><div class="mut">${t('domestic_best')}</div><b>${fmt(ref)}</b> <span class="mut">(${esc(dom.name)}, ${dom.distance_km} km)</span></div>
        <div><div class="mut">${t('domestic_avg')}</div><b>${fmt(d.domestic.avg_modal)}</b></div>
        <div><div class="mut">${t('gap')}</div><b class="gap"></b></div></div>
      <div class="row"><div><label>${t('c_proc')}</label><input class="cp" type="number" min="0" value="${e.costs.processing_cost}"></div>
        <div><label>${t('c_port')}</label><input class="cq" type="number" min="0" value="${e.costs.port_cost}"></div>
        <div><label>${t('c_marg')}</label><input class="cm" type="number" min="0" max="100" value="${e.costs.exporter_margin_pct}"></div>
        <div><label>${t('share')}</label><input class="cs" type="number" min="0" max="100" value="40"></div>
        <div><label>${t('total_for')}</label><input class="cn" type="number" min="1" value="50"></div></div>
      <p class="res"></p></div>`).join('');
    document.querySelectorAll('#out .card').forEach((card) => {
      const e = d.export[+card.dataset.i];
      const calc = () => {
        const v = (c) => +card.querySelector(c).value || 0;
        const gross = e.export_price_inr_qtl - ref;
        const costs = v('.cp') + v('.cq') + (e.export_price_inr_qtl * v('.cm')) / 100;
        const net = gross - costs, extra = Math.max(net, 0) * (v('.cs') / 100);
        card.querySelector('.gap').textContent = (gross >= 0 ? '+' : '') + fmt(gross) + '/qtl';
        card.querySelector('.res').innerHTML = net > 0
          ? `${t('net_gap')}: <b class="pos">${fmt(net)}</b>/qtl · ${t('farmer_extra')}: <b class="pos">${fmt(extra)}</b>/qtl · ${t('total_gain')}: <b class="pos">${fmt(extra * v('.cn'))}</b>`
          : `<b class="neg">${t('loss')}</b> (${fmt(net)}/qtl)`;
      };
      card.querySelectorAll('input').forEach((i) => i.addEventListener('input', calc)); calc();
    });
  });
  $('#crop').onchange = (e) => { crop = e.target.value; load(); };
  $('#rad').onchange = (e) => { radius = +e.target.value; load(); };
  $('#loc').onclick = guard(async () => { await shareLocation(); load(); });
  load();
};

// ---------- Router ----------
async function route() {
  const name = (location.hash.replace(/^#\//, '') || 'home').split('?')[0];
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#/' + name));
  app.onclick = null;
  try { await (views[name] || views.home)(); } catch (e) { app.innerHTML = `<div class="card"><p>${esc(e.message)}</p></div>`; }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);

(async () => {
  try { cfg = await api('/config'); } catch {}
  if (token) { try { me = await api('/me'); } catch { token = null; } }
  applyLang(); route();
})();
})();
