// ROB RUN Hidden Stats DB (v0.7.0) — Zero-dependency vanilla ES module

const COLOR_A = '#22d3ee';
const COLOR_B = '#f59e0b';
const COLOR_GRID = '#1e293b';
const COLOR_AXIS = '#475569';
const COLOR_TEXT = '#cbd5e1';

function getWeaponImg(w, cls = 'wep-thumb') {
  const slug = w.id.replace(/_m_\d+$/, '');
  return `<img class="${cls}" src="./img/weapons/${slug}.webp" alt="${w.base}" />`;
}

function getCarImg(c, cls = 'car-thumb') {
  return `<img class="${cls}" src="./img/cars/${c.id}.webp" alt="${c.name}" />`;
}

// True-scale orthographic renders of ROB RUN's basic player 3D models (330x570 @ 300 px/m, feet at y=564)
// Poses extracted from official Man_Rifle_Idle / Man_Rifle_Idle_Aiming / Woman_Rifle_Idle / Woman_Rifle_Idle_Aiming clips.
// Server hitbox radii from SkeletonHitBoxConfigs.Player (shared identically by Man & Woman):
//   Head sphere R = 0.145 m (29 cm) · Body capsule R = 0.260 m (52 cm) · Legs capsule R = 0.220 m (44 cm)
const CHAR_MODELS = {
  man: {
    label: 'Man',
    poses: {
      default: { src: './img/characters/player_man.webp',       label: 'Default',   heightM: 1.792, headX:  0.000, headY: 1.670, chestX: 0.000, chestY: 1.280, bodyTop: 1.64, bodyBot: 0.86, legsTop: 0.92, legsBot: 0.02, img: null },
      rifle:   { src: './img/characters/player_man_rifle.webp', label: 'Rifle',     heightM: 1.773, headX:  0.003, headY: 1.653, chestX: 0.018, chestY: 1.274, bodyTop: 1.62, bodyBot: 0.84, legsTop: 0.90, legsBot: 0.02, img: null },
      ads:     { src: './img/characters/player_man_ads.webp',   label: 'Rifle ADS', heightM: 1.755, headX: -0.032, headY: 1.635, chestX: 0.037, chestY: 1.273, bodyTop: 1.60, bodyBot: 0.84, legsTop: 0.90, legsBot: 0.02, img: null }
    }
  },
  woman: {
    label: 'Woman',
    poses: {
      default: { src: './img/characters/player_woman.webp',       label: 'Default',   heightM: 1.760, headX:  0.000, headY: 1.645, chestX: 0.000, chestY: 1.250, bodyTop: 1.61, bodyBot: 0.84, legsTop: 0.90, legsBot: 0.02, img: null },
      rifle:   { src: './img/characters/player_woman_rifle.webp', label: 'Rifle',     heightM: 1.751, headX:  0.015, headY: 1.636, chestX: 0.017, chestY: 1.265, bodyTop: 1.60, bodyBot: 0.84, legsTop: 0.90, legsBot: 0.02, img: null },
      ads:     { src: './img/characters/player_woman_ads.webp',   label: 'Rifle ADS', heightM: 1.736, headX: -0.004, headY: 1.616, chestX: 0.017, chestY: 1.265, bodyTop: 1.59, bodyBot: 0.84, legsTop: 0.90, legsBot: 0.02, img: null }
    }
  }
};
const SERVER_HITBOX = { headR: 0.145, bodyR: 0.260, legsR: 0.220 };
const CHAR_IMG_META = { w: 330, h: 570, pxPerM: 300, centerX: 165, feetY: 564 };
// Verified from space-battle_scenes_all.bundle (ArmedVCam) & references.dat (BattleCharacterConfig.CameraStand + WeaponAimCameraDescriptions):
//   Hipfire: 60° FOV, camera +1.95 m behind shooter (CameraStand Dist 2.00 m - Sh.z 0.05 m, Sh.x = +0.45 m)
//   3P ADS:  50°–55° FOV, camera +0.80 m behind shooter (default_third_person Dist 1.00 m - Sh.z 0.20 m, Sh.x = +0.33 m)
//   FP/Optic: 35°–55° FOV, camera at optic lens (Dist 0.00 m, Sh.z ≈ +0.10 m)
const CAMERA_PRESETS = {
  hip: { fov: 60.0, setbackM: 1.95, shoulderX: 0.45 },
  tp:  { setbackM: 0.80, shoulderX: 0.33 },
  fp:  { setbackM: -0.10, shoulderX: 0.00 }
};
const OPTIC_NAMES = { iron: 'Iron Sights', dot: 'Red Dot', holo: 'Holographic', acog: 'Telescopic' };

function preloadCharacterSprites() {
  for (const model of Object.values(CHAR_MODELS)) {
    for (const pose of Object.values(model.poses)) {
      const img = new Image();
      img.onload = () => {
        if (document.querySelector('.tab-panel.active')?.id === 'tab-compare') {
          drawTargetSpreadSimulator(getWeapon(state.cmpA), getWeapon(state.cmpB));
        }
      };
      img.src = pose.src;
      pose.img = img;
    }
  }
}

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
  cmpReloadCancel: false,
  falloffMode: 'ttk',
  falloffZoom: 60,
  recoilMode: 'time',
  spreadChartMode: 'shots',
  spreadModel: 'man',
  spreadPose: 'default',
  spreadView: 'zoom',
  spreadShowHitbox: true,
  spreadShowRecoil: false,
  spreadStance: 'ads_fp',
  spreadSeed: 1,

  // Vehicles & Augments
  carA: { id: 'longhorn_titan_1', ecu: 0, turbo: 0, cooling: 0, steer: 0, susp: 0, bags: 0, cargo: 0 },
  carB: { id: 'royal_e_1', ecu: 0, turbo: 0, cooling: 0, steer: 0, susp: 0, bags: 0, cargo: 0 },
  carSort: { key: 'tier_idx', dir: 1 },
  steerVisMode: 'highspeed',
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

const TIER_ORDER = { Starter: 0, 'Tier 1': 1, 'Tier 2': 2, 'Tier 3': 3, 'Tier 4': 4, Police: 5 };

// ==================== INIT ====================
async function init() {
  const [wepData, carData, armorData] = await Promise.all([
    fetch('./data/weapons.json?v=12').then(r => r.json()),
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

  preloadCharacterSprites();
  setupTabs();
  setupWeaponsTab();
  setupCompareTab();
  setupVehiclesTab();
  setupSurrenderCalc();
  setupQuickTransferCalc();
  setupCanvasInteractions();

  renderWeaponsTab();
  renderCompareTab();
  renderVehiclesTab();

  window.addEventListener('resize', () => {
    const active = document.querySelector('.tab-panel.active')?.id;
    if (active === 'tab-compare') renderCompareCanvases();
    if (active === 'tab-vehicles') renderCarCanvases();
  });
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
      if (target === 'compare') requestAnimationFrame(renderCompareCanvases);
      if (target === 'vehicles') requestAnimationFrame(renderCarCanvases);
      setCryptoFarmActive(target === 'mechanics');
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

function simulateKill(w, dist, armorTier, zone, useReloadCancel = state.cmpReloadCancel) {
  const baseBody = getDamageAtDistance(w, dist);
  if (baseBody <= 0) {
    return { dmg: 0, stk: Infinity, ttkMs: Infinity, pureFireMs: Infinity, reloads: 0, reloadMs: 0, reloadedShells: 0, dps: 0, effDmg: 0 };
  }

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

  const mag = Math.max(1, w.mag);
  const reloads = shots > mag ? Math.floor((shots - 1) / mag) : 0;
  let reloadMs = 0;
  let reloadedShells = 0;
  if (reloads > 0) {
    if (w.single_bullet_reload) {
      reloadedShells = shots - mag;
      reloadMs = reloads * w.reload_pre_ms + reloadedShells * w.reload_cast_ms;
    } else {
      const singleReload = useReloadCancel ? w.min_reload_ms : w.reload_cast_ms;
      reloadMs = reloads * singleReload;
    }
  }

  const pureFireMs = shots <= 1 ? 0 : Math.round((shots - 1) * w.shot_cd_ms);
  const ttkMs = shots <= 1 ? 0 : Math.round((shots - 1 - reloads) * w.shot_cd_ms + reloadMs);
  const avgShot = zone === 'head' ? headShot : zone === 'body' ? bodyShot : (bodyShot + headShot) / 2;
  const dps = avgShot * (w.rpm / 60);
  return { dmg: baseBody, effDmg: avgShot, stk: shots, ttkMs, pureFireMs, reloads, reloadMs, reloadedShells, dps };
}

// Exact ROB RUN 20 Hz (50 ms) tick loop matching FireSystem.Tick + WeaponSpreadSystem.Tick:
// On ticks where a shot fires (ShotEvent.Invoked == true), ONLY +shot_inc runs (no -tick_dec).
// On non-shot ticks, ONLY -tick_dec runs. Bullets use pre-increment spread.
function simulateMagSpread20Hz(w, minSpread, maxSpread) {
  let cur = minSpread;
  let peakSpread = minSpread;
  let shotEndTs = 0;
  let tMs = 0;
  let hitsCapShot = null;
  const shots = [];

  while (shots.length < w.mag && tMs < 60000) {
    if (tMs >= shotEndTs) {
      const idx = shots.length;
      peakSpread = Math.max(peakSpread, cur);
      if (hitsCapShot === null && maxSpread > minSpread && cur >= maxSpread - 1e-6) {
        hitsCapShot = idx + 1;
      }
      shots.push({ i: idx, t: tMs / 1000, spread: cur });
      const offset = idx > 0 ? Math.min(50, tMs - shotEndTs) : 0;
      shotEndTs = tMs + w.shot_cd_ms - offset;
      cur = Math.min(maxSpread, Math.max(minSpread, cur + w.shot_inc));
    } else {
      cur = Math.min(maxSpread, Math.max(minSpread, cur - w.tick_dec));
    }
    tMs += 50;
  }
  const magEmptySec = shots.length ? shots[shots.length - 1].t : 0;
  return { shots, peakSpread, hitsCapShot, magEmptySec };
}

function simulateSpread20Hz(w, maxSec = 2.0) {
  const minSpread = w.ads_spread_min;
  const maxSpread = w.ads_spread_max;
  let cur = minSpread;
  let shotEndTs = 0;
  let fired = 0;
  let peakSpread = minSpread;
  let magEmptySec = 0;
  const pts = [];
  const maxMs = Math.round(maxSec * 1000);

  for (let tMs = 0; tMs <= maxMs; tMs += 50) {
    const isShot = fired < w.mag && tMs >= shotEndTs;
    pts.push({ t: tMs / 1000, s: cur, shotNum: isShot ? fired + 1 : null });
    if (isShot) {
      peakSpread = Math.max(peakSpread, cur);
      const offset = fired > 0 ? Math.min(50, tMs - shotEndTs) : 0;
      shotEndTs = tMs + w.shot_cd_ms - offset;
      magEmptySec = tMs / 1000;
      fired++;
      cur = Math.min(maxSpread, Math.max(minSpread, cur + w.shot_inc));
    } else {
      cur = Math.min(maxSpread, Math.max(minSpread, cur - w.tick_dec));
    }
  }
  // If weapon hasn't emptied within maxMs, compute exact empty time from full-mag sim
  if (fired < w.mag) {
    const full = simulateMagSpread20Hz(w, minSpread, maxSpread);
    peakSpread = full.peakSpread;
    magEmptySec = full.magEmptySec;
  }
  return { pts, peakSpread, magEmptySec };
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
  const bestCancel = state.weapons.reduce(
    (best, w) => (w.reload_cancel_save_ms > best.reload_cancel_save_ms ? w : best),
    state.weapons[0]
  );
  const kpis = [
    { label: 'Weapon Variants', val: `${state.weapons.length}`, sub: `${bases} base weapons (Mk1–Mk3)` },
    { label: 'Spread Tick Rate', val: '20 Hz', sub: 'Fixed 50 ms decay · 0% ADS move penalty' },
    { label: 'Max Reload-Cancel Save', val: `−${bestCancel.reload_cancel_save_ms} ms`, sub: `${bestCancel.name} (LM 249 & CB45 −400 ms · most −300 ms)` },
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
          <div class="wep-cell">
            ${getWeaponImg(w, 'wep-thumb')}
            <div>
              <div class="wep-name">${w.name}</div>
              <div class="sub-val">${w.auto ? 'Auto' : 'Semi'} · ${w.mag} rd</div>
            </div>
          </div>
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

  document.getElementById('cmp-reload-cancel').addEventListener('change', e => {
    state.cmpReloadCancel = e.target.checked;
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

  document.getElementById('recoil-mode').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.recoilMode = btn.dataset.rmode;
    document.querySelectorAll('#recoil-mode button').forEach(b => b.classList.toggle('active', b === btn));
    renderCompareCanvases();
  });

  document.getElementById('spread-chart-mode').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.spreadChartMode = btn.dataset.scmode;
    document.querySelectorAll('#spread-chart-mode button').forEach(b => b.classList.toggle('active', b === btn));
    renderCompareCanvases();
  });

  document.getElementById('spread-view').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.spreadView = btn.dataset.view;
    document.querySelectorAll('#spread-view button').forEach(b => b.classList.toggle('active', b === btn));
    renderCompareCanvases();
  });

  document.getElementById('spread-model').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.spreadModel = btn.dataset.model;
    document.querySelectorAll('#spread-model button').forEach(b => b.classList.toggle('active', b === btn));
    renderCompareCanvases();
  });

  document.getElementById('spread-pose').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.spreadPose = btn.dataset.pose;
    document.querySelectorAll('#spread-pose button').forEach(b => b.classList.toggle('active', b === btn));
    renderCompareCanvases();
  });

  document.getElementById('spread-show-hitbox').addEventListener('change', e => {
    state.spreadShowHitbox = e.target.checked;
    renderCompareCanvases();
  });

  document.getElementById('spread-show-recoil').addEventListener('change', e => {
    state.spreadShowRecoil = e.target.checked;
    renderCompareCanvases();
  });

  document.getElementById('spread-stance').addEventListener('click', e => {
    const btn = e.target.closest('button');
    if (!btn) return;
    state.spreadStance = btn.dataset.stance;
    document.querySelectorAll('#spread-stance button').forEach(b => b.classList.toggle('active', b === btn));
    renderCompareCanvases();
  });

  document.getElementById('spread-reroll-btn').addEventListener('click', () => {
    state.spreadSeed++;
    renderCompareCanvases();
  });
}

