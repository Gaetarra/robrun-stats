// Interactive 3D WebGL Looty Bay Firing Range & Driving Arena (Three.js, original procedural geometry)
import * as THREE from './vendor/three.module.min.js';

const COLOR_A = 0x22d3ee;
const COLOR_B = 0xf59e0b;

// ==================== PROCEDURAL TEXTURES ====================
function makeRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#363d49';
  ctx.fillRect(0, 0, 256, 512);
  // Subtle asphalt grain
  for (let i = 0; i < 1800; i++) {
    const v = 46 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 9})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 2, 2);
  }
  // White edge lines
  ctx.fillStyle = 'rgba(241,245,249,0.75)';
  ctx.fillRect(8, 0, 5, 512);
  ctx.fillRect(243, 0, 5, 512);
  // Dashed yellow center divider
  ctx.fillStyle = '#facc15';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(124, y, 8, 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBuildingTexture(wallHex, trimHex, signText) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 256, 256);
  // Subtle horizontal paneling
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < 256; y += 32) ctx.fillRect(0, y, 256, 2);
  // Roof parapet & ground plinth
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 178, 256, 16);
  // Upper windows
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 4; col++) {
      const wx = 18 + col * 58;
      const wy = 34 + row * 64;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(wx, wy, 40, 44);
      ctx.fillStyle = '#60a5fa';
      ctx.globalAlpha = 0.25;
      ctx.fillRect(wx + 3, wy + 3, 16, 38);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.strokeRect(wx, wy, 40, 44);
    }
  }
  // Ground storefront glass + sign
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(18, 202, 220, 46);
  ctx.fillStyle = '#38bdf8';
  ctx.globalAlpha = 0.18;
  ctx.fillRect(22, 206, 140, 38);
  ctx.globalAlpha = 1;
  if (signText) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(signText, 128, 186);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDistMarkerTexture(label, color = '#22d3ee') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(4, 14, 248, 36);
  ctx.fillStyle = color;
  ctx.fillRect(4, 10, 248, 5);
  ctx.font = 'bold 28px ui-monospace, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCrosswalkMesh(width = 9.6, depth = 3.2) {
  const grp = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });
  const stripeW = 0.55;
  const count = Math.floor(width / 1.15);
  const startX = -((count - 1) * 1.15) / 2;
  const geo = new THREE.PlaneGeometry(stripeW, depth);
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(startX + i * 1.15, 0.025, 0);
    grp.add(m);
  }
  return grp;
}

function makeStreetLamp() {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.4, roughness: 0.5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 8), poleMat);
  pole.position.y = 2.7;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.09), poleMat);
  arm.position.set(0.7, 5.3, 0);
  g.add(arm);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.24), new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.35 }));
  head.position.set(1.3, 5.2, 0);
  g.add(head);
  return g;
}

function makePalmTree() {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b6b4a, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 5.2, 7), trunkMat);
  trunk.position.y = 2.6;
  trunk.rotation.z = 0.06;
  g.add(trunk);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.75 });
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 2.1), leafMat);
    frond.position.set(Math.sin(ang) * 0.95 + 0.15, 5.1, Math.cos(ang) * 0.95);
    frond.rotation.y = ang;
    frond.rotation.x = 0.42;
    g.add(frond);
  }
  return g;
}

// ==================== TRUE-SCALE 3D CAR BUILDER ====================
// Builds a recognizable low-poly car matching exact ROB RUN wheelbase, track width, wheel radius, and clearance
export function build3DCar(car, accentHex) {
  const root = new THREE.Group();
  const wb = car.wheelbase_m || 3.0;
  const tw = car.track_width_m || 1.55;
  const wr = car.wheel_radius_m || 0.36;
  const susp = car.susp_rest_m || 0.4;
  const id = car.id || '';

  const isVan = id.includes('van');
  const isSuv = id.includes('titan') || id.includes('royal_j');
  const isSuper = id.includes('buletti');
  const isCompact = id.includes('spark') || id.includes('tensa');

  const bodyLen = wb + (isVan ? 1.55 : isSuv ? 1.35 : isSuper ? 1.55 : 1.3);
  const bodyWid = tw + 0.34;
  const groundClear = Math.max(0.18, Math.min(0.55, susp * 0.62));
  const lowerH = isVan ? 0.82 : isSuv ? 0.68 : isSuper ? 0.46 : 0.56;
  const cabinH = isVan ? 0.95 : isSuv ? 0.68 : isSuper ? 0.42 : 0.54;
  const cabinLen = isVan ? bodyLen * 0.76 : isSuv ? bodyLen * 0.60 : isSuper ? bodyLen * 0.42 : bodyLen * 0.48;
  const cabinZ = isVan ? 0.22 : isSuv ? 0.34 : isSuper ? 0.18 : 0.16;

  // Body pivot for suspension roll animation
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const bodyMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfef08a, emissiveIntensity: 0.8 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.75 });

  // Lower chassis (+Z is rear, -Z is front)
  const lower = new THREE.Mesh(new THREE.BoxGeometry(bodyWid, lowerH, bodyLen), bodyMat);
  lower.position.y = groundClear + lowerH / 2;
  lower.castShadow = true;
  lower.receiveShadow = true;
  bodyGroup.add(lower);

  // Dark rocker bumpers front & rear
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(bodyWid + 0.04, lowerH * 0.34, bodyLen + 0.08), darkMat);
  bumper.position.y = groundClear + lowerH * 0.18;
  bodyGroup.add(bumper);

  // Cabin greenhouse
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(bodyWid * 0.86, cabinH, cabinLen), bodyMat);
  cabin.position.set(0, groundClear + lowerH + cabinH / 2 - 0.04, cabinZ);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Tinted windows wrap
  const winWrap = new THREE.Mesh(new THREE.BoxGeometry(bodyWid * 0.88, cabinH * 0.68, cabinLen * 0.92), glassMat);
  winWrap.position.set(0, groundClear + lowerH + cabinH * 0.48, cabinZ);
  bodyGroup.add(winWrap);

  // Supercar rear spoiler / SUV roof rack accent
  if (isSuper) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(bodyWid * 0.92, 0.08, 0.32), darkMat);
    wing.position.set(0, groundClear + lowerH + 0.34, bodyLen / 2 - 0.25);
    bodyGroup.add(wing);
  } else if (isSuv || isVan) {
    const railGeo = new THREE.BoxGeometry(0.08, 0.07, cabinLen * 0.82);
    for (const sx of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, darkMat);
      rail.position.set(sx * bodyWid * 0.36, groundClear + lowerH + cabinH + 0.01, cabinZ);
      bodyGroup.add(rail);
    }
  } else if (isCompact) {
    // Slightly sloped rear hatch silhouette
    cabin.position.z = 0.28;
    winWrap.position.z = 0.28;
  }

  // Headlights (-Z) & Taillights (+Z)
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), headMat);
    hl.position.set(sx * (bodyWid * 0.34), groundClear + lowerH * 0.62, -bodyLen / 2 - 0.02);
    bodyGroup.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), tailMat);
    tl.position.set(sx * (bodyWid * 0.33), groundClear + lowerH * 0.65, bodyLen / 2 + 0.02);
    bodyGroup.add(tl);
  }

  // 4 individually rigged wheels (pink hub = actual physics powered axle!)
  const frontPowered = (car.drive_bias ?? 0.5) > 0.05;
  const rearPowered = (car.drive_bias ?? 0.5) < 0.95;
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const rimIdleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5, roughness: 0.3 });
  const rimPowMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.45, roughness: 0.3 });

  const steerPivots = [];
  const spinMeshes = [];
  const wThick = Math.max(0.22, wr * 0.62);
  const wheelGeo = new THREE.CylinderGeometry(wr, wr, wThick, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wr * 0.54, wr * 0.54, wThick + 0.03, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(wThick + 0.05, wr * 1.1, 0.07);

  const positions = [
    [-tw / 2, wr, -wb / 2, true, frontPowered],
    [tw / 2, wr, -wb / 2, true, frontPowered],
    [-tw / 2, wr, wb / 2, false, rearPowered],
    [tw / 2, wr, wb / 2, false, rearPowered]
  ];

  for (const [wx, wy, wz, isFront, powered] of positions) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const spin = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    spin.add(tire);
    const hub = new THREE.Mesh(hubGeo, powered ? rimPowMat : rimIdleMat);
    spin.add(hub);
    const spoke = new THREE.Mesh(spokeGeo, darkMat);
    spin.add(spoke);
    pivot.add(spin);
    root.add(pivot);
    if (isFront) steerPivots.push(pivot);
    spinMeshes.push(spin);
  }

  return { root, bodyGroup, steerPivots, spinMeshes, wb, wr };
}

