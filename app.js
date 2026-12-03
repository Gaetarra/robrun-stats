// ROB RUN Hidden Stats DB (v0.7.0) — Vanilla ES module + Three.js 3D Lab
import { Range3DView, CarArena3DView } from './scene3d.js';

const COLOR_A = '#22d3ee';
const COLOR_B = '#f59e0b';
const COLOR_GRID = '#1e293b';
const COLOR_AXIS = '#475569';
const COLOR_TEXT = '#cbd5e1';

let range3D = null;
let car3D = null;

const state = {
  weapons: [],
  cars: [],
  trunkUpgrades: null,
  armor: null,
  shotgunRings: { ads: 1.2, hip: 4.5 },

  // Weapons DB
  wepSearch: '',
  wepClass: 'All',
  wepMaxMk: true,
  wepSort: { key: 'body_dps', dir: -1 },

  // Weapon 1v1 Lab
  cmpA: 'sr_reaper_m_3',
  cmpB: 'rc_556_m_3',
  cmpDist: 25,
  cmpArmorId: 'armor_3',
  cmpZone: 'body',
  falloffMode: 'ttk',
  falloffZoom: 60,

  // Vehicles & Augments
  carA: { id: 'longhorn_titan_1', ecu: 0, turbo: 0, cooling: 0, steer: 0, susp: 0, bags: 0, cargo: 0 },
  carB: { id: 'royal_e_1', ecu: 0, turbo: 0, cooling: 0, steer: 0, susp: 0, bags: 0, cargo: 0 },
  carSort: { key: 'tier_idx', dir: 1 },
  steerVisMode: 'uturn',
  steerSpeedKmh: 85,
  steerThrottle: true,

  // Interactive hover cursors
  hover: {
    falloff: null,
    recoil: null,
    spread: null,
    carAccel: null,
    carGrip: null
  }
};

const TIER_ORDER = { Starter: 0, 'Tier 1': 1, 'Tier 2': 2, 'Tier 3': 3, 'Tier 4': 4 };

// ==================== INIT ====================
async function init() {
  const [wepData, carData, armorData] = await Promise.all([
    fetch('./data/weapons.json').then(r => r.json()),
    fetch('./data/cars.json').then(r => r.json()),
    fetch('./data/armor.json').then(r => r.json())
  ]);

  state.weapons = wepData.weapons;
  state.shotgunRings = wepData.shotgun_pellet_rings_deg || { ads: 1.2, hip: 4.5 };
  state.cars = carData.cars.map(c => ({
    ...c,
    tier_idx: TIER_ORDER[c.tier] ?? 9,
    t80_stock: c.sim_stock.t0_80 ?? 99,
    ui_handling: c.ui_bars.handling
  }));
  state.trunkUpgrades = carData.trunk_upgrades;
  state.armor = armorData;

  setupTabs();
  setupWeaponsTab();
  setupCompareTab();
  setupVehiclesTab();
  setupCanvasInteractions();
  setup3DViews();

  renderWeaponsTab();
  renderCompareTab();
  renderVehiclesTab();

  window.addEventListener('resize', () => {
    const active = document.querySelector('.tab-panel.active')?.id;
    if (active === 'tab-compare') { renderCompareCanvases(); range3D?.resize(); }
    if (active === 'tab-vehicles') { renderCarCanvases(); car3D?.resize(); }
  });
}

function setup3DViews() {
  try {
    const rWrap = document.getElementById('range-3d-wrap');
    if (rWrap) {
      range3D = new Range3DView(rWrap);
      range3D.onBurstStats = ({ weapon, hits, total, dist }) => {
        const pct = Math.round((hits / Math.max(1, total)) * 100);
        const el = document.getElementById('range-burst-badge');
        if (el) el.textContent = `${weapon} @ ${dist}m: ${hits}/${total} hits (${pct}%)`;
      };
    }
    const cWrap = document.getElementById('car-3d-wrap');
    if (cWrap) {
      car3D = new CarArena3DView(cWrap);
      car3D.setMode(state.steerVisMode, state.steerSpeedKmh, state.steerThrottle);
    }
  } catch (err) {
    console.warn('WebGL 3D unavailable:', err);
  }
}

function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      document.querySelectorAll('.tab-panel').forEach(p => {
        p.classList.toggle('active', p.id === `tab-${target}`);
      });
      range3D?.setActive(target === 'compare');
      car3D?.setActive(target === 'vehicles');
      if (target === 'compare') requestAnimationFrame(() => { renderCompareCanvases(); range3D?.resize(); });
      if (target === 'vehicles') requestAnimationFrame(() => { renderCarCanvases(); car3D?.resize(); });
    });
  });
}

function switchTab(name) {
  document.querySelector(`.tab-btn[data-tab="${name}"]`)?.click();
}

// ==================== WEAPON MATH ====================
function getDamageAtDistance(w, dist) {
  if (dist > w.max_range) return 0;
  let prevDist = w.max_dmg_dist;
  let prevDmg = w.max_dmg;
  if (dist <= prevDist) return prevDmg;

  for (const iv of w.falloff_intervals) {
    const nextDist = prevDist + iv.length;
    const nextDmg = iv.damage * w.pellets;
    if (dist <= nextDist) {
      const t = iv.length > 0 ? (dist - prevDist) / iv.length : 1;
      return prevDmg + (nextDmg - prevDmg) * t;
    }
    prevDist = nextDist;
    prevDmg = nextDmg;
  }
  return w.min_dmg;
}

function simulateKill(w, dist, armorTier, zone) {
  const baseBody = getDamageAtDistance(w, dist);
  if (baseBody <= 0) return { dmg: 0, stk: Infinity, ttkMs: Infinity, dps: 0, effDmg: 0 };

  const bodyShot = baseBody;
  const headShot = baseBody * w.hs_mult;
  const block = armorTier.blocking_rate || 0;

  let ap = armorTier.ap;
  let hp = state.armor.base_hp;
  let shots = 0;

  while (hp > 0 && shots < 200) {
    const raw = zone === 'head' ? headShot : zone === 'body' ? bodyShot : (shots % 2 === 0 ? headShot : bodyShot);
    shots++;
    if (ap > 0) {
      const mult = 1 - block;
      const maxAbsorb = Math.ceil(ap / mult);
      if (raw < maxAbsorb) {
        ap = Math.max(0, ap - Math.ceil(raw * mult));
      } else {
        const overflow = Math.max(0, raw - maxAbsorb);
        ap = 0;
        hp -= overflow;
      }
    } else {
      hp -= raw;
    }
  }

  const ttkMs = shots <= 1 ? 0 : Math.round((shots - 1) * w.shot_cd_ms);
  const avgShot = zone === 'head' ? headShot : zone === 'body' ? bodyShot : (bodyShot + headShot) / 2;
  const dps = avgShot * (w.rpm / 60);
  return { dmg: baseBody, effDmg: avgShot, stk: shots, ttkMs, dps };
}

function simulateSpread20Hz(w, maxSec = 2.0) {
  const dt = 0.05;
  const cd = w.shot_cd_ms / 1000;
  let s = w.ads_spread_min;
  let nextShot = 0;
  const pts = [{ t: 0, s }];
  const nSteps = Math.ceil(maxSec / dt);

  for (let i = 0; i <= nSteps; i++) {
    const t = i * dt;
    while (nextShot <= t + 1e-6) {
      pts.push({ t: nextShot, s });
      s = Math.min(w.ads_spread_max, s + w.shot_inc);
      nextShot += cd;
    }
    s = Math.max(w.ads_spread_min, s - w.tick_dec);
    pts.push({ t: t + dt, s });
  }
  return pts;
}

function sampleTraceY(pts, tVal, xKey = 't', yKey = 's') {
  if (!pts.length) return 0;
  if (tVal <= pts[0][xKey]) return pts[0][yKey];
  for (let i = 1; i < pts.length; i++) {
    if (pts[i][xKey] >= tVal) {
      const p0 = pts[i - 1], p1 = pts[i];
      const span = p1[xKey] - p0[xKey];
      if (span <= 1e-6) return p1[yKey];
      const frac = (tVal - p0[xKey]) / span;
      return p0[yKey] + (p1[yKey] - p0[yKey]) * frac;
    }
  }
  return pts[pts.length - 1][yKey];
}

function sampleCurveY(curve, xVal) {
  if (!curve.length) return 0;
  if (xVal <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    if (curve[i][0] >= xVal) {
      const [x0, y0] = curve[i - 1], [x1, y1] = curve[i];
      const f = x1 > x0 ? (xVal - x0) / (x1 - x0) : 0;
      return y0 + (y1 - y0) * f;
    }
  }
  return curve[curve.length - 1][1];
}

// ==================== TAB 1: WEAPONS DB ====================
function setupWeaponsTab() {
  const bases = new Set(state.weapons.map(w => w.base)).size;
  const kpis = [
    { label: 'Weapon Variants', val: `${state.weapons.length}`, sub: `${bases} base weapons (Mk1–Mk3)` },
    { label: 'Spread Tick Rate', val: '20 Hz', sub: 'Fixed 50 ms decay · 0% ADS move penalty' },
    { label: 'Max Reload-Cancel Save', val: '−800 ms', sub: 'LM 249 (KL-545 −750 ms · Reaper −500 ms)' },
    { label: 'Weapon Weight Penalty', val: '0%', sub: 'LMG sprints at 5.7 m/s — same as pistols' }
  ];
  document.getElementById('weapons-kpis').innerHTML = kpis.map(k => `
    <div class="kpi-card">
      <div class="kpi-label">${k.label}</div>
      <div class="kpi-value">${k.val}</div>
      <div class="kpi-sub">${k.sub}</div>
    </div>
  `).join('');

  const classes = ['All', 'AR', 'SMG', 'LMG', 'DMR', 'Shotgun', 'Pistol'];
  const fWrap = document.getElementById('wep-class-filters');
  fWrap.innerHTML = classes.map(c => `
    <button type="button" class="filter-pill ${c === state.wepClass ? 'active' : ''}" data-cls="${c}">${c}</button>
  `).join('');
  fWrap.addEventListener('click', e => {
    const btn = e.target.closest('.filter-pill');
    if (!btn) return;
    state.wepClass = btn.dataset.cls;
    fWrap.querySelectorAll('.filter-pill').forEach(b => b.classList.toggle('active', b === btn));
    renderWeaponsTab();
  });

  document.getElementById('wep-search').addEventListener('input', e => {
    state.wepSearch = e.target.value.trim().toLowerCase();
    renderWeaponsTab();
  });

  document.getElementById('wep-max-mk').addEventListener('change', e => {
    state.wepMaxMk = e.target.checked;
    renderWeaponsTab();
  });

  document.querySelectorAll('#weapons-table th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const key = th.dataset.sort;
      if (state.wepSort.key === key) state.wepSort.dir *= -1;
      else state.wepSort = { key, dir: key === 'name' || key === 'class' ? 1 : -1 };
      renderWeaponsTab();
    });
  });
}