function setCompareDistance(d) {
  state.cmpDist = Math.max(1, Math.min(160, Math.round(d)));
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

  const renderCard = (w, sim, otherSim, otherW, side) => {
    const adsTtk = sim.ttkMs + w.ads_in_ms;
    const otherAdsTtk = otherSim.ttkMs + otherW.ads_in_ms;
    const spreadCm = w.ads_spread_min * state.cmpDist * 100;
    const otherSpreadCm = otherW.ads_spread_min * state.cmpDist * 100;
    const ttkNote = !Number.isFinite(sim.stk)
      ? 'Out of range'
      : sim.reloads > 0
        ? `<span class="note-warn">${sim.stk} sh · +${w.single_bullet_reload ? `${sim.reloadedShells}sh` : `${sim.reloads}R`} reload (+${sim.reloadMs} ms)</span>`
        : `${sim.stk} shots to kill (1 mag)`;
    const climbCount = Math.min(10, w.mag);
    const climbTrace = getRecoilTrace(w);
    const climbVal = climbTrace[Math.min(climbCount, climbTrace.length - 1)]?.y ?? w.recoil_f10_sum_y;
    const otherClimbTrace = getRecoilTrace(otherW);
    const otherClimbVal = otherClimbTrace[Math.min(Math.min(10, otherW.mag), otherClimbTrace.length - 1)]?.y ?? otherW.recoil_f10_sum_y;
    const getRelMs = (x) => x.single_bullet_reload ? x.reload_pre_ms + x.reload_cast_ms : (state.cmpReloadCancel ? x.min_reload_ms : x.reload_cast_ms);
    const relWin = getRelMs(w) < getRelMs(otherW);
    return `
      <div class="summary-card ${side === 'b' ? 'side-b' : ''}">
        <div class="summary-head">
          <div class="summary-wep-title">
            ${getWeaponImg(w, 'wep-thumb-lg')}
            <h3>${w.name}</h3>
          </div>
          <span class="class-badge">${w.class} · ${Math.round(w.rpm)} RPM · ${w.mag} rd</span>
        </div>
        <div class="stat-grid">
          <div class="stat-box ${sim.ttkMs < otherSim.ttkMs ? 'win' : ''}">
            <div class="lbl">TTK${sim.reloads > 0 ? ' (incl. Reload)' : ''}</div>
            <div class="val">${Number.isFinite(sim.ttkMs) ? sim.ttkMs + ' ms' : 'OOR'}</div>
            <div class="note">${ttkNote}</div>
          </div>
          <div class="stat-box ${adsTtk < otherAdsTtk ? 'win' : ''}">
            <div class="lbl">ADS + TTK</div>
            <div class="val">${Number.isFinite(adsTtk) ? adsTtk + ' ms' : 'OOR'}</div>
            <div class="note">ADS in: ${w.ads_in_ms} ms${sim.reloads > 0 ? ' · incl. reload' : ''}</div>
          </div>
          <div class="stat-box ${sim.dps > otherSim.dps ? 'win' : ''}">
            <div class="lbl">DPS @ ${state.cmpDist}m</div>
            <div class="val">${sim.dps.toFixed(0)}</div>
            <div class="note">${sim.effDmg.toFixed(1)} avg dmg/shot</div>
          </div>
          <div class="stat-box ${relWin ? 'win' : ''}">
            <div class="lbl">Reload${state.cmpReloadCancel && !w.single_bullet_reload ? ' (Cancel)' : ''}</div>
            <div class="val">${w.single_bullet_reload ? w.reload_cast_ms + ' ms' : (state.cmpReloadCancel ? w.min_reload_ms : w.reload_cast_ms) + ' ms'}</div>
            <div class="note">${w.single_bullet_reload ? 'per shell (+' + w.reload_pre_ms + 'ms pre)' : (state.cmpReloadCancel ? 'Full ' + w.reload_cast_ms + ' ms' : 'Cancel ' + w.min_reload_ms + ' ms')}</div>
          </div>
          <div class="stat-box ${spreadCm < otherSpreadCm ? 'win' : ''}">
            <div class="lbl">1st-Shot ADS Spread</div>
            <div class="val">±${spreadCm.toFixed(1)} cm</div>
            <div class="note">at ${state.cmpDist} m (${w.ads_min_deg.toFixed(2)}°)</div>
          </div>
          <div class="stat-box ${climbVal < otherClimbVal ? 'win' : ''}">
            <div class="lbl">${climbCount}-Shot Climb</div>
            <div class="val">${climbVal.toFixed(1)}°</div>
            <div class="note">${w.recoil_f10_vert_dps.toFixed(1)}°/s V · ${w.recoil_f10_horiz_dps.toFixed(1)}°/s H</div>
          </div>
        </div>
      </div>
    `;
  };

  document.getElementById('cmp-summary-cards').innerHTML =
    renderCard(a, simA, simB, b, 'a') + renderCard(b, simB, simA, a, 'b');

  const magPeakA = simulateMagSpread20Hz(a, a.ads_spread_min, a.ads_spread_max).peakSpread * Math.max(1, state.cmpDist) * 100;
  const magPeakB = simulateMagSpread20Hz(b, b.ads_spread_min, b.ads_spread_max).peakSpread * Math.max(1, state.cmpDist) * 100;
  const fmtTtkBar = (s) => Number.isFinite(s.ttkMs)
    ? `${s.ttkMs} ms${s.reloads > 0 ? ` (+${s.reloads}R)` : ''}`
    : 'OOR';

  const relTimeA = a.single_bullet_reload ? a.reload_pre_ms + a.reload_cast_ms : (state.cmpReloadCancel ? a.min_reload_ms : a.reload_cast_ms);
  const relTimeB = b.single_bullet_reload ? b.reload_pre_ms + b.reload_cast_ms : (state.cmpReloadCancel ? b.min_reload_ms : b.reload_cast_ms);
  const rows = [
    { label: `Damage @ ${state.cmpDist}m`, a: simA.effDmg, b: simB.effDmg, fmt: v => v.toFixed(1), higher: true },
    { label: 'TTK (incl. Reload)', a: Number.isFinite(simA.ttkMs) ? simA.ttkMs : 0, b: Number.isFinite(simB.ttkMs) ? simB.ttkMs : 0, fmtA: fmtTtkBar(simA), fmtB: fmtTtkBar(simB), higher: false, rawA: simA.ttkMs, rawB: simB.ttkMs },
    { label: 'ADS In Time', a: a.ads_in_ms, b: b.ads_in_ms, fmt: v => `${v} ms`, higher: false },
    { label: 'Equip Time', a: a.equip_ms, b: b.equip_ms, fmt: v => `${v} ms`, higher: false },
    { label: `Reload Time${state.cmpReloadCancel ? ' (Cancel)' : ''}`, a: relTimeA, b: relTimeB, fmtA: a.single_bullet_reload ? `${a.reload_pre_ms}+${a.reload_cast_ms}/sh` : `${relTimeA} ms`, fmtB: b.single_bullet_reload ? `${b.reload_pre_ms}+${b.reload_cast_ms}/sh` : `${relTimeB} ms`, higher: false },
    { label: `ADS Max Spread in Mag @ ${state.cmpDist}m`, a: magPeakA, b: magPeakB, fmt: v => `±${v.toFixed(1)} cm`, higher: false },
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

// ==================== WEAPON CANVASES ====================
function renderCompareCanvases() {
  const a = getWeapon(state.cmpA);
  const b = getWeapon(state.cmpB);
  drawTargetSpreadSimulator(a, b);
  drawRecoilCanvas(a, b);
  drawFalloffCanvas(a, b);
  drawSpreadCanvas(a, b);
}

// Deterministic fast PRNG so re-rolling shots is crisp and stable while dragging sliders
function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Clean 2D Target Spread-Cone & Full-Mag Dispersion Visualizer on True-Scale ROB RUN 3D Models
function drawTargetSpreadSimulator(a, b) {
  const isFovView = state.spreadView === 'fov';
  const canvasEl = document.getElementById('canvas-spread-target');
  const estW = Math.max(600, Math.round(canvasEl?.getBoundingClientRect().width || 1100));
  const estFrameW = Math.max(240, Math.round(estW / 2) - 28);
  const estFrameH = Math.round(estFrameW * (9 / 16));
  const targetH = isFovView ? Math.max(390, estFrameH + 148) : 340;
  const c = setupCanvas('canvas-spread-target', targetH);
  if (!c) return;
  const { ctx, w, h } = c;
  const halfW = Math.round(w / 2);
  const dist = Math.max(1, state.cmpDist);
  const stance = state.spreadStance; // 'ads_tp' | 'ads_fp' | 'hip_stand' | 'hip_move' | 'in_air'
  const isAds = stance === 'ads_tp' || stance === 'ads_fp';
  const modelGrp = CHAR_MODELS[state.spreadModel] || CHAR_MODELS.man;
  const poseCfg = modelGrp.poses[state.spreadPose] || modelGrp.poses.default;

  const showRecoil = state.spreadShowRecoil;

  const hintEl = document.getElementById('spread-target-hint');
  if (hintEl) {
    hintEl.textContent = isFovView
      ? `True 16:9 perspective with exact ROB RUN camera geometry (Hip/In-Air 60° +1.95m · 3P ADS 50°–55° +0.8m · Scope/Optic 35°–55° eye-level) & square [-spread, +spread]² dispersion${showRecoil ? ' + uncontrolled full-mag recoil climb' : ''} — ${getDistanceContextLabel(dist)}.`
      : `True centimeter scale on real ROB RUN player models with exact shared server hitboxes (29 cm Head · 52 cm Body · 44 cm Legs) and square [-spread, +spread]² bullet dispersion. ${showRecoil ? 'Showing uncontrolled full-mag recoil pattern + 20 Hz spread.' : 'ADS spread is identical in 3P ADS & Scope/Optic.'}`;
  }

  const getStanceBounds = (wep) => {
    if (stance === 'ads_tp') return { min: wep.ads_spread_min, max: wep.ads_spread_max, label: '3P ADS' };
    if (stance === 'ads_fp') {
      return {
        min: wep.ads_spread_min,
        max: wep.ads_spread_max,
        label: wep.can_fp_ads ? 'Scope / Optic' : '3P ADS (No Optic)'
      };
    }
    if (stance === 'hip_stand') return { min: wep.hip_still_stand.min, max: wep.hip_still_stand.max, label: 'Hip (Still)' };
    if (stance === 'in_air') return { min: wep.in_air.min, max: wep.in_air.max, label: 'In-Air' };
    return { min: wep.hip_move_stand.min, max: wep.hip_move_stand.max, label: 'Hip (Move)' };
  };

  // Exact 2D orthographic capsule check in meters (invariant across Target Zoom & In-Game FOV views!)
  const inCapsuleM = (xM, yM, cxM, topM, botM, rM) => {
    const cyClamped = Math.max(botM + rM, Math.min(topM - rM, yM));
    return Math.hypot(xM - cxM, yM - cyClamped) <= rM;
  };

  // Subtle translucent over-shoulder silhouette on bottom-left for authentic 3P Hipfire & 3P ADS framing
  const drawThirdPersonShoulder = (fx, fy, fw, fh, isHip) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, fy, fw, fh);
    ctx.clip();

    const cx = fx + fw * (isHip ? 0.21 : 0.13);
    const headY = fy + fh * (isHip ? 0.39 : 0.30);
    const headR = fh * (isHip ? 0.068 : 0.105);
    const neckY = headY + headR * 0.96;
    const shY = neckY + fh * (isHip ? 0.048 : 0.072);
    const shHalfW = fw * (isHip ? 0.105 : 0.172);
    const shLeftX = cx - shHalfW;
    const shRightX = cx + shHalfW;

    ctx.fillStyle = 'rgba(5, 9, 17, 0.46)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
    ctx.lineWidth = 1.25;

    // Unified smooth back-of-head + neck + shoulders silhouette (no seam between head & neck)
    ctx.beginPath();
    ctx.moveTo(shLeftX + shHalfW * 0.12, fy + fh + 4);
    ctx.quadraticCurveTo(shLeftX - fw * 0.01, fy + fh * 0.80, shLeftX, shY + fh * 0.07);
    ctx.quadraticCurveTo(shLeftX + fw * 0.008, shY - fh * 0.015, cx - headR * 0.52, neckY);
    ctx.bezierCurveTo(cx - headR * 0.95, headY + headR * 0.5, cx - headR * 0.95, headY - headR, cx, headY - headR);
    ctx.bezierCurveTo(cx + headR * 0.95, headY - headR, cx + headR * 0.95, headY + headR * 0.5, cx + headR * 0.52, neckY);
    ctx.quadraticCurveTo(shRightX - fw * 0.008, shY - fh * 0.015, shRightX, shY + fh * 0.07);
    ctx.quadraticCurveTo(shRightX + fw * 0.01, fy + fh * 0.80, shRightX - shHalfW * 0.12, fy + fh + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  // Authentic optic / telescopic sight lens framing for FP ADS (never blocks central enemy or spread circle)
  const drawOpticOverlay = (fx, fy, fw, fh, fovDeg, accentCol) => {
    const fcx = fx + fw / 2;
    const fcy = fy + fh / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(fx, fy, fw, fh);
    ctx.clip();

    if (fovDeg <= 45) {
      // Magnified Scope lens housing (35° Star-H / DRM-14, 45° KL-545 / LM 249)
      const rLens = fh * 0.475;
      ctx.beginPath();
      ctx.rect(fx, fy, fw, fh);
      ctx.arc(fcx, fcy, rLens, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(4, 7, 14, 0.78)';
      ctx.fill('evenodd');

      // Subtle glass rim & faint cool lens tint
      ctx.fillStyle = 'rgba(34, 211, 238, 0.025)';
      ctx.beginPath();
      ctx.arc(fcx, fcy, rLens, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(fcx, fcy, rLens, 0, Math.PI * 2);
      ctx.stroke();

      // Peripheral scope stadia posts (only along outer edge — inner 54% of lens stays 100% open)
      const innerR = rLens * 0.56;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(fcx - rLens + 2, fcy); ctx.lineTo(fcx - innerR, fcy);
      ctx.moveTo(fcx + innerR, fcy); ctx.lineTo(fcx + rLens - 2, fcy);
      ctx.moveTo(fcx, fcy + innerR); ctx.lineTo(fcx, fcy + rLens - 2);
      ctx.stroke();
    } else {
      // Wide-aperture 50°–55° FP optic (Red Dot / Holo / Iron Sights) — subtle corner optic vignette
      const vig = ctx.createRadialGradient(fcx, fcy, fh * 0.38, fcx, fcy, fw * 0.62);
      vig.addColorStop(0, 'rgba(4, 7, 14, 0)');
      vig.addColorStop(1, 'rgba(4, 7, 14, 0.46)');
      ctx.fillStyle = vig;
      ctx.fillRect(fx, fy, fw, fh);

      // Subtle optic frame bracket corners
      const pad = 16;
      const bLen = 18;
      ctx.strokeStyle = accentCol === COLOR_A ? 'rgba(34, 211, 238, 0.28)' : 'rgba(245, 158, 11, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fx + pad, fy + pad + bLen); ctx.lineTo(fx + pad, fy + pad); ctx.lineTo(fx + pad + bLen, fy + pad);
      ctx.moveTo(fx + fw - pad - bLen, fy + pad); ctx.lineTo(fx + fw - pad, fy + pad); ctx.lineTo(fx + fw - pad, fy + pad + bLen);
      ctx.moveTo(fx + pad, fy + fh - pad - bLen); ctx.lineTo(fx + pad, fy + fh - pad); ctx.lineTo(fx + pad + bLen, fy + fh - pad);
      ctx.moveTo(fx + fw - pad - bLen, fy + fh - pad); ctx.lineTo(fx + fw - pad, fy + fh - pad); ctx.lineTo(fx + fw - pad, fy + fh - pad - bLen);
      ctx.stroke();
    }
    ctx.restore();
  };

  const drawSide = (wep, xOff, pw, col, sideSeed) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(xOff, 0, pw, h);
    ctx.clip();

    if (xOff > 0) {
      ctx.strokeStyle = COLOR_AXIS;
      ctx.beginPath(); ctx.moveTo(xOff, 0); ctx.lineTo(xOff, h); ctx.stroke();
    }

    const bounds = getStanceBounds(wep);
    const isSg = wep.pellets > 1;
    const sgConeDeg = isAds ? state.shotgunRings.ads : state.shotgunRings.hip;
    const bx = xOff + Math.round(pw * 0.64);
    const bw = Math.max(115, xOff + pw - bx - 12);

    // Real ROB RUN camera parameters for this weapon & stance
    const isScopeActive = stance === 'ads_fp' && wep.can_fp_ads;
    const isPistolNoScope = stance === 'ads_fp' && !wep.can_fp_ads;
    const fovDeg = !isAds
      ? CAMERA_PRESETS.hip.fov
      : (isScopeActive ? wep.fp_fov : wep.tp_fov);
    const camSetbackM = !isAds
      ? CAMERA_PRESETS.hip.setbackM
      : (isScopeActive ? CAMERA_PRESETS.fp.setbackM : CAMERA_PRESETS.tp.setbackM);
    const camDist = Math.max(0.5, dist + camSetbackM);
    const opticName = OPTIC_NAMES[wep.optic_sight] || 'Optic';

    const fovTag = !isAds
      ? (stance === 'in_air'
        ? `${CAMERA_PRESETS.hip.fov}° 3P IN-AIR (+1.95m cam)`
        : `${CAMERA_PRESETS.hip.fov}° 3P HIPFIRE (+1.95m cam)`)
      : isScopeActive
        ? `${wep.fp_fov}° ${wep.fp_fov <= 45 ? 'SCOPE' : 'OPTIC'} · ${opticName}`
        : isPistolNoScope
          ? `${wep.tp_fov}° 3P ADS · No Optic (+0.8m)`
          : `${wep.tp_fov}° 3P ADS (+0.8m cam)`;

    // Exact aim coordinates in character-local meters (origin X=0 center, Y=0 ground under feet)
    const aimXM = state.cmpZone === 'head' ? poseCfg.headX : poseCfg.chestX;
    const aimYM = state.cmpZone === 'head' ? poseCfg.headY : poseCfg.chestY;

    // Exact spread simulation bounded strictly to the weapon's magazine size (wep.mag)
    const magSim = simulateMagSpread20Hz(wep, bounds.min, bounds.max);
    const peakMagSpread = magSim.peakSpread;
    const bloomDegExtra = ((peakMagSpread - bounds.min) * 180) / Math.PI;
    const rMinM = isSg ? Math.tan((sgConeDeg * Math.PI) / 180) * dist : bounds.min * dist;
    const rMagMaxM = isSg
      ? Math.tan(((sgConeDeg + bloomDegExtra) * Math.PI) / 180) * dist
      : peakMagSpread * dist;
    const rCapM = isSg
      ? Math.tan(((sgConeDeg + ((bounds.max - bounds.min) * 180) / Math.PI) * Math.PI) / 180) * dist
      : bounds.max * dist;

    // Exact full-mag cumulative recoil path in target-plane meters (shot #1 fires at 0°, shot #N after N-1 kicks)
    const recoilTrace = showRecoil ? getRecoilTrace(wep) : null;
    const recoilPathM = showRecoil
      ? Array.from({ length: wep.mag }, (_, i) => {
          const rp = recoilTrace[Math.min(i, recoilTrace.length - 1)];
          return {
            shot: i + 1,
            xM: aimXM + Math.tan((rp.x * Math.PI) / 180) * dist,
            yM: aimYM + Math.tan((rp.y * Math.PI) / 180) * dist,
            xDeg: rp.x,
            yDeg: rp.y
          };
        })
      : null;

    // Sample bullet impacts in pure world meters (identical hit rate in BOTH Target Zoom & In-Game FOV!)
    const rng = makeRng(state.spreadSeed * 9973 + sideSeed * 313 + Math.round(dist) * 17);
    let hits = 0, headHits = 0;
    const nSamples = isSg ? wep.pellets : wep.mag;
    const impacts = [];

    for (let i = 0; i < nSamples; i++) {
      let dxM = 0, dyM = 0;
      if (isSg) {
        const ringFrac = i === 0 ? 0.08 : 0.72 + rng() * 0.28;
        const ang = (i / Math.max(1, nSamples - 1)) * Math.PI * 2 + (rng() - 0.5) * 0.32;
        const r = Math.tan((sgConeDeg * Math.PI) / 180) * dist * ringFrac;
        dxM = Math.cos(ang) * r;
        dyM = Math.sin(ang) * r;
      } else {
        // Exact ROB RUN server spread: independent uniform X & Y in [-spread, +spread] (square box)
        const shotSpread = magSim.shots[i].spread;
        dxM = (rng() * 2 - 1) * shotSpread * dist;
        dyM = (rng() * 2 - 1) * shotSpread * dist;
      }
      const baseX = (showRecoil && !isSg && recoilPathM) ? recoilPathM[i].xM : aimXM;
      const baseY = (showRecoil && !isSg && recoilPathM) ? recoilPathM[i].yM : aimYM;
      const xM = baseX + dxM;
      const yM = baseY - dyM; // screen +dy goes downward => world -Y
      const inHead = Math.hypot(xM - poseCfg.headX, yM - poseCfg.headY) <= SERVER_HITBOX.headR;
      const inBody = !inHead && inCapsuleM(xM, yM, poseCfg.chestX, poseCfg.bodyTop, poseCfg.bodyBot, SERVER_HITBOX.bodyR);
      const inLegs = !inHead && !inBody && inCapsuleM(xM, yM, 0, poseCfg.legsTop, poseCfg.legsBot, SERVER_HITBOX.legsR);
      const isHit = inHead || inBody || inLegs;
      if (isHit) hits++;
      if (inHead) headHits++;
      impacts.push({ xM, yM, isHit, inHead });
    }

    const hasMagBloom = peakMagSpread > bounds.min * 1.005;
    let recoilAboveInfo = null;

    // Helper: draw character sprite, optional server hitbox, bullet impacts, exact spread circles & center aim point
    const drawScene = (pxPerM, originX, feetY, showDots, showHitbox, clipRect) => {
      ctx.save();
      if (clipRect) {
        ctx.beginPath();
        ctx.rect(clipRect.x, clipRect.y, clipRect.w, clipRect.h);
        ctx.clip();
      }
      const toX = xM => originX + xM * pxPerM;
      const toY = yM => feetY - yM * pxPerM;
      const aimPxX = toX(aimXM);
      const aimPxY = toY(aimYM);

      // Draw real orthographic ROB RUN 3D player model at exact pxPerM
      const sprite = poseCfg.img;
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        const drawScale = pxPerM / CHAR_IMG_META.pxPerM;
        const drawW = CHAR_IMG_META.w * drawScale;
        const drawH = CHAR_IMG_META.h * drawScale;
        const drawX = originX - CHAR_IMG_META.centerX * drawScale;
        const drawY = feetY - CHAR_IMG_META.feetY * drawScale;
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.globalAlpha = 0.98;
        ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(51, 65, 85, 0.62)';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(toX(poseCfg.headX), toY(poseCfg.headY), 0.105 * pxPerM, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(toX(poseCfg.chestX - 0.19), toY(poseCfg.bodyTop - 0.08), 0.38 * pxPerM, (poseCfg.bodyTop - poseCfg.bodyBot) * pxPerM, 8); ctx.fill(); ctx.stroke();
      }

      // Optional ROB RUN exact 3-shape Server Hitbox overlay
      if (showHitbox && pxPerM >= 14) {
        const headR = SERVER_HITBOX.headR * pxPerM;
        const bodyR = SERVER_HITBOX.bodyR * pxPerM;
        const legsR = SERVER_HITBOX.legsR * pxPerM;
        ctx.save();
        ctx.setLineDash(pxPerM > 50 ? [4, 3] : [2, 2]);
        ctx.lineWidth = pxPerM > 50 ? 1.25 : 0.9;
        // Legs capsule
        ctx.fillStyle = 'rgba(148, 163, 184, 0.06)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.48)';
        ctx.beginPath();
        ctx.roundRect(toX(0) - legsR, toY(poseCfg.legsTop), legsR * 2, (poseCfg.legsTop - poseCfg.legsBot) * pxPerM, legsR);
        ctx.fill(); ctx.stroke();
        // Body capsule
        ctx.fillStyle = 'rgba(52, 211, 153, 0.07)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
        ctx.beginPath();
        ctx.roundRect(toX(poseCfg.chestX) - bodyR, toY(poseCfg.bodyTop), bodyR * 2, (poseCfg.bodyTop - poseCfg.bodyBot) * pxPerM, bodyR);
        ctx.fill(); ctx.stroke();
        // Head sphere
        ctx.fillStyle = 'rgba(251, 113, 133, 0.10)';
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.75)';
        ctx.beginPath();
        ctx.arc(toX(poseCfg.headX), toY(poseCfg.headY), headR, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Exact bullet-spread boundary: square box [-spread, +spread]² for single-projectile weapons, circular ring for shotguns
      const drawSpreadRing = (rM, minVisiblePx, stroke, dash, fill, lw, alpha = 1.0) => {
        const rPx = Math.max(minVisiblePx, rM * pxPerM);
        const traceShape = () => {
          ctx.beginPath();
          if (isSg) {
            ctx.arc(aimPxX, aimPxY, rPx, 0, Math.PI * 2);
          } else {
            ctx.rect(aimPxX - rPx, aimPxY - rPx, rPx * 2, rPx * 2);
          }
        };
        ctx.save();
        ctx.globalAlpha = alpha;
        if (fill && rPx >= 3) {
          ctx.fillStyle = fill;
          traceShape();
          ctx.fill();
        }
        ctx.setLineDash(dash);
        ctx.strokeStyle = isFovView ? 'rgba(5, 10, 20, 0.68)' : 'rgba(9, 14, 26, 0.78)';
        ctx.lineWidth = lw + (isFovView ? 1.1 : 2.0);
        traceShape();
        ctx.stroke();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        traceShape();
        ctx.stroke();
        ctx.restore();
      };

      const rMinPx = rMinM * pxPerM;
      const rMaxPx = rMagMaxM * pxPerM;
      const ringFill = col === COLOR_A ? 'rgba(34, 211, 238, 0.09)' : 'rgba(245, 158, 11, 0.09)';

      if (hasMagBloom) {
        drawSpreadRing(rMagMaxM, isFovView ? 2.6 : 1.8, col, rMaxPx < 12 ? [3, 2.5] : [5, 4], showRecoil ? null : ringFill, isFovView ? 1.35 : 1.6, showRecoil ? 0.34 : 1.0);
      }

      // Optional full-magazine recoil pattern trajectory curve + shot milestone labels
      if (showRecoil && recoilPathM && recoilPathM.length > 1) {
        ctx.save();
        // Dark halo behind recoil polyline for high readability over sky & player
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(5, 10, 20, 0.78)';
        ctx.lineWidth = isFovView ? 3.2 : 3.8;
        ctx.beginPath();
        recoilPathM.forEach((p, idx) => {
          const px = toX(p.xM), py = toY(p.yM);
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();

        // Crisp colored recoil path
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.90;
        ctx.lineWidth = isFovView ? 1.65 : 2.0;
        ctx.stroke();

        // Count how many shots climbed above top of viewport
        const topBound = clipRect ? clipRect.y + 4 : 4;
        const botBound = clipRect ? clipRect.y + clipRect.h - 4 : h - 4;
        const rightBound = clipRect ? clipRect.x + clipRect.w - 32 : w - 32;
        let aboveCount = 0;
        for (const p of recoilPathM) {
          if (toY(p.yM) < topBound) aboveCount++;
        }
        if (aboveCount > 0) {
          const lastPt = recoilPathM[recoilPathM.length - 1];
          recoilAboveInfo = { aboveCount, maxDeg: lastPt.yDeg };
        }

        // Draw clean milestone nodes & non-overlapping #shot labels inside viewport
        const total = recoilPathM.length;
        const isMilestone = (s) => {
          if (s === total) return true;
          if (total <= 8) return s === 2 || s === 4 || s === 6;
          if (total <= 18) return s === 2 || s === 5 || s === 10 || s === 15;
          if (total <= 60) return s === 2 || s === 3 || s === 5 || s === 10 || s === 20 || s === 30 || s === 40 || s === 50;
          return s === 5 || s === 10 || s === 25 || s === 50 || s === 100 || s === 150;
        };

        let lastLabelY = Infinity;
        ctx.font = '700 9.5px ui-monospace, monospace';
        ctx.globalAlpha = 1.0;
        for (let i = 1; i < total; i++) {
          const p = recoilPathM[i];
          const px = toX(p.xM), py = toY(p.yM);
          if (py < topBound + 10 || py > botBound) continue;
          const major = isMilestone(p.shot);
          if (major) {
            ctx.fillStyle = col;
            ctx.strokeStyle = '#050a14';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(px, py, isFovView ? 2.8 : 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            if (Math.abs(py - lastLabelY) >= 13) {
              const flipLeft = px > rightBound;
              const lx = flipLeft ? px - 6 : px + 6;
              ctx.textAlign = flipLeft ? 'right' : 'left';
              ctx.strokeStyle = 'rgba(5, 10, 20, 0.92)';
              ctx.lineWidth = 3.0;
              ctx.strokeText(`#${p.shot}`, lx, py + 3);
              ctx.fillStyle = '#f8fafc';
              ctx.fillText(`#${p.shot}`, lx, py + 3);
              lastLabelY = py;
            }
          }
        }
        ctx.restore();
      }

      // Bullet impact dots inside spread cone (or along climbing recoil pattern)
      if (showDots) {
        const dotR = isFovView
          ? Math.max(1.1, Math.min(2.6, pxPerM * 0.022))
          : (isSg ? 3.5 : nSamples > 60 ? 2.0 : 2.9);
        ctx.save();
        if (isFovView && !showRecoil && rMaxPx < 5) ctx.globalAlpha = 0.78;
        for (const pt of impacts) {
          ctx.fillStyle = pt.inHead ? '#fb7185' : pt.isHit ? '#34d399' : '#fbbf24';
          ctx.beginPath();
          ctx.arc(toX(pt.xM), toY(pt.yM), dotR, 0, Math.PI * 2);
          ctx.fill();
          if (dotR >= 1.8) {
            ctx.strokeStyle = '#050a14';
            ctx.lineWidth = nSamples > 60 || isFovView ? 0.65 : 1.1;
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Draw crisp 1st-shot solid ring above dots so exact 1st-shot area is always unmistakably clear
      drawSpreadRing(rMinM, isFovView ? 1.5 : 1.8, col, [], hasMagBloom || showRecoil ? null : ringFill, isFovView ? 1.45 : 2.2);

      // Clean center aim point (matches Target Zoom; pinpoint dot when FOV spread circle is tiny)
      ctx.save();
      if (!isFovView || rMinPx >= 7) {
        const ch = isFovView ? 4 : 6;
        ctx.strokeStyle = 'rgba(5, 10, 20, 0.85)';
        ctx.lineWidth = isFovView ? 2.2 : 2.8;
        ctx.beginPath();
        ctx.moveTo(aimPxX - ch - 1, aimPxY); ctx.lineTo(aimPxX + ch + 1, aimPxY);
        ctx.moveTo(aimPxX, aimPxY - ch - 1); ctx.lineTo(aimPxX, aimPxY + ch + 1);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.moveTo(aimPxX - ch, aimPxY); ctx.lineTo(aimPxX + ch, aimPxY);
        ctx.moveTo(aimPxX, aimPxY - ch); ctx.lineTo(aimPxX, aimPxY + ch);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = 'rgba(5, 10, 20, 0.85)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(aimPxX, aimPxY, 1.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      ctx.restore();
    };

    // Header
    ctx.fillStyle = col;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${wep.name} (${wep.mag} rd)`, xOff + 14, 20);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px ui-monospace, monospace';
    ctx.fillText(`${bounds.label} · ${dist} m · ${modelGrp.label} (${poseCfg.label}) · Aim: ${state.cmpZone === 'head' ? 'Head' : 'Chest'}`, xOff + 14, 35);

    const hitPct = Math.round((hits / nSamples) * 100);
    const hitCol = hitPct >= 85 ? '#34d399' : hitPct >= 55 ? '#fbbf24' : '#fb7185';
    const peakSub = !hasMagBloom
      ? 'Resets to min between shots'
      : (magSim.hitsCapShot
        ? `Hits ±${(rCapM * 100).toFixed(0)}cm cap on shot #${magSim.hitsCapShot}`
        : `Empty @ ${wep.mag}rd (cap ±${(rCapM * 100).toFixed(0)}cm)`);
    const hitCardLbl = isSg ? '8-PELLET HIT RATE' : `${wep.mag}-RD SERVER HIT RATE`;
    const hitCardSub = showRecoil
      ? (isSg
        ? '1st-shell hitbox · recoil path shown'
        : headHits > 0
          ? `${headHits} head · ${hits - headHits} body (w/ recoil)`
          : 'Uncontrolled spray (with recoil)')
      : (headHits > 0 ? `${headHits} head · ${hits - headHits} body` : 'Exact server hitbox (no recoil)');
    const firstCardLbl = isSg ? `${isAds ? 'ADS' : 'HIP'} PELLET RADIUS` : '1ST-SHOT SPREAD (SOLID)';
    const firstCardSub = isSg ? `${sgConeDeg}° fixed pellet ring` : `±${((Math.atan(bounds.min) * 180) / Math.PI).toFixed(2)}° square half-width`;
    const maxCardLbl = isSg ? `MAX CONE (${wep.mag}-RD MAG)` : `MAX BOX (${wep.mag}-RD MAG)`;

    const drawCard = (cx, cy, cw, ch, lbl, val, vCol, sub) => {
      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#263348';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 9.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(lbl, cx + 9, cy + 15);
      ctx.fillStyle = vCol;
      ctx.font = '700 14.5px ui-monospace, monospace';
      ctx.fillText(val, cx + 9, cy + 34);
      ctx.fillStyle = '#64748b';
      ctx.font = '9.5px system-ui, sans-serif';
      ctx.fillText(sub, cx + 9, cy + 48);
    };

    if (!isFovView) {
      // ===== MODE 1: TARGET ZOOM (Fixed 148 px/m orthographic stage + right stat column) =====
      const pxPerM = 148;
      const feetY = 324;
      const originX = xOff + Math.round(pw * 0.33);
      const aimPxX = originX + aimXM * pxPerM;
      const aimPxY = feetY - aimYM * pxPerM;

      // Subtle 20 cm measurement grid centered on aim point
      const step20 = 0.20 * pxPerM;
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.9)';
      ctx.lineWidth = 1;
      for (let k = -6; k <= 6; k++) {
        const gx = aimPxX + k * step20;
        if (gx > xOff + 8 && gx < bx - 6) {
          ctx.beginPath(); ctx.moveTo(gx, 42); ctx.lineTo(gx, h - 14); ctx.stroke();
        }
        const gy = aimPxY + k * step20;
        if (gy > 42 && gy < h - 14) {
          ctx.beginPath(); ctx.moveTo(xOff + 8, gy); ctx.lineTo(bx - 6, gy); ctx.stroke();
        }
      }

      // Ground baseline at feet (Y = 0.00 m)
      ctx.strokeStyle = 'rgba(71, 85, 105, 0.55)';
      ctx.beginPath();
      ctx.moveTo(originX - 54, feetY); ctx.lineTo(originX + 54, feetY);
      ctx.stroke();

      drawScene(pxPerM, originX, feetY, true, state.spreadShowHitbox, { x: xOff + 4, y: 40, w: bx - xOff - 8, h: h - 42 });

      // Pill if uncontrolled recoil climbs above Target Zoom frame (tucked top-left away from head & climb line)
      if (recoilAboveInfo) {
        const pillTxt = `↑ ${recoilAboveInfo.aboveCount} above (+${recoilAboveInfo.maxDeg.toFixed(1)}°)`;
        ctx.font = '600 9.5px ui-monospace, monospace';
        const pillW = ctx.measureText(pillTxt).width + 12;
        const pillX = xOff + 10;
        ctx.fillStyle = 'rgba(9, 14, 26, 0.88)';
        ctx.strokeStyle = col === COLOR_A ? 'rgba(34, 211, 238, 0.45)' : 'rgba(245, 158, 11, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(pillX, 44, pillW, 17, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col;
        ctx.textAlign = 'left';
        ctx.fillText(pillTxt, pillX + 6, 55.5);
      }

      // 20 cm ruler bar at bottom-left
      ctx.strokeStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(xOff + 14, h - 14); ctx.lineTo(xOff + 14 + step20, h - 14);
      ctx.moveTo(xOff + 14, h - 18); ctx.lineTo(xOff + 14, h - 10);
      ctx.moveTo(xOff + 14 + step20, h - 18); ctx.lineTo(xOff + 14 + step20, h - 10);
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText('20 cm', xOff + 18 + step20, h - 11);

      // Right-side stat column
      drawCard(bx, 52, bw, 58, hitCardLbl, `${hitPct}% (${hits}/${nSamples})`, hitCol, hitCardSub);
      drawCard(bx, 120, bw, 58, firstCardLbl, `±${(rMinM * 100).toFixed(1)} cm`, col, firstCardSub);
      drawCard(bx, 188, bw, 58, maxCardLbl, `±${(rMagMaxM * 100).toFixed(1)} cm`, '#f8fafc', peakSub);

      ctx.font = '10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#34d399'; ctx.fillText('● Body Hit', bx + 2, 268);
      ctx.fillStyle = '#fb7185'; ctx.fillText('● Head Hit', bx + 64, 268);
      ctx.fillStyle = '#fbbf24'; ctx.fillText('● Miss (outside hitbox)', bx + 2, 284);
      ctx.fillStyle = '#64748b'; ctx.fillText(showRecoil ? `Line = Recoil (+${wep.recoil_sum_y_deg.toFixed(1)}°)` : (hasMagBloom ? `Dashed = Max (${wep.mag}-rd mag)` : `Solid = Exact (${wep.mag}-rd mag)`), bx + 2, 300);
      ctx.fillStyle = '#64748b'; ctx.fillText('Hitbox: 29cm Head · 52cm Body', bx + 2, 316);
    } else {
      // ===== MODE 2: IN-GAME FOV (Full-width big 16:9 camera viewport + horizontal stat strip below) =====
      const frameX = xOff + 14;
      const frameW = Math.max(200, pw - 28);
      const frameH = Math.min(h - 148, Math.round(frameW * (9 / 16)));
      const frameY = 58;
      const frameCX = frameX + frameW / 2;
      const frameCY = frameY + frameH / 2;

      // Exact perspective projection using real camera-to-target distance (includes +2.0m Hip / +0.8m 3P ADS setback!)
      const visHeightM = 2 * camDist * Math.tan((fovDeg * Math.PI) / 360);
      const pxPerM = frameH / visHeightM;
      const screenPct = (poseCfg.heightM / visHeightM) * 100;
      const px1080 = Math.round((poseCfg.heightM / visHeightM) * 1080);

      // Draw 16:9 viewport backdrop + perspective street + enemy + exact spread circles + 3P/Optic framing
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(frameX, frameY, frameW, frameH, 7);
      ctx.clip();

      const skyGrad = ctx.createLinearGradient(0, frameY, 0, frameCY);
      skyGrad.addColorStop(0, '#101d34');
      skyGrad.addColorStop(1, '#243a59');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(frameX, frameY, frameW, frameH / 2);

      const gndGrad = ctx.createLinearGradient(0, frameCY, 0, frameY + frameH);
      gndGrad.addColorStop(0, '#1c2a3e');
      gndGrad.addColorStop(1, '#0c1320');
      ctx.fillStyle = gndGrad;
      ctx.fillRect(frameX, frameCY, frameW, frameH / 2);

      // Crisp horizon line + perspective ground lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(frameX, frameCY); ctx.lineTo(frameX + frameW, frameCY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(71, 85, 105, 0.24)';
      for (const offsetM of [-4, -2, -1, 1, 2, 4]) {
        const bxLine = frameCX + offsetM * (frameH / (2 * 2.5 * Math.tan((fovDeg * Math.PI) / 360)));
        ctx.beginPath();
        ctx.moveTo(frameCX, frameCY);
        ctx.lineTo(bxLine, frameY + frameH);
        ctx.stroke();
      }

      // Position enemy so aim point sits dead center at (frameCX, frameCY)
      const originX = frameCX - aimXM * pxPerM;
      const feetY = frameCY + aimYM * pxPerM;

      // Ground shadow under enemy feet
      if (feetY > frameCY && feetY < frameY + frameH + 20) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(originX, feetY, Math.max(2, 0.24 * pxPerM), Math.max(1, 0.055 * pxPerM), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Enemy 3D sprite + optional server hitbox + bullet impacts + exact spread circles
      drawScene(pxPerM, originX, feetY, true, state.spreadShowHitbox, { x: frameX, y: frameY, w: frameW, h: frameH });

      // Foreground camera-mode cue: authentic 3P over-shoulder silhouette OR FP Scope/Optic housing
      if (isScopeActive) {
        drawOpticOverlay(frameX, frameY, frameW, frameH, fovDeg, col);
      } else {
        drawThirdPersonShoulder(frameX, frameY, frameW, frameH, !isAds);
      }

      // Pill if uncontrolled recoil climbs above the 16:9 viewport (tucked top-right away from center climb line)
      if (recoilAboveInfo) {
        const pillTxt = `↑ ${recoilAboveInfo.aboveCount} shots above view (+${recoilAboveInfo.maxDeg.toFixed(1)}°)`;
        ctx.font = '600 9.5px ui-monospace, monospace';
        const pillW = ctx.measureText(pillTxt).width + 12;
        const pillX = frameX + frameW - pillW - 8;
        ctx.fillStyle = 'rgba(9, 14, 26, 0.88)';
        ctx.strokeStyle = col === COLOR_A ? 'rgba(34, 211, 238, 0.45)' : 'rgba(245, 158, 11, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(pillX, frameY + 8, pillW, 17, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = col;
        ctx.textAlign = 'left';
        ctx.fillText(pillTxt, pillX + 6, frameY + 19.5);
      }

      // Subtle in-frame bottom-left camera badge
      const camBadge = isScopeActive
        ? (fovDeg <= 45 ? `TELESCOPIC SCOPE · ${fovDeg}° · EYE CAM` : `OPTIC SIGHT · ${fovDeg}° · EYE CAM`)
        : !isAds
          ? (stance === 'in_air'
            ? `3P IN-AIR · 60° · CAM ${camDist.toFixed(1)}m`
            : `3P HIPFIRE · 60° · CAM ${camDist.toFixed(1)}m`)
          : isPistolNoScope
            ? `3P ADS ONLY (NO OPTIC) · ${fovDeg}° · CAM ${camDist.toFixed(1)}m`
            : `3P OVER-SHOULDER · ${fovDeg}° · CAM ${camDist.toFixed(1)}m`;
      ctx.font = '600 9.5px ui-monospace, monospace';
      const badgeW = ctx.measureText(camBadge).width + 12;
      ctx.fillStyle = 'rgba(9, 14, 26, 0.72)';
      ctx.beginPath();
      ctx.roundRect(frameX + 8, frameY + frameH - 22, badgeW, 16, 4);
      ctx.fill();
      ctx.fillStyle = isPistolNoScope ? '#fbbf24' : '#cbd5e1';
      ctx.textAlign = 'left';
      ctx.fillText(camBadge, frameX + 14, frameY + frameH - 11);

      ctx.restore();

      // 16:9 monitor bezel border
      ctx.strokeStyle = col === COLOR_A ? 'rgba(34, 211, 238, 0.48)' : 'rgba(245, 158, 11, 0.48)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.roundRect(frameX, frameY, frameW, frameH, 7);
      ctx.stroke();

      // Caption bar directly above the big 16:9 frame
      ctx.font = '600 10.5px ui-monospace, monospace';
      ctx.fillStyle = isPistolNoScope ? '#fbbf24' : col;
      ctx.textAlign = 'left';
      ctx.fillText(`16:9 VIEW · ${fovTag}`, frameX + 2, frameY - 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.textAlign = 'right';
      const pctStr = screenPct >= 10 ? `${screenPct.toFixed(0)}%` : `${screenPct.toFixed(1)}%`;
      ctx.fillText(`Target: ${pctStr} H (${px1080}px @1080p)`, frameX + frameW - 2, frameY - 6);

      // 3 compact horizontal stat cards directly beneath the 16:9 viewport
      const statY = frameY + frameH + 10;
      const cardGap = 8;
      const cardW = (frameW - cardGap * 2) / 3;
      const cardH = 54;
      drawCard(frameX, statY, cardW, cardH, hitCardLbl, `${hitPct}% (${hits}/${nSamples})`, hitCol, hitCardSub);
      drawCard(frameX + cardW + cardGap, statY, cardW, cardH, firstCardLbl, `±${(rMinM * 100).toFixed(1)} cm`, col, firstCardSub);
      drawCard(frameX + (cardW + cardGap) * 2, statY, cardW, cardH, maxCardLbl, `±${(rMagMaxM * 100).toFixed(1)} cm`, '#f8fafc', peakSub);

      // Clean 1-line legend strip below the 3 stat cards
      const legY = statY + cardH + 16;
      ctx.font = '10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#34d399'; ctx.fillText('● Body', frameX + 2, legY);
      ctx.fillStyle = '#fb7185'; ctx.fillText('● Head', frameX + 48, legY);
      ctx.fillStyle = '#fbbf24'; ctx.fillText('● Miss', frameX + 96, legY);
      ctx.fillStyle = '#64748b';
      ctx.textAlign = 'right';
      ctx.fillText(
        showRecoil
          ? `Line = Recoil Pattern (+${wep.recoil_sum_y_deg.toFixed(1)}°) · Solid = 1st Shot`
          : (hasMagBloom ? `Solid = 1st Shot · Dashed = Max (${wep.mag}-rd mag)` : `Solid = Exact (${wep.mag}-rd mag)`),
        frameX + frameW - 2,
        legY
      );
    }

    ctx.restore();
  };

  drawSide(a, 0, halfW, COLOR_A, 1);
  drawSide(b, halfW, w - halfW, COLOR_B, 2);
}

function getRecoilTrace(w) {
  const pts = [{ x: 0, y: 0, t: 0, shot: 0 }];
  const offs = w.recoil_offsets_deg;
  if (!offs || !offs.length) return pts;
  const count = Math.max(1, w.mag);
  const cdSec = (w.shot_cd_ms || 0) / 1000;
  for (let i = 0; i < count; i++) {
    const [dx, dy] = offs[i % offs.length];
    pts.push({ x: pts[i].x + dx, y: pts[i].y + dy, t: i * cdSec, shot: i + 1 });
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

  const trA = getRecoilTrace(a);
  const trB = getRecoilTrace(b);
  const aMagSec = trA[trA.length - 1].t;
  const bMagSec = trB[trB.length - 1].t;
  const isTimeMode = state.recoilMode === 'time';

  const subEl = document.getElementById('recoil-subtitle');
  if (subEl) {
    subEl.textContent = isTimeMode
      ? 'Markers show matching elapsed time (plus shot # fired so far). Hover to compare both weapons at the same instant.'
      : 'Markers show shot milestones with elapsed firing time. Hover any shot to compare cumulative degrees & timing.';
  }

  const all = [...trA, ...trB];
  const maxAbsX = Math.max(2.0, ...all.map(p => Math.abs(p.x))) * 1.18;
  const maxY = Math.max(4.0, ...all.map(p => p.y)) * 1.12;

  const xTicks = [-maxAbsX, -maxAbsX / 2, 0, maxAbsX / 2, maxAbsX].map((v, i) => ({ val: v, frac: i / 4 }));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ val: maxY * f, frac: f }));
  drawGrid(ctx, pad, pw, ph, xTicks, yTicks, v => `${v.toFixed(1)}°`, v => `${v.toFixed(1)}°`, 'Horizontal Drift (−Left / +Right)', 'Vertical Climb (°)');

  const mapX = x => pad.l + ((x + maxAbsX) / (2 * maxAbsX)) * pw;
  const mapY = y => pad.t + ph * (1 - y / maxY);
  const fmtSec = (sec) => sec >= 10 ? `${sec.toFixed(1)}s` : `${sec.toFixed(2)}s`;

  ctx.strokeStyle = '#64748b';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(mapX(0), pad.t);
  ctx.lineTo(mapX(0), pad.t + ph);
  ctx.stroke();
  ctx.setLineDash([]);

  const maxMagSec = Math.max(aMagSec, bMagSec);
  const timeStep = maxMagSec <= 1.2 ? 0.25 : maxMagSec <= 3.2 ? 0.5 : maxMagSec <= 6.5 ? 1.0 : maxMagSec <= 12.0 ? 2.0 : 4.0;

  const getMilestones = (pts, wep) => {
    const total = pts.length - 1;
    const wMagSec = pts[total].t;
    const map = new Map();
    if (isTimeMode) {
      const cdMs = Math.max(1, wep.shot_cd_ms);
      const minGapEnd = timeStep * 0.35;
      for (let t = timeStep; t < wMagSec - minGapEnd; t = Math.round((t + timeStep) * 1000) / 1000) {
        const idx = Math.min(total, Math.floor((t * 1000 + 1e-6) / cdMs) + 1);
        if (idx > 1 && idx < total && !map.has(idx)) {
          const tLbl = timeStep < 0.5 ? t.toFixed(2) : t.toFixed(1);
          map.set(idx, { idx, label: `${tLbl}s (#${idx})`, isLast: false });
        }
      }
      map.set(total, { idx: total, label: `${fmtSec(wMagSec)} (#${total})`, isLast: true });
    } else {
      for (let i = 1; i <= total; i++) {
        const isLast = i === total;
        const major = isLast || (total > 60
          ? (i === 10 || i === 25 || i === 50 || i === 100 || i === 150)
          : (total > 12 && i % 10 === 0 && total - i >= 3));
        if (major) {
          map.set(i, { idx: i, label: `#${i} (${fmtSec(pts[i].t)})`, isLast });
        }
      }
    }
    return map;
  };

  const msA = getMilestones(trA, a);
  const msB = getMilestones(trB, b);

  // Draw trace paths and shot dots first so labels always sit cleanly on top
  const drawTraceLine = (pts, col, msMap) => {
    const total = pts.length - 1;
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
      const major = msMap.has(i);
      const dotR = major ? 4.5 : (total > 60 ? 1.4 : 2.1);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(mapX(p.x), mapY(p.y), dotR, 0, Math.PI * 2);
      ctx.fill();
      if (major) {
        ctx.strokeStyle = '#090e1a';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    });
  };

  drawTraceLine(trA, COLOR_A, msA);
  drawTraceLine(trB, COLOR_B, msB);

  // Collision-aware, outward-pushed color-coded milestone labels
  const placedRects = [];
  const overlaps = (r) => placedRects.some(o => r.x0 < o.x1 + 3 && r.x1 + 3 > o.x0 && r.y0 < o.y1 + 2 && r.y1 + 2 > o.y0);
  const nearestOtherX = (otherTr, yVal) => {
    let best = otherTr[otherTr.length - 1], bestDy = Infinity;
    for (let i = 1; i < otherTr.length; i++) {
      const dy = Math.abs(otherTr[i].y - yVal);
      if (dy < bestDy) { bestDy = dy; best = otherTr[i]; }
    }
    return best.x;
  };

  const drawMilestoneLabels = (pts, otherPts, msMap, txtCol) => {
    const total = pts.length - 1;
    const lastP = pts[total];
    const lastPx = mapX(lastP.x), lastPy = mapY(lastP.y);
    // Draw final empty-mag label first so it always wins space over a nearby intermediate tick
    const items = [...msMap.values()].sort((u, v) => (v.isLast ? 1 : 0) - (u.isLast ? 1 : 0) || u.idx - v.idx);

    ctx.font = '600 10px ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    for (const item of items) {
      const p = pts[item.idx];
      const px = mapX(p.x), py = mapY(p.y);
      if (!item.isLast && Math.hypot(px - lastPx, py - lastPy) < 16) continue;

      const tw = ctx.measureText(item.label).width;
      const th = 11;
      const preferLeft = p.x < nearestOtherX(otherPts, p.y) - 0.04;
      const sides = preferLeft ? ['left', 'right'] : ['right', 'left'];
      let chosen = null;

      for (const dy of [0, -10, 10]) {
        for (const side of sides) {
          const ly = Math.max(pad.t + 8, Math.min(pad.t + ph - 8, py + dy));
          const x0 = side === 'right' ? px + 7 : px - 7 - tw;
          const x1 = x0 + tw;
          if (x0 < pad.l + 3 || x1 > pad.l + pw - 3) continue;
          const rect = { x0, y0: ly - th / 2, x1, y1: ly + th / 2, side, lx: side === 'right' ? px + 7 : px - 7, ly };
          if (!overlaps(rect)) { chosen = rect; break; }
        }
        if (chosen) break;
      }
      if (!chosen && item.isLast) {
        const side = px + 7 + tw <= pad.l + pw - 3 ? 'right' : 'left';
        const lx = side === 'right' ? px + 7 : px - 7;
        const ly = Math.max(pad.t + 8, Math.min(pad.t + ph - 8, py));
        chosen = { x0: side === 'right' ? lx : lx - tw, y0: ly - th / 2, x1: side === 'right' ? lx + tw : lx, y1: ly + th / 2, side, lx, ly };
      }
      if (!chosen) continue;

      placedRects.push(chosen);
      ctx.textAlign = chosen.side === 'right' ? 'left' : 'right';
      ctx.strokeStyle = '#0c1322';
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.strokeText(item.label, chosen.lx, chosen.ly);
      ctx.fillStyle = txtCol;
      ctx.fillText(item.label, chosen.lx, chosen.ly);
    }
  };

  drawMilestoneLabels(trA, trB, msA, '#a5f3fc');
  drawMilestoneLabels(trB, trA, msB, '#fde68a');

  drawLegend(ctx, pad.l, 16, [
    { color: COLOR_A, label: `${a.name} (${a.mag}rd · ${fmtSec(aMagSec)})` },
    { color: COLOR_B, label: `${b.name} (${b.mag}rd · ${fmtSec(bMagSec)})` }
  ]);

  // Interactive hover: synced by elapsed time in 'time' mode, or by shot # in 'shot' mode
  const hv = state.hover.recoil;
  if (hv && hv.mx >= pad.l && hv.mx <= pad.l + pw && hv.my >= pad.t && hv.my <= pad.t + ph) {
    let bestSide = 'a', bestIdx = 1, bestDist = Infinity;
    for (const [side, tr] of [['a', trA], ['b', trB]]) {
      for (let i = 1; i < tr.length; i++) {
        const d = Math.hypot(mapX(tr[i].x) - hv.mx, mapY(tr[i].y) - hv.my);
        if (d < bestDist) { bestDist = d; bestIdx = i; bestSide = side; }
      }
    }
    if (bestDist < 55) {
      const highlightDot = (p, col, dim = false) => {
        ctx.save();
        ctx.globalAlpha = dim ? 0.45 : 1;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mapX(p.x), mapY(p.y), 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.fill();
        ctx.restore();
      };

      if (isTimeMode) {
        const ht = (bestSide === 'a' ? trA[bestIdx] : trB[bestIdx]).t;
        const shotAt = (tr, wep, side) => {
          if (side === bestSide) return { empty: false, idx: bestIdx, p: tr[bestIdx] };
          const wEnd = tr[tr.length - 1].t;
          if (ht > wEnd + 1e-4) return { empty: true, idx: tr.length - 1, p: tr[tr.length - 1] };
          const idx = Math.min(tr.length - 1, Math.floor((ht * 1000 + 1e-6) / Math.max(1, wep.shot_cd_ms)) + 1);
          return { empty: false, idx, p: tr[idx] };
        };
        const stA = shotAt(trA, a, 'a');
        const stB = shotAt(trB, b, 'b');

        if (!stA.empty && !stB.empty) {
          ctx.save();
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
          ctx.lineWidth = 1.2;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(mapX(stA.p.x), mapY(stA.p.y));
          ctx.lineTo(mapX(stB.p.x), mapY(stB.p.y));
          ctx.stroke();
          ctx.restore();
        }
        highlightDot(stA.p, COLOR_A, stA.empty);
        highlightDot(stB.p, COLOR_B, stB.empty);

        const fmtRow = (st, magSec) => st.empty
          ? `Empty @ ${fmtSec(magSec)} (#${st.idx} · ↑${st.p.y.toFixed(1)}°)`
          : `#${st.idx} · ↑${st.p.y.toFixed(2)}° · ${st.p.x >= 0 ? '+' : ''}${st.p.x.toFixed(2)}° X`;
        const rateLine = (!stA.empty && !stB.empty && ht >= 0.1)
          ? `<div class="tt-win">Pull-down rate: ${(stA.p.y / ht).toFixed(1)}°/s vs ${(stB.p.y / ht).toFixed(1)}°/s</div>`
          : '';
        showTooltip('tt-recoil', hv.mx, hv.my, w, h, `
          <div class="tt-hdr">t = ${fmtSec(ht)} Elapsed</div>
          <div class="tt-row"><span class="tt-a">${a.name}</span><span>${fmtRow(stA, aMagSec)}</span></div>
          <div class="tt-row"><span class="tt-b">${b.name}</span><span>${fmtRow(stB, bMagSec)}</span></div>
          ${rateLine}
        `);
      } else {
        const aEmpty = bestIdx >= trA.length;
        const bEmpty = bestIdx >= trB.length;
        const pA = trA[Math.min(bestIdx, trA.length - 1)];
        const pB = trB[Math.min(bestIdx, trB.length - 1)];
        if (!aEmpty) highlightDot(pA, COLOR_A, false);
        if (!bEmpty) highlightDot(pB, COLOR_B, false);
        const fmtPt = (p, tr, empty) => empty
          ? `Empty @ #${tr.length - 1} (${fmtSec(p.t)})`
          : `${fmtSec(p.t)} · ↑${p.y.toFixed(2)}° · ${p.x >= 0 ? '+' : ''}${p.x.toFixed(2)}° X`;
        let timeNote = '';
        if (!aEmpty && !bEmpty && Math.abs(pA.t - pB.t) >= 0.01) {
          const faster = pA.t < pB.t ? a.name : b.name;
          timeNote = `<div class="tt-win">${faster} reaches #${bestIdx} ${Math.abs(pA.t - pB.t).toFixed(2)}s earlier</div>`;
        }
        showTooltip('tt-recoil', hv.mx, hv.my, w, h, `
          <div class="tt-hdr">Shot #${bestIdx} Cumulative</div>
          <div class="tt-row"><span class="tt-a">${a.name}</span><span>${fmtPt(pA, trA, aEmpty)}</span></div>
          <div class="tt-row"><span class="tt-b">${b.name}</span><span>${fmtPt(pB, trB, bEmpty)}</span></div>
          ${timeNote}
        `);
      }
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
  const fmtFalloffY = (v) => !isTtk ? `${v.toFixed(0)}` : (maxY >= 10000 ? `${(v / 1000).toFixed(1)}s` : `${Math.round(v)}`);
  drawGrid(ctx, pad, pw, ph, xTicks, yTicks, v => `${v}m`, fmtFalloffY, 'Distance (meters)', isTtk ? (maxY >= 10000 ? 'TTK (sec) — lower is faster' : 'TTK (ms) — lower is faster') : 'Damage per Shot');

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

    const fmtFalloffRow = (s) => Number.isFinite(s.ttkMs)
      ? `${s.ttkMs} ms (${s.stk}sh${s.reloads > 0 ? ` +${s.reloads}R` : ''} · ${s.effDmg.toFixed(1)}d)`
      : 'OOR';

    showTooltip('tt-falloff', hv.mx, hv.my, w, h, `
      <div class="tt-hdr">${hd} m · ${armor.name.split(' (')[0]}</div>
      <div class="tt-row"><span class="tt-a">${a.name}</span><span>${fmtFalloffRow(sA)}</span></div>
      <div class="tt-row"><span class="tt-b">${b.name}</span><span>${fmtFalloffRow(sB)}</span></div>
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
  const isShotView = state.spreadChartMode === 'shots';

  document.getElementById('spread-title').textContent = hasShotgun
    ? `ADS Spread Bloom (${isShotView ? 'Per Bullet' : '20 Hz Ticks'}) + Shotgun 8-Pellet Pattern @ ${dist} m`
    : `ADS Spread Bloom over Time (${isShotView ? 'Actual Bullets Fired' : '20 Hz Server Ticks'} @ ${dist} m)`;

  const subEl = document.getElementById('spread-subtitle');
  if (subEl) {
    subEl.textContent = isShotView
      ? 'Identical for 3rd-person ADS & scoped/FP ADS (0% move penalty). Each dot = 1 bullet fired at its exact 20 Hz spread; toggle 20 Hz Engine Ticks to see the 50 ms internal decay timer between shots.'
      : 'Identical for 3rd-person ADS & scoped/FP ADS (0% move penalty). Line = internal 20 Hz (50 ms) timer state; filled dots = ticks where a bullet fires (+ShotInc); un-dotted vertices = idle decay ticks (−TickDec).';
  }

  const rightPanelW = hasShotgun ? Math.min(250, w * 0.34) : 0;
  const pad = { l: 58, r: 22 + rightPanelW, t: 34, b: 44 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const aMagSec = Math.max(0, a.mag - 1) * (a.shot_cd_ms / 1000);
  const bMagSec = Math.max(0, b.mag - 1) * (b.shot_cd_ms / 1000);
  const maxSec = Math.min(5.5, Math.max(2.0, Math.ceil((Math.max(aMagSec, bMagSec) + 0.35) * 2) / 2));
  const simA = simulateSpread20Hz(a, maxSec);
  const simB = simulateSpread20Hz(b, maxSec);
  const trA = simA.pts;
  const trB = simB.pts;
  const shotsA = trA.filter(p => p.shotNum !== null);
  const shotsB = trB.filter(p => p.shotNum !== null);
  const toCm = s => s * dist * 100;
  const plotA = isShotView ? shotsA : trA;
  const plotB = isShotView ? shotsB : trB;
  const maxCm = Math.max(10, ...plotA.map(p => toCm(p.s)), ...plotB.map(p => toCm(p.s))) * 1.15;

  const xTicks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ val: maxSec * f, frac: f }));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map(f => ({ val: maxCm * f, frac: f }));
  const xLabel = isShotView
    ? 'Bullet Fire Time — 1 dot per fired bullet, stops at empty mag (s)'
    : 'Sustained Fire Duration — 20 Hz (50 ms) internal timer, decays once empty (s)';
  drawGrid(ctx, pad, pw, ph, xTicks, yTicks, v => `${v.toFixed(1)}s`, v => `±${v.toFixed(0)}`, xLabel, `Spread Radius (±cm @ ${dist}m)`);

  const mapX = t => pad.l + (Math.min(t, maxSec) / maxSec) * pw;
  const mapY = cm => pad.t + ph * (1 - cm / maxCm);

  // Subtle vertical empty-mag markers when a weapon runs dry within the chart window
  const drawEmptyMark = (sec, col, lbl, rowIdx) => {
    if (sec <= 0.05 || sec > maxSec - 0.02) return;
    const ex = mapX(sec);
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(ex, pad.t); ctx.lineTo(ex, pad.t + ph); ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = col;
    ctx.font = '10px ui-monospace, monospace';
    ctx.textAlign = ex > pad.l + pw - 68 ? 'right' : 'left';
    ctx.fillText(lbl, ex + (ex > pad.l + pw - 68 ? -4 : 4), pad.t + 12 + rowIdx * 13);
    ctx.globalAlpha = 1;
  };
  drawEmptyMark(simA.magEmptySec, COLOR_A, `${a.mag}rd empty`, 0);
  drawEmptyMark(simB.magEmptySec, COLOR_B, `${b.mag}rd empty`, 1);

  const drawSeries = (linePts, dotPts, col) => {
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = isShotView ? 1.85 : 2.0;
    ctx.globalAlpha = isShotView ? 0.78 : 0.85;
    ctx.beginPath();
    linePts.forEach((p, i) => {
      const x = mapX(p.t), y = mapY(toCm(p.s));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.globalAlpha = 1;

    const dotR = dotPts.length > 55 ? 2.3 : (isShotView ? 3.4 : 2.6);
    for (const p of dotPts) {
      const x = mapX(p.t), y = mapY(toCm(p.s));
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, dotR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090e1a';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  };

  drawSeries(plotA, shotsA, COLOR_A);
  drawSeries(plotB, shotsB, COLOR_B);

  drawLegend(ctx, pad.l, 16, [
    { color: COLOR_A, label: `${a.name} (${a.mag}rd · ±${toCm(a.ads_spread_min).toFixed(1)}→±${toCm(simA.peakSpread).toFixed(1)} cm)` },
    { color: COLOR_B, label: `${b.name} (${b.mag}rd · ±${toCm(b.ads_spread_min).toFixed(1)}→±${toCm(simB.peakSpread).toFixed(1)} cm)` }
  ]);

  // Hover tooltip
  const hv = state.hover.spread;
  if (hv && hv.mx >= pad.l && hv.mx <= pad.l + pw && hv.my >= pad.t && hv.my <= pad.t + ph) {
    const ht = ((hv.mx - pad.l) / pw) * maxSec;
    const drawHiDot = (p, col, hollow = false) => {
      const x = mapX(p.t), y = mapY(toCm(p.s));
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, 5.2, 0, Math.PI * 2);
      if (hollow) {
        ctx.fillStyle = '#0c1322';
        ctx.fill();
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    };

    if (isShotView) {
      const nearestShot = (shots, sim, wep) => {
        if (!shots.length) return null;
        if (sim.magEmptySec <= maxSec && ht > sim.magEmptySec + 0.12) {
          return { empty: true, emptySec: sim.magEmptySec, mag: wep.mag };
        }
        let best = shots[0], bestDt = Math.abs(shots[0].t - ht);
        for (let i = 1; i < shots.length; i++) {
          const dt = Math.abs(shots[i].t - ht);
          if (dt < bestDt) { bestDt = dt; best = shots[i]; }
        }
        return { empty: false, pt: best };
      };
      const mA = nearestShot(shotsA, simA, a);
      const mB = nearestShot(shotsB, simB, b);
      const hx = mapX(ht);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ph); ctx.stroke();
      if (mA && !mA.empty) drawHiDot(mA.pt, COLOR_A, false);
      if (mB && !mB.empty) drawHiDot(mB.pt, COLOR_B, false);
      const fmtShotRow = (m) => !m ? '—' : m.empty
        ? `Empty @ ${m.emptySec.toFixed(2)}s (${m.mag} rd)`
        : `#${m.pt.shotNum} @ ${m.pt.t.toFixed(2)}s · ±${toCm(m.pt.s).toFixed(1)} cm`;
      showTooltip('tt-spread', hv.mx, hv.my, w, h, `
        <div class="tt-hdr">t ≈ ${ht.toFixed(2)} s @ ${dist} m · Fired Bullets</div>
        <div class="tt-row"><span class="tt-a">${a.name}</span><span>${fmtShotRow(mA)}</span></div>
        <div class="tt-row"><span class="tt-b">${b.name}</span><span>${fmtShotRow(mB)}</span></div>
      `);
    } else {
      const tickIdx = Math.max(0, Math.min(trA.length - 1, Math.round(ht / 0.05)));
      const pA = trA[tickIdx];
      const pB = trB[Math.min(tickIdx, trB.length - 1)];
      const tickT = pA.t;
      const hx = mapX(tickT);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ph); ctx.stroke();
      drawHiDot(pA, COLOR_A, pA.shotNum === null);
      drawHiDot(pB, COLOR_B, pB.shotNum === null);
      const fmtTickRow = (p, sim) => {
        const tag = p.shotNum !== null
          ? `Shot #${p.shotNum}`
          : (sim.magEmptySec <= maxSec && p.t > sim.magEmptySec + 1e-4 ? 'empty decay' : 'idle decay');
        return `${tag} · ±${toCm(p.s).toFixed(1)} cm`;
      };
      showTooltip('tt-spread', hv.mx, hv.my, w, h, `
        <div class="tt-hdr">t = ${tickT.toFixed(2)} s (Tick #${tickIdx + 1}) @ ${dist} m</div>
        <div class="tt-row"><span class="tt-a">${a.name}</span><span>${fmtTickRow(pA, simA)}</span></div>
        <div class="tt-row"><span class="tt-b">${b.name}</span><span>${fmtTickRow(pB, simB)}</span></div>
      `);
    }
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
  const canUpg = c.upgradeable !== false;
  const ecuBonusMs = canUpg && cfg.ecu > 0 ? (c.upgrades.ecu[cfg.ecu - 1]?.fwd_max_vel_ms || 0) : 0;
  const turboBonus = canUpg && cfg.turbo > 0 ? (c.upgrades.turbocharger[cfg.turbo - 1]?.drive_acc || 0) : 0;
  const coolBonus = canUpg && cfg.cooling > 0 ? (c.upgrades.engine_cooling[cfg.cooling - 1]?.drive_acc || 0) : 0;
  const steerUpg = canUpg && cfg.steer > 0 ? c.upgrades.steering_rack[cfg.steer - 1] : null;
  const suspUpg = canUpg && cfg.susp > 0 ? c.upgrades.suspension[cfg.susp - 1] : null;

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
      if (c.upgradeable === false) {
        return { id, ecu: 0, turbo: 0, cooling: 0, steer: 0, susp: 0, bags: 0, cargo: 0 };
      }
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

  document.getElementById('car-preset-police').addEventListener('click', () => {
    state.carA = { id: 'longhorn_titan_1', ecu: 3, turbo: 2, cooling: 2, steer: 2, susp: 2, bags: 6, cargo: 2 };
    state.carB = { id: 'police_longhorn_wild_1', ecu: 0, turbo: 0, cooling: 0, steer: 0, susp: 0, bags: 0, cargo: 0 };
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
    renderCarCanvases();
  });

  document.getElementById('steer-speed').addEventListener('input', e => {
    state.steerSpeedKmh = Number(e.target.value);
    document.getElementById('steer-speed-val').textContent = `${state.steerSpeedKmh} km/h`;
    renderCarCanvases();
  });

  document.getElementById('steer-throttle').addEventListener('change', e => {
    state.steerThrottle = e.target.checked;
    renderCarCanvases();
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
  const canUpgrade = c.upgradeable !== false;

  const carOpts = state.cars.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>[${x.tier}] ${x.name} (${x.drive_label})</option>`).join('');

  const fixedOpt = `<option value="0">Not upgradeable (Fixed)</option>`;
  const ecuOpts = canUpgrade
    ? `<option value="0">Stock (+0.0 km/h)</option>` + c.upgrades.ecu.map(u => `<option value="${u.tier}" ${cfg.ecu === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.fwd_max_vel_kmh.toFixed(1)} km/h)</option>`).join('')
    : fixedOpt;

  const turboOpts = canUpgrade
    ? `<option value="0">Stock (+0.00 m/s²)</option>` + c.upgrades.turbocharger.map(u => `<option value="${u.tier}" ${cfg.turbo === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.drive_acc.toFixed(2)} m/s²)</option>`).join('')
    : fixedOpt;

  const coolOpts = canUpgrade
    ? `<option value="0">Stock (+0.00 m/s²)</option>` + c.upgrades.engine_cooling.map(u => `<option value="${u.tier}" ${cfg.cooling === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.drive_acc.toFixed(2)} m/s²)</option>`).join('')
    : fixedOpt;

  const steerOpts = canUpgrade
    ? `<option value="0">Stock (+0 Front / +0 Rear)</option>` + c.upgrades.steering_rack.map(u => `<option value="${u.tier}" ${cfg.steer === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.fw_lat.toFixed(3)} Front / +${u.bw_lat.toFixed(2)} Rear)</option>`).join('')
    : fixedOpt;

  const suspOpts = canUpgrade
    ? `<option value="0">Stock (+0 Front / +0 Rear Lock)</option>` + c.upgrades.suspension.map(u => `<option value="${u.tier}" ${cfg.susp === u.tier ? 'selected' : ''}>${u.name} [${u.label}] (+${u.fw_block.toFixed(3)} Front / +${u.bw_block.toFixed(2)} Rear)</option>`).join('')
    : fixedOpt;

  const maxBagBonus = c.storage_upg_slots * 3;
  const bagOpts = maxBagBonus === 0
    ? `<option value="0">No bag slots (${c.storage_lines_base * 6} cells fixed)</option>`
    : Array.from({ length: maxBagBonus + 1 }, (_, i) => `<option value="${i}" ${Math.min(cfg.bags, maxBagBonus) === i ? 'selected' : ''}>+${i * 6} cells / +${i}L (Total: ${(c.storage_lines_base + i) * 6} cells · ${c.storage_upg_slots} slot${c.storage_upg_slots > 1 ? 's' : ''})</option>`).join('');

  const maxCargoBonus = c.cargo_upg_slots * 2;
  const cargoOpts = maxCargoBonus === 0
    ? `<option value="0">No cargo rack slots (${c.cargo_slots_base} fixed)</option>`
    : Array.from({ length: maxCargoBonus + 1 }, (_, i) => `<option value="${i}" ${Math.min(cfg.cargo, maxCargoBonus) === i ? 'selected' : ''}>+${i} slots (Total: ${c.cargo_slots_base + i} / ${c.cargo_upg_slots} slot${c.cargo_upg_slots > 1 ? 's' : ''})</option>`).join('');

  const disAttr = canUpgrade ? '' : 'disabled';
  const fixedBadge = !canUpgrade ? ` <span class="tag tag-rose" style="margin-left:6px;vertical-align:middle">No Augments · Stock = Max</span>` : '';

  el.innerHTML = `
    <div class="car-builder-head">
      <span class="tag ${sideKey === 'carA' ? 'tag-cyan' : 'tag-amber'}">${badgeText}</span>
      <select data-field="id">${carOpts}</select>
      <button type="button" class="btn btn-sm btn-ghost" data-act="max" ${disAttr} title="${canUpgrade ? 'Equip max upgrades' : 'This vehicle has no augmentation slots'}">Max</button>
      <button type="button" class="btn btn-sm btn-ghost" data-act="stock" ${disAttr}>Stock</button>
    </div>
    <div class="car-builder-preview">
      ${getCarImg(c, 'car-thumb-lg')}
      <div class="car-preview-meta">
        <strong>${c.name}${fixedBadge}</strong>
        <span>${c.tier}${c.tier === 'Police' ? ' · PIT-Capable' : ''} · ${Math.round(c.drive_bias * 100)}% Front / ${Math.round((1 - c.drive_bias) * 100)}% Rear (${c.drive_label})</span><br/>
        <span>Base Storage: ${c.storage_lines_base * 6} cells · Cargo: ${c.cargo_slots_base} · Turn Radius: ${c.turn_radius0_m.toFixed(1)} m</span>
      </div>
    </div>
    <div class="aug-grid">
      <div class="aug-slot">
        <label><span>ECU (Top Speed)</span></label>
        <select data-field="ecu" ${disAttr}>${ecuOpts}</select>
      </div>
      <div class="aug-slot">
        <label><span>Turbocharger (Accel)</span></label>
        <select data-field="turbo" ${disAttr}>${turboOpts}</select>
      </div>
      <div class="aug-slot">
        <label><span>Intercooler (Accel)</span><span class="tag tag-emerald">Stacks w/ Turbo</span></label>
        <select data-field="cooling" ${disAttr}>${coolOpts}</select>
      </div>
      <div class="aug-slot">
        <label><span>Steering Rack (Tire Grip)</span><span class="tag tag-cyan">Stops Spin-Outs</span></label>
        <select data-field="steer" ${disAttr}>${steerOpts}</select>
      </div>
      <div class="aug-slot">
        <label><span>Brake / Racing Rotor</span><span class="aug-warn">SPACEBAR Drift Only!</span></label>
        <select data-field="susp" ${disAttr}>${suspOpts}</select>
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
        if (nextCar.upgradeable === false) {
          cfg.ecu = 0; cfg.turbo = 0; cfg.cooling = 0; cfg.steer = 0; cfg.susp = 0;
        }
        cfg.bags = Math.min(cfg.bags, nextCar.storage_upg_slots * 3);
        cfg.cargo = Math.min(cfg.cargo, nextCar.cargo_upg_slots * 2);
      } else {
        cfg[f] = Number(sel.value);
      }
      renderVehiclesTab();
    });
  });

  el.querySelector('[data-act="max"]').addEventListener('click', () => {
    if (!canUpgrade) return;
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
    { label: 'SPACEBAR Drift Grip (F / R)', a: (a.fwBlock + a.bwBlock) / 2, b: (b.fwBlock + b.bwBlock) / 2, fmtA: `${a.fwBlock.toFixed(2)} / ${a.bwBlock.toFixed(2)}`, fmtB: `${b.fwBlock.toFixed(2)} / ${b.bwBlock.toFixed(2)}`, higher: true },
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
  drawCarSteerVisualizer(a, b);
  drawCarAccelCanvas(a, b);
  drawCarGripCanvas(a, b);
}

function drawTopDownCar(ctx, cx, cy, angleRad, wbPx, twPx, steerRad, bodyColor, driveBias) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angleRad);

  const len = wbPx * 1.45;
  const wid = twPx * 1.24;
  const wheelL = wbPx * 0.28;
  const wheelW = twPx * 0.22;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = bodyColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-wid / 2, -len / 2, wid, len, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.fillRect(-wid * 0.36, -len * 0.26, wid * 0.72, len * 0.19);
  ctx.fillRect(-wid * 0.34, len * 0.14, wid * 0.68, len * 0.13);

  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-wid * 0.38, -len / 2 - 1, wid * 0.22, 3);
  ctx.fillRect(wid * 0.16, -len / 2 - 1, wid * 0.22, 3);

  const frontPowered = driveBias > 0.05;
  const rearPowered = driveBias < 0.95;

  const drawWheel = (wx, wy, rot, powered) => {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(rot);
    ctx.fillStyle = powered ? '#f43f5e' : '#64748b';
    ctx.strokeStyle = '#090e1a';
    ctx.lineWidth = 1;
    ctx.fillRect(-wheelW / 2, -wheelL / 2, wheelW, wheelL);
    ctx.strokeRect(-wheelW / 2, -wheelL / 2, wheelW, wheelL);
    ctx.restore();
  };

  drawWheel(-twPx / 2 - 1, -wbPx / 2, steerRad, frontPowered);
  drawWheel(twPx / 2 + 1, -wbPx / 2, steerRad, frontPowered);
  drawWheel(-twPx / 2 - 1, wbPx / 2, 0, rearPowered);
  drawWheel(twPx / 2 + 1, wbPx / 2, 0, rearPowered);

  ctx.restore();
}

