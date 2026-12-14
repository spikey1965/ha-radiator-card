/* Radiator Card for Home Assistant
 * A dial for every radiator valve: room temperature, set temperature, heating flame,
 * modes, boost, child lock, window and battery, plus a "today" timeline of when each one heated.
 * Works with any climate.* entity (Sonoff TRVZB, Tado, Aqara, Netatmo, Eurotronic, ...).
 * GPL-3.0-or-later licence - https://mymediabuild.uk/
 */
(() => {
const VERSION = '1.0.1';
const TAG = 'mmb-radiator-card';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const fmt = (v, d = 1) => v == null ? '–' : (Math.round(v * 10 ** d) / 10 ** d).toFixed(v % 1 === 0 && d === 1 ? 0 : d);
const prettyName = id => id.split('.')[1].replace(/_/g, ' ').replace(/\b(trv|valve|radiator|thermostat)\b/gi, '').trim().replace(/^\w/, c => c.toUpperCase()) || id;

/* dial geometry: 270 degree arc, gap at the bottom */
const CX = 60, CY = 60, R = 50, A0 = 135, SWEEP = 270;
const pt = (deg, r = R) => { const a = deg * Math.PI / 180; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };
function arc(d0, d1, r = R) {
  if (d1 - d0 < 0.01) return '';
  const [x0, y0] = pt(d0, r), [x1, y1] = pt(d1, r);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${d1 - d0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}
/* colour for a temperature: blue (cool) -> amber -> red-orange (warm) */
function tcol(t) {
  if (t == null) return '#8a94a6';
  const stops = [[15, [61, 155, 255]], [18, [80, 190, 200]], [20, [255, 176, 46]], [23, [255, 112, 46]], [26, [235, 64, 52]]];
  if (t <= stops[0][0]) return `rgb(${stops[0][1]})`;
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) {
    const [a, ca] = stops[i - 1], [b, cb] = stops[i], k = (t - a) / (b - a);
    return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * k)).join(',')})`;
  }
  return `rgb(${stops[stops.length - 1][1]})`;
}

const ICON = {
  flame: '<path d="M12 2c1 3.2-.6 4.9-2 6.6C8.6 10.3 7 12 7 14.6A5 5 0 0 0 12 20a5 5 0 0 0 5-5.2c0-2-1-3.3-1.9-4.4-.3 1.3-1 2.2-2.1 2.6.6-3.4-.2-7.6-1-11Z"/>',
  lock: '<path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V8a3 3 0 0 0-6 0v2Z"/>',
  unlock: '<path d="M9 10h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1V8a5 5 0 0 1 9.6-2l-1.8.9A3 3 0 0 0 9 8v2Z"/>',
  window: '<path d="M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm1 2v6h6V5H5Zm8 0v6h6V5h-6Zm-8 8v6h6v-6H5Zm8 0v6h6v-6h-6Z"/>',
  drop: '<path d="M12 3s6 6.4 6 10.6A6 6 0 0 1 6 13.6C6 9.4 12 3 12 3Z"/>',
  battery: '<path d="M9 2h6v2h2a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2V2Zm-1 13v5h8v-5H8Z"/>',
  bolt: '<path d="M13 2 5 13h6l-1 9 8-11h-6l1-9Z"/>',
  power: '<path d="M11 3h2v9h-2V3Zm-4.2 2.6 1.4 1.4A6 6 0 1 0 15.8 7l1.4-1.4A8 8 0 1 1 6.8 5.6Z"/>',
  minus: '<path d="M5 11h14v2H5z"/>',
  plus: '<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>',
  gear: '<path d="M19.4 13a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-1.7-1L15 3.5h-4L10.7 6a7 7 0 0 0-1.7 1l-2.4-1-2 3.4L6.6 11a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 1.7 1l.3 2.5h4l.3-2.5a7 7 0 0 0 1.7-1l2.4 1 2-3.4-2.1-1.6ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" transform="translate(-1 0)"/>',
  bag: '<path d="M9 3h6a1 1 0 0 1 1 1v2h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3V4a1 1 0 0 1 1-1Zm1 3h4V5h-4v1Zm-2 3v9h2V9H8Zm6 0v9h2V9h-2Z"/>',
  clock: '<path d="M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20Zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm1 3v5.4l3.5 2.1-1 1.7L11 13.5V7h2Z"/>',
};
const svg = (k, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

/* one colour per valve for the Today clock and the badge on each dial (set your own with color:) */
const PALETTE = ['#ff7a2f', '#3d8bff', '#22b573', '#a25cf0', '#ec4899', '#14b8c4', '#e8b10c', '#e5484d', '#6b7cff', '#8bc34a'];
const vcol = (r, i) => r.color || PALETTE[i % PALETTE.length];
/* timer helpers */
const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const SLOTS = [['morning', 'Morning', '06:30', '08:30'], ['midday', 'Midday', '12:00', '13:00'], ['evening', 'Evening', '17:00', '22:00']];
const slug = t => String(t).toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s-]+/g, '_');
const toMin = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const hhmm = t => String(t || '').slice(0, 5);
function slotsFromBlocks(blocks) {
  const out = SLOTS.map(([k, , a, b]) => ({ k, on: false, from: a, to: b }));
  const bl = (blocks || []).map(x => ({ from: hhmm(x.from), to: hhmm(x.to) === '00:00' ? '24:00' : hhmm(x.to) })).sort((a, b) => toMin(a.from) - toMin(b.from));
  if (bl.length === 3) bl.forEach((x, i) => Object.assign(out[i], x, { on: true }));
  else for (const x of bl) { const h = toMin(x.from) / 60, i = h < 11 ? 0 : h < 15 ? 1 : 2; if (!out[i].on) Object.assign(out[i], x, { on: true }); }
  return out;
}
const blocksFromSlots = sl => sl.filter(x => x.on).map(x => ({ from: x.from + ':00', to: (x.to === '24:00' ? '23:59' : x.to) + ':00' }));
const sameBlocks = (a, b) => JSON.stringify((a || []).map(x => [hhmm(x.from), hhmm(x.to)])) === JSON.stringify((b || []).map(x => [hhmm(x.from), hhmm(x.to)]));
const MODE_LABEL = { heat: 'Heat', auto: 'Auto', off: 'Off', heat_cool: 'Auto', cool: 'Cool' };

/* find the sensors that belong to the same device as a valve */
function guessExtras(hass, eid) {
  const out = {};
  if (!hass || !hass.entities || !hass.entities[eid]) return out;
  const dev = hass.entities[eid].device_id; if (!dev) return out;
  for (const [id, e] of Object.entries(hass.entities)) {
    if (e.device_id !== dev || id === eid || e.hidden) continue;
    const st = hass.states[id]; if (!st) continue;
    const dc = st.attributes.device_class, d = id.split('.')[0];
    if (d === 'sensor' && dc === 'humidity' && !out.humidity) out.humidity = id;
    else if (d === 'sensor' && dc === 'battery' && !out.battery) out.battery = id;
    else if (d === 'switch' && /child_?lock|lock/.test(id) && !out.child_lock) out.child_lock = id;
    else if (d === 'binary_sensor' && (dc === 'window' || /window/.test(id)) && !out.window) out.window = id;
  }
  return out;
}

function normConfig(c) {
  if (!c) throw new Error('No configuration');
  let list = c.radiators || c.entities;
  if (!Array.isArray(list) || !list.length) throw new Error('Add at least one radiator (a climate entity) under "radiators:"');
  list = list.map(r => typeof r === 'string' ? { entity: r } : { ...r });
  for (const r of list) if (!r.entity || !String(r.entity).startsWith('climate.')) throw new Error(`"${r.entity}" is not a climate entity`);
  return { title: 'Heating', show_today: true, show_header: true, show_timer: true, show_away: true, show_boost: true, boost_temp: 24, timer_name: 'Radiator Card timer', columns: 0, ...c, radiators: list };
}

class RadiatorCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._pend = {};       // eid -> { t, timer, at }
    this._hist = null; this._histAt = 0; this._histBusy = false;
    this._armAllOff = 0;
    this._seen = '';
  }
  static getConfigElement() { return document.createElement(TAG + '-editor'); }
  static getStubConfig(hass) {
    const ids = Object.keys(hass?.states || {}).filter(e => e.startsWith('climate.')).slice(0, 6);
    return { type: 'custom:' + TAG, title: 'Heating', radiators: (ids.length ? ids : ['climate.living_room']).map(entity => ({ entity, ...guessExtras(hass, entity) })) };
  }
  setConfig(c) { this._cfg = normConfig(c); this._seen = ''; this._tmr = null; this._tmrOpen = false; this._boostPick = null; if (this._hass) this._render(); }
  getCardSize() { return 3 + Math.ceil((this._cfg?.radiators.length || 1) / 2) * 3 + (this._cfg?.show_today ? 2 : 0); }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }

  set hass(h) {
    this._hass = h;
    if (!this._cfg) return;
    const ids = [];
    for (const r of this._cfg.radiators) for (const k of ['entity', 'temperature', 'humidity', 'child_lock', 'battery', 'window']) if (r[k]) ids.push(r[k]);
    const sig = ids.map(id => { const s = h.states[id]; return s ? s.last_updated + s.state + (s.attributes.temperature ?? '') + (s.attributes.hvac_action ?? '') : 'x'; }).join('|');
    for (const [eid, p] of Object.entries(this._pend)) {
      const s = h.states[eid]; if (p.sent && (num(s?.attributes.temperature) === p.t || Date.now() - p.sent > 6000)) delete this._pend[eid];
    }
    const tsig = this._cfg.show_timer && this._tmr ? Object.keys(this._tmr.sched).map(v => h.states[this._schedEnt(v)]?.state || '').join() + (h.states[this._tmrAutoEnt()]?.state || '') : '';
    if (sig !== this._seen) { this._seen = sig; this._render(); }
    else if (tsig !== this._tsig) this._renderTimerStatus();
    this._tsig = tsig;
    if ((this._cfg.show_timer || this._cfg.show_away || this._cfg.show_boost) && !this._tmr && !this._tmrBusy && Date.now() - (this._tmrFailAt || 0) > 30000) this._tmrLoad();
    else if (this._tmr && !this._tmrBusy) {   // another screen changed the automation: show its boosts and away here too
      const lu = h.states[this._tmrAutoEnt()]?.last_updated || '';
      if (lu !== this._autoLu) { const first = this._autoLu === undefined; this._autoLu = lu; if (!first) this._tmrRefresh(); }
    }
    if (this._cfg.show_today && Date.now() - this._histAt > 300000) this._loadHistory();
  }

  connectedCallback() {
    this._tick = setInterval(() => { if (this._cfg?.show_today) this._renderToday(); if (this._tmr && (this._awayOn() || Object.keys(this._vars().boosts).length)) this._render(); }, 60000);
  }
  disconnectedCallback() { clearInterval(this._tick); }

  /* ---------- actions ---------- */
  _call(domain, service, data) { return this._hass.callService(domain, service, data).catch(e => this._toast(e?.message || 'That did not work')); }
  _toast(msg) {
    this.dispatchEvent(new CustomEvent('hass-notification', { detail: { message: msg }, bubbles: true, composed: true }));
  }
  _more(eid) { this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: eid }, bubbles: true, composed: true })); }
  _target(eid) { return this._pend[eid]?.t ?? num(this._hass.states[eid]?.attributes.temperature); }
  _step(eid, dir) {
    const st = this._hass.states[eid]; if (!st) return;
    const a = st.attributes;
    const step = num(this._cfg.step) || num(a.target_temp_step) || 0.5;
    const lo = num(a.min_temp) ?? 5, hi = num(a.max_temp) ?? 30;
    let t = this._target(eid) ?? 20;
    t = Math.min(hi, Math.max(lo, Math.round((t + dir * step) / step) * step));
    const p = this._pend[eid] || (this._pend[eid] = {});
    p.t = t; p.sent = 0; clearTimeout(p.timer);
    p.timer = setTimeout(() => { p.sent = Date.now(); this._call('climate', 'set_temperature', { entity_id: eid, temperature: t }); }, 900);
    this._render();
  }
  _mode(eid, m) { this._call('climate', 'set_hvac_mode', { entity_id: eid, hvac_mode: m }); }
  _allOff() {
    if (Date.now() - this._armAllOff > 4000) { this._armAllOff = Date.now(); this._render(); setTimeout(() => this._render(), 4100); return; }
    this._armAllOff = 0;
    const ids = this._cfg.radiators.map(r => r.entity).filter(e => (this._hass.states[e]?.attributes.hvac_modes || []).includes('off'));
    if (ids.length) this._call('climate', 'set_hvac_mode', { entity_id: ids, hvac_mode: 'off' });
    this._render();
  }

  /* ---------- history for the Today strip ---------- */
  async _loadHistory() {
    if (this._histBusy || !this._hass?.callWS) return;
    this._histBusy = true; this._histAt = Date.now();
    const start = new Date(); start.setHours(0, 0, 0, 0);
    try {
      const ids = this._cfg.radiators.map(r => r.entity);
      const res = await this._hass.callWS({ type: 'history/history_during_period', start_time: start.toISOString(), entity_ids: ids, minimal_response: false, no_attributes: false, significant_changes_only: false });
      this._hist = { start: start.getTime(), data: res || {} };
    } catch (e) { this._hist = { start: start.getTime(), data: {}, err: true }; }
    this._histBusy = false;
    this._renderToday();
  }
  _segments(eid) {
    const h = this._hist; if (!h) return { segs: [], mins: 0 };
    const rows = h.data[eid] || [];
    const now = Date.now(), segs = []; let on = null, mins = 0;
    const isHeat = (s, a) => a ? a.hvac_action === 'heating' : false;
    const pts = rows.map(r => ({ t: (r.lu ?? r.lc ?? 0) * 1000 || Date.parse(r.last_updated || r.last_changed), heat: isHeat(r.s ?? r.state, r.a ?? r.attributes) }));
    const live = this._hass.states[eid];
    pts.push({ t: now, heat: live?.attributes.hvac_action === 'heating', end: true });
    for (const p of pts) {
      const t = Math.max(p.t, h.start);
      if (p.heat && on == null && !p.end) on = t;
      else if ((!p.heat || p.end) && on != null) { segs.push([on, t]); mins += (t - on) / 60000; on = null; if (p.end && p.heat) {} }
    }
    return { segs, mins };
  }

  /* ---------- rendering ---------- */
  _tile(r, i = 0) {
    const h = this._hass, st = h.states[r.entity];
    const name = esc(r.name || st?.attributes.friendly_name || prettyName(r.entity)), c0 = this._cfg;
    if (!st || st.state === 'unavailable' || st.state === 'unknown') {
      return `<div class="tile off gone"><div class="top"><span class="nm">${name}</span></div><div class="gonemsg">${svg('power')}<b>Valve offline</b><small>${esc(r.entity)}</small></div></div>`;
    }
    const a = st.attributes, mode = st.state, off = mode === 'off';
    const cur = num(r.temperature ? h.states[r.temperature]?.state : a.current_temperature);
    const tgt = this._target(r.entity);
    const lo = Math.min(num(a.min_temp) ?? 5, 10), hi = Math.max(Math.min(num(a.max_temp) ?? 30, 30), 25);
    const pos = v => A0 + SWEEP * Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    const heating = a.hvac_action === 'heating' || (a.hvac_action == null && !off && cur != null && tgt != null && cur < tgt - 0.2);
    const col = off ? '#8a94a6' : tcol(tgt);
    const pending = this._pend[r.entity] && !this._pend[r.entity].sent;
    const win = r.window && h.states[r.window]?.state === 'on';
    const hum = r.humidity ? num(h.states[r.humidity]?.state) : num(a.current_humidity);
    const bat = r.battery ? num(h.states[r.battery]?.state) : null;
    const lock = r.child_lock ? h.states[r.child_lock] : null;
    const modes = (a.hvac_modes || []).filter(m => ['heat', 'auto', 'off'].includes(m));
    const bst = this._boostOf(r.entity), canBoost = c0.show_boost && this._tmr && !this._tmr.ro && !off && !this._awayOn();
    const ticks = [];
    for (let t = Math.ceil(lo / 5) * 5; t <= hi; t += 5) { const [x0, y0] = pt(pos(t), 41), [x1, y1] = pt(pos(t), 37); ticks.push(`<line x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"/>`); }
    const curDot = cur != null ? pt(pos(cur)) : null;
    const tgtDot = tgt != null && !off ? pt(pos(tgt)) : null;
    const gid = 'g' + r.entity.replace(/\W/g, '');
    return `<div class="tile${off ? ' off' : ''}${heating ? ' heat' : ''}" style="--c:${col}">
      <div class="top"><span class="nm">${c0.show_today ? `<i class="vb" style="--vc:${esc(vcol(r, i))}">${i + 1}</i>` : ''}${name}</span>${heating ? `<span class="flame" title="Heating now">${svg('flame')}</span>` : ''}</div>
      <div class="dialwrap">
        <button class="dial" data-a="more" data-e="${esc(r.entity)}" aria-label="${name}: details">
        <svg viewBox="0 0 120 120">
          <defs><linearGradient id="${gid}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${off ? '#8a94a6' : tcol(lo + 3)}"/><stop offset="1" stop-color="${col}"/></linearGradient></defs>
          <path class="track" d="${arc(A0, A0 + SWEEP)}"/>
          ${tgtDot ? `<path class="val" stroke="url(#${gid})" d="${arc(A0, pos(tgt))}"/>` : ''}
          <g class="ticks">${ticks.join('')}</g>
          ${curDot ? `<circle class="cur" cx="${curDot[0].toFixed(1)}" cy="${curDot[1].toFixed(1)}" r="4.2"/>` : ''}
          ${tgtDot ? `<circle class="knob" cx="${tgtDot[0].toFixed(1)}" cy="${tgtDot[1].toFixed(1)}" r="6.4"/>` : ''}
        </svg>
        <span class="mid">
          <span class="now">${cur == null ? '–' : fmt(cur)}<i>°</i></span>
          <span class="set${pending ? ' pend' : ''}">${off ? 'Off' : (tgt == null ? esc(mode) : `Set <b>${fmt(tgt)}°</b>`)}</span>
        </span>
        </button>
        <button class="pm minus" data-a="dn" data-e="${esc(r.entity)}" ${off ? 'disabled' : ''} aria-label="Colder">${svg('minus')}</button>
        <button class="pm plus" data-a="up" data-e="${esc(r.entity)}" ${off ? 'disabled' : ''} aria-label="Warmer">${svg('plus')}</button>
      </div>
      ${modes.length > 1 ? `<div class="modes">${modes.map(m => `<button class="${m === mode ? 'on' : ''}" data-a="mode" data-m="${m}" data-e="${esc(r.entity)}">${MODE_LABEL[m]}</button>`).join('')}</div>` : ''}
      <div class="chips">
        ${win ? `<span class="chip win">${svg('window')}Window open</span>` : ''}
        ${bst ? `<button class="chip btn boost" data-a="bstop" data-e="${esc(r.entity)}" title="Stop boost">${svg('bolt')}Boost · ${bst.left} left ✕</button>` : canBoost ? (this._boostPick === r.entity
          ? `<span class="bpick">${[30, 60, 120].map(m => `<button class="chip btn" data-a="bgo" data-m="${m}" data-e="${esc(r.entity)}">${m < 60 ? m + ' min' : m / 60 + ' h'}</button>`).join('')}<button class="chip btn" data-a="bpick" data-e="" aria-label="Cancel">✕</button></span>`
          : `<button class="chip btn" data-a="bpick" data-e="${esc(r.entity)}">${svg('bolt')}Boost</button>`) : ''}
        ${lock ? `<button class="chip btn${lock.state === 'on' ? ' locked' : ''}" data-a="lock" data-e="${esc(r.child_lock)}" title="Child lock">${svg(lock.state === 'on' ? 'lock' : 'unlock')}${lock.state === 'on' ? 'Locked' : 'Unlocked'}</button>` : ''}
        ${hum != null ? `<span class="chip">${svg('drop')}${Math.round(hum)}%</span>` : ''}
        ${bat != null ? `<span class="chip${bat <= 20 ? ' low' : ''}">${svg('battery')}${Math.round(bat)}%</span>` : ''}
      </div>
    </div>`;
  }

  _render() {
    if (!this._hass || !this._cfg) return;
    const c = this._cfg, h = this._hass;
    const sts = c.radiators.map(r => h.states[r.entity]).filter(Boolean);
    const heatingN = sts.filter(s => s.attributes.hvac_action === 'heating').length;
    const onN = sts.filter(s => s.state !== 'off' && s.state !== 'unavailable').length;
    const temps = c.radiators.map(r => num(r.temperature ? h.states[r.temperature]?.state : h.states[r.entity]?.attributes.current_temperature)).filter(v => v != null);
    const avg = temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null;
    const armed = Date.now() - this._armAllOff < 4000;
    const cols = c.columns ? `grid-template-columns:repeat(${c.columns},minmax(0,1fr))` : '';
    if (!this._built) {
      this.shadowRoot.innerHTML = `<style>${CSS}</style><ha-card><div class="wrap"></div></ha-card>`;
      this.shadowRoot.addEventListener('click', e => this._click(e));
      this._built = true;
    }
    const wrap = this.shadowRoot.querySelector('.wrap');
    const today = wrap.querySelector('.today'), timer = wrap.querySelector('.timer');
    wrap.innerHTML = `
      ${c.show_header ? `<div class="head">
        <div class="ht"><div class="title">${esc(c.title)}</div>
          <div class="sum">${heatingN ? `<span class="hot">${svg('flame')}${heatingN} heating</span>` : '<span>Nothing heating</span>'}<span>${onN} of ${sts.length} on</span>${avg != null ? `<span>Average ${fmt(avg)}°</span>` : ''}</div></div>
        <span class="hbtns">${c.show_timer ? `<button class="hset" data-a="topen" ${this._tmr ? '' : 'disabled'} aria-label="Schedule settings">${svg('gear')}<span>${this._tmr && !this._tmr.setup ? 'Set up timer' : 'Schedule'}</span>${this._tmrDot()}</button>` : ''}
        ${c.show_away && this._tmr && !this._tmr.ro && !this._awayOn() ? `<button class="hset" data-a="away">${svg('bag')}<span>Away</span></button>` : ''}
        ${onN ? `<button class="alloff${armed ? ' armed' : ''}" data-a="alloff">${svg('power')}${armed ? 'Tap again: all off' : 'All off'}</button>` : ''}</span>
      </div>` : ''}
      ${this._awayOn() ? `<div class="awayban">${svg('bag')}<span><b>Away until ${esc(this._awayText())}</b><small>Radiators are at ${fmt(this._vars().frost)}°. The timer and boosts wait until you are back.</small></span>${this._tmr.ro ? '' : '<button class="tbtn2" data-a="awayend">End now</button>'}</div>` : ''}
      <div class="grid" style="${cols}">${c.radiators.map((r, i) => this._tile(r, i)).join('')}</div>${c.show_today ? '<div class="tile today"></div>' : ''}${c.show_timer ? '<div class="timer"></div>' : ''}<div class="awayhost"></div>`;
    if (c.show_today) { if (today) wrap.querySelector('.today').replaceWith(today); this._renderToday(); }
    if (this._awayOpen) this._renderAway();
    if (c.show_timer) { if (timer) { wrap.querySelector('.timer').replaceWith(timer); this._renderTimerStatus(); } else this._renderTimer(); }
  }

  /* Today: a 24 h clock, midnight at the top, one ring per radiator from the outside in,
     orange arcs = when that radiator was heating, a hand for now, a numbered key beside it */
  _renderToday() {
    const el = this.shadowRoot?.querySelector('.today'); if (!el || !this._hass) return;
    const day0 = new Date(); day0.setHours(0, 0, 0, 0); const t0 = day0.getTime(), now = new Date();
    const P = (m, rad) => { const a = (m / 1440 * 360 - 90) * Math.PI / 180; return [150 + rad * Math.cos(a), 150 + rad * Math.sin(a)]; };
    const A = (m0, m1, rad) => { m1 = Math.min(m1, 1439.9); if (m1 - m0 < 0.5) m1 = m0 + 0.5; const [x0, y0] = P(m0, rad), [x1, y1] = P(m1, rad); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${rad} ${rad} 0 ${(m1 - m0) > 720 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
    const hm = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
    const dur = m => m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} m` : `${m} m`;
    const list = this._cfg.radiators, n = list.length, RW = Math.min(13, 70 / Math.max(1, n)), R0 = 126;
    let g = '', leg = '', heatN = 0;
    for (let h = 0; h < 24; h++) {
      const [x0, y0] = P(h * 60, 140), [x1, y1] = P(h * 60, h % 3 ? 136 : 132);
      g += `<line class="${h % 3 ? 'tk' : 'tk3'}" x1="${x0.toFixed(1)}" y1="${y0.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y1.toFixed(1)}"/>`;
      if (h % 3 === 0) { const [tx, ty] = P(h * 60, 148); g += `<text x="${tx.toFixed(1)}" y="${(ty + 3.5).toFixed(1)}">${String(h).padStart(2, '0')}</text>`; }
    }
    list.forEach((r, i) => {
      const st = this._hass.states[r.entity], rad = R0 - i * (RW + 2);
      const name = esc(r.name || st?.attributes.friendly_name || prettyName(r.entity));
      const { segs, mins } = this._segments(r.entity);
      const off = !st || st.state === 'off' || st.state === 'unavailable';
      const heatNow = st?.attributes.hvac_action === 'heating'; if (heatNow) heatN++;
      g += `<circle class="rt" cx="150" cy="150" r="${rad}" stroke-width="${RW}"/>`;
      const vc = vcol(r, i);
      for (const x of this._roomToday(r.entity)) g += `<path class="rplan" stroke="${esc(vc)}" d="${A(toMin(x.from), toMin(x.to), rad)}" stroke-width="${RW}"/>`;
      for (const [a, b] of segs) g += `<path class="ra" stroke="${esc(vc)}" d="${A((a - t0) / 60000, (b - t0) / 60000, rad)}" stroke-width="${RW}"/>`;
      const m = Math.round(mins);
      const when = segs.slice(-2).map(([a, b]) => `${hm(a)}–${Math.abs(b - now) < 90000 ? 'now' : hm(b)}`).join(', ');
      const desc = !this._hist ? 'Loading…' : m ? `<em>${dur(m)}</em>${when ? ' · ' + when : ''}` : (off ? 'Off · not heated today' : 'Not heated today');
      leg += `<li class="${off ? 'dim' : ''}"><span class="ring" style="--rw:${Math.max(2, 5 - Math.floor(i / 2))}px;--vc:${esc(vc)}">${i + 1}</span><div><b>${name}${heatNow ? svg('flame', 'lf') : ''}</b><small>${desc}</small></div></li>`;
    });
    const anyPlan = list.some(r => this._roomToday(r.entity).length);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const [hx, hy] = P(nowMin, R0 + RW / 2 + 4), [hx0, hy0] = P(nowMin, R0 - (n - 1) * (RW + 2) - RW / 2 - 2);
    g += `<line class="hand" x1="${hx0.toFixed(1)}" y1="${hy0.toFixed(1)}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}"/><circle class="handdot" cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="4"/>`;
    el.innerHTML = `<div class="top"><span class="nm">Today</span><small class="tsub">Outside in: one ring per radiator · ${anyPlan ? 'faded = timer · solid = heated' : 'coloured = heating'}</small></div>
      <div class="tl"><div class="clock${n >= 6 ? ' many' : ''}${n >= 8 ? ' lots' : ''}"><svg viewBox="0 0 300 300" role="img" aria-label="Today as a 24-hour clock: when each radiator was heating">${g}</svg>
        <div class="cc"><b>${hm(now)}</b><small>${heatN ? `${heatN} heating now` : 'Nothing heating'}</small></div></div>
        <ol class="leg">${leg}</ol></div>
      ${this._hist?.err ? '<div class="herr">History is not available for these radiators.</div>' : ''}`;
  }

  /* ---------- timer: one Schedule helper per radiator + one automation, saved into Home Assistant ----------
     Each radiator has its own times (morning / midday / evening, every day or weekdays + weekends),
     its own warm and set-back temperatures and its own "use the timer" switch.
     A radiator switched Off on the card is always left alone. */
  _tmrAutoId() { return 'radiator_card_timer_' + slug(this._cfg.timer_name); }
  _tmrAutoEnt() { const id = this._tmrAutoId(), h = this._hass; return Object.keys(h.states).find(e => e.startsWith('automation.') && h.states[e].attributes.id === id) || ''; }
  _rname(r) { return r.name || this._hass.states[r.entity]?.attributes.friendly_name || prettyName(r.entity); }
  _schedName(r) { return `${this._cfg.timer_name} · ${this._rname(r)}`; }
  _schedEnt(v) {
    const t = this._tmr, h = this._hass, sc = t?.sched[v]; if (!sc) return '';
    return Object.keys(h.states).find(id => id.startsWith('schedule.') && h.states[id].attributes.friendly_name === sc.name) || 'schedule.' + slug(sc.name);
  }
  _defRoom() {
    return { use: true, split: false, warm: 21, setback: 16,
      week: slotsFromBlocks([{ from: '06:30', to: '08:30' }, { from: '12:00', to: '13:00' }, { from: '17:00', to: '22:00' }]),
      weekend: slotsFromBlocks([{ from: '08:00', to: '10:00' }, { from: '12:00', to: '13:00' }, { from: '17:00', to: '22:00' }]) };
  }
  async _tmrLoad() {
    this._tmrBusy = true;
    const t = { sched: {}, auto: null, ro: !this._hass.user?.is_admin, err: '', draft: {}, sel: this._cfg.radiators[0]?.entity };
    let list = [];
    try { list = await this._hass.callWS({ type: 'schedule/list' }) || []; } catch (e) { t.ro = true; }
    try { t.auto = await this._fetchAuto(); }
    catch (e) {
      if (t.ro || e.status === 401 || e.status === 403) { t.auto = null; t.ro = true; }   // not an admin: Home Assistant only shows automations to admins. Read-only, as before
      else { this._tmrBusy = false; this._tmrFailAt = Date.now(); this._toast(e.message); return; }   // a real error: don't build on a guess, try again in 30 s
    }
    const rooms = t.auto?.variables?.rooms || {};
    for (const r of this._cfg.radiators) {
      const v = r.entity, saved = rooms[v];
      const sc = saved && list.find(x => x.id === saved.schedule_id) || list.find(x => x.name === this._schedName(r));
      if (sc) t.sched[v] = sc;
      const d = this._defRoom();
      if (saved) Object.assign(d, { use: saved.use !== false, warm: num(saved.warm) ?? 21, setback: num(saved.setback) ?? 16 });
      if (sc) Object.assign(d, { split: !sameBlocks(sc.monday, sc.saturday), week: slotsFromBlocks(sc.monday), weekend: slotsFromBlocks(sc.saturday) });
      t.draft[v] = d;
    }
    t.setup = Object.values(rooms).some(x => x.schedule);
    t.winDraft = this._winOn(t.auto?.variables);   // off until the user ticks it
    t.dirty = !t.setup;
    this._tmr = t; this._tmrBusy = false;
    this._render(); this._renderTimer();
  }
  async _fetchAuto() {   // the automation as Home Assistant has it right now. null only when it doesn't exist yet (404)
    try { return await this._hass.callApi('GET', 'config/automation/config/' + this._tmrAutoId()); }
    catch (e) {
      if (e?.status_code === 404) return null;
      const err = new Error('Could not read the radiator automation: ' + (e?.error || e?.message || 'unknown error')); err.status = e?.status_code; throw err;
    }
  }
  async _tmrRefresh() {
    if (this._refreshing || !this._tmr || this._tmr.saving || this._tmr.ro) return;
    this._refreshing = true;
    try { this._tmr.auto = await this._fetchAuto(); this._render(); } catch (e) { /* keep what we have; every write reads it again first */ }
    this._refreshing = false;
  }
  _winOn(v) { return v?.window_setback === true && Object.keys(v.rooms || {}).length > 0; }   // ticked in the Schedule (1.0.0 could switch it on from Boost or Away alone)
  _roomToday(v) {
    const t = this._tmr; if (!t || !t.setup || !t.draft[v]?.use) return [];
    const d = t.draft[v], wd = new Date().getDay();
    return (d.split && (wd === 0 || wd === 6) ? d.weekend : d.week).filter(x => x.on);
  }
  _tmrStatus(v) {
    const t = this._tmr, h = this._hass; if (!t) return 'Loading…';
    if (!t.setup) return 'Not set up yet';
    const a = h.states[this._tmrAutoEnt()];
    if (a && a.state === 'off') return 'Timer paused: radiators keep their own settings';
    const d = t.draft[v], st = h.states[v], name = this._rname(this._cfg.radiators.find(r => r.entity === v) || { entity: v });
    if (!d.use) return `${name} does not use the timer`;
    if (!st || st.state === 'off') return `${name} is switched Off, so the timer leaves it alone`;
    const today = this._roomToday(v), n = new Date(), m = n.getHours() * 60 + n.getMinutes();
    const cur = today.find(x => toMin(x.from) <= m && m < toMin(x.to));
    if (cur) return `${name}: warm now (${fmt(d.warm)}°) until ${cur.to}`;
    const nx = today.find(x => toMin(x.from) > m);
    return nx ? `${name}: ${fmt(d.setback)}° now · warms to ${fmt(d.warm)}° at ${nx.from}` : `${name}: ${fmt(d.setback)}° now · no more warm times today`;
  }
  _tmrDot() {
    const t = this._tmr; if (!t || !t.setup) return '';
    const a = this._hass.states[this._tmrAutoEnt()], on = !a || a.state !== 'off';
    return `<i class="tdot${on ? ' on' : ''}" title="${on ? 'Timer on' : 'Timer paused'}"></i>`;
  }
  _renderTimerStatus() {
    const hb = this.shadowRoot?.querySelector('.hset'); if (hb && this._tmr) { const o = hb.querySelector('.tdot'); const n = this._tmrDot(); if (o) o.outerHTML = n || ''; else if (n) hb.insertAdjacentHTML('beforeend', n); }
    const el = this.shadowRoot?.querySelector('.timer'); if (!el || !this._tmr) return;
    const st = el.querySelector('.tstat'); if (st) st.textContent = this._tmrStatus(this._tmr.sel);
    const sw = el.querySelector('.tsw'); const a = this._hass.states[this._tmrAutoEnt()];
    if (sw) { const on = a ? a.state === 'on' : false; sw.classList.toggle('on', on); sw.setAttribute('aria-checked', on); sw.querySelector('span').textContent = on ? 'On' : 'Paused'; sw.hidden = !a; }
  }
  _renderTimer() {
    const el = this.shadowRoot?.querySelector('.timer'); if (!el) return;
    const t = this._tmr;
    if (!t) { el.innerHTML = ''; return; }
    const ro = t.ro, v = t.sel, d = t.draft[v], list = this._cfg.radiators;
    const rows = (key, label) => `<div class="tgrp">${label ? `<div class="tgl">${label}</div>` : ''}${d[key].map((x, i) => `
      <div class="trow${x.on ? '' : ' dis'}"><label class="tck"><input type="checkbox" data-t="on" data-g="${key}" data-i="${i}" ${x.on ? 'checked' : ''} ${ro || !d.use ? 'disabled' : ''}><span>${SLOTS[i][1]}</span></label>
        <input type="time" step="300" data-t="from" data-g="${key}" data-i="${i}" value="${x.from}" ${ro || !x.on || !d.use ? 'disabled' : ''} aria-label="${SLOTS[i][1]} start">
        <span class="tto">to</span>
        <input type="time" step="300" data-t="to" data-g="${key}" data-i="${i}" value="${x.to === '24:00' ? '23:59' : x.to}" ${ro || !x.on || !d.use ? 'disabled' : ''} aria-label="${SLOTS[i][1]} end"></div>`).join('')}</div>`;
    const temp = (k, label, hint) => `<div class="ttemp"><span><b>${label}</b><small>${hint}</small></span><span class="tstep"><button data-a="tt" data-k="${k}" data-d="-1" ${ro || !d.use ? 'disabled' : ''} aria-label="${label} colder">${svg('minus')}</button><b>${fmt(d[k])}°</b><button data-a="tt" data-k="${k}" data-d="1" ${ro || !d.use ? 'disabled' : ''} aria-label="${label} warmer">${svg('plus')}</button></span></div>`;
    const chips = list.map((r, i) => { const dd = t.draft[r.entity], off = this._hass.states[r.entity]?.state === 'off';
      return `<button class="troom${r.entity === v ? ' on' : ''}${dd.use ? '' : ' nouse'}" data-a="tsel" data-e="${esc(r.entity)}" style="--vc:${esc(vcol(r, i))}"><i>${i + 1}</i>${esc(this._rname(r))}${!dd.use ? '<small>no timer</small>' : off ? '<small>off</small>' : ''}</button>`; }).join('');
    const others = list.filter(r => r.entity !== v);
    const name = esc(this._rname(list.find(r => r.entity === v)));
    const editor = `<div class="trooms" role="tablist">${chips}</div>
      <div class="tstat">${esc(this._tmrStatus(v))}</div>
      <label class="tuse"><input type="checkbox" data-t="use" ${d.use ? 'checked' : ''} ${ro ? 'disabled' : ''}><span><b>${name} uses the timer</b><small>Untick to keep this radiator out of the timer completely</small></span></label>
      <div class="tedit${d.use ? '' : ' dis'}">
      <div class="tdays"><button data-a="tsplit" data-v="0" class="${d.split ? '' : 'on'}" ${ro || !d.use ? 'disabled' : ''}>Every day</button><button data-a="tsplit" data-v="1" class="${d.split ? 'on' : ''}" ${ro || !d.use ? 'disabled' : ''}>Weekdays + weekends</button></div>
      ${d.split ? rows('week', 'Monday to Friday') + rows('weekend', 'Saturday and Sunday') : rows('week', '')}
      ${temp('warm', 'Warm', 'during the times above')}${temp('setback', 'Set-back', 'the rest of the day')}
      ${others.length && !ro ? `<div class="tcopy"><select data-t="copy" aria-label="Copy times from another radiator"><option value="">Same times as…</option>${others.map(r => `<option value="${esc(r.entity)}">${esc(this._rname(r))}</option>`).join('')}</select><button class="tbtn2" data-a="tcopyall">Use these times for every radiator</button></div>` : ''}
      </div>
      ${list.some(r => r.window) ? `<label class="tuse"><input type="checkbox" data-a="awin" ${t.winDraft ? 'checked' : ''} ${ro ? 'disabled' : ''}><span><b>Turn down while a window is open</b><small>After a window has been open for 1 minute its radiator drops to ${fmt(this._vars().frost)}°, and goes back when it is shut. For every radiator with a window sensor.</small></span></label>` : ''}
      <div class="tnote">A radiator switched Off on the card is always left alone, whatever its times. The timer is saved in Home Assistant, so it keeps running when no screen is open.</div>`;
    const foot = ro ? `<div class="tnote">${t.setup ? 'Only an admin can change the schedule.' : 'Ask an admin to set up the timer: it needs to save schedules and an automation in Home Assistant.'}</div><div class="tsave"><button class="tbtn2" data-a="tclose">Close</button></div>`
      : `<div class="tsave"><button class="tbtn${t.saving ? ' busy' : ''}" data-a="tsave" ${t.dirty && !t.saving ? '' : 'disabled'}>${t.saving ? '<i class="spin"></i>Saving…' : t.setup ? 'Save' : 'Set up timer'}</button><button class="tbtn2" data-a="tclose" ${t.saving ? 'disabled' : ''}>Cancel</button><span class="tmsg${t.saving ? ' busy' : ''}" aria-live="polite">${esc(t.saving ? t.step || 'Saving…' : t.err || (t.setup ? '' : 'Saves one Schedule helper per radiator and one automation in Home Assistant'))}</span></div>`;
    const fi = this._tmrOpen && !this._tmrWasOpen ? ' fi' : '';   // fade only when the dialog opens, not on every redraw
    this._tmrWasOpen = this._tmrOpen;
    el.innerHTML = `${this._cfg.show_header ? '' : `<button class="topen" data-a="topen">${svg('gear')}${t.setup ? 'Schedule' : 'Set up timer'}</button>`}
      ${this._tmrOpen ? `<div class="tdlg${fi}" role="dialog" aria-modal="true" aria-label="Schedule"><div class="tbox">
        <div class="thead"><b>${svg('clock')} Schedule</b><span class="thr">${t.setup ? `<button class="tsw" role="switch" data-a="tsw" hidden ${ro ? 'disabled' : ''}><i></i><span>Off</span></button>` : ''}<button class="tx" data-a="tclose" aria-label="Close" ${t.saving ? 'disabled' : ''}>×</button></span></div>
        <div class="tbody">${editor}</div>${foot}</div></div>` : ''}`;
    if (!el._wired) {
      el._wired = true;
      el.addEventListener('change', e => {
        const x = e.target; if (!x.dataset.t || !this._tmr) return;
        const tt = this._tmr, dd = tt.draft[tt.sel];
        if (x.dataset.t === 'use') { dd.use = x.checked; }
        else if (x.dataset.t === 'copy') { const src = tt.draft[x.value]; if (!src) return; Object.assign(dd, JSON.parse(JSON.stringify({ split: src.split, week: src.week, weekend: src.weekend, warm: src.warm, setback: src.setback }))); }
        else { const sl = dd[x.dataset.g][+x.dataset.i]; if (x.dataset.t === 'on') sl.on = x.checked; else sl[x.dataset.t] = x.value === '23:59' ? '24:00' : x.value; }
        tt.dirty = true; tt.err = '';
        if (['on', 'use', 'copy'].includes(x.dataset.t)) this._renderTimer(); else this._tmrDirtyUi();
      });
    }
    this._renderTimerStatus();
  }
  _tmrDirtyUi() { const b = this.shadowRoot.querySelector('.timer [data-a=tsave]'); if (b) b.disabled = false; const m = this.shadowRoot.querySelector('.timer .tmsg'); if (m) m.textContent = this._tmr.err || ''; }
  _tmrCheck() {
    for (const r of this._cfg.radiators) {
      const d = this._tmr.draft[r.entity]; if (!d.use) continue;
      const nm = this._rname(r);
      for (const key of d.split ? ['week', 'weekend'] : ['week']) {
        const on = d[key].filter(x => x.on);
        for (const x of on) if (toMin(x.from) >= toMin(x.to)) return [r.entity, `${nm}, ${SLOTS[d[key].indexOf(x)][1]}: the end time must be after the start time`];
        for (let i = 1; i < on.length; i++) if (toMin(on[i].from) < toMin(on[i - 1].to)) return [r.entity, `${nm}: two times overlap, make each one start after the one before ends`];
      }
      if (d.setback >= d.warm) return [r.entity, `${nm}: Set-back should be cooler than Warm`];
    }
    return null;
  }
  async _tmrSave() {
    const t = this._tmr, h = this._hass;
    const bad = this._tmrCheck(); if (bad) { t.sel = bad[0]; t.err = bad[1]; this._renderTimer(); return; }
    if (t.saving) return;
    const step = txt => { t.step = txt; const m = this.shadowRoot.querySelector('.timer .tmsg'); if (m) m.textContent = txt; };
    t.saving = true; t.err = ''; t.step = 'Saving…'; this._renderTimer();
    try {
      const rooms = {}, todo = this._cfg.radiators.filter(r => t.draft[r.entity].use || t.sched[r.entity]);
      let n = 0;
      for (const r of this._cfg.radiators) {
        const v = r.entity, d = t.draft[v];
        if (d.use || t.sched[v]) step(`Saving the schedule for ${this._rname(r)} (${++n} of ${todo.length})…`);
        if (!d.use && !t.sched[v]) { rooms[v] = { use: false, warm: d.warm, setback: d.setback }; continue; }
        const wk = blocksFromSlots(d.week), we = blocksFromSlots(d.split ? d.weekend : d.week);
        const days = {}; DAYS.forEach((dd, i) => days[dd] = i < 5 ? wk : we);
        const name = this._schedName(r);   // follows a renamed room
        t.sched[v] = t.sched[v] ? await h.callWS({ type: 'schedule/update', schedule_id: t.sched[v].id, name, icon: 'mdi:radiator', ...days })
          : await h.callWS({ type: 'schedule/create', name, icon: 'mdi:radiator', ...days });
        let sid = this._schedEnt(v);
        for (let k = 0; k < 20 && !h.states[sid]; k++) { await new Promise(res => setTimeout(res, 250)); sid = this._schedEnt(v); }
        rooms[v] = { use: d.use, warm: d.warm, setback: d.setback, schedule_id: t.sched[v].id, schedule: sid };
      }
      step('Saving the automation…');
      await this._postAuto(() => ({ rooms, window_setback: t.winDraft }));
      t.setup = Object.values(rooms).some(x => x.schedule); t.dirty = false; t.err = '';
      step('Setting the radiators…');
      await this._applyAll(Object.keys(rooms).filter(v => rooms[v].use && rooms[v].schedule));   // radiators kept out of the timer are left alone
      this._toast('Schedule saved'); this._tmrOpen = false;
    } catch (e) { t.err = 'Could not save: ' + (e?.message || e?.error || 'unknown error'); }
    t.saving = false; t.step = '';
    this._render(); this._renderTimer();
  }
  _tmrTemp(k, dir) { const d = this._tmr.draft[this._tmr.sel]; d[k] = Math.min(30, Math.max(5, Math.round((d[k] + dir * 0.5) * 2) / 2)); this._tmr.dirty = true; this._tmr.err = ''; this._renderTimer(); }

  /* ---------- one automation does it all: timer, away, boost, window ----------
     Its variables are the saved state; the card writes them, Home Assistant runs them.
     Priority for a radiator that is not Off: window open > away > boost > timer > its temperature from before. */
  _vars() {
    const v = this._tmr?.auto?.variables || {};
    return { rooms: v.rooms || {}, frost: num(v.frost) ?? 7, away_until: v.away_until || '', boosts: { ...(v.boosts || {}) }, restore: { ...(v.restore || {}) }, window_setback: this._winOn(v) };
  }
  _awayOn() { const u = this._vars().away_until; return !!u && Date.parse(u) > Date.now(); }
  _awayText() {
    const d = new Date(this._vars().away_until);
    return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  _boostOf(v) {
    if (!this._tmr) return null;
    const b = this._vars().boosts[v]; if (!b) return null;
    const ms = Date.parse(b.until) - Date.now(); if (ms <= 0) return null;
    const m = Math.ceil(ms / 60000);
    return { ...b, left: m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' m' : ''}`.trim() : `${m} m` };
  }
  _desired(v, vars) {   // the same rule as the automation, so the card can apply it straight away
    const h = this._hass, r = vars.rooms[v] || {}, w = this._cfg.radiators.find(x => x.entity === v)?.window;
    if (vars.window_setback && w && h.states[w]?.state === 'on') return vars.frost;
    if (vars.away_until && Date.parse(vars.away_until) > Date.now()) return vars.frost;
    const b = vars.boosts[v]; if (b && Date.parse(b.until) > Date.now()) return b.temp;
    if (r.use && r.schedule) return h.states[r.schedule]?.state === 'on' ? r.warm : r.setback;
    if (vars.restore[v] != null) return vars.restore[v];
    return null;
  }
  async _applyAll(only, vars = this._vars()) {
    const h = this._hass;
    for (const r of this._cfg.radiators) {
      const v = r.entity, st = h.states[v]; if (only && !only.includes(v)) continue;
      if (!st || ['off', 'unavailable', 'unknown'].includes(st.state)) continue;
      const t = this._desired(v, vars);
      if (t != null && num(st.attributes.temperature) !== t) await h.callService('climate', 'set_temperature', { entity_id: v, temperature: t });
    }
  }
  async _postAuto(fn) {   // fn(current variables) -> the change. Returns the variables from before the change
    const t = this._tmr, h = this._hass, now = Date.now();
    t.auto = await this._fetchAuto();   // never write back an old copy: another screen may have changed it since
    const before = this._vars(), vars = { ...before, ...fn(before) };
    vars.boosts = { ...vars.boosts };
    for (const [v, b] of Object.entries(vars.boosts)) if (Date.parse(b.until) <= now) delete vars.boosts[v];
    if (vars.away_until && Date.parse(vars.away_until) <= now) vars.away_until = '';
    vars.restore = Object.fromEntries(Object.entries(vars.restore || {}).filter(([v]) => vars.away_until || vars.boosts[v]));   // used once, then dropped
    const valves = this._cfg.radiators.map(r => r.entity);
    const windows = Object.fromEntries(this._cfg.radiators.filter(r => r.window).map(r => [r.entity, r.window]));
    const at = iso => `{{ now() >= as_datetime('${iso}') }}`;
    const triggers = [];
    for (const [v, r] of Object.entries(vars.rooms)) if (r.use && r.schedule) triggers.push({ trigger: 'state', entity_id: r.schedule, from: 'off', to: 'on', id: 'timer|' + v }, { trigger: 'state', entity_id: r.schedule, from: 'on', to: 'off', id: 'timer|' + v });
    for (const [v, b] of Object.entries(vars.boosts)) triggers.push({ trigger: 'template', value_template: at(b.until), id: 'boostend|' + v });
    if (vars.away_until) triggers.push({ trigger: 'template', value_template: at(vars.away_until), id: 'awayend|' });
    if (vars.window_setback) for (const [v, w] of Object.entries(windows)) triggers.push({ trigger: 'state', entity_id: w, to: 'on', for: { minutes: 1 }, id: 'winopen|' + v }, { trigger: 'state', entity_id: w, from: 'on', to: 'off', id: 'winclose|' + v });
    const cfg = { id: this._tmrAutoId(), alias: this._cfg.timer_name,
      description: 'Made by the Radiator Card: timer, away, boost and window-open for these radiators. Radiators that are Off are left alone. Change it from the card, not here (the card rewrites it).',
      mode: 'parallel', max: 50,
      variables: { ...vars, valves, windows },
      triggers, conditions: [],
      actions: [
        { variables: { kind: "{{ trigger.id.split('|')[0] }}", valve: "{{ trigger.id.split('|')[1] }}" } },
        { if: [{ condition: 'template', value_template: "{{ kind == 'winopen' and states(valve) not in ['off', 'unavailable', 'unknown'] }}" }], then: [{ action: 'scene.create', data: { scene_id: "{{ 'radiator_card_window_' ~ valve | replace('.', '_') }}", snapshot_entities: ['{{ valve }}'] } }] },
        { repeat: { for_each: "{{ valves if kind == 'awayend' else [valve] }}", sequence: [
          { variables: {
              v: '{{ repeat.item }}',
              r: '{{ rooms.get(repeat.item, {}) }}',
              win: "{{ window_setback and repeat.item in windows and is_state(windows[repeat.item], 'on') }}",
              away: "{{ away_until != '' and now() < as_datetime(away_until) }}",
              boost: "{{ repeat.item in boosts and now() < as_datetime(boosts[repeat.item].until) }}" } },
          { variables: {
              timer: "{{ r.get('use', false) and r.get('schedule', '') != '' }}" } },
          { variables: {
              desired: "{% if win or away %}{{ frost }}{% elif boost %}{{ boosts[v].temp }}{% elif timer %}{{ r.warm if is_state(r.schedule, 'on') else r.setback }}{% elif kind != 'winclose' and v in restore %}{{ restore[v] }}{% else %}none{% endif %}" } },
          { if: [{ condition: 'template', value_template: "{{ states(v) not in ['off', 'unavailable', 'unknown'] }}" }], then: [
            { if: [{ condition: 'template', value_template: "{{ desired != 'none' }}" }],
              then: [{ action: 'climate.set_temperature', target: { entity_id: '{{ v }}' }, data: { temperature: '{{ desired | float }}' } }],
              else: [{ if: [{ condition: 'template', value_template: "{{ kind == 'winclose' and ('scene.radiator_card_window_' ~ v | replace('.', '_')) in states.scene | map(attribute='entity_id') | list }}" }], then: [{ action: 'scene.turn_on', target: { entity_id: "{{ 'scene.radiator_card_window_' ~ v | replace('.', '_') }}" }, continue_on_error: true }] }] }] },
          { if: [{ condition: 'template', value_template: "{{ kind == 'winclose' and ('scene.radiator_card_window_' ~ v | replace('.', '_')) in states.scene | map(attribute='entity_id') | list }}" }],
            then: [{ action: 'scene.delete', target: { entity_id: "{{ 'scene.radiator_card_window_' ~ v | replace('.', '_') }}" }, continue_on_error: true }] }] } }] };
    await h.callApi('POST', 'config/automation/config/' + this._tmrAutoId(), cfg);
    t.auto = cfg;
    return before;
  }
  _restoreFor(vals, vars) {   // remember the temperature of rooms that don't use the timer, to go back to later
    const out = { ...vars.restore }, now = Date.now();
    for (const v of vals) { const r = vars.rooms[v], st = this._hass.states[v], b = vars.boosts[v]; if (!(r?.use && r?.schedule) && st && num(st.attributes.temperature) != null && !(b && Date.parse(b.until) > now)) out[v] = num(st.attributes.temperature); }
    return out;
  }
  async _boostStart(v, mins) {
    this._boostPick = null;
    try {
      const temp = Math.max(num(this._cfg.boost_temp) || 24, (num(this._hass.states[v]?.attributes.temperature) || 0) + 1);
      await this._postAuto(c => ({ boosts: { ...c.boosts, [v]: { until: new Date(Date.now() + mins * 60000).toISOString(), temp } }, restore: this._restoreFor([v], c) }));
      await this._applyAll([v]);
      this._toast(`Boosting to ${fmt(temp)}° for ${mins < 60 ? mins + ' minutes' : mins / 60 + (mins === 60 ? ' hour' : ' hours')}`);
    } catch (e) { this._toast('Could not start the boost: ' + (e?.message || 'unknown error')); }
    this._render();
  }
  async _boostStop(v) {
    try {
      const before = await this._postAuto(c => { const boosts = { ...c.boosts }; delete boosts[v]; return { boosts }; });
      await this._applyAll([v], { ...this._vars(), restore: before.restore });   // back to the temperature from before the boost, once
      this._toast('Boost stopped');
    }
    catch (e) { this._toast('Could not stop the boost: ' + (e?.message || 'unknown error')); }
    this._render();
  }
  _renderAway() {
    const host = this.shadowRoot?.querySelector('.awayhost'); if (!host) return;
    if (!this._awayOpen) { host.innerHTML = ''; this._awayWasOpen = false; return; }
    const fi = this._awayWasOpen ? '' : ' fi'; this._awayWasOpen = true;
    if (!this._awayDraft) { const d = new Date(Date.now() + 86400000 * 7), p2 = n => String(n).padStart(2, '0'); this._awayDraft = { frost: this._vars().frost, date: `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, time: '17:00' }; }   // local date (toISOString gave the UTC day: wrong in the Americas)
    const f = this._awayDraft;
    host.innerHTML = `<div class="tdlg${fi}" role="dialog" aria-modal="true" aria-label="Away"><div class="tbox">
      <div class="thead"><b>${svg('bag')} Away</b><button class="tx" data-a="awayx" aria-label="Close">×</button></div>
      <div class="tbody">
        <div class="tnote" style="font-size:13.5px">Every radiator goes down to frost protection until you are back. The timer and boosts wait, then everything goes back to normal by itself.</div>
        <div class="ttemp"><span><b>Back on</b><small>the radiators warm up again at this time</small></span><span class="awhen"><input type="date" class="ad" value="${f.date}"><input type="time" class="at" step="300" value="${f.time}"></span></div>
        <div class="ttemp"><span><b>Frost protection</b><small>keeps the pipes safe while you are away</small></span><span class="tstep"><button data-a="aft" data-d="-1" aria-label="Colder">${svg('minus')}</button><b>${fmt(f.frost)}°</b><button data-a="aft" data-d="1" aria-label="Warmer">${svg('plus')}</button></span></div>
        <div class="tnote">Radiators switched Off stay off.</div>
      </div>
      <div class="tsave"><button class="tbtn" data-a="awaygo">Start away</button><button class="tbtn2" data-a="awayx">Cancel</button><span class="tmsg">${esc(f.err || '')}</span></div></div></div>`;
    host.querySelector('.ad').addEventListener('change', e => f.date = e.target.value);
    host.querySelector('.at').addEventListener('change', e => f.time = e.target.value);
  }
  async _awayStart() {
    const f = this._awayDraft, until = new Date(`${f.date}T${f.time || '17:00'}:00`);
    if (!(until > new Date())) { f.err = 'Pick a time in the future'; this._renderAway(); return; }
    try {
      await this._postAuto(c => ({ away_until: until.toISOString(), frost: f.frost, restore: this._restoreFor(this._cfg.radiators.map(r => r.entity), c) }));
      await this._applyAll();
      this._awayOpen = false; this._awayDraft = null; this._toast('Away is on');
    } catch (e) { f.err = 'Could not save: ' + (e?.message || 'unknown error'); this._renderAway(); return; }
    this._render();
  }
  async _awayEnd() {
    try {
      const before = await this._postAuto(() => ({ away_until: '' }));
      await this._applyAll(null, { ...this._vars(), restore: before.restore });
      this._toast('Welcome back: radiators are back to normal');
    }
    catch (e) { this._toast('Could not end away: ' + (e?.message || 'unknown error')); }
    this._render();
  }

  _click(e) {
    if (e.target.classList?.contains('tdlg')) { (e.target.querySelector('[data-a=tclose]') || e.target.querySelector('[data-a=awayx]'))?.click(); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const { a, e: eid, m } = b.dataset;
    if (a === 'up') this._step(eid, 1);
    else if (a === 'dn') this._step(eid, -1);
    else if (a === 'mode') this._mode(eid, m);
    else if (a === 'bpick') { this._boostPick = eid || null; this._render(); }
    else if (a === 'bgo') this._boostStart(eid, +m);
    else if (a === 'bstop') this._boostStop(eid);
    else if (a === 'away') { this._awayOpen = true; this._renderAway(); }
    else if (a === 'awayend') this._awayEnd();
    else if (a === 'awaygo') this._awayStart();
    else if (a === 'awayx') { this._awayOpen = false; this._renderAway(); }
    else if (a === 'aft') { const f = this._awayDraft; f.frost = Math.min(15, Math.max(5, f.frost + +b.dataset.d * 0.5)); this._renderAway(); }
    else if (a === 'awin') { this._tmr.winDraft = !this._tmr.winDraft; this._tmr.dirty = true; this._renderTimer(); }
    else if (a === 'lock') this._call('switch', 'toggle', { entity_id: eid });
    else if (a === 'more') this._more(eid);
    else if (a === 'alloff') this._allOff();
    else if (a === 'tt') this._tmrTemp(b.dataset.k, +b.dataset.d);
    else if (a === 'tsplit') { const v = b.dataset.v === '1', d = this._tmr.draft[this._tmr.sel]; if (d.split !== v) { d.split = v; this._tmr.dirty = true; this._renderTimer(); } }
    else if (a === 'tsel') { this._tmr.sel = eid; this._renderTimer(); }
    else if (a === 'tcopyall') { const t = this._tmr, src = JSON.stringify(t.draft[t.sel]); for (const r of this._cfg.radiators) if (r.entity !== t.sel) { const use = t.draft[r.entity].use; t.draft[r.entity] = JSON.parse(src); t.draft[r.entity].use = use; } t.dirty = true; this._toast('Copied to every radiator: press Save to keep it'); this._renderTimer(); }
    else if (a === 'tsave') this._tmrSave();
    else if (a === 'topen') { this._tmrSnap = JSON.stringify(this._tmr.draft); this._tmrOpen = true; this._renderTimer(); }
    else if (a === 'tclose' && this._tmr?.saving) return;
    else if (a === 'tclose') { if (this._tmrSnap && this._tmr.sched) { this._tmr.draft = JSON.parse(this._tmrSnap); this._tmr.dirty = false; this._tmr.err = ''; } this._tmrOpen = false; this._renderTimer(); }
    else if (a === 'tsw') { const ent = this._tmrAutoEnt(); if (ent) this._call('automation', this._hass.states[ent].state === 'on' ? 'turn_off' : 'turn_on', { entity_id: ent }); }
  }
}

const CSS = `
:host{--rc-warm:#ff7a2f;--rc-r:18px}
ha-card{overflow:hidden}
.wrap{padding:16px;display:flex;flex-direction:column;gap:14px;color:var(--primary-text-color)}
button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.ic{width:16px;height:16px;fill:currentColor;flex:none}
.head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.title{font-size:20px;font-weight:600;letter-spacing:-.01em}
.sum{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:13px;color:var(--secondary-text-color);margin-top:2px}
.sum .hot{color:var(--rc-warm);font-weight:600;display:inline-flex;align-items:center;gap:3px}
.sum .hot .ic{width:14px;height:14px}
.alloff{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--divider-color,#8883);background:transparent;border-radius:999px;padding:7px 14px;font-size:13px;font-weight:500}
.hbtns{display:flex;gap:8px;flex-wrap:wrap}
.hset{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--divider-color,#8883);background:transparent;border-radius:999px;padding:7px 14px;font-size:13px;font-weight:500}
.hset .ic{width:16px;height:16px}.hset:disabled{opacity:.5;cursor:default}
.alloff.armed{background:#e5484d;border-color:#e5484d;color:#fff}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}
.tile{position:relative;border-radius:var(--rc-r);padding:12px 12px 10px;background:color-mix(in srgb,var(--c) 7%,var(--ha-card-background,var(--card-background-color,#fff)));border:1px solid color-mix(in srgb,var(--c) 22%,transparent);display:flex;flex-direction:column;gap:8px;min-width:0;transition:background .3s,border-color .3s}
.tile.off{--c:#8a94a6}
.tile.heat{box-shadow:0 0 0 1px color-mix(in srgb,var(--c) 30%,transparent),0 8px 24px -10px color-mix(in srgb,var(--c) 60%,transparent)}
.top{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:22px}
.nm{font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vb{display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:var(--vc);color:#fff;font-style:normal;font-size:10.5px;font-weight:700;margin-right:6px;vertical-align:1px}
.flame{color:var(--rc-warm);display:flex}
.flame .ic{width:20px;height:20px;animation:fl 1.4s ease-in-out infinite;transform-origin:50% 90%}
@keyframes fl{0%,100%{transform:scale(1) rotate(-2deg)}50%{transform:scale(1.12,1.06) rotate(3deg);opacity:.85}}
@media (prefers-reduced-motion:reduce){.flame .ic{animation:none}.spin{animation-duration:2.4s}}
.dialwrap{position:relative;width:min(100%,190px);margin:0 auto;aspect-ratio:1}
.dial{all:unset;cursor:pointer;position:absolute;inset:0;display:block;border-radius:50%}
.dial:focus-visible{outline:2px solid var(--c);outline-offset:2px}
.dial svg{width:100%;height:100%;overflow:visible}
.track{fill:none;stroke:color-mix(in srgb,var(--primary-text-color) 11%,transparent);stroke-width:9;stroke-linecap:round}
.val{fill:none;stroke-width:9;stroke-linecap:round;transition:d .3s}
.ticks line{stroke:color-mix(in srgb,var(--primary-text-color) 30%,transparent);stroke-width:1.4;stroke-linecap:round}
.cur{fill:var(--ha-card-background,var(--card-background-color,#fff));stroke:var(--primary-text-color);stroke-width:2.2}
.knob{fill:#fff;stroke:var(--c);stroke-width:3.4;filter:drop-shadow(0 1px 2px #0004)}
.mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;padding-bottom:6%}
.now{font-size:clamp(28px,9cqi,40px);font-weight:600;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}
.dialwrap{container-type:inline-size}
.now{font-size:21cqi}
.now i{font-style:normal;font-weight:400;opacity:.55}
.set{font-size:7.6cqi;color:var(--secondary-text-color);margin-top:4px}
.set b{color:var(--c);font-weight:700}
.set.pend b{animation:pu .7s ease-in-out infinite alternate}
@keyframes pu{to{opacity:.45}}
.tile.off .now{opacity:.55}
.pm{position:absolute;bottom:0;width:22%;aspect-ratio:1;border-radius:50%;border:1px solid color-mix(in srgb,var(--c) 30%,transparent);background:var(--ha-card-background,var(--card-background-color,#fff));display:grid;place-items:center;box-shadow:0 2px 6px #0002;transition:transform .1s}
.pm:active{transform:scale(.92)}
.pm:disabled{opacity:.35;cursor:default;box-shadow:none}
.pm .ic{width:55%;height:55%}
.minus{left:4%}.plus{right:4%}
.modes{display:flex;background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);border-radius:999px;padding:3px}
.modes button{flex:1;border:0;background:transparent;border-radius:999px;padding:5px 0;font-size:12.5px;font-weight:500;color:var(--secondary-text-color)}
.modes button.on{background:var(--ha-card-background,var(--card-background-color,#fff));color:var(--primary-text-color);box-shadow:0 1px 3px #0003}
.chips{display:flex;flex-wrap:wrap;gap:5px;min-height:0}
.chips:empty{display:none}
.chip{display:inline-flex;align-items:center;gap:4px;font-size:12px;padding:3px 8px 3px 6px;border-radius:999px;background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);color:var(--secondary-text-color);border:0}
.chip .ic{width:13px;height:13px}
.chip.btn{border:1px solid var(--divider-color,#8883);background:transparent}
.chip.boost{background:var(--rc-warm);border-color:var(--rc-warm);color:#fff}
.chip.locked{color:var(--primary-text-color);border-color:var(--primary-text-color)}
.chip.win{background:#3d9bff22;color:#2f86e8;font-weight:600}
.chip.low{background:#e5484d22;color:#e5484d;font-weight:600}
.gone{opacity:.7}
.gonemsg{display:flex;flex-direction:column;align-items:center;gap:4px;padding:30px 0;color:var(--secondary-text-color);text-align:center}
.gonemsg .ic{width:26px;height:26px}
.gonemsg small{font-size:11px;opacity:.7;word-break:break-all}
.today{--c:var(--rc-warm);background:var(--ha-card-background,var(--card-background-color,#fff));border-color:var(--divider-color,#8883)}
.tsub{font-size:11.5px;color:var(--secondary-text-color);text-align:right}
.today .top{flex-wrap:wrap}.today .nm{flex:none}
.tl{display:grid;grid-template-columns:minmax(200px,300px) minmax(0,1fr);gap:18px;align-items:center}
.clock{position:relative;width:100%;max-width:300px;aspect-ratio:1;margin:0 auto}
.clock svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.clock text{fill:var(--secondary-text-color);font-size:11px;text-anchor:middle;font-family:inherit}
.tk{stroke:color-mix(in srgb,var(--primary-text-color) 22%,transparent);stroke-width:1}
.tk3{stroke:color-mix(in srgb,var(--primary-text-color) 55%,transparent);stroke-width:2}
.rt{fill:none;stroke:color-mix(in srgb,var(--primary-text-color) 8%,transparent)}
.ra{fill:none;stroke-linecap:butt}
.hand{stroke:var(--primary-text-color);stroke-width:2.5;stroke-linecap:round}
.handdot{fill:var(--primary-text-color)}
.cc{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center;padding:0 30%}
.cc b{font-size:clamp(18px,7cqi,28px);font-weight:600;font-variant-numeric:tabular-nums}
.clock{container-type:inline-size}.cc b{font-size:11cqi}
.clock.lots .cc small{display:none}.clock.lots .cc b{font-size:7.5cqi}
.clock.many .cc b{font-size:8.5cqi}.clock.many .cc small{font-size:3.6cqi}.clock.many .cc{padding:0 34%}
.cc small{color:var(--secondary-text-color);font-size:4.4cqi;text-transform:uppercase;letter-spacing:.05em;line-height:1.2}
.leg{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px;min-width:0;align-content:center}
.leg li{display:flex;gap:9px;align-items:center;background:color-mix(in srgb,var(--primary-text-color) 5%,transparent);border-radius:12px;padding:6px 9px;min-width:0}
.leg li.dim{opacity:.55}
.leg .ring{flex:none;width:24px;height:24px;box-sizing:border-box;border-radius:50%;border:var(--rw) solid var(--vc,var(--rc-warm));display:grid;place-items:center;font-size:11px;font-weight:700}
.leg li.dim .ring{opacity:.6}
.leg li>div{min-width:0}
.leg b{display:flex;align-items:center;gap:4px;font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.leg .lf{width:14px;height:14px;color:var(--rc-warm)}
.leg small{display:block;color:var(--secondary-text-color);font-size:12px;line-height:1.3}
.leg small em{font-style:normal;font-weight:600;color:var(--primary-text-color)}
@media (max-width:600px){.tl{grid-template-columns:1fr}.clock{max-width:260px}}
.rplan{fill:none;stroke-opacity:.3;stroke-linecap:butt}
.trooms{display:flex;gap:6px;flex-wrap:wrap}
.troom{flex:none;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--divider-color,#8883);background:transparent;border-radius:999px;padding:5px 12px 5px 5px;font-size:13px;font-weight:500;white-space:nowrap}
.troom i{width:20px;height:20px;border-radius:50%;background:var(--vc);color:#fff;display:grid;place-items:center;font-style:normal;font-size:11px;font-weight:700}
.troom small{font-size:11px;color:var(--secondary-text-color)}
.troom.on{border-color:var(--vc);background:color-mix(in srgb,var(--vc) 14%,transparent);font-weight:600}
.troom.nouse i{opacity:.45}
.tuse{display:flex;gap:10px;align-items:flex-start;cursor:pointer}
.tuse input{width:18px;height:18px;accent-color:var(--rc-warm);margin:2px 0 0}
.tuse span{display:flex;flex-direction:column}.tuse small{font-size:12px;color:var(--secondary-text-color)}
.tedit{display:flex;flex-direction:column;gap:12px}.tedit.dis{opacity:.45}
.tcopy{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.tcopy select{font:inherit;font-size:13.5px;color:var(--primary-text-color);background:transparent;border:1px solid var(--divider-color,#8883);border-radius:999px;padding:7px 12px}
.tcopy .tbtn2{font-size:13px;padding:7px 12px}
.awayban{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;background:color-mix(in srgb,#3d8bff 12%,transparent);border:1px solid color-mix(in srgb,#3d8bff 30%,transparent)}
.awayban>.ic{width:22px;height:22px;color:#3d8bff}
.awayban span{flex:1;display:flex;flex-direction:column;min-width:0}.awayban small{font-size:12.5px;color:var(--secondary-text-color)}
.awhen{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.awhen input{font:inherit;font-size:14px;color:var(--primary-text-color);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent);border:1px solid var(--divider-color,#8883);border-radius:10px;padding:6px 8px;color-scheme:light dark}
.bpick{display:inline-flex;gap:5px;flex-wrap:wrap}
.awayhost{display:contents}
.tband{fill:none;stroke:var(--primary-text-color);stroke-opacity:.38;stroke-width:3.5;stroke-linecap:round}
.timer{display:contents}
.timer>.topen{margin-top:2px}
.thr{display:flex;align-items:center;gap:12px}
.tdot{width:8px;height:8px;border-radius:50%;background:color-mix(in srgb,var(--primary-text-color) 30%,transparent);font-style:normal}
.tdot.on{background:var(--rc-warm)}
.timer .nm{display:inline-flex;align-items:center;gap:6px}
.tstat{font-size:13px;color:var(--secondary-text-color)}
.tsw{display:inline-flex;align-items:center;gap:7px;border:0;background:transparent;font-size:13px;font-weight:600;padding:2px}
.tsw i{width:34px;height:20px;border-radius:999px;background:color-mix(in srgb,var(--primary-text-color) 20%,transparent);position:relative;transition:background .2s}
.tsw i::after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px #0004;transition:transform .2s}
.tsw.on i{background:var(--rc-warm)}.tsw.on i::after{transform:translateX(14px)}
.tdays{display:flex;background:color-mix(in srgb,var(--primary-text-color) 7%,transparent);border-radius:999px;padding:3px;align-self:flex-start;max-width:100%}
.tdays button{border:0;background:transparent;border-radius:999px;padding:5px 12px;font-size:12.5px;font-weight:500;color:var(--secondary-text-color);white-space:nowrap}
.tdays button.on{background:var(--ha-card-background,var(--card-background-color,#fff));color:var(--primary-text-color);box-shadow:0 1px 3px #0003}
.tgrp{display:flex;flex-direction:column;gap:6px}
.tgl{font-size:12px;font-weight:600;color:var(--secondary-text-color);text-transform:uppercase;letter-spacing:.04em;margin-top:2px}
.timer .trow{display:grid;grid-template-columns:minmax(92px,1fr) auto auto auto;gap:8px;align-items:center;font-size:14px}
.timer .trow.dis input[type=time],.timer .trow.dis .tto{opacity:.4}
.tck{display:flex;align-items:center;gap:8px;font-weight:500;cursor:pointer}
.tck input{width:18px;height:18px;accent-color:var(--rc-warm);margin:0}
.timer input[type=time]{font:inherit;font-size:14px;color:var(--primary-text-color);background:color-mix(in srgb,var(--primary-text-color) 6%,transparent);border:1px solid var(--divider-color,#8883);border-radius:10px;padding:6px 8px;min-width:0;font-variant-numeric:tabular-nums;color-scheme:light dark}
.tto{font-size:12.5px;color:var(--secondary-text-color)}
.ttemp{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid var(--divider-color,#8883)}
.ttemp>span:first-child{display:flex;flex-direction:column}.ttemp small{font-size:12px;color:var(--secondary-text-color)}
.tstep{display:inline-flex;align-items:center;gap:10px}.tstep b{min-width:44px;text-align:center;font-size:17px;font-variant-numeric:tabular-nums}
.tstep button{width:32px;height:32px;border-radius:50%;border:1px solid var(--divider-color,#8883);background:transparent;display:grid;place-items:center;padding:0}
.tstep button:disabled{opacity:.4;cursor:default}
.tsave{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.tbtn{border:0;background:var(--rc-warm);color:#fff;border-radius:999px;padding:8px 18px;font-weight:600;font-size:14px}
.tbtn:disabled{opacity:.45;cursor:default}
.tbtn.busy:disabled{opacity:.85;cursor:progress;display:inline-flex;align-items:center;gap:8px}
.spin{width:13px;height:13px;border:2px solid rgba(255,255,255,.45);border-top-color:#fff;border-radius:50%;display:inline-block;animation:rcspin .8s linear infinite}
@keyframes rcspin{to{transform:rotate(360deg)}}
.tmsg.busy{color:var(--primary-text-color)}
.tx:disabled,.tbtn2:disabled{opacity:.4;cursor:default}
.tbtn2{border:1px solid var(--divider-color,#8883);background:transparent;border-radius:999px;padding:7px 16px;font-weight:500;font-size:14px}
.topen{display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid var(--divider-color,#8883);background:transparent;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:600;align-self:flex-start}
.topen .ic{width:17px;height:17px}
.tdlg{position:fixed;inset:0;z-index:20;background:#0007;display:grid;place-items:center;padding:16px}
.tdlg.fi{animation:tf .15s ease-out}
@keyframes tf{from{opacity:0}}
.tbox{width:min(560px,100%);max-height:calc(100vh - 32px);display:flex;flex-direction:column;background:var(--ha-card-background,var(--card-background-color,#fff));color:var(--primary-text-color);border-radius:20px;box-shadow:0 20px 60px #0006;overflow:hidden}
.thead{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--divider-color,#8883)}
.thead b{display:inline-flex;align-items:center;gap:7px;font-size:17px}
.tx{border:0;background:transparent;font-size:26px;line-height:1;padding:0 4px;color:var(--secondary-text-color)}
.tbody{padding:14px 16px;overflow:auto;display:flex;flex-direction:column;gap:12px}
.tbox>.tsave,.tbox>.tnote{padding:12px 16px;border-top:1px solid var(--divider-color,#8883)}
.tbox>.tnote{border-top:0;padding-bottom:0}
@media (max-width:560px){.tdlg{padding:0}.tbox{width:100%;height:100%;max-height:none;border-radius:0}}
.tmsg{font-size:12.5px;color:var(--secondary-text-color)}
.tnote{font-size:12px;color:var(--secondary-text-color)}
@media (max-width:420px){.timer .trow{grid-template-columns:1fr auto auto auto;gap:6px}.timer input[type=time]{padding:5px 6px;font-size:13px}}
.herr{font-size:12px;color:var(--secondary-text-color);margin-top:6px}
@media (max-width:420px){.today{grid-column:1/-1}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.wrap{padding:12px}.tile{padding:10px 8px 8px}.modes button{font-size:11.5px}}
`;

/* ---------------- visual editor ---------------- */
class RadiatorCardEditor extends HTMLElement {
  setConfig(c) { this._cfg = { ...c, radiators: (c.radiators || c.entities || []).map(r => typeof r === 'string' ? { entity: r } : { ...r }) }; delete this._cfg.entities; this._draw(); }
  set hass(h) { const first = !this._hass; this._hass = h; if (first) this._draw(); else this.querySelectorAll('ha-selector,ha-entity-picker').forEach(el => el.hass = h); }
  _emit() { this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: this._cfg }, bubbles: true, composed: true })); }
  _picker(val, domain, extra, onChange, label) {
    let el;
    if (customElements.get('ha-selector')) {
      el = document.createElement('ha-selector');
      el.selector = { entity: { domain, ...(extra || {}) } };
      el.label = label;
    } else {
      el = document.createElement('input'); el.placeholder = label + ' (' + domain + '.…)';
    }
    el.hass = this._hass; el.value = val || '';
    el.addEventListener(el.tagName === 'INPUT' ? 'change' : 'value-changed', ev => onChange(ev.detail ? ev.detail.value : el.value));
    return el;
  }
  _draw() {
    if (!this._cfg || !this._hass) return;
    const c = this._cfg;
    this.innerHTML = `<style>
      .rce{display:flex;flex-direction:column;gap:12px}
      .rce label.t{display:flex;flex-direction:column;gap:4px;font-size:13px}
      .rce input[type=text],.rce input[type=number]{padding:9px 10px;border-radius:8px;border:1px solid var(--divider-color,#ccc);background:transparent;color:inherit;font:inherit}
      .rce .rad{border:1px solid var(--divider-color,#ccc);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px}
      .rce .rh{display:flex;justify-content:space-between;align-items:center;font-weight:600}
      .rce .rh button,.rce .add,.rce .auto{border:1px solid var(--divider-color,#ccc);background:transparent;color:inherit;border-radius:999px;padding:4px 12px;cursor:pointer;font:inherit;font-size:13px}
      .rce details summary{cursor:pointer;font-size:13px;color:var(--secondary-text-color)}
      .rce details>div{display:flex;flex-direction:column;gap:8px;margin-top:8px}
      .rce .opts{display:flex;gap:16px;flex-wrap:wrap;font-size:13px}
      .rce small{color:var(--secondary-text-color)}
    </style><div class="rce">
      <label class="t">Title<input type="text" class="title" value="${esc(c.title ?? 'Heating')}"></label>
      <div class="opts"><label><input type="checkbox" class="show_today" ${c.show_today !== false ? 'checked' : ''}> Today timeline</label>
        <label><input type="checkbox" class="show_header" ${c.show_header !== false ? 'checked' : ''}> Header and All off</label>
        <label><input type="checkbox" class="show_timer" ${c.show_timer !== false ? 'checked' : ''}> Timer</label>
        <label><input type="checkbox" class="show_away" ${c.show_away !== false ? 'checked' : ''}> Away</label>
        <label><input type="checkbox" class="show_boost" ${c.show_boost !== false ? 'checked' : ''}> Boost</label></div>
      <label class="t">Boost temperature (°)<input type="number" class="boost_temp" min="5" max="35" step="0.5" value="${esc(c.boost_temp ?? 24)}"></label>
      <label class="t">Timer name (one timer per name; change it to give another card its own timer)<input type="text" class="timer_name" value="${esc(c.timer_name ?? 'Radiator Card timer')}"></label>
      <div class="rads"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="add">+ Add radiator</button><button class="auto">Add all my radiators</button></div>
      <small>Pick a radiator valve and the card finds its humidity, battery, child lock and window sensors for you. Change them under "More".</small>
    </div>`;
    this.querySelector('.title').addEventListener('change', e => { c.title = e.target.value; this._emit(); });
    this.querySelector('.timer_name').addEventListener('change', e => { c.timer_name = e.target.value || 'Radiator Card timer'; this._emit(); });
    this.querySelector('.boost_temp').addEventListener('change', e => { const n = parseFloat(e.target.value); if (n >= 5 && n <= 35) c.boost_temp = n; else { delete c.boost_temp; e.target.value = 24; } this._emit(); });
    for (const k of ['show_today', 'show_header', 'show_timer', 'show_away', 'show_boost']) this.querySelector('.' + k).addEventListener('change', e => { c[k] = e.target.checked; this._emit(); });
    this.querySelector('.add').addEventListener('click', () => { c.radiators.push({ entity: '' }); this._draw(); });
    this.querySelector('.auto').addEventListener('click', () => {
      const have = new Set(c.radiators.map(r => r.entity));
      for (const id of Object.keys(this._hass.states).filter(e => e.startsWith('climate.') && !have.has(e))) c.radiators.push({ entity: id, ...guessExtras(this._hass, id) });
      c.radiators = c.radiators.filter(r => r.entity); this._emit(); this._draw();
    });
    const box = this.querySelector('.rads');
    c.radiators.forEach((r, i) => {
      const d = document.createElement('div'); d.className = 'rad';
      d.innerHTML = `<div class="rh"><span>Radiator ${i + 1}</span><span><button data-k="up" ${i ? '' : 'disabled'}>↑</button> <button data-k="del">Remove</button></span></div>
        <label class="t">Name (optional)<input type="text" class="nm" value="${esc(r.name || '')}" placeholder="Uses the valve's name"></label>
        <div class="main"></div><details><summary>More: room temperature, humidity, battery, child lock, window</summary><div class="more"></div></details>`;
      d.querySelector('.main').append(this._picker(r.entity, 'climate', null, v => {
        r.entity = v; if (v) { const g = guessExtras(this._hass, v); for (const k of Object.keys(g)) if (!r[k]) r[k] = g[k]; }
        this._emit(); this._draw();
      }, 'Radiator valve'));
      const more = d.querySelector('.more');
      [['temperature', 'sensor', { device_class: 'temperature' }, 'Room temperature sensor (if the valve reads wrong)'],
       ['humidity', 'sensor', { device_class: 'humidity' }, 'Humidity sensor'],
       ['battery', 'sensor', { device_class: 'battery' }, 'Battery'],
       ['child_lock', 'switch', null, 'Child lock switch'],
       ['window', 'binary_sensor', null, 'Window open sensor']].forEach(([k, dom, ex, lab]) =>
        more.append(this._picker(r[k], dom, ex, v => { if (v) r[k] = v; else delete r[k]; this._emit(); }, lab)));
      d.querySelector('.nm').addEventListener('change', e => { if (e.target.value) r.name = e.target.value; else delete r.name; this._emit(); });
      d.querySelector('[data-k=del]').addEventListener('click', () => { c.radiators.splice(i, 1); this._emit(); this._draw(); });
      d.querySelector('[data-k=up]').addEventListener('click', () => { c.radiators.splice(i - 1, 0, c.radiators.splice(i, 1)[0]); this._emit(); this._draw(); });
      box.append(d);
    });
  }
}

if (!customElements.get(TAG)) customElements.define(TAG, RadiatorCard);
if (!customElements.get(TAG + '-editor')) customElements.define(TAG + '-editor', RadiatorCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === TAG)) window.customCards.push({ type: TAG, name: 'Radiator Card', description: 'A dial for every radiator valve, with modes, boost, child lock and a today timeline.', preview: true, documentationURL: 'https://mymediabuild.uk/' });
console.info(`%c RADIATOR-CARD %c ${VERSION} `, 'background:#ff7a2f;color:#fff;border-radius:3px 0 0 3px;padding:2px 4px', 'background:#1d2b44;color:#fff;border-radius:0 3px 3px 0;padding:2px 4px');
})();