function renderWeaponsTab() {
  const maxMkByBase = new Map();
  for (const w of state.weapons) {
    maxMkByBase.set(w.base, Math.max(maxMkByBase.get(w.base) || 0, w.mk));
  }

  let list = state.weapons.filter(w => {
    if (state.wepMaxMk && w.mk !== maxMkByBase.get(w.base)) return false;
    if (state.wepClass !== 'All' && w.class !== state.wepClass) return false;
    if (state.wepSearch && !w.name.toLowerCase().includes(state.wepSearch) && !w.class.toLowerCase().includes(state.wepSearch)) return false;
    return true;
  });

  const { key, dir } = state.wepSort;
  list.sort((a, b) => {
    const av = a[key] ?? -1;
    const bv = b[key] ?? -1;
    if (typeof av === 'string') return av.localeCompare(bv) * dir;
    return (av - bv) * dir;
  });

  document.querySelectorAll('#weapons-table th[data-sort]').forEach(th => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (th.dataset.sort === key) th.classList.add(dir === 1 ? 'sort-asc' : 'sort-desc');
  });

  const tbody = document.getElementById('weapons-tbody');
  tbody.innerHTML = list.map(w => {
    const dmgSub = w.pellets > 1 ? `${w.pellets}×${w.dmg_per_pellet} · ×${w.hs_mult}` : `×${w.hs_mult} HS · ${w.max_dmg_dist}m`;
    const reloadStr = w.single_bullet_reload
      ? `${w.reload_cast_ms} ms/sh <span class="sub-val">(+${w.reload_pre_ms} pre)</span>`
      : `${w.min_reload_ms} ms${w.reload_cancel_save_ms > 0 ? `<span class="save-badge">−${w.reload_cancel_save_ms}</span>` : ''}<div class="sub-val">Full ${w.reload_cast_ms} ms</div>`;
    const zoomStr = w.can_fp_ads ? `${w.fp_fov}° FOV` : `<span class="tag tag-rose">3P Only</span>`;
    return `
      <tr data-wep-id="${w.id}">
        <td>
          <div class="wep-name">${w.name}</div>
          <div class="sub-val">${w.auto ? 'Auto' : 'Semi'} · ${w.mag} rd</div>
        </td>
        <td><span class="class-badge">${w.class}</span></td>
        <td class="num"><strong>${w.max_dmg}</strong><div class="sub-val">${dmgSub}</div></td>
        <td class="num">${Math.round(w.rpm)}</td>
        <td class="num"><strong>${w.body_dps.toFixed(0)}</strong><div class="sub-val">HS ${w.hs_dps.toFixed(0)}</div></td>
        <td class="num">${w.ads_in_ms} / ${w.ads_out_ms} ms</td>
        <td class="num">${w.equip_ms} ms</td>
        <td class="num">${reloadStr}</td>
        <td class="num"><strong>±${w.ads_min_cm_50m.toFixed(0)}→${w.ads_max_cm_50m.toFixed(0)} cm</strong><div class="sub-val">${w.ads_min_deg.toFixed(2)}°→${w.ads_max_deg.toFixed(2)}°</div></td>
        <td class="num">${w.recoil_f10_sum_y.toFixed(1)}°</td>
        <td class="num">${w.recoil_f10_vert_dps.toFixed(1)} / ${w.recoil_f10_horiz_dps.toFixed(1)} °/s</td>
        <td class="num">${zoomStr}</td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('tr').forEach(tr => {
    tr.addEventListener('click', e => {
      const id = tr.dataset.wepId;
      if (e.shiftKey) state.cmpB = id;
      else state.cmpA = id;
      document.getElementById('cmp-wep-a').value = state.cmpA;
      document.getElementById('cmp-wep-b').value = state.cmpB;
      renderCompareTab();
      switchTab('compare');
    });
  });
}

// ==================== TAB 2: WEAPON 1v1 LAB ====================
function setupCompareTab() {
  const sorted = [...state.weapons].sort((a, b) => a.class.localeCompare(b.class) || a.base.localeCompare(b.base) || b.mk - a.mk);
  const opts = sorted.map(w => `<option value="${w.id}">[${w.class}] ${w.name}</option>`).join('');
  const selA = document.getElementById('cmp-wep-a');
  const selB = document.getElementById('cmp-wep-b');
  selA.innerHTML = opts;
  selB.innerHTML = opts;
  selA.value = state.cmpA;
  selB.value = state.cmpB;

  selA.addEventListener('change', () => { state.cmpA = selA.value; renderCompareTab(); });
  selB.addEventListener('change', () => { state.cmpB = selB.value; renderCompareTab(); });

  document.getElementById('cmp-swap').addEventListener('click', () => {
    [state.cmpA, state.cmpB] = [state.cmpB, state.cmpA];
    selA.value = state.cmpA;
    selB.value = state.cmpB;
    renderCompareTab();
  });

  const distEl = document.getElementById('cmp-dist');
  distEl.addEventListener('input', () => {
    setCompareDistance(Number(distEl.value));
  });

  const armorSel = document.getElementById('cmp-armor');
  armorSel.innerHTML = state.armor.tiers.map(t =>
    `<option value="${t.id}">${t.name} — ${t.ehp} EHP${t.blocking_rate > 0 ? ' (25% block!)' : ''}</option>`
  ).join('');
  armorSel.value = state.cmpArmorId;
  armorSel.addEventListener('change', () => { state.cmpArmorId = armorSel.value; renderCompareTab(); });

  document.getElementById('cmp-zone').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.cmpZone = btn.dataset.zone;
    document.querySelectorAll('#cmp-zone button').forEach(b => b.classList.toggle('active', b === btn));
    renderCompareTab();
  });

  document.getElementById('falloff-mode').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.falloffMode = btn.dataset.mode;
    document.querySelectorAll('#falloff-mode button').forEach(b => b.classList.toggle('active', b === btn));
    renderCompareCanvases();
  });

  document.getElementById('falloff-zoom').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.falloffZoom = Number(btn.dataset.zoom);
    document.querySelectorAll('#falloff-zoom button').forEach(b => b.classList.toggle('active', b === btn));
    renderCompareCanvases();
  });

  document.getElementById('range-cam-mode').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const cam = btn.dataset.cam;
    document.querySelectorAll('#range-cam-mode button').forEach(b => b.classList.toggle('active', b === btn));
    range3D?.setCameraMode(cam);
    updateRange3DHud(getWeapon(state.cmpA), getWeapon(state.cmpB));
  });

  document.getElementById('range-fire-btn').addEventListener('click', () => {
    range3D?.fireTestBurst();
  });
}

function setCompareDistance(d) {
  state.cmpDist = Math.max(0, Math.min(160, Math.round(d)));
  document.getElementById('cmp-dist').value = String(state.cmpDist);
  document.getElementById('cmp-dist-val').textContent = `${state.cmpDist} m`;
  if (state.cmpDist > 60 && state.falloffZoom === 60) {
    state.falloffZoom = 160;
    document.querySelectorAll('#falloff-zoom button').forEach(b => b.classList.toggle('active', Number(b.dataset.zoom) === 160));
  }
  renderCompareTab();
}

function getWeapon(id) {
  return state.weapons.find(w => w.id === id) || state.weapons[0];
}

function getArmorTier() {
  return state.armor.tiers.find(t => t.id === state.cmpArmorId) || state.armor.tiers[0];
}

function getDistanceContextLabel(d) {
  if (d <= 6) return 'Indoor Room / Point-Blank (1 car length · Very Common)';
  if (d <= 14) return 'Across a 2-Lane City Street (Very Common!)';
  if (d <= 26) return 'Across a Looty Bay Intersection (Most Common Combat!)';
  if (d <= 45) return 'Half a City Block / Parking Lot (Common Mid-Range)';
  if (d <= 75) return 'Full City Block Down a Street (Mid-Long Range)';
  if (d <= 115) return 'Down a Main Boulevard / Bridge (Long Range)';
  return 'Extreme Sniper / Highway Sightline (Rare)';
}

function renderCompareTab() {
  const a = getWeapon(state.cmpA);
  const b = getWeapon(state.cmpB);
  const armor = getArmorTier();
  const simA = simulateKill(a, state.cmpDist, armor, state.cmpZone);
  const simB = simulateKill(b, state.cmpDist, armor, state.cmpZone);

  const zoneTxt = state.cmpZone === 'body' ? 'Body' : state.cmpZone === 'head' ? 'Head' : '50/50';
  document.getElementById('cmp-context-badge').textContent = `${state.cmpDist} m · ${armor.name} (${armor.ehp} EHP) · ${zoneTxt}`;
  document.getElementById('vis-dist-title').textContent = `${state.cmpDist} m`;
  document.getElementById('vis-dist-context').textContent = getDistanceContextLabel(state.cmpDist);

  const renderCard = (w, sim, otherSim, otherW, side) => {
    const adsTtk = sim.ttkMs + w.ads_in_ms;
    const otherAdsTtk = otherSim.ttkMs + otherW.ads_in_ms;
    const spreadCm = w.ads_spread_min * state.cmpDist * 100;
    const otherSpreadCm = otherW.ads_spread_min * state.cmpDist * 100;
    return `
      <div class="summary-card ${side === 'b' ? 'side-b' : ''}">
        <div class="summary-head">
          <h3>${w.name}</h3>
          <span class="class-badge">${w.class} · ${Math.round(w.rpm)} RPM · ${w.mag} rd</span>
        </div>
        <div class="stat-grid">
          <div class="stat-box ${sim.ttkMs < otherSim.ttkMs ? 'win' : ''}">
            <div class="lbl">Pure TTK</div>
            <div class="val">${Number.isFinite(sim.ttkMs) ? sim.ttkMs + ' ms' : 'OOR'}</div>
            <div class="note">${Number.isFinite(sim.stk) ? sim.stk + ' shots to kill' : 'Out of range'}</div>
          </div>
          <div class="stat-box ${adsTtk < otherAdsTtk ? 'win' : ''}">
            <div class="lbl">ADS + TTK</div>
            <div class="val">${Number.isFinite(adsTtk) ? adsTtk + ' ms' : 'OOR'}</div>
            <div class="note">ADS in: ${w.ads_in_ms} ms</div>
          </div>
          <div class="stat-box ${sim.dps > otherSim.dps ? 'win' : ''}">
            <div class="lbl">DPS @ ${state.cmpDist}m</div>
            <div class="val">${sim.dps.toFixed(0)}</div>
            <div class="note">${sim.effDmg.toFixed(1)} avg dmg/shot</div>
          </div>
          <div class="stat-box ${w.min_reload_ms < otherW.min_reload_ms ? 'win' : ''}">
            <div class="lbl">Reload Cancel</div>
            <div class="val">${w.single_bullet_reload ? w.reload_cast_ms + ' ms' : w.min_reload_ms + ' ms'}</div>
            <div class="note">${w.single_bullet_reload ? 'per shell (+' + w.reload_pre_ms + 'ms)' : 'Full ' + w.reload_cast_ms + ' ms'}</div>
          </div>
          <div class="stat-box ${spreadCm < otherSpreadCm ? 'win' : ''}">
            <div class="lbl">1st-Shot ADS Spread</div>
            <div class="val">±${spreadCm.toFixed(1)} cm</div>
            <div class="note">at ${state.cmpDist} m (${w.ads_min_deg.toFixed(2)}°)</div>
          </div>
          <div class="stat-box ${w.recoil_f10_sum_y < otherW.recoil_f10_sum_y ? 'win' : ''}">
            <div class="lbl">10-Shot Climb</div>
            <div class="val">${w.recoil_f10_sum_y.toFixed(1)}°</div>
            <div class="note">${w.recoil_f10_vert_dps.toFixed(1)}°/s V · ${w.recoil_f10_horiz_dps.toFixed(1)}°/s H</div>
          </div>
        </div>
      </div>
    `;
  };

  document.getElementById('cmp-summary-cards').innerHTML =
    renderCard(a, simA, simB, b, 'a') + renderCard(b, simB, simA, a, 'b');

  const rows = [
    { label: `Damage @ ${state.cmpDist}m`, a: simA.effDmg, b: simB.effDmg, fmt: v => v.toFixed(1), higher: true },
    { label: 'TTK (ms)', a: Number.isFinite(simA.ttkMs) ? simA.ttkMs : 0, b: Number.isFinite(simB.ttkMs) ? simB.ttkMs : 0, fmt: (v, orig) => Number.isFinite(orig) ? `${orig} ms` : 'OOR', higher: false, rawA: simA.ttkMs, rawB: simB.ttkMs },
    { label: 'ADS In Time', a: a.ads_in_ms, b: b.ads_in_ms, fmt: v => `${v} ms`, higher: false },
    { label: 'Equip Time', a: a.equip_ms, b: b.equip_ms, fmt: v => `${v} ms`, higher: false },
    { label: 'Reload Cancel Time', a: a.min_reload_ms, b: b.min_reload_ms, fmt: v => `${v} ms`, higher: false },
    { label: 'ADS Spread Max @50m', a: a.ads_max_cm_50m, b: b.ads_max_cm_50m, fmt: v => `±${v.toFixed(0)} cm`, higher: false },
    { label: '10-Shot Vertical Recoil', a: a.recoil_f10_vert_dps, b: b.recoil_f10_vert_dps, fmt: v => `${v.toFixed(1)} °/s`, higher: false },
    { label: '10-Shot Horizontal Recoil', a: a.recoil_f10_horiz_dps, b: b.recoil_f10_horiz_dps, fmt: v => `${v.toFixed(1)} °/s`, higher: false },
    { label: 'Mag Damage Pool @ Range', a: simA.effDmg * a.mag, b: simB.effDmg * b.mag, fmt: v => `${Math.round(v)}`, higher: true }
  ];

  document.getElementById('cmp-bars').innerHTML = renderCompareBarsHTML(rows);
  renderCompareCanvases();
}

function renderCompareBarsHTML(rows) {
  return rows.map(r => {
    if (r.header) return `<div class="cmp-section-hdr">${r.header}</div>`;
    const maxV = Math.max(Math.abs(r.a), Math.abs(r.b), 1e-6);
    const pctA = Math.min(100, (Math.abs(r.a) / maxV) * 100);
    const pctB = Math.min(100, (Math.abs(r.b) / maxV) * 100);
    const cmpA = r.rawA !== undefined ? r.rawA : r.a;
    const cmpB = r.rawB !== undefined ? r.rawB : r.b;
    const winA = r.higher !== null && ((r.higher && cmpA > cmpB) || (!r.higher && cmpA < cmpB));
    const winB = r.higher !== null && ((r.higher && cmpB > cmpA) || (!r.higher && cmpB < cmpA));
    const txtA = r.fmtA ? r.fmtA : r.fmt(r.a, r.rawA);
    const txtB = r.fmtB ? r.fmtB : r.fmt(r.b, r.rawB);
    return `
      <div class="cmp-row">
        <div class="cmp-val-a ${winA ? 'win' : ''}">${txtA}</div>
        <div class="bar-track left"><div class="bar-fill-a" style="width:${pctA}%"></div></div>
        <div class="cmp-label">${r.label}</div>
        <div class="bar-track"><div class="bar-fill-b" style="width:${pctB}%"></div></div>
        <div class="cmp-val-b ${winB ? 'win' : ''}">${txtB}</div>
      </div>
    `;
  }).join('');
}

// ==================== CANVAS & TOOLTIP HELPERS ====================
function setupCanvas(id, height) {
  const canvas = document.getElementById(id);
  if (!canvas) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(300, Math.round(rect.width || 600));
  const h = height;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

function showTooltip(id, mx, my, canvasW, canvasH, html) {
  const el = document.getElementById(id);
  if (!el) return;
  el.innerHTML = html;
  el.style.display = 'block';
  const tw = el.offsetWidth || 190;
  const th = el.offsetHeight || 85;
  let left = mx + 14;
  if (left + tw > canvasW - 8) left = mx - tw - 14;
  left = Math.max(6, left);
  let top = my - th / 2;
  top = Math.max(6, Math.min(canvasH - th - 6, top));
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
}

function hideTooltip(id) {
  const el = document.getElementById(id);
  if (el) el.style.display = 'none';
}

function drawGrid(ctx, pad, pw, ph, xTicks, yTicks, xFmt, yFmt, xLabel, yLabel) {
  ctx.strokeStyle = COLOR_GRID;
  ctx.lineWidth = 1;
  ctx.font = '11px ui-monospace, Consolas, monospace';
  ctx.fillStyle = '#94a3b8';

  for (const t of yTicks) {
    const y = pad.t + ph * (1 - t.frac);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(yFmt(t.val), pad.l - 7, y);
  }

  for (const t of xTicks) {
    const x = pad.l + pw * t.frac;
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(xFmt(t.val), x, pad.t + ph + 7);
  }

  ctx.strokeStyle = COLOR_AXIS;
  ctx.strokeRect(pad.l, pad.t, pw, ph);

  ctx.fillStyle = COLOR_TEXT;
  ctx.font = '11.5px system-ui, sans-serif';
  if (xLabel) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(xLabel, pad.l + pw / 2, pad.t + ph + 36);
  }
  if (yLabel) {
    ctx.save();
    ctx.translate(10, pad.t + ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();
  }
}

function drawLegend(ctx, x, y, items) {
  ctx.font = '600 12px system-ui, sans-serif';
  let cx = x;
  for (const it of items) {
    ctx.strokeStyle = it.color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(it.dash || []);
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + 18, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.label, cx + 24, y);
    cx += 36 + ctx.measureText(it.label).width;
  }
}

// ==================== INTERACTIVE HOVER BINDING ====================
function bindHover(canvasId, key, redrawFn, onClickFn) {
  const el = document.getElementById(canvasId);
  if (!el) return;
  el.style.cursor = onClickFn ? 'crosshair' : 'default';
  el.addEventListener('mousemove', e => {
    const r = el.getBoundingClientRect();
    state.hover[key] = { mx: e.clientX - r.left, my: e.clientY - r.top, w: r.width, h: r.height };
    redrawFn();
  });
  el.addEventListener('mouseleave', () => {
    state.hover[key] = null;
    redrawFn();
  });
  if (onClickFn) {
    el.addEventListener('click', e => {
      const r = el.getBoundingClientRect();
      onClickFn(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
    });
  }
}

function setupCanvasInteractions() {
  bindHover('canvas-falloff', 'falloff',
    () => drawFalloffCanvas(getWeapon(state.cmpA), getWeapon(state.cmpB)),
    (mx, _my, w) => {
      const pad = { l: 56, r: 20 };
      const pw = w - pad.l - pad.r;
      if (mx >= pad.l && mx <= pad.l + pw) {
        const d = ((mx - pad.l) / pw) * state.falloffZoom;
        setCompareDistance(d);
      }
    }
  );
  bindHover('canvas-recoil', 'recoil', () => drawRecoilCanvas(getWeapon(state.cmpA), getWeapon(state.cmpB)));
  bindHover('canvas-spread', 'spread', () => drawSpreadCanvas(getWeapon(state.cmpA), getWeapon(state.cmpB)));
  bindHover('canvas-car-accel', 'carAccel', () => drawCarAccelCanvas(evalCarBuild(state.carA), evalCarBuild(state.carB)));
  bindHover('canvas-car-grip', 'carGrip', () => drawCarGripCanvas(evalCarBuild(state.carA), evalCarBuild(state.carB)));
}

// ==================== WEAPON CANVASES & 3D RANGE ====================
function renderCompareCanvases() {
  const a = getWeapon(state.cmpA);
  const b = getWeapon(state.cmpB);
  updateRange3D(a, b);
  drawRecoilCanvas(a, b);
  drawFalloffCanvas(a, b);
  drawSpreadCanvas(a, b);
}

function updateRange3D(a, b) {
  range3D?.update(a, b, state.cmpDist, getArmorTier(), state.cmpZone, state.shotgunRings);
  updateRange3DHud(a, b);
}

function updateRange3DHud(a, b) {
  const dist = Math.max(2, state.cmpDist);
  const cam = range3D?.cameraMode || '3p';
  const fov = cam === 'ads'
    ? (a.can_fp_ads ? `${a.fp_fov}° FP ADS (${a.name})` : `${a.tp_fov}° 3P ADS (${a.name} 3P-only)`)
    : cam === '3p' ? '3P Over-Shoulder · 58° FOV' : 'Free 3D Orbit · 55° FOV';

  const camEl = document.getElementById('range-cam-badge');
  if (camEl) camEl.textContent = fov;
  const retEl = document.getElementById('range-ads-reticle');
  if (retEl) retEl.style.display = cam === 'ads' ? 'block' : 'none';
  const orbEl = document.getElementById('range-orbit-hint');
  if (orbEl) orbEl.style.display = cam === 'orbit' ? 'block' : 'none';

  const fireBtn = document.getElementById('range-fire-btn');
  if (fireBtn) fireBtn.textContent = a.pellets > 1 ? '▶ Fire 8-Pellet Blast' : '▶ Fire 10-Shot Burst';
  const burstEl = document.getElementById('range-burst-badge');
  if (burstEl) burstEl.textContent = `Ready · ${a.name} @ ${state.cmpDist}m`;

  const fmtSpr = (w) => {
    const minCm = (w.pellets > 1 ? Math.tan((state.shotgunRings.ads * Math.PI) / 180) * dist * 100 : w.ads_spread_min * dist * 100).toFixed(1);
    const maxCm = (w.pellets > 1 ? Math.tan((state.shotgunRings.hip * Math.PI) / 180) * dist * 100 : w.ads_spread_max * dist * 100).toFixed(1);
    return w.pellets > 1 ? `±${minCm} cm (ADS 1.2°) / ±${maxCm} cm (Hip)` : `±${minCm} cm (1st) / ±${maxCm} cm (max)`;
  };
  const hud = document.getElementById('range-spread-hud');
  if (hud) {
    hud.innerHTML = `
      <span style="color:${COLOR_A}">● ${a.name}: ${fmtSpr(a)}</span>
      <span style="color:${COLOR_B}">● ${b.name}: ${fmtSpr(b)}</span>
    `;
  }
}

function getRecoilTrace(w, n = 30) {
  const pts = [{ x: 0, y: 0 }];
  const offs = w.recoil_offsets_deg;
  if (!offs || !offs.length) return pts;
  const count = Math.min(n, Math.max(w.mag, 10));
  for (let i = 0; i < count; i++) {
    const [dx, dy] = offs[i % offs.length];
    pts.push({ x: pts[i].x + dx, y: pts[i].y + dy });
  }
  return pts;
}

function drawRecoilCanvas(a, b) {
  const c = setupCanvas('canvas-recoil', 360);
  if (!c) return;
  const { ctx, w, h } = c;
  const pad = { l: 60, r: 20, t: 34, b: 44 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const trA = getRecoilTrace(a, 30);
  const trB = getRecoilTrace(b, 30);
  const all = [...trA, ...trB];
  const maxAbsX = Math.max(2.0, ...all.map(p => Math.abs(p.x))) * 1.18;
  const maxY = Math.max(4.0, ...all.map(p => p.y)) * 1.12;

  const xTicks = [-maxAbsX, -maxAbsX / 2, 0, maxAbsX / 2, maxAbsX].map((v, i) => ({ val: v, frac: i / 4 }));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ val: maxY * f, frac: f }));
  drawGrid(ctx, pad, pw, ph, xTicks, yTicks, v => `${v.toFixed(1)}°`, v => `${v.toFixed(1)}°`, 'Horizontal Drift (−Left / +Right)', 'Vertical Climb (°)');

  const mapX = x => pad.l + ((x + maxAbsX) / (2 * maxAbsX)) * pw;
  const mapY = y => pad.t + ph * (1 - y / maxY);

  ctx.strokeStyle = '#64748b';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(mapX(0), pad.t);
  ctx.lineTo(mapX(0), pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);

  const drawTrace = (pts, col) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const px = mapX(p.x), py = mapY(p.y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    pts.forEach((p, i) => {
      if (i === 0) return;
      const major = i === 10 || i === 20 || i === pts.length - 1;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(mapX(p.x), mapY(p.y), major ? 4.5 : 2.1, 0, Math.PI * 2);
      ctx.fill();
      if (major) {
        ctx.strokeStyle = '#090e1a';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = '#f8fafc';
        ctx.font = '10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`#${i}`, mapX(p.x) + 6, mapY(p.y) - 2);
      }
    });
  };

  drawTrace(trA, COLOR_A);
  drawTrace(trB, COLOR_B);
  drawLegend(ctx, pad.l, 16, [
    { color: COLOR_A, label: `${a.name} (${trA.length - 1}sh)` },
    { color: COLOR_B, label: `${b.name} (${trB.length - 1}sh)` }
  ]);

  // Hover nearest shot
  const hv = state.hover.recoil;
  if (hv && hv.mx >= pad.l && hv.mx <= pad.l + pw && hv.my >= pad.t && hv.my <= pad.t + ph) {
    let bestIdx = 1, bestDist = Infinity;
    for (let i = 1; i < Math.max(trA.length, trB.length); i++) {
      for (const tr of [trA, trB]) {
        if (i >= tr.length) continue;
        const d = Math.hypot(mapX(tr[i].x) - hv.mx, mapY(tr[i].y) - hv.my);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      }
    }
    if (bestDist < 55) {
      const pA = trA[Math.min(bestIdx, trA.length - 1)];
      const pB = trB[Math.min(bestIdx, trB.length - 1)];
      for (const [p, col] of [[pA, COLOR_A], [pB, COLOR_B]]) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mapX(p.x), mapY(p.y), 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fill();
      }
      showTooltip('tt-recoil', hv.mx, hv.my, w, h, `
        <div class="tt-hdr">Shot #${bestIdx} Cumulative</div>
        <div class="tt-row"><span class="tt-a">${a.name}</span><span>↑${pA.y.toFixed(2)}° · ${pA.x >= 0 ? '+' : ''}${pA.x.toFixed(2)}° X</span></div>
        <div class="tt-row"><span class="tt-b">${b.name}</span><span>↑${pB.y.toFixed(2)}° · ${pB.x >= 0 ? '+' : ''}${pB.x.toFixed(2)}° X</span></div>
      `);
    } else {
      hideTooltip('tt-recoil');
    }
  } else {
    hideTooltip('tt-recoil');
  }
}