function drawCarSteerVisualizer(a, b) {
  const c = setupCanvas('canvas-car-steer', 340);
  if (!c) return;
  const { ctx, w, h } = c;

  if (state.steerVisMode === 'uturn') {
    const maxDiamM = Math.max(16.5, a.car.turn_radius0_m * 2 + 2.5, b.car.turn_radius0_m * 2 + 2.5);
    const pxPerM = Math.min((h - 92) / maxDiamM, (w - 80) / 30);

    const roadH = 10 * pxPerM;
    const roadBot = Math.round(h - 32);
    const roadTop = Math.round(roadBot - roadH);

    ctx.fillStyle = '#131d31';
    ctx.fillRect(0, 0, w, roadTop);
    ctx.fillRect(0, roadBot, w, h - roadBot);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, roadTop, w, roadH);

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, roadTop); ctx.lineTo(w, roadTop);
    ctx.moveTo(0, roadBot); ctx.lineTo(w, roadBot);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(0, (roadTop + roadBot) / 2);
    ctx.lineTo(w, (roadTop + roadBot) / 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(22, roadTop); ctx.lineTo(22, roadBot);
    ctx.moveTo(17, roadTop); ctx.lineTo(27, roadTop);
    ctx.moveTo(17, roadBot); ctx.lineTo(27, roadBot);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 10.5px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('10 m street', 30, (roadTop + roadBot) / 2 + 4);
    ctx.fillStyle = '#64748b';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText('SIDEWALK / CURB', 120, roadTop - 8);

    const drawUTurn = (build, centerX, col, labelPrefix) => {
      const rM = build.car.turn_radius0_m;
      const rPx = rM * pxPerM;
      const startY = roadBot - 1.4 * pxPerM;
      const arcCY = startY - rPx;

      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(centerX, arcCY, rPx, Math.PI / 2, -Math.PI / 2, true);
      ctx.stroke();
      ctx.setLineDash([]);

      const topY = arcCY - rPx;
      const jumpsCurb = topY < roadTop;
      if (jumpsCurb) {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.16)';
        ctx.beginPath();
        ctx.arc(centerX, arcCY, rPx, Math.PI * 1.15, Math.PI * 1.85);
        ctx.fill();
      }

      drawTopDownCar(
        ctx, centerX, startY, Math.PI / 2,
        build.car.wheelbase_m * pxPerM,
        build.car.track_width_m * pxPerM,
        -(build.car.steer_ang0_deg * Math.PI) / 180,
        col, build.car.drive_bias
      );

      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(centerX, arcCY);
      ctx.lineTo(centerX + rPx, arcCY);
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#090e1a';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.2;
      const bx = centerX - 115, by = 10, bw = 230, bh = 54;
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 7); ctx.fill(); ctx.stroke();

      ctx.fillStyle = col;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${labelPrefix}: ${build.car.name}`, bx + 10, by + 17);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`Turn Radius: ${rM.toFixed(1)} m (U-turn ${(rM * 2).toFixed(1)} m)`, bx + 10, by + 33);

      ctx.fillStyle = jumpsCurb ? '#fb7185' : '#34d399';
      ctx.font = '600 10.5px system-ui, sans-serif';
      ctx.fillText(jumpsCurb ? `⚠ Jumps curb by ${(rM * 2 - 10).toFixed(1)} m · Steer ${build.car.steer_ang0_deg.toFixed(0)}°` : `✓ Tight turn · Steer lock ${build.car.steer_ang0_deg.toFixed(0)}°`, bx + 10, by + 48);
    };

    drawUTurn(a, Math.round(w * 0.30), COLOR_A, 'CAR A');
    drawUTurn(b, Math.round(w * 0.72), COLOR_B, 'CAR B');

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Pink wheels = Powered drive wheels (actual physics DriveBias) · Grey wheels = Unpowered · Turning radius is fixed by wheelbase + steering angle', w / 2, h - 10);
  } else {
    const halfW = Math.round(w / 2);
    const speed = state.steerSpeedKmh;
    const onGas = state.steerThrottle;

    const drawHalf = (build, xOff, pw, col, tag) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(xOff, 0, pw, h);
      ctx.clip();

      if (xOff > 0) {
        ctx.strokeStyle = COLOR_AXIS;
        ctx.beginPath(); ctx.moveTo(xOff, 0); ctx.lineTo(xOff, h); ctx.stroke();
      }

      const speedFrac = Math.min(1, speed / Math.max(build.maxSpeedKmh, 1));
      const gasDrain = onGas ? 0.24 * Math.max(0.45, 1 - speedFrac * 0.35) : 0;
      const frontDrain = gasDrain * build.car.drive_bias;
      const rearDrain = gasDrain * (1 - build.car.drive_bias);

      const frontEff = build.fwPeakGrip * Math.sqrt(Math.max(0.25, 1 - frontDrain * frontDrain * 4.5));
      const rearEff = build.bwPeakGrip * Math.sqrt(Math.max(0.25, 1 - rearDrain * rearDrain * 4.5));
      const margin = rearEff - frontEff;

      const cornerDemand = 1.05 + (speed / 100) * (speed / 100) * 1.45;
      const rearOverloaded = cornerDemand > rearEff;

      let statusTxt = 'PLANTED & STABLE';
      let statusCol = '#34d399';
      let spinSeverity = 0;
      if (margin < -0.05 || (margin < 0 && rearOverloaded && speed >= 75)) {
        statusTxt = 'HIGH-SPEED SPIN-OUT RISK!';
        statusCol = '#fb7185';
        spinSeverity = Math.min(1, 0.34 + (-margin / 0.14) * (0.45 + speedFrac * 0.65));
      } else if (margin < 0) {
        statusTxt = 'MILD OVERSTEER (TAIL LOOSE)';
        statusCol = '#fbbf24';
        spinSeverity = Math.min(0.45, 0.20 + (-margin / 0.12) * 0.4);
      }

      const roadCX = xOff + pw * 0.34;
      const roadCY = h * 0.56;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 68;
      ctx.beginPath();
      ctx.arc(roadCX + 135, roadCY + 45, 175, Math.PI * 0.92, Math.PI * 1.38);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.arc(roadCX + 135, roadCY + 45, 175, Math.PI * 0.92, Math.PI * 1.38);
      ctx.stroke();
      ctx.setLineDash([]);

      const carX = xOff + pw * 0.30;
      const carY = h * 0.56;
      const baseHeading = 0.25;
      const yawSlip = spinSeverity * 0.52;
      const steerRad = 0.22;

      if (margin < 0) {
        ctx.strokeStyle = statusCol === '#fb7185' ? 'rgba(251, 113, 133, 0.55)' : 'rgba(251, 191, 36, 0.45)';
        ctx.lineWidth = 4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(carX - 18, carY + 34);
        ctx.quadraticCurveTo(carX - 36, carY + 62, carX - 22, carY + 92);
        ctx.moveTo(carX + 6, carY + 28);
        ctx.quadraticCurveTo(carX - 12, carY + 58, carX + 2, carY + 88);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      drawTopDownCar(ctx, carX, carY, baseHeading + yawSlip, 54, 28, steerRad, col, build.car.drive_bias);

      const drawArrow = (ax, ay, dx, dy, acol, lbl) => {
        ctx.strokeStyle = acol;
        ctx.fillStyle = acol;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + dx, ay + dy); ctx.stroke();
        ctx.beginPath(); ctx.arc(ax + dx, ay + dy, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.font = '600 10px system-ui, sans-serif';
        ctx.textAlign = dx >= 0 ? 'left' : 'right';
        ctx.fillText(lbl, ax + dx + (dx >= 0 ? 5 : -5), ay + dy + 3);
      };
      drawArrow(carX + 12, carY - 26, 26, -4, '#38bdf8', 'Front Bite');
      if (margin < 0) {
        drawArrow(carX - 16, carY + 26, -28 - spinSeverity * 24, 10, statusCol, statusCol === '#fb7185' ? 'Tail Slides Out!' : 'Tail Loose!');
      } else {
        drawArrow(carX - 10, carY + 26, 24, 4, '#34d399', 'Rear Holds');
      }

      ctx.fillStyle = col;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${tag}: ${build.car.name}`, xOff + 14, 22);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px ui-monospace, monospace';
      ctx.fillText(`${Math.round(build.car.drive_bias * 100)}% Front / ${Math.round((1 - build.car.drive_bias) * 100)}% Rear Power`, xOff + 14, 38);

      const bx = xOff + pw * 0.54;
      const bw = Math.max(100, pw * 0.41);

      ctx.fillStyle = statusCol === '#34d399' ? 'rgba(52,211,153,0.16)' : statusCol === '#fbbf24' ? 'rgba(251,191,36,0.16)' : 'rgba(251,113,133,0.18)';
      ctx.strokeStyle = statusCol;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(bx, 56, bw, 28, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = statusCol;
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(statusTxt, bx + bw / 2, 74);

      const drawMeter = (y, title, val, maxM, mcol, sub) => {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 11px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(title, bx, y);
        ctx.font = '700 11px ui-monospace, monospace';
        ctx.textAlign = 'right';
        ctx.fillStyle = mcol;
        ctx.fillText(val.toFixed(2), bx + bw, y);

        ctx.fillStyle = '#1e293b';
        ctx.fillRect(bx, y + 6, bw, 9);
        ctx.fillStyle = mcol;
        ctx.fillRect(bx, y + 6, bw * Math.min(1, val / maxM), 9);

        ctx.fillStyle = '#64748b';
        ctx.font = '10px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(sub, bx, y + 27);
      };

      drawMeter(112, 'Front Tire Grip (Turn-In)', frontEff, 3.1, '#38bdf8', onGas && frontDrain > 0.01 ? 'Gas uses some front grip' : 'Full front steering bite');
      drawMeter(166, 'Rear Tire Grip (Tail Stability)', rearEff, 3.1, margin >= 0 ? '#34d399' : '#fb7185', onGas && rearDrain > 0.01 ? `Gas steals ${(rearDrain * 100).toFixed(0)}% rear budget` : 'Coasting = max rear hold');

      ctx.fillStyle = '#111827';
      ctx.strokeStyle = '#263348';
      ctx.beginPath(); ctx.roundRect(bx, 218, bw, 92, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 10.5px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('REAR − FRONT GRIP MARGIN', bx + 10, 236);
      ctx.fillStyle = statusCol;
      ctx.font = '700 16px ui-monospace, monospace';
      ctx.fillText(`${margin >= 0 ? '+' : ''}${margin.toFixed(3)}`, bx + 10, 258);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10.5px system-ui, sans-serif';
      const [tip1, tip2] = margin >= 0
        ? ['Rear grips stronger than Front:', 'tail stays planted in fast turns!']
        : (build.car.upgradeable === false
          ? ['No Steering Rack slots available:', 'Lift off Gas (W) before turning!']
          : (state[tag === 'CAR A' ? 'carA' : 'carB'].steer < 2
            ? ['Equip Reinforced Steering Rack', 'to flip Rear > Front grip!']
            : ['Lift off Gas (W) before turning', 'so rear tires keep lateral grip!']));
      ctx.fillText(tip1, bx + 10, 279);
      ctx.fillText(tip2, bx + 10, 294);

      ctx.restore();
    };

    drawHalf(a, 0, halfW, COLOR_A, 'CAR A');
    drawHalf(b, halfW, w - halfW, COLOR_B, 'CAR B');
  }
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
    const canUpg = c.upgradeable !== false;
    const t80s = c.sim_stock.t0_80 ? `${c.sim_stock.t0_80.toFixed(2)}s` : '—';
    const t80m = c.sim_full.t0_80 ? `${c.sim_full.t0_80.toFixed(2)}s` : '—';
    const uiStr = `${Math.round(c.ui_bars.speed * 100)} / ${Math.round(c.ui_bars.accel * 100)} / ${Math.round(c.ui_bars.handling * 100)}*`;
    const driveSub = c.id === 'royal_e_1' || c.id === 'longhorn_van_1'
      ? `${Math.round(c.drive_bias * 100)}/${Math.round((1 - c.drive_bias) * 100)} <span class="sub-val">(UI: RWD)</span>`
      : `${c.drive_label} <span class="sub-val">${Math.round(c.drive_bias * 100)}/${Math.round((1 - c.drive_bias) * 100)}</span>`;
    const speedCell = canUpg
      ? `${c.max_speed_kmh.toFixed(1)} → <strong>${c.max_speed_full_kmh.toFixed(1)}</strong>`
      : `<strong>${c.max_speed_kmh.toFixed(1)}</strong> <span class="sub-val">Fixed</span>`;
    const t80Cell = canUpg ? `${t80s} → <strong>${t80m}</strong>` : `<strong>${t80s}</strong>`;
    const gripCell = canUpg
      ? `${c.fw_lat_stiff.toFixed(2)}/${c.bw_lat_stiff.toFixed(2)} <div class="sub-val">Max ${c.fw_lat_full.toFixed(2)}/${c.bw_lat_full.toFixed(2)}</div>`
      : `${c.fw_lat_stiff.toFixed(2)}/${c.bw_lat_stiff.toFixed(2)} <div class="sub-val">Fixed (No Augs)</div>`;
    const storeCell = c.storage_lines_base === c.storage_lines_max
      ? `<strong>${c.storage_lines_base * 6}</strong>`
      : `${c.storage_lines_base * 6} → <strong>${c.storage_lines_max * 6}</strong>`;
    const cargoCell = c.cargo_slots_base === c.cargo_slots_max
      ? `<strong>${c.cargo_slots_base}</strong>`
      : `${c.cargo_slots_base} → <strong>${c.cargo_slots_max}</strong>`;
    const tierCls = c.tier === 'Police' ? 'class-badge tier-police' : 'class-badge';
    return `
      <tr data-car-id="${c.id}">
        <td><span class="${tierCls}">${c.tier}</span></td>
        <td>
          <div class="wep-cell">
            ${getCarImg(c, 'car-thumb')}
            <span class="wep-name">${c.name}</span>
          </div>
        </td>
        <td>${driveSub}</td>
        <td class="num">${speedCell}</td>
        <td class="num">${t80Cell}</td>
        <td class="num">${c.brake_acc.toFixed(1)} m/s²</td>
        <td class="num">${gripCell}</td>
        <td class="num">${c.turn_radius0_m.toFixed(1)} m</td>
        <td class="num">${c.lat_bite_5deg.toFixed(3)}</td>
        <td class="num">${storeCell}</td>
        <td class="num">${cargoCell}</td>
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
      if (next.upgradeable === false) {
        state[side].ecu = 0; state[side].turbo = 0; state[side].cooling = 0; state[side].steer = 0; state[side].susp = 0;
      }
      state[side].bags = Math.min(state[side].bags, next.storage_upg_slots * 3);
      state[side].cargo = Math.min(state[side].cargo, next.cargo_upg_slots * 2);
      renderVehiclesTab();
      document.getElementById('tab-vehicles').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function setupSurrenderCalc() {
  const cashEl = document.getElementById('feds-cash');
  const hudEl = document.getElementById('feds-hud');
  const boughtEl = document.getElementById('feds-bought');
  const spentEl = document.getElementById('feds-spent');
  const vipEl = document.getElementById('feds-vip');
  const debtEl = document.getElementById('feds-debt');
  if (!cashEl || !hudEl || !boughtEl || !spentEl || !vipEl || !debtEl) return;

  const YEAR_VALUE = 500000;
  const MAX_ASSET_YEARS = 40;
  const CAP_VALUE = YEAR_VALUE * MAX_ASSET_YEARS; // $20,000,000
  const fmtMoney = n => `$${Math.round(n).toLocaleString('en-US')}`;
  const fmtShort = n => n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1e3).toLocaleString('en-US')}k`;

  const update = () => {
    const cash = Math.max(0, +cashEl.value || 0);
    const hud = Math.max(0, +hudEl.value || 0);
    const bought = Math.max(0, +boughtEl.value || 0);
    const spent = Math.max(0, +spentEl.value || 0);
    const isVip = vipEl.checked;
    const hasDebt = debtEl.checked;

    const boughtCounted = Math.floor(bought * 0.4);
    const baseAssets = cash + hud + boughtCounted + spent;
    const totalAssets = isVip ? Math.floor(baseAssets * 1.25) : baseAssets;
    const vipBonus = totalAssets - baseAssets;

    const assetYears = Math.min(MAX_ASSET_YEARS, Math.floor(totalAssets / YEAR_VALUE));
    const totalYears = assetYears + (hasDebt ? 10 : 0);

    document.getElementById('feds-cap-lbl').textContent = `${fmtMoney(totalAssets)} / ${fmtMoney(CAP_VALUE)}`;

    const basePct = Math.min(100, (baseAssets / CAP_VALUE) * 100);
    const vipPct = Math.min(100 - basePct, (vipBonus / CAP_VALUE) * 100);
    document.getElementById('feds-bar-base').style.width = `${basePct.toFixed(2)}%`;
    document.getElementById('feds-bar-vip').style.width = `${vipPct.toFixed(2)}%`;

    document.getElementById('feds-total').textContent = fmtMoney(totalAssets);
    document.getElementById('feds-total-sub').textContent = isVip
      ? `Base ${fmtShort(baseAssets)} + ${fmtShort(vipBonus)} VIP`
      : `Bought: ${fmtShort(boughtCounted)} (40% of ${fmtShort(bought)})`;

    const yrEl = document.getElementById('feds-years');
    yrEl.textContent = `${totalYears} Year${totalYears === 1 ? '' : 's'}`;
    yrEl.style.color = assetYears >= MAX_ASSET_YEARS ? 'var(--amber)' : 'var(--emerald)';
    document.getElementById('feds-years-sub').textContent = hasDebt
      ? `${assetYears} / 40 cap + 10 debt`
      : `${assetYears} / 40 asset cap`;

    const nextEl = document.getElementById('feds-next');
    const nextSub = document.getElementById('feds-next-sub');
    if (assetYears >= MAX_ASSET_YEARS) {
      const excess = totalAssets - CAP_VALUE;
      nextEl.textContent = '40-yr cap reached';
      nextEl.style.color = 'var(--amber)';
      nextSub.textContent = excess > 0 ? `${fmtMoney(excess)} over cap (uncounted)` : 'Exact cap hit ($0 wasted)';
    } else {
      const rem = totalAssets % YEAR_VALUE;
      const needTotal = YEAR_VALUE - rem;
      const needBase = isVip ? Math.ceil(needTotal / 1.25) : needTotal;
      nextEl.textContent = `+${fmtMoney(needBase)}`;
      nextEl.style.color = 'var(--cyan)';
      nextSub.textContent = isVip
        ? `base cash for Yr ${assetYears + 1} (${fmtMoney(rem)} rem)`
        : `for Year ${assetYears + 1} (${fmtMoney(rem)} remainder)`;
    }

    const haircutEl = document.getElementById('feds-haircut');
    if (bought > 0) {
      const lostCash = bought - boughtCounted;
      const lostYrs = ((isVip ? lostCash * 1.25 : lostCash) / YEAR_VALUE).toFixed(1);
      haircutEl.innerHTML = `<strong>Buy-vs-Hold Haircut:</strong> Your <code>${fmtMoney(bought)}</code> in bought vehicles/buildings/furniture counts for <code>${fmtMoney(boughtCounted)}</code> (40%)—a <strong>${fmtMoney(lostCash)} (${lostYrs} yrs${isVip ? ' w/ VIP' : ''})</strong> haircut compared to holding cash.`;
    } else {
      haircutEl.innerHTML = `<strong>Buy-vs-Hold Haircut:</strong> Buying a <code>$10,000,000</code> <strong>Buletti Soltempra</strong> or <strong>Romanov R8</strong> converts <code>$10M</code> cash (20 yrs) into <code>$4M</code> Feds value (8 yrs)—forfeiting <strong>$6,000,000 (12 years · 15 yrs with VIP)</strong> immediately!`;
    }
  };

  [cashEl, hudEl, boughtEl, spentEl].forEach(el => el.addEventListener('input', update));
  [vipEl, debtEl].forEach(el => el.addEventListener('change', update));
  document.querySelectorAll('[data-fpreset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = btn.dataset.fpreset;
      if (p === 'soltempra') boughtEl.value = (+boughtEl.value || 0) + 10000000;
      else if (p === 'heli') boughtEl.value = (+boughtEl.value || 0) + 500000;
      else if (p === 'reset') {
        cashEl.value = 0; hudEl.value = 0; boughtEl.value = 0; spentEl.value = 0;
        vipEl.checked = false; debtEl.checked = false;
      }
      update();
    });
  });
  update();
}