// ==================== TRUE-SCALE 1.80m CHARACTER BUILDER ====================
function build3DCharacter(shirtHex = 0x334155) {
  const g = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe2b798, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.7 });
  const vestMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 });

  // Legs (0 .. 0.90 m)
  for (const sx of [-0.11, 0.11]) {
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.24), bootMat);
    boot.position.set(sx, 0.07, -0.03);
    boot.castShadow = true;
    g.add(boot);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.76, 0.16), pantsMat);
    leg.position.set(sx, 0.52, 0);
    leg.castShadow = true;
    g.add(leg);
  }
  // Torso (0.90 .. 1.48 m)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.24), shirtMat);
  torso.position.set(0, 1.19, 0);
  torso.castShadow = true;
  g.add(torso);

  // Armor Vest (dynamically recolored per Armor tier!)
  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.29), vestMat);
  vest.position.set(0, 1.21, 0);
  vest.castShadow = true;
  g.add(vest);

  // Arms
  for (const sx of [-0.30, 0.30]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.54, 0.14), shirtMat);
    arm.position.set(sx, 1.17, 0);
    arm.castShadow = true;
    g.add(arm);
  }
  // Head (1.54 .. 1.80 m)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.25, 0.22), skinMat);
  head.position.set(0, 1.675, 0);
  head.castShadow = true;
  g.add(head);
  // Cap / Helmet top
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.25), pantsMat);
  cap.position.set(0, 1.77, -0.01);
  g.add(cap);

  return { group: g, vestMat };
}

// ==================== ORBIT DRAG HELPER ====================
function attachOrbitControls(domEl, opts) {
  let dragging = false, lx = 0, ly = 0;
  domEl.addEventListener('pointerdown', e => {
    if (!opts.isEnabled()) return;
    dragging = true; lx = e.clientX; ly = e.clientY;
    domEl.setPointerCapture?.(e.pointerId);
  });
  domEl.addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    opts.onDrag(dx, dy);
  });
  const end = () => { dragging = false; };
  domEl.addEventListener('pointerup', end);
  domEl.addEventListener('pointercancel', end);
  domEl.addEventListener('wheel', e => {
    if (!opts.isEnabled()) return;
    e.preventDefault();
    opts.onZoom(e.deltaY);
  }, { passive: false });
}

// ==================== VIEWPORT 1: 3D LOOTY BAY FIRING RANGE ====================
export class Range3DView {
  constructor(container) {
    this.container = container;
    this.active = false;
    this.cameraMode = '3p'; // '3p' | 'ads' | 'orbit'
    this.dist = 25;
    this.zone = 'body';
    this.wepA = null;
    this.wepB = null;
    this.shotgunRings = { ads: 1.2, hip: 4.5 };

    // Orbit camera state
    this.yaw = 0.34;
    this.pitch = 0.26;
    this.radius = 22;

    // Live 3D burst tracers + impact markers
    this.tracers = [];
    this.impactDots = [];
    this.burstQueue = [];
    this.lastTime = 0;
    this.onBurstStats = null;

    this._initScene();
  }