function drawFalloffCanvas(a, b) {
  const c = setupCanvas('canvas-falloff', 360);
  if (!c) return;
  const { ctx, w, h } = c;
  const pad = { l: 56, r: 20, t: 34, b: 44 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const maxD = state.falloffZoom;
  const armor = getArmorTier();
  const isTtk = state.falloffMode === 'ttk';

  const stepD = maxD <= 60 ? 1 : 2;
  const sample = (wep) => {
    const pts = [];
    for (let d = 0; d <= maxD; d += stepD) {
      const s = simulateKill(wep, d, armor, state.cmpZone);
      const y = isTtk ? (Number.isFinite(s.ttkMs) ? s.ttkMs : null) : s.effDmg;
      pts.push({ d, y });
    }
    return pts;
  };

  const pA = sample(a);
  const pB = sample(b);
  const vals = [...pA, ...pB].map(p => p.y).filter(v => v !== null && v > 0);
  const maxY = Math.max(isTtk ? 500 : 25, ...(vals.length ? vals : [100])) * 1.15;

  const xMarks = maxD <= 60 ? [0, 15, 30, 45, 60] : [0, 40, 80, 120, 160];
  const xTicks = xMarks.map(v => ({ val: v, frac: v / maxD }));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ val: maxY * f, frac: f }));
  drawGrid(ctx, pad, pw, ph, xTicks, yTicks, v => `${v}m`, v => isTtk ? `${Math.round(v)}` : `${v.toFixed(0)}`, 'Distance (meters)', isTtk ? 'TTK (ms) — lower is faster' : 'Damage per Shot');

  const mapX = d => pad.l + (d / maxD) * pw;
  const mapY = y => pad.t + ph * (1 - y / maxY);

  const drawCurve = (pts, col) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    let started = false;
    for (const p of pts) {
      if (p.y === null) { started = false; continue; }
      const x = mapX(p.d), y = mapY(p.y);
      if (!started) { ctx.moveTo(x, y); started = true; }
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  drawCurve(pA, COLOR_A);
  drawCurve(pB, COLOR_B);

  // Selected distance vertical line
  if (state.cmpDist <= maxD) {
    const dx = mapX(state.cmpDist);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(dx, pad.t);
    ctx.lineTo(dx, pad.t + ph);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 11px ui-monospace, monospace';
    ctx.textAlign = dx > pad.l + pw - 50 ? 'right' : 'left';
    ctx.fillText(`${state.cmpDist}m`, dx + (dx > pad.l + pw - 50 ? -5 : 5), pad.t + 12);
  }

  drawLegend(ctx, pad.l, 16, [
    { color: COLOR_A, label: a.name },
    { color: COLOR_B, label: b.name }
  ]);

  // Interactive hover crosshair + exact tooltip!
  const hv = state.hover.falloff;
  if (hv && hv.mx >= pad.l && hv.mx <= pad.l + pw && hv.my >= pad.t && hv.my <= pad.t + ph) {
    const hd = Math.max(0, Math.min(maxD, Math.round(((hv.mx - pad.l) / pw) * maxD)));
    const hx = mapX(hd);
    const sA = simulateKill(a, hd, armor, state.cmpZone);
    const sB = simulateKill(b, hd, armor, state.cmpZone);
    const yA = isTtk ? (Number.isFinite(sA.ttkMs) ? sA.ttkMs : null) : sA.effDmg;
    const yB = isTtk ? (Number.isFinite(sB.ttkMs) ? sB.ttkMs : null) : sB.effDmg;

    ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(hx, pad.t);
    ctx.lineTo(hx, pad.t + ph);
    ctx.stroke();

    if (yA !== null) {
      ctx.fillStyle = COLOR_A; ctx.beginPath(); ctx.arc(hx, mapY(yA), 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#090e1a'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    if (yB !== null) {
      ctx.fillStyle = COLOR_B; ctx.beginPath(); ctx.arc(hx, mapY(yB), 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#090e1a'; ctx.lineWidth = 1.5; ctx.stroke();
    }

    let deltaLine = '';
    if (isTtk && Number.isFinite(sA.ttkMs) && Number.isFinite(sB.ttkMs)) {
      const diff = sA.ttkMs - sB.ttkMs;
      deltaLine = diff === 0 ? 'Exact tie at this distance'
        : diff < 0 ? `${a.name} faster by ${-diff} ms` : `${b.name} faster by ${diff} ms`;
    } else if (!isTtk) {
      const diff = sA.effDmg - sB.effDmg;
      deltaLine = Math.abs(diff) < 0.05 ? 'Same damage/shot'
        : diff > 0 ? `${a.name} +${diff.toFixed(1)} dmg/shot` : `${b.name} +${(-diff).toFixed(1)} dmg/shot`;
    }

    showTooltip('tt-falloff', hv.mx, hv.my, w, h, `
      <div class="tt-hdr">${hd} m · ${armor.name.split(' (')[0]}</div>
      <div class="tt-row"><span class="tt-a">${a.name}</span><span>${Number.isFinite(sA.ttkMs) ? `${sA.ttkMs} ms (${sA.stk}sh · ${sA.effDmg.toFixed(1)}d)` : 'OOR'}</span></div>
      <div class="tt-row"><span class="tt-b">${b.name}</span><span>${Number.isFinite(sB.ttkMs) ? `${sB.ttkMs} ms (${sB.stk}sh · ${sB.effDmg.toFixed(1)}d)` : 'OOR'}</span></div>
      ${deltaLine ? `<div class="tt-win">${deltaLine} · Click to lock</div>` : ''}
    `);
  } else {
    hideTooltip('tt-falloff');
  }
}

function drawSpreadCanvas(a, b) {
  const c = setupCanvas('canvas-spread', 290);
  if (!c) return;
  const { ctx, w, h } = c;
  const hasShotgun = a.pellets > 1 || b.pellets > 1;
  const dist = Math.max(5, state.cmpDist);

  document.getElementById('spread-title').textContent = hasShotgun
    ? `ADS Spread Bloom (20 Hz) + Shotgun 8-Pellet Pattern @ ${dist} m`
    : `ADS Spread Bloom over Time (Exact 20 Hz Simulation @ ${dist} m)`;

  const rightPanelW = hasShotgun ? Math.min(250, w * 0.34) : 0;
  const pad = { l: 58, r: 22 + rightPanelW, t: 34, b: 44 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const maxSec = 2.0;
  const trA = simulateSpread20Hz(a, maxSec);
  const trB = simulateSpread20Hz(b, maxSec);
  const toCm = s => s * dist * 100;
  const maxCm = Math.max(10, ...trA.map(p => toCm(p.s)), ...trB.map(p => toCm(p.s))) * 1.15;

  const xTicks = [0, 0.5, 1.0, 1.5, 2.0].map(v => ({ val: v, frac: v / maxSec }));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ val: maxCm * f, frac: f }));
  drawGrid(ctx, pad, pw, ph, xTicks, yTicks, v => `${v.toFixed(1)}s`, v => `±${v.toFixed(0)}`, 'Sustained Fire Duration (s)', `Spread Radius (±cm @ ${dist}m)`);

  const mapX = t => pad.l + (Math.min(t, maxSec) / maxSec) * pw;
  const mapY = cm => pad.t + ph * (1 - cm / maxCm);

  const drawSp = (pts, col) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = mapX(p.t), y = mapY(toCm(p.s));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  };
  drawSp(trA, COLOR_A);
  drawSp(trB, COLOR_B);

  drawLegend(ctx, pad.l, 16, [
    { color: COLOR_A, label: `${a.name} (±${toCm(a.ads_spread_min).toFixed(1)}→±${toCm(a.ads_spread_max).toFixed(1)} cm)` },
    { color: COLOR_B, label: `${b.name} (±${toCm(b.ads_spread_min).toFixed(1)}→±${toCm(b.ads_spread_max).toFixed(1)} cm)` }
  ]);

  // Hover tooltip
  const hv = state.hover.spread;
  if (hv && hv.mx >= pad.l && hv.mx <= pad.l + pw && hv.my >= pad.t && hv.my <= pad.t + ph) {
    const ht = ((hv.mx - pad.l) / pw) * maxSec;
    const sA = sampleTraceY(trA, ht, 't', 's');
    const sB = sampleTraceY(trB, ht, 't', 's');
    const hx = mapX(ht);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
    ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ph); ctx.stroke();
    ctx.fillStyle = COLOR_A; ctx.beginPath(); ctx.arc(hx, mapY(toCm(sA)), 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLOR_B; ctx.beginPath(); ctx.arc(hx, mapY(toCm(sB)), 4, 0, Math.PI * 2); ctx.fill();
    showTooltip('tt-spread', hv.mx, hv.my, w, h, `
      <div class="tt-hdr">t = ${ht.toFixed(2)} s @ ${dist} m</div>
      <div class="tt-row"><span class="tt-a">${a.name}</span><span>±${toCm(sA).toFixed(1)} cm</span></div>
      <div class="tt-row"><span class="tt-b">${b.name}</span><span>±${toCm(sB).toFixed(1)} cm</span></div>
    `);
  } else {
    hideTooltip('tt-spread');
  }

  if (hasShotgun) {
    const cx = w - rightPanelW / 2 - 6;
    const cy = pad.t + ph / 2 + 6;
    const maxR = Math.min(rightPanelW, ph) * 0.41;
    const adsR = maxR * (state.shotgunRings.ads / state.shotgunRings.hip);

    ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(cx, cy, maxR, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, adsR, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = '#34d399';
    ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 7; k++) {
      const ang = (k / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * adsR * 0.85, cy + Math.sin(ang) * adsR * 0.85, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Shotgun 8-Pellet Rings', cx, pad.t + 6);
    ctx.font = '10.5px ui-monospace, monospace';
    ctx.fillStyle = '#34d399';
    ctx.fillText(`ADS: ${state.shotgunRings.ads}° (3.75× tighter!)`, cx, cy + maxR + 16);
    ctx.fillStyle = '#fb7185';
    ctx.fillText(`Hip: ${state.shotgunRings.hip}°`, cx, cy + maxR + 30);
  }
}

// ==================== VEHICLE MATH ====================
function getCar(id) {
  return state.cars.find(c => c.id === id) || state.cars[0];
}

function getPeakCurve(curve) {
  let mx = 0;
  for (const [deg, y] of curve) {
    if (deg <= 25 && y > mx) mx = y;
  }
  return mx || 1;
}

function evalCarBuild(cfg) {
  const c = getCar(cfg.id);
  const ecuBonusMs = cfg.ecu > 0 ? (c.upgrades.ecu[cfg.ecu - 1]?.fwd_max_vel_ms || 0) : 0;
  const turboBonus = cfg.turbo > 0 ? (c.upgrades.turbocharger[cfg.turbo - 1]?.drive_acc || 0) : 0;
  const coolBonus = cfg.cooling > 0 ? (c.upgrades.engine_cooling[cfg.cooling - 1]?.drive_acc || 0) : 0;
  const steerUpg = cfg.steer > 0 ? c.upgrades.steering_rack[cfg.steer - 1] : null;
  const suspUpg = cfg.susp > 0 ? c.upgrades.suspension[cfg.susp - 1] : null;

  const maxSpeedMs = c.max_speed_ms + ecuBonusMs;
  const maxSpeedKmh = maxSpeedMs * 3.6;
  const driveAcc = c.drive_acc + turboBonus + coolBonus;
  const gear1Acc = driveAcc * (c.gears[0]?.acc_norm || 1);
  const fwLat = c.fw_lat_stiff + (steerUpg?.fw_lat || 0);
  const bwLat = c.bw_lat_stiff + (steerUpg?.bw_lat || 0);
  const fwBlock = c.fw_block_stiff + (suspUpg?.fw_block || 0);
  const bwBlock = c.bw_block_stiff + (suspUpg?.bw_block || 0);

  const fwPeakGrip = getPeakCurve(c.fw_lat_curve) * fwLat;
  const bwPeakGrip = getPeakCurve(c.bw_lat_curve) * bwLat;
  const stabilityMargin = bwPeakGrip - fwPeakGrip; // Positive = rear stays planted; negative = snap oversteer risk!

  const storageBonus = Math.min(cfg.bags, c.storage_upg_slots * 3);
  const cargoBonus = Math.min(cfg.cargo, c.cargo_upg_slots * 2);
  const storageLines = c.storage_lines_base + storageBonus;
  const cargoSlots = c.cargo_slots_base + cargoBonus;

  const sim = simulateCarAccel(maxSpeedMs, driveAcc, c.gears, c.shift_dur_ms, c.shift_cd_ms);
  const stockSim = simulateCarAccel(c.max_speed_ms, c.drive_acc, c.gears, c.shift_dur_ms, c.shift_cd_ms);

  return {
    car: c,
    maxSpeedMs, maxSpeedKmh,
    speedDeltaKmh: ecuBonusMs * 3.6,
    driveAcc,
    accDelta: turboBonus + coolBonus,
    gear1Acc,
    fwLat, bwLat,
    fwPeakGrip, bwPeakGrip, stabilityMargin,
    fwBlock, bwBlock,
    storageLines, cargoSlots,
    sim, stockSim
  };
}

function simulateCarAccel(maxV, driveAcc, gears, shiftDurMs, shiftCdMs) {
  const dt = 1 / 60;
  let v = 0, t = 0, g = 0;
  let shiftRem = 0, cdRem = 0;
  let t60 = null, t80 = null;
  const trace = [{ t: 0, kmh: 0, gear: 1 }];

  while (t < 6.5) {
    const vn = v / maxV;
    if (shiftRem > 0) {
      shiftRem -= dt;
    } else {
      if (cdRem > 0) cdRem -= dt;
      if (cdRem <= 0 && g < gears.length - 1 && vn >= gears[g].up) {
        g++;
        shiftRem = shiftDurMs / 1000;
        cdRem = (shiftDurMs + shiftCdMs) / 1000;
      } else {
        const a = driveAcc * gears[g].acc_norm;
        v = Math.min(maxV, v + a * dt);
      }
    }
    t += dt;
    const kmh = v * 3.6;
    if (t60 === null && kmh >= 60) t60 = t;
    if (t80 === null && kmh >= 80) t80 = t;
    if (trace.length === 0 || t - trace[trace.length - 1].t >= 0.049) {
      trace.push({ t, kmh, gear: g + 1 });
    }
  }
  return { t60, t80, trace };
}

// ==================== TAB 3: VEHICLES & AUGMENTS ====================
function setupVehiclesTab() {
  document.getElementById('car-preset-titan-stock').addEventListener('click', () => {
    state.carA = { id: 'longhorn_titan_1', ecu: 0, turbo: 0, cooling: 0, steer: 0, susp: 0, bags: 0, cargo: 0 };
    state.carB = { id: 'royal_e_1', ecu: 0, turbo: 0, cooling: 0, steer: 0, susp: 0, bags: 0, cargo: 0 };
    renderVehiclesTab();
  });

  document.getElementById('car-preset-titan-max').addEventListener('click', () => {
    state.carA = { id: 'longhorn_titan_1', ecu: 3, turbo: 2, cooling: 2, steer: 2, susp: 2, bags: 6, cargo: 2 };
    state.carB = { id: 'royal_e_1', ecu: 0, turbo: 0, cooling: 0, steer: 0, susp: 0, bags: 0, cargo: 0 };
    renderVehiclesTab();
  });

  document.getElementById('car-preset-both-max').addEventListener('click', () => {
    const maxCfg = (id) => {
      const c = getCar(id);
      return { id, ecu: 3, turbo: 2, cooling: 2, steer: 2, susp: 2, bags: c.storage_upg_slots * 3, cargo: c.cargo_upg_slots * 2 };
    };
    state.carA = maxCfg(state.carA.id);
    state.carB = maxCfg(state.carB.id);
    renderVehiclesTab();
  });

  document.getElementById('car-preset-royalj').addEventListener('click', () => {
    state.carA = { id: 'longhorn_titan_1', ecu: 3, turbo: 2, cooling: 2, steer: 2, susp: 2, bags: 6, cargo: 2 };
    state.carB = { id: 'royal_j_1', ecu: 3, turbo: 2, cooling: 2, steer: 2, susp: 2, bags: 9, cargo: 4 };
    renderVehiclesTab();
  });

  document.getElementById('car-swap').addEventListener('click', () => {
    [state.carA, state.carB] = [state.carB, state.carA];
    renderVehiclesTab();
  });

  document.getElementById('steer-vis-mode').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.steerVisMode = btn.dataset.smode;
    document.querySelectorAll('#steer-vis-mode button').forEach(b => b.classList.toggle('active', b === btn));
    document.getElementById('steer-hs-controls').style.display = state.steerVisMode === 'highspeed' ? 'flex' : 'none';
    car3D?.setMode(state.steerVisMode, state.steerSpeedKmh, state.steerThrottle);
    renderCarCanvases();
  });

  document.getElementById('steer-speed').addEventListener('input', e => {
    state.steerSpeedKmh = Number(e.target.value);
    document.getElementById('steer-speed-val').textContent = `${state.steerSpeedKmh} km/h`;
    car3D?.setMode(state.steerVisMode, state.steerSpeedKmh, state.steerThrottle);
    renderCarCanvases();
  });

  document.getElementById('steer-throttle').addEventListener('change', e => {
    state.steerThrottle = e.target.checked;
    car3D?.setMode(state.steerVisMode, state.steerSpeedKmh, state.steerThrottle);
    renderCarCanvases();
  });

  document.getElementById('car-3d-play').addEventListener('click', e => {
    if (!car3D) return;
    car3D.setPlaying(!car3D.playing);
    e.currentTarget.textContent = car3D.playing ? '⏸ Pause' : '▶ Play';
  });

  document.getElementById('car-3d-reset').addEventListener('click', () => {
    car3D?.resetAnim();
  });

  document.querySelectorAll('#cars-table th[data-csort]').forEach(th => {
    th.addEventListener('click', () => {
      const key = th.dataset.csort;
      if (state.carSort.key === key) state.carSort.dir *= -1;
      else state.carSort = { key, dir: key === 'name' || key === 'tier_idx' || key === 't80_stock' || key === 'turn_radius0_m' ? 1 : -1 };
      renderCarsTable();
    });
  });
}