function setupQuickTransferCalc() {
  const fpsEl = document.getElementById('qt-fps');
  const pingEl = document.getElementById('qt-ping');
  const partEl = document.getElementById('qt-partial');
  if (!fpsEl || !pingEl || !partEl) return;

  const update = () => {
    const fps = +fpsEl.value;
    const ping = +pingEl.value;
    const stallFrames = partEl.checked ? 1 : 2;
    const dt = 1000 / fps;
    const enet = 1.0;

    document.getElementById('qt-fps-val').textContent = `${fps} FPS (${dt.toFixed(1)} ms/f)`;
    document.getElementById('qt-ping-val').textContent = `${ping} ms`;

    const minLoop = ping + stallFrames * dt + enet;
    const maxLoop = ping + (stallFrames + 1) * dt + enet;
    const minTicks = Math.max(1, Math.ceil(minLoop / 50));
    const maxTicks = Math.max(1, Math.ceil(maxLoop / 50));

    // Exact uniform arrival-phase integration over w in [0, dt)
    let sumMs = 0;
    const samples = 200;
    for (let i = 0; i < samples; i++) {
      const loop = minLoop + ((i + 0.5) / samples) * dt;
      sumMs += Math.max(1, Math.ceil(loop / 50)) * 50;
    }
    const avgMs = sumMs / samples;
    const rate = 1000 / avgMs;

    const rateEl = document.getElementById('qt-rate');
    rateEl.textContent = `${rate.toFixed(1)} items/s`;
    rateEl.style.color = avgMs <= 55 ? 'var(--emerald)' : avgMs <= 105 ? 'var(--cyan)' : avgMs <= 155 ? 'var(--amber)' : 'var(--rose)';

    document.getElementById('qt-ms').textContent = minTicks === maxTicks
      ? `${minTicks * 50} ms/item`
      : `${avgMs.toFixed(0)} ms avg (${minTicks * 50}–${maxTicks * 50})`;

    document.getElementById('qt-tier').textContent = minTicks === maxTicks
      ? `${minTicks} tick${minTicks > 1 ? 's' : ''} (${minTicks * 50} ms)`
      : `${minTicks}–${maxTicks} ticks (jitter)`;
    document.getElementById('qt-loop').textContent = `Loop: ${minLoop.toFixed(1)}–${maxLoop.toFixed(1)} ms`;

    // Ruler segments (200 ms full scale)
    const scale = 200;
    const pingW = Math.min(100, ((ping + enet) / scale) * 100);
    const frameW = Math.min(100 - pingW, ((stallFrames * dt) / scale) * 100);
    const jitterW = Math.min(100 - pingW - frameW, (dt / scale) * 100);
    document.getElementById('qt-seg-ping').style.width = `${pingW.toFixed(2)}%`;
    document.getElementById('qt-seg-frame').style.width = `${frameW.toFixed(2)}%`;
    document.getElementById('qt-seg-jitter').style.width = `${jitterW.toFixed(2)}%`;

    // Next faster locked tick tier calculation
    const nextEl = document.getElementById('qt-next');
    const nextSub = document.getElementById('qt-next-sub');
    if (maxTicks === 1) {
      nextEl.textContent = 'Max 20/s locked';
      nextEl.style.color = 'var(--emerald)';
      nextSub.textContent = '20 Hz server tick ceiling';
    } else {
      const targetTicks = minTicks < maxTicks ? minTicks : maxTicks - 1;
      const targetMs = targetTicks * 50;
      const budget = targetMs - ping - enet;
      if (budget <= 0) {
        nextEl.textContent = `Need < ${targetMs - 1} ms ping`;
        nextEl.style.color = 'var(--rose)';
        nextSub.textContent = `Ping blocks ${targetMs} ms (${(1000 / targetMs).toFixed(1)}/s)`;
      } else {
        const reqFps = Math.ceil(((stallFrames + 1) * 1000) / budget);
        if (reqFps > 360) {
          nextEl.textContent = `Lower ping (< ${Math.max(5, Math.floor(targetMs - (stallFrames + 1) * dt - enet))} ms)`;
          nextEl.style.color = 'var(--amber)';
          nextSub.textContent = `Would need ${reqFps} FPS at ${ping} ms ping`;
        } else {
          nextEl.textContent = `Need ≥ ${reqFps} FPS`;
          nextEl.style.color = 'var(--cyan)';
          nextSub.textContent = `Locks ${targetMs} ms (${(1000 / targetMs).toFixed(1)}/s)`;
        }
      }
    }
  };

  fpsEl.addEventListener('input', update);
  pingEl.addEventListener('input', update);
  partEl.addEventListener('change', update);
  update();
}