  _initScene() {
    const w = Math.max(320, this.container.clientWidth || 800);
    const h = 360;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = `${h}px`;
    this.renderer.domElement.style.borderRadius = '7px';
    this.container.insertBefore(this.renderer.domElement, this.container.firstChild);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x93c5e8);
    this.scene.fog = new THREE.Fog(0xb9d9f0, 95, 245);

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.1, 320);

    // Bright daylight lighting (Looty Bay coastal sun)
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x475569, 0.95);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.35);
    sun.position.set(28, 48, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 220;
    sun.shadow.camera.left = -40; sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 90; sun.shadow.camera.bottom = -170;
    this.scene.add(sun);

    this._buildStreetWorld();
    this._buildTargetsAndOverlays();

    attachOrbitControls(this.renderer.domElement, {
      isEnabled: () => this.cameraMode === 'orbit',
      onDrag: (dx, dy) => {
        this.yaw -= dx * 0.007;
        this.pitch = Math.max(0.06, Math.min(1.35, this.pitch + dy * 0.006));
      },
      onZoom: (dy) => {
        this.radius = Math.max(5, Math.min(140, this.radius * (dy > 0 ? 1.09 : 0.92)));
      }
    });
  }

  _buildStreetWorld() {
    // Ground plane
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(340, 340),
      new THREE.MeshStandardMaterial({ color: 0x6b8f6b, roughness: 0.95 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, -0.05, -80);
    grass.receiveShadow = true;
    this.scene.add(grass);

    // 200 m main 2-lane street (10 m wide)
    const roadTex = makeRoadTexture();
    roadTex.repeat.set(1, 22);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 220),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -92);
    road.receiveShadow = true;
    this.scene.add(road);

    // Sidewalks + curbs (2.8 m wide on each side)
    const swMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 });
    for (const sx of [-6.4, 6.4]) {
      const sw = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 220), swMat);
      sw.position.set(sx, 0.08, -92);
      sw.receiveShadow = true;
      this.scene.add(sw);
    }

    // Cross streets at 28 m, 76 m, 130 m
    const crossMat = new THREE.MeshStandardMaterial({ color: 0x363d49, roughness: 0.9 });
    for (const cz of [-28, -76, -130]) {
      const cr = new THREE.Mesh(new THREE.PlaneGeometry(90, 10), crossMat);
      cr.rotation.x = -Math.PI / 2;
      cr.position.set(0, 0.01, cz);
      cr.receiveShadow = true;
      this.scene.add(cr);
      const cw1 = makeCrosswalkMesh(); cw1.position.set(0, 0, cz + 6.4); this.scene.add(cw1);
      const cw2 = makeCrosswalkMesh(); cw2.position.set(0, 0, cz - 6.4); this.scene.add(cw2);
    }

    // Painted asphalt distance markers (10m..150m)
    for (const dm of [10, 20, 30, 50, 75, 100, 125, 150]) {
      const tex = makeDistMarkerTexture(`${dm} m`, dm <= 30 ? '#34d399' : dm <= 75 ? '#22d3ee' : '#f59e0b');
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 1.05),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(-2.5, 0.03, -dm);
      this.scene.add(m);
    }

    // Stylized Looty Bay coastal storefronts & buildings on both sides
    const palette = [
      ['#e8dfd1', '#c2410c', 'MINIMARKET'],
      ['#dbeafe', '#0284c7', 'PHARMACY'],
      ['#f3e8d2', '#b45309', 'BANK'],
      ['#e2e8f0', '#0f766e', 'GEAR SHOP'],
      ['#fce7f3', '#be185d', 'HOTEL'],
      ['#fef3c7', '#d97706', 'CAFE']
    ];
    let idx = 0;
    for (let z = 6; z >= -168; z -= 17) {
      if (Math.abs(z + 28) < 9 || Math.abs(z + 76) < 9 || Math.abs(z + 130) < 9) continue;
      for (const side of [-1, 1]) {
        const [wHex, tHex, sign] = palette[idx % palette.length];
        idx++;
        const bh = 8.5 + ((idx * 3.1) % 9.5);
        const bw = 11.5;
        const bd = 13.5;
        const tex = makeBuildingTexture(wHex, tHex, sign);
        const bldg = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
        );
        bldg.position.set(side * (8.2 + bw / 2), bh / 2, z);
        bldg.castShadow = true;
        bldg.receiveShadow = true;
        this.scene.add(bldg);
      }
    }

    // Streetlamps & palms every 24m
    for (let z = -6; z >= -156; z -= 24) {
      const lampL = makeStreetLamp(); lampL.position.set(-5.4, 0, z); this.scene.add(lampL);
      const lampR = makeStreetLamp(); lampR.position.set(5.4, 0, z); lampR.rotation.y = Math.PI; this.scene.add(lampR);
      const palmL = makePalmTree(); palmL.position.set(-6.9, 0, z - 8); this.scene.add(palmL);
      const palmR = makePalmTree(); palmR.position.set(6.9, 0, z - 12); this.scene.add(palmR);
    }

    // Parked curb reference cars at 12m and 44m for scale
    const dummySedan = { id: 'royal_e_1', wheelbase_m: 3.02, track_width_m: 1.6, wheel_radius_m: 0.365, susp_rest_m: 0.38, drive_bias: 0.37 };
    const parked1 = build3DCar(dummySedan, 0x64748b);
    parked1.root.position.set(-3.6, 0, -14);
    this.scene.add(parked1.root);

    const parked2 = build3DCar(dummySedan, 0x475569);
    parked2.root.position.set(3.6, 0, -48);
    parked2.root.rotation.y = Math.PI;
    this.scene.add(parked2.root);
  }

  _buildTargetsAndOverlays() {
    // Shooter figure at z = 0 (hidden in 1P ADS mode)
    this.shooter = build3DCharacter(0x0ea5e9);
    this.shooter.group.position.set(0, 0, 0);
    this.scene.add(this.shooter.group);

    // Target group positioned dynamically at z = -dist
    this.targetGroup = new THREE.Group();
    this.enemy = build3DCharacter(0x334155);
    this.targetGroup.add(this.enemy.group);

    // Parked Longhorn Titan SUV right next to target for unmistakable 1.8m vs SUV scale!
    const titanRef = { id: 'longhorn_titan_1', wheelbase_m: 3.8, track_width_m: 1.5, wheel_radius_m: 0.43, susp_rest_m: 0.65, drive_bias: 0.44 };
    this.scaleSuv = build3DCar(titanRef, 0x3b82f6);
    this.scaleSuv.root.position.set(2.85, 0, 0.2);
    this.targetGroup.add(this.scaleSuv.root);

    // Spread rings group (at chest/head height, slightly in front of target so never z-fights)
    this.ringsGroup = new THREE.Group();
    this.ringsGroup.position.set(0, 1.24, 0.25);
    this.targetGroup.add(this.ringsGroup);

    const makeRing = (hex, opacity) => {
      const geo = new THREE.RingGeometry(0.94, 1.0, 48);
      const mat = new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity, depthTest: false });
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 10;
      return m;
    };
    this.ringAMin = makeRing(COLOR_A, 0.95);
    this.ringAMax = makeRing(COLOR_A, 0.38);
    this.ringBMin = makeRing(COLOR_B, 0.95);
    this.ringBMax = makeRing(COLOR_B, 0.38);
    this.ringsGroup.add(this.ringAMin, this.ringAMax, this.ringBMin, this.ringBMax);

    // Impact dots container (in targetGroup local space)
    this.impactsGroup = new THREE.Group();
    this.targetGroup.add(this.impactsGroup);

    this.scene.add(this.targetGroup);

    // Laser sight line on ground from shooter to target
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(0, 0.05, -25)]);
    this.laserLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: COLOR_A, transparent: true, opacity: 0.75 }));
    this.scene.add(this.laserLine);
  }

  update(wepA, wepB, dist, armorTier, zone, shotgunRings) {
    this.wepA = wepA;
    this.wepB = wepB;
    this.dist = Math.max(2, dist);
    this.zone = zone;
    if (shotgunRings) this.shotgunRings = shotgunRings;

    // Move target + update laser line
    this.targetGroup.position.z = -this.dist;
    const posAttr = this.laserLine.geometry.attributes.position;
    posAttr.setXYZ(1, 0, 0.05, -this.dist);
    posAttr.needsUpdate = true;

    // Color enemy armor vest based on Armor tier
    const armorColors = { none: 0x334155, armor_1: 0x94a3b8, armor_2: 0x3b82f6, armor_3: 0x16a34a, armor_4: 0x1e1b4b, armor_5: 0xeab308 };
    this.enemy.vestMat.color.setHex(armorColors[armorTier?.id] ?? 0x475569);

    // Position spread rings on Head or Chest & scale to exact physical radius (meters)
    const aimY = zone === 'head' ? 1.675 : 1.24;
    this.ringsGroup.position.y = aimY;

    const getRadii = (w) => {
      if (!w) return [0.05, 0.1];
      if (w.pellets > 1) {
        return [
          Math.max(0.03, Math.tan((this.shotgunRings.ads * Math.PI) / 180) * this.dist),
          Math.max(0.05, Math.tan((this.shotgunRings.hip * Math.PI) / 180) * this.dist)
        ];
      }
      return [
        Math.max(0.025, w.ads_spread_min * this.dist),
        Math.max(0.035, w.ads_spread_max * this.dist)
      ];
    };
    const [aMin, aMax] = getRadii(wepA);
    const [bMin, bMax] = getRadii(wepB);
    this.ringAMin.scale.set(aMin, aMin, 1);
    this.ringAMax.scale.set(aMax, aMax, 1);
    this.ringBMin.scale.set(bMin, bMin, 1);
    this.ringBMax.scale.set(bMax, bMax, 1);

    this.clearImpacts();
    this._updateCamera();
  }

  setCameraMode(mode) {
    this.cameraMode = mode;
    if (mode === 'orbit') {
      this.radius = Math.max(12, Math.min(48, this.dist * 0.72 + 7));
      this.yaw = 0.14;
      this.pitch = 0.44;
    }
    this._updateCamera();
  }

  clearImpacts() {
    while (this.impactsGroup.children.length) {
      const m = this.impactsGroup.children.pop();
      m.geometry.dispose();
    }
    this.burstQueue = [];
  }

  // Fires an animated 10-shot burst (or 8-pellet shotgun blast) of Weapon A using real 20Hz spread!
  fireTestBurst() {
    if (!this.wepA) return;
    this.clearImpacts();
    const w = this.wepA;
    const isSg = w.pellets > 1;
    const nShots = isSg ? 1 : 10;
    const cdSec = w.shot_cd_ms / 1000;
    const aimY = this.zone === 'head' ? 1.675 : 1.24;

    let spread = w.ads_spread_min;
    let timeSinceTick = 0;
    let hits = 0;
    const totalProjectiles = isSg ? w.pellets : nShots;

    for (let i = 0; i < nShots; i++) {
      const fireDelay = i * cdSec;
      const pellets = isSg ? w.pellets : 1;
      for (let p = 0; p < pellets; p++) {
        let offX = 0, offY = 0;
        if (isSg) {
          const rDeg = p === 0 ? 0 : this.shotgunRings.ads * (0.72 + Math.random() * 0.28);
          const ang = (p / Math.max(1, pellets - 1)) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
          const rM = Math.tan((rDeg * Math.PI) / 180) * this.dist;
          offX = Math.cos(ang) * rM;
          offY = Math.sin(ang) * rM;
        } else {
          // Uniform disk inside exact current ADS spread radius
          const rM = Math.sqrt(Math.random()) * spread * this.dist;
          const ang = Math.random() * Math.PI * 2;
          offX = Math.cos(ang) * rM;
          offY = Math.sin(ang) * rM;
        }
        const tx = offX;
        const ty = aimY + offY;
        // Exact 1.80m target hitbox check (head box or torso/leg box)
        const hitHead = Math.abs(tx) <= 0.13 && ty >= 1.54 && ty <= 1.81;
        const hitTorso = Math.abs(tx) <= 0.25 && ty >= 0.90 && ty <= 1.54;
        const hitLegs = Math.abs(tx) <= 0.20 && ty >= 0.05 && ty < 0.90;
        const isHit = hitHead || hitTorso || hitLegs;
        if (isHit) hits++;
        this.burstQueue.push({ delay: fireDelay, tx, ty, isHit, hitHead });
      }
      // Step 20 Hz spread simulation between shots
      spread = Math.min(w.ads_spread_max, spread + w.shot_inc);
      timeSinceTick += cdSec;
      while (timeSinceTick >= 0.05) {
        spread = Math.max(w.ads_spread_min, spread - w.tick_dec);
        timeSinceTick -= 0.05;
      }
    }

    this.burstClock = 0;
    if (this.onBurstStats) {
      this.onBurstStats({ weapon: w.name, hits, total: totalProjectiles, dist: this.dist });
    }
  }

  _spawnTracer(tx, ty, isHit, hitHead) {
    const start = new THREE.Vector3(0.18, 1.42, -0.4);
    const end = new THREE.Vector3(tx, ty, -this.dist + 0.18);
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = dir.length();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, Math.min(5.5, len * 0.45), 6),
      new THREE.MeshBasicMaterial({ color: isHit ? 0x34d399 : 0xfbbf24 })
    );
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    beam.position.copy(start);
    this.scene.add(beam);
    this.tracers.push({ mesh: beam, start, end, progress: 0, tx, ty, isHit, hitHead });
  }

  _updateCamera() {
    const aimY = this.zone === 'head' ? 1.675 : 1.24;
    if (this.cameraMode === 'ads') {
      this.shooter.group.visible = false;
      const fov = this.wepA?.can_fp_ads ? (this.wepA.fp_fov || 48) : (this.wepA?.tp_fov || 55);
      this.camera.fov = fov;
      this.camera.position.set(0, 1.56, 0.05);
      this.camera.lookAt(0, aimY, -this.dist);
    } else if (this.cameraMode === '3p') {
      this.shooter.group.visible = true;
      this.camera.fov = 58;
      this.camera.position.set(0.72, 1.88, 2.85);
      this.camera.lookAt(0, aimY, -this.dist);
    } else {
      this.shooter.group.visible = true;
      this.camera.fov = 55;
      const midZ = -this.dist * 0.55;
      const cx = Math.sin(this.yaw) * Math.cos(this.pitch) * this.radius;
      const cy = Math.max(0.8, Math.sin(this.pitch) * this.radius + 1.2);
      const cz = midZ + Math.cos(this.yaw) * Math.cos(this.pitch) * this.radius;
      this.camera.position.set(cx, cy, cz);
      this.camera.lookAt(0, 1.3, midZ);
    }
    this.camera.updateProjectionMatrix();
  }

  resize() {
    const w = Math.max(320, this.container.clientWidth || 800);
    const h = 360;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setActive(flag) {
    if (this.active === flag) return;
    this.active = flag;
    if (flag) {
      this.resize();
      this.lastTime = performance.now();
      this._loop();
    }
  }

  _loop() {
    if (!this.active) return;
    requestAnimationFrame(() => this._loop());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // Drain burst queue
    if (this.burstQueue.length) {
      this.burstClock += dt;
      while (this.burstQueue.length && this.burstQueue[0].delay <= this.burstClock) {
        const b = this.burstQueue.shift();
        this._spawnTracer(b.tx, b.ty, b.isHit, b.hitHead);
      }
    }

    // Advance tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.progress += dt * 7.5;
      if (tr.progress >= 1) {
        this.scene.remove(tr.mesh);
        tr.mesh.geometry.dispose();
        tr.mesh.material.dispose();
        // Place persistent impact dot at target plane
        const dotR = Math.max(0.032, this.dist * 0.0018);
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(dotR, 8, 8),
          new THREE.MeshBasicMaterial({ color: tr.hitHead ? 0xf43f5e : tr.isHit ? 0x34d399 : 0xfbbf24 })
        );
        dot.position.set(tr.tx, tr.ty, 0.22);
        this.impactsGroup.add(dot);
        this.tracers.splice(i, 1);
      } else {
        tr.mesh.position.lerpVectors(tr.start, tr.end, tr.progress);
      }
    }

    if (this.cameraMode === 'orbit') this._updateCamera();
    this.renderer.render(this.scene, this.camera);
  }
}