function renderCarBuilder(elId, sideKey, badgeText) {
  const cfg = state[sideKey];
  const c = getCar(cfg.id);
  const el = document.getElementById(elId);

  const carOpts = state.cars.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>[${x.tier}] ${x.name} (${x.drive_label})</option>`).join('');

  const ecuOpts = `<option value="0">Stock (+0.0 km/h)</option>` +
    c.upgrades.ecu.map(u => `<option value="${u.tier}" ${cfg.ecu === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.fwd_max_vel_kmh.toFixed(1)} km/h)</option>`).join('');

  const turboOpts = `<option value="0">Stock (+0.00 m/s²)</option>` +
    c.upgrades.turbocharger.map(u => `<option value="${u.tier}" ${cfg.turbo === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.drive_acc.toFixed(2)} m/s²)</option>`).join('');

  const coolOpts = `<option value="0">Stock (+0.00 m/s²)</option>` +
    c.upgrades.engine_cooling.map(u => `<option value="${u.tier}" ${cfg.cooling === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.drive_acc.toFixed(2)} m/s²)</option>`).join('');

  const steerOpts = `<option value="0">Stock (+0 Front / +0 Rear)</option>` +
    c.upgrades.steering_rack.map(u => `<option value="${u.tier}" ${cfg.steer === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.fw_lat.toFixed(3)} Front / +${u.bw_lat.toFixed(2)} Rear)</option>`).join('');

  const suspOpts = `<option value="0">Stock (+0 Front / +0 Rear Lock)</option>` +
    c.upgrades.suspension.map(u => `<option value="${u.tier}" ${cfg.susp === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.fw_block.toFixed(3)} Front / +${u.bw_block.toFixed(2)} Rear)</option>`).join('');

  const maxBagBonus = c.storage_upg_slots * 3;
  const bagOpts = maxBagBonus === 0
    ? `<option value="0">No bag slots (${c.storage_lines_base * 6} cells fixed)</option>`
    : Array.from({ length: maxBagBonus + 1 }, (_, i) => `<option value="${i}" ${Math.min(cfg.bags, maxBagBonus) === i ? 'selected' : ''}>+${i * 6} cells / +${i}L (Total: ${(c.storage_lines_base + i) * 6} cells · ${c.storage_upg_slots} slot${c.storage_upg_slots > 1 ? 's' : ''})</option>`).join('');

  const maxCargoBonus = c.cargo_upg_slots * 2;
  const cargoOpts = maxCargoBonus === 0
    ? `<option value="0">No cargo rack slots (${c.cargo_slots_base} fixed)</option>`
    : Array.from({ length: maxCargoBonus + 1 }, (_, i) => `<option value="${i}" ${Math.min(cfg.cargo, maxCargoBonus) === i ? 'selected' : ''}>+${i} slots (Total: ${c.cargo_slots_base + i} / ${c.cargo_upg_slots} slot${c.cargo_upg_slots > 1 ? 's' : ''})</option>`).join('');

  el.innerHTML = `
    <div class="car-builder-head">
      <span class="tag ${sideKey === 'carA' ? 'tag-cyan' : 'tag-amber'}">${badgeText}</span>
      <select data-field="id">${carOpts}</select>
      <button type="button" class="btn btn-sm btn-ghost" data-act="max">Max</button>
      <button type="button" class="btn btn-sm btn-ghost" data-act="stock">Stock</button>
    </div>
    <div class="aug-grid">
      <div class="aug-slot">
        <label><span>ECU (Top Speed)</span></label>
        <select data-field="ecu">${ecuOpts}</select>
      </div>
      <div class="aug-slot">
        <label><span>Turbocharger (Accel)</span></label>
        <select data-field="turbo">${turboOpts}</select>
      </div>
      <div class="aug-slot">
        <label><span>Intercooler (Accel)</span><span class="tag tag-emerald">Stacks w/ Turbo</span></label>
        <select data-field="cooling">${coolOpts}</select>
      </div>
      <div class="aug-slot">
        <label><span>Steering Rack (Tire Grip)</span><span class="tag tag-cyan">Stops Spin-Outs</span></label>
        <select data-field="steer">${steerOpts}</select>
      </div>
      <div class="aug-slot">
        <label><span>Brake / Racing Rotor</span><span class="aug-warn">Locked-Wheel Only!</span></label>
        <select data-field="susp">${suspOpts}</select>
      </div>
      <div class="aug-slot">
        <label><span>Trunk Bags (${c.storage_upg_slots} ${c.storage_upg_slots === 1 ? 'slot' : 'slots'})</span></label>
        <select data-field="bags" ${maxBagBonus === 0 ? 'disabled' : ''}>${bagOpts}</select>
      </div>
      <div class="aug-slot" style="grid-column: span 2;">
        <label><span>Cargo Racks (${c.cargo_upg_slots} ${c.cargo_upg_slots === 1 ? 'slot' : 'slots'})</span></label>
        <select data-field="cargo" ${maxCargoBonus === 0 ? 'disabled' : ''}>${cargoOpts}</select>
      </div>
    </div>
  `;

  el.querySelectorAll('select').forEach(sel => {
    sel.addEventListener('change', () => {
      const f = sel.dataset.field;
      if (f === 'id') {
        const nextCar = getCar(sel.value);
        cfg.id = nextCar.id;
        cfg.bags = Math.min(cfg.bags, nextCar.storage_upg_slots * 3);
        cfg.cargo = Math.min(cfg.cargo, nextCar.cargo_upg_slots * 2);
      } else {
        cfg[f] = Number(sel.value);
      }
      renderVehiclesTab();
    });
  });

  el.querySelector('[data-act="max"]').addEventListener('click', () => {
    cfg.ecu = 3; cfg.turbo = 2; cfg.cooling = 2; cfg.steer = 2; cfg.susp = 2;
    cfg.bags = c.storage_upg_slots * 3;
    cfg.cargo = c.cargo_upg_slots * 2;
    renderVehiclesTab();
  });

  el.querySelector('[data-act="stock"]').addEventListener('click', () => {
    cfg.ecu = 0; cfg.turbo = 0; cfg.cooling = 0; cfg.steer = 0; cfg.susp = 0;
    cfg.bags = 0; cfg.cargo = 0;
    renderVehiclesTab();
  });
}

function renderVehiclesTab() {
  renderCarBuilder('car-builder-a', 'carA', 'CAR A');
  renderCarBuilder('car-builder-b', 'carB', 'CAR B');

  const a = evalCarBuild(state.carA);
  const b = evalCarBuild(state.carB);
  const fmtTime = (t) => t !== null ? `${t.toFixed(2)} s` : 'N/A';
  const fmtStab = (m) => m >= 0.01 ? `+${m.toFixed(3)} (Planted)` : `${m.toFixed(3)} (Tail Loose!)`;

  const rows = [
    { header: 'Upgradeable Performance & Capacity (Live Build)' },
    { label: 'Top Speed', a: a.maxSpeedKmh, b: b.maxSpeedKmh, fmtA: `${a.maxSpeedKmh.toFixed(1)} km/h${a.speedDeltaKmh ? ` (+${a.speedDeltaKmh.toFixed(1)})` : ''}`, fmtB: `${b.maxSpeedKmh.toFixed(1)} km/h${b.speedDeltaKmh ? ` (+${b.speedDeltaKmh.toFixed(1)})` : ''}`, higher: true },
    { label: 'Drive Accel (Gear 1)', a: a.driveAcc, b: b.driveAcc, fmtA: `${a.driveAcc.toFixed(2)} (${a.gear1Acc.toFixed(1)})`, fmtB: `${b.driveAcc.toFixed(2)} (${b.gear1Acc.toFixed(1)})`, higher: true },
    { label: 'Sim 0–60 km/h', a: a.sim.t60 ?? 9, b: b.sim.t60 ?? 9, fmtA: fmtTime(a.sim.t60), fmtB: fmtTime(b.sim.t60), higher: false },
    { label: 'Sim 0–80 km/h', a: a.sim.t80 ?? 9, b: b.sim.t80 ?? 9, fmtA: fmtTime(a.sim.t80), fmtB: fmtTime(b.sim.t80), higher: false },
    { label: 'Front Tire Grip (Turn-In)', a: a.fwLat, b: b.fwLat, fmt: v => v.toFixed(3), higher: true },
    { label: 'Rear Tire Grip (Tail Hold)', a: a.bwLat, b: b.bwLat, fmt: v => v.toFixed(3), higher: true },
    { label: 'High-Speed Tail Balance', a: a.stabilityMargin + 0.3, b: b.stabilityMargin + 0.3, fmtA: fmtStab(a.stabilityMargin), fmtB: fmtStab(b.stabilityMargin), rawA: a.stabilityMargin, rawB: b.stabilityMargin, higher: true },
    { label: 'Locked-Wheel Grip (F / R)', a: (a.fwBlock + a.bwBlock) / 2, b: (b.fwBlock + b.bwBlock) / 2, fmtA: `${a.fwBlock.toFixed(2)} / ${a.bwBlock.toFixed(2)}`, fmtB: `${b.fwBlock.toFixed(2)} / ${b.bwBlock.toFixed(2)}`, higher: true },
    { label: 'Trunk Storage (6 cells/line)', a: a.storageLines, b: b.storageLines, fmt: v => `${v * 6} cells (${v}L)`, higher: true },
    { label: 'Large Cargo Slots', a: a.cargoSlots, b: b.cargoSlots, fmt: v => `${v} slots`, higher: true },

    { header: 'Fixed Chassis & Handling Limits (Cannot Be Upgraded!)' },
    { label: 'Physics Drive Split (F/R)', a: Math.round(a.car.drive_bias * 100), b: Math.round(b.car.drive_bias * 100), fmtA: `${Math.round(a.car.drive_bias * 100)}/${Math.round((1 - a.car.drive_bias) * 100)} (${a.car.drive_label})`, fmtB: `${Math.round(b.car.drive_bias * 100)}/${Math.round((1 - b.car.drive_bias) * 100)} (${b.car.drive_label})`, higher: null },
    { label: 'Normal Braking Force', a: a.car.brake_acc, b: b.car.brake_acc, fmt: v => `${v.toFixed(1)} m/s²`, higher: true },
    { label: 'Low-Speed Turn Radius', a: a.car.turn_radius0_m, b: b.car.turn_radius0_m, fmt: v => `${v.toFixed(1)} m`, higher: false },
    { label: 'Wheelbase', a: a.car.wheelbase_m, b: b.car.wheelbase_m, fmt: v => `${v.toFixed(2)} m`, higher: false },
    { label: 'Max Steer Angle (0%→100%)', a: a.car.steer_ang0_deg, b: b.car.steer_ang0_deg, fmtA: `${a.car.steer_ang0_deg.toFixed(1)}° → ${a.car.steer_ang100_deg.toFixed(1)}°`, fmtB: `${b.car.steer_ang0_deg.toFixed(1)}° → ${b.car.steer_ang100_deg.toFixed(1)}°`, higher: true },
    { label: 'Steering Turn Speed', a: a.car.steer_spd0, b: b.car.steer_spd0, fmt: v => `${v.toFixed(2)} rad/s`, higher: true },
    { label: '5° Slip Tire Turn-In Bite', a: a.car.lat_bite_5deg, b: b.car.lat_bite_5deg, fmt: v => v.toFixed(3), higher: true },
    { label: 'Suspension Clearance', a: a.car.susp_rest_m, b: b.car.susp_rest_m, fmtA: `${a.car.susp_rest_m.toFixed(2)} m (stiff ${a.car.susp_stiff})`, fmtB: `${b.car.susp_rest_m.toFixed(2)} m (stiff ${b.car.susp_stiff})`, higher: null },
    { label: 'Shift Duration / Gears', a: a.car.shift_dur_ms, b: b.car.shift_dur_ms, fmtA: `${a.car.shift_dur_ms} ms (${a.car.gears.length}G)`, fmtB: `${b.car.shift_dur_ms} ms (${b.car.gears.length}G)`, higher: false }
  ];

  document.getElementById('car-compare-bars').innerHTML = renderCompareBarsHTML(rows);
  renderCarCanvases();
  renderCarsTable();
}

function renderCarCanvases() {
  const a = evalCarBuild(state.carA);
  const b = evalCarBuild(state.carB);
  car3D?.setBuilds(a, b);
  renderCar3DTelemetry(a, b);
  drawCarAccelCanvas(a, b);
  drawCarGripCanvas(a, b);
}

function renderCar3DTelemetry(a, b) {
  const el = document.getElementById('car-3d-telemetry');
  if (!el) return;

  const card = (build, side, cfg) => {
    const tag = side === 'a' ? 'CAR A' : 'CAR B';
    const powerSplit = `${Math.round(build.car.drive_bias * 100)}% F / ${Math.round((1 - build.car.drive_bias) * 100)}% R`;
    if (state.steerVisMode === 'uturn') {
      const r = build.car.turn_radius0_m;
      const diam = r * 2;
      const over = diam - 10;
      const badge = over > 0.6
        ? `<span class="tag tag-rose">Jumps Curb (+${over.toFixed(1)} m)</span>`
        : `<span class="tag tag-emerald">Clears 10 m Street</span>`;
      return `
        <div class="tele-card ${side === 'b' ? 'side-b' : ''}">
          <div class="tele-head">
            <strong>${tag}: ${build.car.name} <span class="muted">(${powerSplit})</span></strong>
            ${badge}
          </div>
          <div class="tele-metrics">
            <div class="tele-box"><div class="lbl">Turn Radius</div><div class="val">${r.toFixed(1)} m</div></div>
            <div class="tele-box"><div class="lbl">U-Turn Width</div><div class="val">${diam.toFixed(1)} m</div></div>
            <div class="tele-box"><div class="lbl">Max Wheel Lock</div><div class="val">${build.car.steer_ang0_deg.toFixed(1)}°</div></div>
          </div>
          <div class="tele-tip">Wheelbase ${build.car.wheelbase_m.toFixed(2)} m · Ground clearance ${build.car.susp_rest_m.toFixed(2)} m · Fixed by chassis (cannot be upgraded).</div>
        </div>
      `;
    } else {
      const p = CarArena3DView.evalCornerPhysics(build, state.steerSpeedKmh, state.steerThrottle);
      const bCls = p.level === 'good' ? 'tag-emerald' : p.level === 'warn' ? 'tag-amber' : 'tag-rose';
      const tip = p.level === 'good'
        ? 'Rear grips stronger than Front — tail tracks cleanly around the 90° corner.'
        : (cfg.steer < 2
          ? 'Rear breaks loose before Front! Equip Reinforced Steering Rack above to flip Rear > Front.'
          : 'Uncheck "Holding Gas (W)" to keep rear tires from losing lateral grip mid-turn.');
      return `
        <div class="tele-card ${side === 'b' ? 'side-b' : ''}">
          <div class="tele-head">
            <strong>${tag}: ${build.car.name} <span class="muted">(${powerSplit})</span></strong>
            <span class="tag ${bCls}">${p.status}</span>
          </div>
          <div class="tele-metrics">
            <div class="tele-box"><div class="lbl">Front Grip</div><div class="val" style="color:#38bdf8">${p.frontEff.toFixed(2)}</div></div>
            <div class="tele-box"><div class="lbl">Rear Grip</div><div class="val" style="color:${p.margin >= 0 ? '#34d399' : '#fb7185'}">${p.rearEff.toFixed(2)}</div></div>
            <div class="tele-box"><div class="lbl">Rear − Front</div><div class="val" style="color:${p.margin >= 0 ? '#34d399' : '#fb7185'}">${p.margin >= 0 ? '+' : ''}${p.margin.toFixed(3)}</div></div>
          </div>
          <div class="tele-tip">${tip}</div>
        </div>
      `;
    }
  };

  el.innerHTML = card(a, 'a', state.carA) + card(b, 'b', state.carB);
}

function drawCarAccelCanvas(a, b) {
  const c = setupCanvas('canvas-car-accel', 330);
  if (!c) return;
  const { ctx, w, h } = c;
  const pad = { l: 54, r: 20, t: 34, b: 44 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const maxT = 6.0;
  const maxKmh = Math.max(110, a.maxSpeedKmh, b.maxSpeedKmh) * 1.08;

  const xTicks = [0, 1, 2, 3, 4, 5, 6].map(v => ({ val: v, frac: v / maxT }));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ val: maxKmh * f, frac: f }));
  drawGrid(ctx, pad, pw, ph, xTicks, yTicks, v => `${v}s`, v => `${Math.round(v)}`, 'Time from Standstill (seconds)', 'Speed (km/h)');

  const mapX = t => pad.l + (Math.min(t, maxT) / maxT) * pw;
  const mapY = kmh => pad.t + ph * (1 - kmh / maxKmh);

  const y80 = mapY(80);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(pad.l, y80); ctx.lineTo(pad.l + pw, y80); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText('80 km/h', pad.l + pw - 4, y80 - 5);

  const plot = (trace, col, dashed) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = dashed ? 1.5 : 2.5;
    ctx.globalAlpha = dashed ? 0.45 : 1;
    ctx.setLineDash(dashed ? [5, 4] : []);
    ctx.beginPath();
    trace.forEach((p, i) => {
      if (p.t > maxT + 0.05) return;
      const x = mapX(p.t), y = mapY(p.kmh);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  };

  plot(a.stockSim.trace, COLOR_A, true);
  plot(b.stockSim.trace, COLOR_B, true);
  plot(a.sim.trace, COLOR_A, false);
  plot(b.sim.trace, COLOR_B, false);

  drawLegend(ctx, pad.l, 16, [
    { color: COLOR_A, label: `${a.car.name} (${a.maxSpeedKmh.toFixed(0)} km/h)` },
    { color: COLOR_B, label: `${b.car.name} (${b.maxSpeedKmh.toFixed(0)} km/h)` }
  ]);

  const hv = state.hover.carAccel;
  if (hv && hv.mx >= pad.l && hv.mx <= pad.l + pw && hv.my >= pad.t && hv.my <= pad.t + ph) {
    const ht = ((hv.mx - pad.l) / pw) * maxT;
    const vA = sampleTraceY(a.sim.trace, ht, 't', 'kmh');
    const vB = sampleTraceY(b.sim.trace, ht, 't', 'kmh');
    const sA = sampleTraceY(a.stockSim.trace, ht, 't', 'kmh');
    const sB = sampleTraceY(b.stockSim.trace, ht, 't', 'kmh');
    const hx = mapX(ht);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
    ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ph); ctx.stroke();
    ctx.fillStyle = COLOR_A; ctx.beginPath(); ctx.arc(hx, mapY(vA), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLOR_B; ctx.beginPath(); ctx.arc(hx, mapY(vB), 4.5, 0, Math.PI * 2); ctx.fill();
    showTooltip('tt-car-accel', hv.mx, hv.my, w, h, `
      <div class="tt-hdr">t = ${ht.toFixed(2)} s</div>
      <div class="tt-row"><span class="tt-a">${a.car.name}</span><span>${vA.toFixed(1)} km/h (stk ${sA.toFixed(0)})</span></div>
      <div class="tt-row"><span class="tt-b">${b.car.name}</span><span>${vB.toFixed(1)} km/h (stk ${sB.toFixed(0)})</span></div>
    `);
  } else {
    hideTooltip('tt-car-accel');
  }
}

function drawCarGripCanvas(a, b) {
  const c = setupCanvas('canvas-car-grip', 330);
  if (!c) return;
  const { ctx, w, h } = c;
  const pad = { l: 54, r: 20, t: 34, b: 44 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const maxDeg = 30;
  const maxGrip = Math.max(3.0, a.bwLat, b.bwLat, a.fwLat, b.fwLat) * 1.08;

  const xTicks = [0, 5, 10, 15, 20, 25, 30].map(v => ({ val: v, frac: v / maxDeg }));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ val: maxGrip * f, frac: f }));
  drawGrid(ctx, pad, pw, ph, xTicks, yTicks, v => `${v}°`, v => v.toFixed(1), 'Tire Slip Angle (degrees)', 'Effective Rear Lateral Grip');

  const mapX = d => pad.l + (Math.min(d, maxDeg) / maxDeg) * pw;
  const mapY = g => pad.t + ph * (1 - g / maxGrip);

  const capY = mapY(1.45);
  ctx.fillStyle = 'rgba(52, 211, 153, 0.06)';
  ctx.fillRect(pad.l, capY, pw, pad.t + ph - capY);
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(pad.l, capY); ctx.lineTo(pad.l + pw, capY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#34d399';
  ctx.font = '10.5px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Typical cruise corner demand (above this = zero-slip clamp)', pad.l + pw - 6, capY - 6);

  const x5 = mapX(5);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.beginPath(); ctx.moveTo(x5, pad.t); ctx.lineTo(x5, pad.t + ph); ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.font = '10px ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('5° turn-in', x5 + 4, pad.t + 14);

  const plotCurve = (curve, stiff, col, dashed) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = dashed ? 1.5 : 2.5;
    ctx.globalAlpha = dashed ? 0.45 : 1;
    ctx.setLineDash(dashed ? [5, 4] : []);
    ctx.beginPath();
    curve.forEach(([deg, y], i) => {
      if (deg > maxDeg + 1) return;
      const x = mapX(deg), py = mapY(y * stiff);
      if (i === 0) ctx.moveTo(x, py);
      else ctx.lineTo(x, py);
    });
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  };

  plotCurve(a.car.bw_lat_curve, a.car.bw_lat_stiff, COLOR_A, true);
  plotCurve(b.car.bw_lat_curve, b.car.bw_lat_stiff, COLOR_B, true);
  plotCurve(a.car.bw_lat_curve, a.bwLat, COLOR_A, false);
  plotCurve(b.car.bw_lat_curve, b.bwLat, COLOR_B, false);

  drawLegend(ctx, pad.l, 16, [
    { color: COLOR_A, label: `${a.car.name} Rear (${a.bwLat.toFixed(2)})` },
    { color: COLOR_B, label: `${b.car.name} Rear (${b.bwLat.toFixed(2)})` }
  ]);

  const hv = state.hover.carGrip;
  if (hv && hv.mx >= pad.l && hv.mx <= pad.l + pw && hv.my >= pad.t && hv.my <= pad.t + ph) {
    const deg = ((hv.mx - pad.l) / pw) * maxDeg;
    const gA = sampleCurveY(a.car.bw_lat_curve, deg) * a.bwLat;
    const gB = sampleCurveY(b.car.bw_lat_curve, deg) * b.bwLat;
    const hx = mapX(deg);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
    ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ph); ctx.stroke();
    ctx.fillStyle = COLOR_A; ctx.beginPath(); ctx.arc(hx, mapY(gA), 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLOR_B; ctx.beginPath(); ctx.arc(hx, mapY(gB), 4.5, 0, Math.PI * 2); ctx.fill();
    showTooltip('tt-car-grip', hv.mx, hv.my, w, h, `
      <div class="tt-hdr">Slip Angle: ${deg.toFixed(1)}°</div>
      <div class="tt-row"><span class="tt-a">${a.car.name} Rear</span><span>${gA.toFixed(2)} grip</span></div>
      <div class="tt-row"><span class="tt-b">${b.car.name} Rear</span><span>${gB.toFixed(2)} grip</span></div>
    `);
  } else {
    hideTooltip('tt-car-grip');
  }
}

function renderCarsTable() {
  const { key, dir } = state.carSort;
  const list = [...state.cars].sort((a, b) => {
    const av = a[key], bv = b[key];
    if (typeof av === 'string') return av.localeCompare(bv) * dir;
    return (av - bv) * dir;
  });

  document.querySelectorAll('#cars-table th[data-csort]').forEach(th => {
    th.classList.remove('sort-asc', 'sort-desc');
    if (th.dataset.csort === key) th.classList.add(dir === 1 ? 'sort-asc' : 'sort-desc');
  });

  const tbody = document.getElementById('cars-tbody');
  tbody.innerHTML = list.map(c => {
    const t80s = c.sim_stock.t0_80 ? `${c.sim_stock.t0_80.toFixed(2)}s` : '—';
    const t80m = c.sim_full.t0_80 ? `${c.sim_full.t0_80.toFixed(2)}s` : '—';
    const uiStr = `${Math.round(c.ui_bars.speed * 100)} / ${Math.round(c.ui_bars.accel * 100)} / ${Math.round(c.ui_bars.handling * 100)}*`;
    const driveSub = c.id === 'royal_e_1' || c.id === 'longhorn_van_1'
      ? `${Math.round(c.drive_bias * 100)}/${Math.round((1 - c.drive_bias) * 100)} <span class="sub-val">(UI: RWD)</span>`
      : `${c.drive_label} <span class="sub-val">${Math.round(c.drive_bias * 100)}/${Math.round((1 - c.drive_bias) * 100)}</span>`;
    return `
      <tr data-car-id="${c.id}">
        <td><span class="class-badge">${c.tier}</span></td>
        <td class="wep-name">${c.name}</td>
        <td>${driveSub}</td>
        <td class="num">${c.max_speed_kmh.toFixed(1)} → <strong>${c.max_speed_full_kmh.toFixed(1)}</strong></td>
        <td class="num">${t80s} → <strong>${t80m}</strong></td>
        <td class="num">${c.brake_acc.toFixed(1)} m/s²</td>
        <td class="num">${c.fw_lat_stiff.toFixed(2)}/${c.bw_lat_stiff.toFixed(2)} <div class="sub-val">Max ${c.fw_lat_full.toFixed(2)}/${c.bw_lat_full.toFixed(2)}</div></td>
        <td class="num">${c.turn_radius0_m.toFixed(1)} m</td>
        <td class="num">${c.lat_bite_5deg.toFixed(3)}</td>
        <td class="num">${c.storage_lines_base * 6} → <strong>${c.storage_lines_max * 6}</strong></td>
        <td class="num">${c.cargo_slots_base} → <strong>${c.cargo_slots_max}</strong></td>
        <td class="num faint">${uiStr}</td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('tr').forEach(tr => {
    tr.addEventListener('click', e => {
      const id = tr.dataset.carId;
      const side = e.shiftKey ? 'carB' : 'carA';
      const next = getCar(id);
      state[side].id = id;
      state[side].bags = Math.min(state[side].bags, next.storage_upg_slots * 3);
      state[side].cargo = Math.min(state[side].cargo, next.cargo_upg_slots * 2);
      renderVehiclesTab();
      document.getElementById('tab-vehicles').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

init().catch(err => {
  console.error(err);
  document.querySelector('.main-content').innerHTML = `
    <div class="card">
      <h3>Failed to load JSON data</h3>
      <p class="muted">If you opened <code>index.html</code> directly via <code>file://</code>, browsers block <code>fetch()</code> requests. Serve this folder locally with <code>python -m http.server 8000</code> or deploy directly to GitHub Pages.</p>
    </div>
  `;
});