// ==================== UNRELEASED CRYPTO FARM 3D VIEWER (LAZY WEBGL) ====================
const crypto3d = {
  initPromise: null,
  active: false,
  rafId: 0,
  startLoop: null
};

function setCryptoFarmActive(isActive) {
  crypto3d.active = isActive;
  if (isActive) {
    if (!crypto3d.initPromise) {
      crypto3d.initPromise = initCryptoFarm3D().catch(err => {
        const lbl = document.getElementById('crypto-tris');
        if (lbl) lbl.textContent = '3D load error';
        console.error('Crypto 3D viewer error:', err);
      });
    } else if (crypto3d.startLoop && !crypto3d.rafId) {
      crypto3d.startLoop();
    }
  } else if (crypto3d.rafId) {
    cancelAnimationFrame(crypto3d.rafId);
    crypto3d.rafId = 0;
  }
}

async function initCryptoFarm3D() {
  const canvas = document.getElementById('canvas-crypto-3d');
  const statusEl = document.getElementById('crypto-tris');
  const chkShell = document.getElementById('crypto-shell');
  const chkSpin = document.getElementById('crypto-spin');
  const modeWrap = document.getElementById('crypto-cam-modes');
  if (!canvas || !modeWrap) return;

  const gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });
  if (!gl) {
    if (statusEl) statusEl.textContent = 'WebGL unavailable';
    return;
  }

  const PACKED = await fetch('./data/crypto_farm_3d.json').then(r => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });

  // Decompress gzipped Int16 instanced binary via native DecompressionStream
  const rawBinStr = atob(PACKED.bin);
  const gzBytes = new Uint8Array(rawBinStr.length);
  for (let i = 0; i < rawBinStr.length; i++) gzBytes[i] = rawBinStr.charCodeAt(i);
  const ds = new DecompressionStream('gzip');
  const writer = ds.writable.getWriter();
  writer.write(gzBytes);
  writer.close();
  const ab = await new Response(ds.readable).arrayBuffer();
  const dv = new DataView(ab);
  let off = 0;

  const nMeshes = dv.getUint16(off, true); off += 2;
  const meshes = [];
  for (let m = 0; m < nMeshes; m++) {
    const nVerts = dv.getUint16(off, true); off += 2;
    const hasUV = dv.getUint8(off); off += 1;
    const nSubs = dv.getUint8(off); off += 1;
    const sc = dv.getFloat32(off, true); off += 4;
    const verts = new Float32Array(nVerts * 3);
    for (let i = 0; i < nVerts * 3; i++) { verts[i] = dv.getInt16(off, true) * sc; off += 2; }
    let uvs = null;
    if (hasUV) {
      uvs = new Float32Array(nVerts * 2);
      for (let i = 0; i < nVerts * 2; i++) { uvs[i] = dv.getInt16(off, true) / 10000.0; off += 2; }
    }
    const subs = [];
    for (let s = 0; s < nSubs; s++) {
      const nIdx = dv.getUint16(off, true); off += 2;
      const idx = new Uint16Array(nIdx);
      for (let i = 0; i < nIdx; i++) { idx[i] = dv.getUint16(off, true); off += 2; }
      subs.push(idx);
    }
    meshes.push({ verts, uvs, subs });
  }

  const nInst = dv.getUint16(off, true); off += 2;
  const instances = [];
  for (let i = 0; i < nInst; i++) {
    const mid = dv.getUint16(off, true); off += 2;
    const si = dv.getUint8(off); off += 1;
    const ly = dv.getUint8(off); off += 1;
    const mat = dv.getUint16(off, true); off += 2;
    const m12 = new Float32Array(12);
    for (let k = 0; k < 12; k++) { m12[k] = dv.getInt16(off, true) / 1000.0; off += 2; }
    instances.push({ mid, si, ly, mat, m12 });
  }

  // Batch world-transformed triangles by (layer, mat) with flat architectural normals
  const batches = new Map();
  let totalTris = 0;
  for (const inst of instances) {
    const mesh = meshes[inst.mid];
    const idx = mesh.subs[inst.si];
    if (!idx || !idx.length) continue;
    const mat = PACKED.mats[inst.mat];
    const key = `${inst.ly}_${inst.mat}`;
    let b = batches.get(key);
    if (!b) {
      b = { ly: inst.ly, c: [mat[0], mat[1], mat[2]], e: mat[3], texKey: mat[4], pos: [], nor: [], uv: [] };
      batches.set(key, b);
    }
    const m = inst.m12;
    const vs = mesh.verts;
    const uvs = mesh.uvs;
    const hasTex = Boolean(mat[4] && uvs);
    for (let t = 0; t < idx.length; t += 3) {
      const i0 = idx[t] * 3, i1 = idx[t + 1] * 3, i2 = idx[t + 2] * 3;
      const x0 = -(m[0] * vs[i0] + m[1] * vs[i0 + 1] + m[2] * vs[i0 + 2] + m[3]);
      const y0 = m[4] * vs[i0] + m[5] * vs[i0 + 1] + m[6] * vs[i0 + 2] + m[7];
      const z0 = m[8] * vs[i0] + m[9] * vs[i0 + 1] + m[10] * vs[i0 + 2] + m[11];

      const x1 = -(m[0] * vs[i1] + m[1] * vs[i1 + 1] + m[2] * vs[i1 + 2] + m[3]);
      const y1 = m[4] * vs[i1] + m[5] * vs[i1 + 1] + m[6] * vs[i1 + 2] + m[7];
      const z1 = m[8] * vs[i1] + m[9] * vs[i1 + 1] + m[10] * vs[i1 + 2] + m[11];

      const x2 = -(m[0] * vs[i2] + m[1] * vs[i2 + 1] + m[2] * vs[i2 + 2] + m[3]);
      const y2 = m[4] * vs[i2] + m[5] * vs[i2 + 1] + m[6] * vs[i2 + 2] + m[7];
      const z2 = m[8] * vs[i2] + m[9] * vs[i2 + 1] + m[10] * vs[i2 + 2] + m[11];

      const ax = x1 - x0, ay = y1 - y0, az = z1 - z0;
      const bx = x2 - x0, by = y2 - y0, bz = z2 - z0;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      b.pos.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
      b.nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      if (hasTex) {
        const u0 = idx[t] * 2, u1 = idx[t + 1] * 2, u2 = idx[t + 2] * 2;
        b.uv.push(uvs[u0], uvs[u0 + 1], uvs[u1], uvs[u1 + 1], uvs[u2], uvs[u2 + 1]);
      } else {
        b.uv.push(0, 0, 0, 0, 0, 0);
      }
      totalTris++;
    }
  }
  if (statusEl) statusEl.textContent = `${totalTris.toLocaleString()} tris`;

  const mkProg = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      gl.attachShader(p, sh);
    }
    gl.linkProgram(p);
    return p;
  };

  const prog = mkProg(
    `attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUV;
     uniform mat4 uMVP;
     varying vec3 vNor; varying vec3 vWorld; varying vec2 vUV;
     void main() { vWorld = aPos; vNor = aNor; vUV = aUV; gl_Position = uMVP * vec4(aPos, 1.0); }`,
    `precision mediump float;
     varying vec3 vNor; varying vec3 vWorld; varying vec2 vUV;
     uniform vec3 uColor; uniform float uEmissive; uniform float uUseTex;
     uniform float uPulse; uniform float uClipY; uniform sampler2D uTex;
     void main() {
       if (vWorld.y > uClipY) discard;
       vec3 N = normalize(vNor);
       if (!gl_FrontFacing) N = -N;
       float d1 = max(dot(N, normalize(vec3(0.55, 0.85, 0.45))), 0.0);
       float d2 = max(dot(N, normalize(vec3(-0.65, 0.35, -0.55))), 0.0);
       float hemi = 0.5 + 0.5 * N.y;
       vec3 base = uUseTex > 0.5 ? texture2D(uTex, vUV).rgb : uColor;
       vec3 lit = base * (mix(vec3(0.24, 0.27, 0.33), vec3(0.42, 0.46, 0.52), hemi)
                         + vec3(0.76, 0.73, 0.68) * d1 + vec3(0.26, 0.34, 0.48) * d2);
       lit *= clamp(0.72 + 0.28 * (vWorld.y + 0.15) / 1.4, 0.72, 1.0);
       if (uEmissive > 0.5) lit = uColor * (0.85 + 0.45 * uPulse);
       gl_FragColor = vec4(pow(clamp(lit, 0.0, 1.0), vec3(0.92)), 1.0);
     }`
  );
  const gProg = mkProg(
    `attribute vec3 aPos; uniform mat4 uMVP; void main() { gl_Position = uMVP * vec4(aPos, 1.0); }`,
    `precision mediump float; uniform vec4 uCol; void main() { gl_FragColor = uCol; }`
  );

  const glTex = {};
  for (const [k, url] of Object.entries(PACKED.tex)) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 45, 52, 255]));
    const img = new Image();
    img.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    };
    img.src = url;
    glTex[k] = t;
  }

  const drawList = [];
  for (const b of batches.values()) {
    const pBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.pos), gl.STATIC_DRAW);
    const nBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.nor), gl.STATIC_DRAW);
    const uBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, uBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(b.uv), gl.STATIC_DRAW);
    drawList.push({ ly: b.ly, c: b.c, e: b.e, texKey: b.texKey, pBuf, nBuf, uBuf, count: b.pos.length / 3 });
  }

  const gPts = [];
  for (let i = -9; i <= 9; i++) {
    gPts.push(i, -0.14, -9, i, -0.14, 9, -9, -0.14, i, 9, -0.14, i);
  }
  const gridBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gPts), gl.STATIC_DRAW);

  const PRESETS = {
    ext:  { target: [0.3, 1.6, 0.3],   yaw: 0.72, pitch: 0.36, dist: 14.5, shell: true,  clipY: 99 },
    cut:  { target: [-1.7, 1.25, -0.5], yaw: 2.32, pitch: 0.54, dist: 11.4, shell: false, clipY: 3.15 },
    rigs: { target: [-2.6, 1.45, -0.4], yaw: 2.35, pitch: 0.26, dist: 5.4,  shell: false, clipY: 3.15 }
  };
  let mode = 'cut';
  const cam = { ...PRESETS.cut, target: [...PRESETS.cut.target] };
  let goal = null;
  chkShell.checked = false;

  modeWrap.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      mode = btn.dataset.cmode;
      const p = PRESETS[mode];
      chkShell.checked = p.shell;
      goal = { target: [...p.target], yaw: p.yaw, pitch: p.pitch, dist: p.dist, clipY: p.clipY };
      modeWrap.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    });
  });
  chkShell.addEventListener('change', () => {
    cam.clipY = chkShell.checked ? 99 : 3.15;
    if (goal) goal.clipY = cam.clipY;
  });

  let drag = null;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    chkSpin.checked = false;
    goal = null;
    drag = { x: e.clientX, y: e.clientY, btn: e.button };
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.btn === 2 || e.shiftKey) {
      const sp = cam.dist * 0.0018;
      cam.target[0] -= Math.cos(cam.yaw) * dx * sp;
      cam.target[2] += Math.sin(cam.yaw) * dx * sp;
      cam.target[1] += dy * sp;
    } else {
      cam.yaw -= dx * 0.008;
      cam.pitch = Math.max(-0.15, Math.min(1.42, cam.pitch + dy * 0.007));
    }
  });
  canvas.addEventListener('pointerup', () => { drag = null; });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    goal = null;
    cam.dist = Math.max(2.2, Math.min(26, cam.dist * (1 + e.deltaY * 0.001)));
  }, { passive: false });

  const persp = (fov, aspect, n, f) => {
    const t = 1 / Math.tan(fov / 2), nf = 1 / (n - f);
    return new Float32Array([t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) * nf, -1, 0, 0, 2 * f * n * nf, 0]);
  };
  const lookAt = (e, t) => {
    let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2];
    let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    let xx = zz, xy = 0, xz = -zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
      -(xx * e[0] + xy * e[1] + xz * e[2]),
      -(yx * e[0] + yy * e[1] + yz * e[2]),
      -(zx * e[0] + zy * e[1] + zz * e[2]), 1
    ]);
  };
  const mul4 = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++)
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };

  const loc = {
    pos: gl.getAttribLocation(prog, 'aPos'), nor: gl.getAttribLocation(prog, 'aNor'), uv: gl.getAttribLocation(prog, 'aUV'),
    mvp: gl.getUniformLocation(prog, 'uMVP'), col: gl.getUniformLocation(prog, 'uColor'), emi: gl.getUniformLocation(prog, 'uEmissive'),
    utx: gl.getUniformLocation(prog, 'uUseTex'), pls: gl.getUniformLocation(prog, 'uPulse'),
    clp: gl.getUniformLocation(prog, 'uClipY'), tex: gl.getUniformLocation(prog, 'uTex')
  };
  const gLoc = {
    pos: gl.getAttribLocation(gProg, 'aPos'), mvp: gl.getUniformLocation(gProg, 'uMVP'), col: gl.getUniformLocation(gProg, 'uCol')
  };

  let lastT = performance.now();
  const frame = now => {
    if (!crypto3d.active) { crypto3d.rafId = 0; return; }
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.floor(canvas.clientWidth * dpr), h = Math.floor(canvas.clientHeight * dpr);
    if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, canvas.width, canvas.height);

    if (goal) {
      const k = 1 - Math.exp(-8 * dt);
      cam.yaw += (goal.yaw - cam.yaw) * k;
      cam.pitch += (goal.pitch - cam.pitch) * k;
      cam.dist += (goal.dist - cam.dist) * k;
      cam.clipY += (goal.clipY - cam.clipY) * k;
      for (let i = 0; i < 3; i++) cam.target[i] += (goal.target[i] - cam.target[i]) * k;
      if (Math.abs(goal.dist - cam.dist) < 0.02 && Math.abs(goal.yaw - cam.yaw) < 0.004) goal = null;
    } else if (chkSpin.checked) {
      cam.yaw += dt * 0.2;
    }

    gl.clearColor(0.055, 0.072, 0.105, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);

    const ex = cam.target[0] + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
    const ey = cam.target[1] + Math.sin(cam.pitch) * cam.dist;
    const ez = cam.target[2] + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist;
    const mvp = mul4(persp(0.78, canvas.width / Math.max(1, canvas.height), 0.1, 100), lookAt([ex, ey, ez], cam.target));

    gl.useProgram(gProg);
    gl.uniformMatrix4fv(gLoc.mvp, false, mvp);
    gl.uniform4f(gLoc.col, 0.16, 0.21, 0.29, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf);
    gl.enableVertexAttribArray(gLoc.pos);
    gl.vertexAttribPointer(gLoc.pos, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.LINES, 0, gPts.length / 3);

    gl.useProgram(prog);
    gl.uniformMatrix4fv(loc.mvp, false, mvp);
    gl.uniform1f(loc.pls, 0.5 + 0.5 * Math.sin(now * 0.005));
    gl.uniform1f(loc.clp, chkShell.checked ? 99.0 : 2.95);
    gl.uniform1i(loc.tex, 0);

    const showShell = chkShell.checked;
    const rigsOnly = mode === 'rigs' && !showShell;
    for (const d of drawList) {
      if (rigsOnly && d.ly !== 0 && d.ly !== 2) continue;
      if (!showShell && (d.ly === 1 || d.ly === 4)) continue;
      gl.uniform3f(loc.col, d.c[0], d.c[1], d.c[2]);
      gl.uniform1f(loc.emi, d.e);
      if (d.texKey && glTex[d.texKey]) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, glTex[d.texKey]);
        gl.uniform1f(loc.utx, 1.0);
      } else {
        gl.uniform1f(loc.utx, 0.0);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, d.pBuf);
      gl.enableVertexAttribArray(loc.pos);
      gl.vertexAttribPointer(loc.pos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, d.nBuf);
      gl.enableVertexAttribArray(loc.nor);
      gl.vertexAttribPointer(loc.nor, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, d.uBuf);
      gl.enableVertexAttribArray(loc.uv);
      gl.vertexAttribPointer(loc.uv, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, d.count);
    }
    crypto3d.rafId = requestAnimationFrame(frame);
  };

  crypto3d.startLoop = () => {
    lastT = performance.now();
    crypto3d.rafId = requestAnimationFrame(frame);
  };
  if (crypto3d.active) crypto3d.startLoop();
}

init().catch(err => {
  console.error(err);
  document.querySelector('.main-content').innerHTML = `
    <div class="card">
      <h3>Could not initialize ROB RUN Stats DB</h3>
      <p class="muted"><strong>Details:</strong> <code>${String(err?.message || err)}</code></p>
      <p class="muted">If you were viewing a temporary <code>127.0.0.1</code> preview tab or opened <code>index.html</code> via <code>file://</code>, open the live site at <a href="https://gaetarra.github.io/robrun-stats/" style="color:#22d3ee">gaetarra.github.io/robrun-stats</a> (or hard-refresh with <code>Ctrl+Shift+R</code>).</p>
    </div>
  `;
});