// ==================== VIEWPORT 2: 3D LOOTY BAY DRIVING & SPIN-OUT ARENA ====================
export class CarArena3DView {
  constructor(container) {
    this.container = container;
    this.active = false;
    this.playing = true;
    this.mode = 'uturn'; // 'uturn' | 'highspeed'
    this.speedKmh = 85;
    this.throttle = true;
    this.simTime = 0;
    this.lastTime = 0;

    this.buildA = null;
    this.buildB = null;
    this.carObjA = null;
    this.carObjB = null;

    // Orbit camera
    this.yaw = 0.62;
    this.pitch = 0.68;
    this.radius = 29;
    this.focus = new THREE.Vector3(0, 0.5, 0);

    // Dynamic ribbons, skid marks & tire smoke
    this.pathGroup = new THREE.Group();
    this.skidGroup = new THREE.Group();
    this.smokeParticles = [];
    this.lastSkidT = -1;

    this._initScene();
  }

  _initScene() {
    const w = Math.max(320, this.container.clientWidth || 800);
    const h = 380;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = `${h}px`;
    this.renderer.domElement.style.borderRadius = '7px';
    this.container.insertBefore(this.renderer.domElement, this.container.firstChild);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x93c5e8);
    this.scene.fog = new THREE.Fog(0xb9d9f0, 65, 165);
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.2, 220);

    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x475569, 0.95);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.35);
    sun.position.set(24, 38, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -35; sun.shadow.camera.right = 35;
    sun.shadow.camera.top = 35; sun.shadow.camera.bottom = -35;
    this.scene.add(sun);

    this._buildIntersectionWorld();
    this.scene.add(this.pathGroup);
    this.scene.add(this.skidGroup);

    attachOrbitControls(this.renderer.domElement, {
      isEnabled: () => true,
      onDrag: (dx, dy) => {
        this.yaw -= dx * 0.007;
        this.pitch = Math.max(0.18, Math.min(1.45, this.pitch + dy * 0.006));
      },
      onZoom: (dy) => {
        this.radius = Math.max(12, Math.min(62, this.radius * (dy > 0 ? 1.08 : 0.92)));
      }
    });
  }

  _buildIntersectionWorld() {
    // Base plaza / terrain
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: 0x6b8f6b, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 10 m wide East-West main street (z = -5..+5)
    const roadTex = makeRoadTexture();
    roadTex.repeat.set(1, 14);
    const roadEW = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 140),
      new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.88 })
    );
    roadEW.rotation.x = -Math.PI / 2;
    roadEW.rotation.z = Math.PI / 2;
    roadEW.receiveShadow = true;
    this.scene.add(roadEW);

    // 10 m wide North-South cross street (x = +12..+22) for the high-speed 90° corner!
    const roadNS = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 120),
      new THREE.MeshStandardMaterial({ map: roadTex.clone(), roughness: 0.88 })
    );
    roadNS.rotation.x = -Math.PI / 2;
    roadNS.position.set(17, 0.008, 0);
    roadNS.receiveShadow = true;
    this.scene.add(roadNS);

    // Concrete sidewalks framing the 10 m street curbs (critical visual reference for curb-jumps!)
    const swMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.9 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
    const addSidewalk = (x, z, w, d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, d), swMat);
      m.position.set(x, 0.08, z);
      m.receiveShadow = true;
      this.scene.add(m);
    };
    // North & South curbs along the U-turn zone (x = -40..+12)
    addSidewalk(-14, -14, 52, 18); // North sidewalk (curb right at z = -5!)
    addSidewalk(-14, 14, 52, 18);  // South sidewalk (curb right at z = +5!)
    // East quadrants beyond cross street (x = +22..+60)
    addSidewalk(41, -14, 38, 18);
    addSidewalk(41, 14, 38, 18);

    // Painted curb edge highlights at z = -5 and z = +5
    for (const cz of [-5.06, 5.06]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(52, 0.18, 0.14), curbMat);
      edge.position.set(-14, 0.09, cz);
      this.scene.add(edge);
    }

    // Crosswalks at intersection
    const cw1 = makeCrosswalkMesh(9.4, 2.8); cw1.rotation.y = Math.PI / 2; cw1.position.set(10.5, 0, 0); this.scene.add(cw1);
    const cw2 = makeCrosswalkMesh(9.4, 2.8); cw2.position.set(17, 0, -6.5); this.scene.add(cw2);
    const cw3 = makeCrosswalkMesh(9.4, 2.8); cw3.position.set(17, 0, 6.5); this.scene.add(cw3);

    // Corner buildings (positioned cleanly out of the driving / U-turn paths!)
    const bSpecs = [
      [-18, -22, 14, 11, 10, '#f3e8d2', '#b45309', 'BANK'],
      [3, -22, 12, 9.5, 10, '#dbeafe', '#0284c7', 'GEAR SHOP'],
      [30, -18, 12, 12, 12, '#e8dfd1', '#c2410c', 'MINIMARKET'],
      [30, 18, 12, 10, 12, '#fce7f3', '#be185d', 'HOTEL'],
      [-16, 18, 16, 9, 10, '#fef3c7', '#d97706', 'CAFE']
    ];
    for (const [bx, bz, bw, bh, bd, wHex, tHex, sign] of bSpecs) {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        new THREE.MeshStandardMaterial({ map: makeBuildingTexture(wHex, tHex, sign), roughness: 0.85 })
      );
      b.position.set(bx, bh / 2 + 0.15, bz);
      b.castShadow = true; b.receiveShadow = true;
      this.scene.add(b);
    }

    // Palms & lamps on outer corners
    for (const [px, pz] of [[10, -12], [24, -10], [24, 10], [-25, -9], [-25, 9]]) {
      const p = makePalmTree(); p.position.set(px, 0.15, pz); this.scene.add(p);
    }
    const l1 = makeStreetLamp(); l1.position.set(11.4, 0.15, 6); l1.rotation.y = Math.PI / 2; this.scene.add(l1);
    const l2 = makeStreetLamp(); l2.position.set(22.6, 0.15, -6); l2.rotation.y = -Math.PI / 2; this.scene.add(l2);
  }

  _clearGroup(grp) {
    while (grp.children.length) {
      const ch = grp.children.pop();
      ch.geometry?.dispose();
      if (Array.isArray(ch.material)) ch.material.forEach(m => m.dispose());
      else ch.material?.dispose();
    }
  }

  _clearSmoke() {
    for (const s of this.smokeParticles) {
      this.scene.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mesh.material.dispose();
    }
    this.smokeParticles = [];
  }

  setBuilds(buildA, buildB) {
    const idChanged = !this.buildA || this.buildA.car.id !== buildA.car.id || !this.buildB || this.buildB.car.id !== buildB.car.id;
    this.buildA = buildA;
    this.buildB = buildB;

    if (idChanged) {
      if (this.carObjA) this.scene.remove(this.carObjA.root);
      if (this.carObjB) this.scene.remove(this.carObjB.root);
      this.carObjA = build3DCar(buildA.car, COLOR_A);
      this.carObjB = build3DCar(buildB.car, COLOR_B);
      this.scene.add(this.carObjA.root);
      this.scene.add(this.carObjB.root);
    }
    this._rebuildPathGuides();
    this.resetAnim();
  }

  setMode(mode, speedKmh, throttle) {
    this.mode = mode;
    this.speedKmh = speedKmh;
    this.throttle = throttle;
    if (mode === 'uturn') {
      this.focus.set(-4, 0.4, -3);
      this.yaw = 0.22;
      this.pitch = 0.85;
      this.radius = 27;
    } else {
      this.focus.set(12, 0.5, 4);
      this.yaw = -0.55;
      this.pitch = 0.52;
      this.radius = 28;
    }
    this._rebuildPathGuides();
    this.resetAnim();
  }

  resetAnim() {
    this.simTime = 0;
    this.lastSkidT = -1;
    this._clearGroup(this.skidGroup);
    this._clearSmoke();
    this._stepCars(0);
  }

  setPlaying(p) {
    this.playing = p;
  }

  // Computes live cornering grip & stability margin (exact friction-circle + rear-vs-front peak model)
  static evalCornerPhysics(build, speedKmh, onGas) {
    const speedFrac = Math.min(1, speedKmh / Math.max(build.maxSpeedKmh, 1));
    const gasDrain = onGas ? 0.24 * Math.max(0.45, 1 - speedFrac * 0.35) : 0;
    const frontDrain = gasDrain * build.car.drive_bias;
    const rearDrain = gasDrain * (1 - build.car.drive_bias);
    const frontEff = build.fwPeakGrip * Math.sqrt(Math.max(0.25, 1 - frontDrain * frontDrain * 4.5));
    const rearEff = build.bwPeakGrip * Math.sqrt(Math.max(0.25, 1 - rearDrain * rearDrain * 4.5));
    const margin = rearEff - frontEff;
    const cornerDemand = 1.05 + (speedKmh / 100) * (speedKmh / 100) * 1.45;
    const rearOverloaded = cornerDemand > rearEff;

    let status = 'PLANTED & STABLE';
    let level = 'good';
    let spinSeverity = 0;
    if (margin < -0.05 || (margin < 0 && rearOverloaded && speedKmh >= 75)) {
      status = 'HIGH-SPEED SPIN-OUT!';
      level = 'bad';
      spinSeverity = Math.min(1, 0.38 + (-margin / 0.14) * (0.45 + speedFrac * 0.65));
    } else if (margin < 0) {
      status = 'MILD OVERSTEER (TAIL LOOSE)';
      level = 'warn';
      spinSeverity = Math.min(0.45, 0.20 + (-margin / 0.12) * 0.4);
    }
    return { frontEff, rearEff, margin, frontDrain, rearDrain, status, level, spinSeverity };
  }

  _rebuildPathGuides() {
    this._clearGroup(this.pathGroup);
    if (!this.buildA || !this.buildB) return;

    if (this.mode === 'uturn') {
      // Draw true-scale glowing U-turn arcs on the street for Car A (x=-11) and Car B (x=+2)
      const drawArc = (build, cx, col) => {
        const r = build.car.turn_radius0_m;
        const startZ = 3.2; // Right lane
        const cz = startZ - r;
        const pts = [];
        for (let i = 0; i <= 40; i++) {
          const ang = Math.PI / 2 - (i / 40) * Math.PI;
          pts.push(new THREE.Vector3(cx + Math.cos(ang) * r, 0.19, cz + Math.sin(ang) * r));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 40, 0.13, 6, false),
          new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85 })
        );
        this.pathGroup.add(tube);

        // Red curb-breach marker if arc goes past z = -5 (North curb)
        if (cz - r < -5.0) {
          const warnRing = new THREE.Mesh(
            new THREE.RingGeometry(0.45, 0.8, 20),
            new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide })
          );
          warnRing.rotation.x = -Math.PI / 2;
          warnRing.position.set(cx, 0.21, cz - r);
          this.pathGroup.add(warnRing);
        }
      };
      drawArc(this.buildA, -11, COLOR_A);
      drawArc(this.buildB, 2, COLOR_B);
    } else {
      // High-speed sweeping corner guide line (approach along Eastbound z=2, turn South into x=17)
      const pts = [];
      for (let i = 0; i <= 10; i++) pts.push(new THREE.Vector3(-12 + i * 1.9, 0.05, 1.5));
      for (let i = 1; i <= 20; i++) {
        const ang = -Math.PI / 2 + (i / 20) * (Math.PI / 2);
        pts.push(new THREE.Vector3(7 + Math.cos(ang) * 10, 0.05, 11.5 + Math.sin(ang) * 10));
      }
      for (let i = 1; i <= 8; i++) pts.push(new THREE.Vector3(17, 0.05, 11.5 + i * 2.2));
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 44, 0.11, 6, false),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.45 })
      );
      this.pathGroup.add(tube);
    }
  }

  _spawnSkidAndSmoke(x, z, yaw, colHex, carObj) {
    const wb = carObj.wb;
    const hw = 0.72;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    // Rear left & rear right wheel world positions (rear is +Z in car local space)
    for (const sx of [-hw, hw]) {
      const wx = x + sx * cosY + (wb * 0.5) * sinY;
      const wz = z - sx * sinY + (wb * 0.5) * cosY;
      const mark = new THREE.Mesh(
        new THREE.PlaneGeometry(0.28, 0.65),
        new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: 0.55, depthWrite: false })
      );
      mark.rotation.x = -Math.PI / 2;
      mark.rotation.z = -yaw;
      mark.position.set(wx, 0.04, wz);
      this.skidGroup.add(mark);
      if (this.skidGroup.children.length > 180) {
        const old = this.skidGroup.children.shift();
        old.geometry.dispose(); old.material.dispose();
      }
      // Rising smoke puff
      if (Math.random() < 0.65) {
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 7, 7),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55 })
        );
        puff.position.set(wx, 0.25, wz);
        this.scene.add(puff);
        this.smokeParticles.push({ mesh: puff, life: 0 });
      }
    }
  }

  _stepCars(dt) {
    if (!this.carObjA || !this.carObjB) return;

    if (this.mode === 'uturn') {
      const cycle = 5.4;
      const u = (this.simTime % cycle) / cycle; // 0..1 continuous U-turn loop
      const placeUTurn = (carObj, build, cx) => {
        const r = build.car.turn_radius0_m;
        const startZ = 3.2;
        const cz = startZ - r;
        const ang = Math.PI / 2 - u * Math.PI; // sweeps 180° around arc
        const px = cx + Math.cos(ang) * r;
        const pz = cz + Math.sin(ang) * r;
        // Tangent heading (-Z is forward in car local space)
        const tx = Math.sin(ang);
        const tz = -Math.cos(ang);
        const heading = Math.atan2(-tx, -tz);
        const onCurb = pz < -4.8 ? 0.16 : 0;
        carObj.root.position.set(px, onCurb, pz);
        carObj.root.rotation.y = heading;
        carObj.bodyGroup.rotation.z = -0.05;
        const steerRad = (build.car.steer_ang0_deg * Math.PI) / 180;
        carObj.steerPivots.forEach(p => { p.rotation.y = steerRad; });
        carObj.spinMeshes.forEach(s => { s.rotation.x -= dt * 7; });
      };
      placeUTurn(this.carObjA, this.buildA, -11);
      placeUTurn(this.carObjB, this.buildB, 2);
    } else {
      // High-speed approach -> 90° corner -> either clean exit OR fishtail spin-out!
      const cycle = 4.6;
      const tNorm = (this.simTime % cycle) / cycle;
      if (tNorm < 0.04 && this.lastSkidT > 0.5) {
        this._clearGroup(this.skidGroup);
        this.lastSkidT = 0;
      }

      const placeCorner = (carObj, build, laneOffset, colHex) => {
        const phys = CarArena3DView.evalCornerPhysics(build, this.speedKmh, this.throttle);
        const R = 10 + laneOffset; // Car A inside lane (8.3m), Car B outside lane (11.7m)
        const cornerCX = 7, cornerCZ = 11.5;

        let px, pz, heading, yawSlip = 0, steerAng = 0, roll = 0, sliding = false;
        if (tNorm < 0.28) {
          // Straight approach heading East (+X)
          const f = tNorm / 0.28;
          px = -14 + f * 21;
          pz = cornerCZ - R;
          heading = -Math.PI / 2; // car forward (-Z) rotated -90° points +X
        } else if (tNorm < 0.78) {
          // Inside 90° right-hand corner
          const f = (tNorm - 0.28) / 0.50;
          const arcAng = -Math.PI / 2 + f * (Math.PI / 2);
          const driftPush = phys.spinSeverity > 0.25 ? Math.sin(f * Math.PI) * phys.spinSeverity * 3.4 : 0;
          const curR = R + driftPush;
          px = cornerCX + Math.cos(arcAng) * curR;
          pz = cornerCZ + Math.sin(arcAng) * curR;
          heading = -Math.PI / 2 - f * (Math.PI / 2);
          steerAng = -0.26;
          // Body roll inversely proportional to suspension stiffness
          roll = 0.085 / Math.max(0.55, build.car.susp_stiff || 0.8);

          if (phys.spinSeverity > 0.15 && f > 0.18) {
            const sf = (f - 0.18) / 0.82;
            // Severe spin-out rotates 160-210 deg; mild oversteer kicks tail 35-55 deg!
            const maxSpin = phys.level === 'bad' ? (1.8 + phys.spinSeverity * 1.9) : (0.55 + phys.spinSeverity * 0.65);
            yawSlip = -Math.pow(sf, 1.35) * maxSpin;
            steerAng = 0.34; // Counter-steering!
            sliding = true;
          }
        } else {
          // Exit stretch heading South (+Z)
          const f = (tNorm - 0.78) / 0.22;
          if (phys.level === 'bad') {
            // Spun-out car slides sideways to a halt past apex
            px = cornerCX + R + phys.spinSeverity * 2.2 * (1 - f * 0.3);
            pz = cornerCZ + f * 6.5;
            heading = -Math.PI - (1.8 + phys.spinSeverity * 1.9) - f * 0.55;
            sliding = f < 0.7;
          } else {
            px = cornerCX + R;
            pz = cornerCZ + f * 15;
            heading = -Math.PI;
            yawSlip = phys.level === 'warn' ? -(1 - f) * 0.45 : 0;
          }
        }

        const finalYaw = heading + yawSlip;
        carObj.root.position.set(px, 0, pz);
        carObj.root.rotation.y = finalYaw;
        carObj.bodyGroup.rotation.z = roll;
        carObj.steerPivots.forEach(p => { p.rotation.y = steerAng; });
        carObj.spinMeshes.forEach(s => { s.rotation.x -= dt * (this.speedKmh / 6.5); });

        if (sliding && this.playing && Math.abs(tNorm - this.lastSkidT) > 0.014) {
          this._spawnSkidAndSmoke(px, pz, finalYaw, phys.level === 'bad' ? 0xf43f5e : 0x334155, carObj);
        }
      };

      placeCorner(this.carObjA, this.buildA, -1.7, COLOR_A);
      placeCorner(this.carObjB, this.buildB, 1.7, COLOR_B);
      if (Math.abs(tNorm - this.lastSkidT) > 0.014) this.lastSkidT = tNorm;
    }
  }

  _updateCamera() {
    const cx = this.focus.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.radius;
    const cy = Math.max(2.0, this.focus.y + Math.sin(this.pitch) * this.radius);
    const cz = this.focus.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.radius;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(this.focus);
  }

  resize() {
    const w = Math.max(320, this.container.clientWidth || 800);
    const h = 380;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setActive(flag) {
    if (this.active === flag) return;
    this.active = flag;
    if (flag) {
      this.resize();
      this.lastTime = performance.now();
      this._loop();
    }
  }

  _loop() {
    if (!this.active) return;
    requestAnimationFrame(() => this._loop());
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (this.playing) {
      this.simTime += dt;
      this._stepCars(dt);
    }

    // Animate rising smoke puffs
    for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
      const s = this.smokeParticles[i];
      s.life += dt;
      s.mesh.position.y += dt * 1.4;
      const sc = 1 + s.life * 2.6;
      s.mesh.scale.set(sc, sc, sc);
      s.mesh.material.opacity = Math.max(0, 0.55 * (1 - s.life / 0.9));
      if (s.life >= 0.9) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.smokeParticles.splice(i, 1);
      }
    }

    this._updateCamera();
    this.renderer.render(this.scene, this.camera);
  }
}
