'use strict';
if (THREE.ColorManagement) THREE.ColorManagement.legacyMode = false;
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; return d; };
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
const DIFFS = [
  { n: 'Fácil', skill: [0.78, 0.88], lat: 20, brk: 20, wob: 1.4 },
  { n: 'Médio', skill: [0.88, 0.95], lat: 26, brk: 23, wob: 0.8 },
  { n: 'Difícil', skill: [0.95, 1.0], lat: 31, brk: 26, wob: 0.4 },
  { n: 'Insano', skill: [1.0, 1.06], lat: 34, brk: 28, wob: 0.2 }
];
const NAMES = ['Zeca', 'Bia', 'Tonho', 'Lúcia', 'Ciro', 'Nando', 'Dani', 'Marcão', 'Rita', 'Beto'];
const sel = { car: 0, track: 0, diff: 1, laps: 3, color: CARS[0].color };
const keys = {};
let mode = 'menu', scene, track, cars = [], player, sunLight, sky, raceT = 0, cdT = 0, lastN = 0, camMode = 0, camH = 0, rank = 1, finCount = 0, wrongT = 0, mini, msgT;

// ---------- renderer
const renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
const camera = new THREE.PerspectiveCamera(65, 1, 0.3, 5000);
const pmrem = new THREE.PMREMGenerator(renderer);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = show.cam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix(); show.cam.updateProjectionMatrix();
}

function skyMesh(top, hor, r) {
  const g = new THREE.SphereGeometry(r, 24, 16), c1 = new THREE.Color(top), c2 = new THREE.Color(hor), cols = [], pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.pow(Math.max(0, pos.getY(i) / r), 0.5), c = c2.clone().lerp(c1, t);
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}
function envFrom(top, hor) { const s = new THREE.Scene(); s.add(skyMesh(top, hor, 50)); return pmrem.fromScene(s, 0).texture; }

// ---------- showroom (menu)
const show = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(38, 1, 0.1, 200), car: null };
function initShow() {
  const s = show.scene;
  s.background = new THREE.Color(0x0a1812);
  s.environment = envFrom('#5b8fd6', '#dfe9f5');
  const fl = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ color: 0x15231d, roughness: 0.7, metalness: 0.1 }));
  fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; s.add(fl);
  const rg = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.5, 64), new THREE.MeshBasicMaterial({ color: 0xfedd00 }));
  rg.rotation.x = -Math.PI / 2; rg.position.y = 0.01; s.add(rg);
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(5, 8, 6); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); const c = key.shadow.camera; c.left = c.bottom = -6; c.right = c.top = 6;
  const rim = new THREE.DirectionalLight(0x66aaff, 1.4); rim.position.set(-6, 3, -5);
  s.add(key, rim, new THREE.HemisphereLight(0x88aaff, 0x003311, 0.4));
  show.cam.position.set(6.5, 2.4, 7.5); show.cam.lookAt(-1.8, 0.8, 0);
}
function setShowCar() {
  if (show.car) show.scene.remove(show.car.group);
  show.car = buildCar(CARS[sel.car], sel.color); show.scene.add(show.car.group);
}

// ---------- menu
const groups = {};
function opts(id, labels, get, set, swatch) {
  const el = $(id); el.innerHTML = '';
  labels.forEach((l, i) => {
    const b = document.createElement('button');
    if (swatch) { b.className = 'sw'; b.style.background = '#' + l.toString(16).padStart(6, '0'); } else b.textContent = l;
    b.onclick = () => { set(i); refresh(); };
    el.appendChild(b);
  });
  groups[id] = { el, get };
}
function buildMenu() {
  $('menu').innerHTML = `<div class="panel"><h1>TURBO <span>BRASIL</span> 3D</h1>
  <h3>Carro</h3><div id="o-car" class="opts"></div><p id="cardesc"></p><div id="stats"></div>
  <h3>Cor</h3><div id="o-col" class="opts"></div>
  <h3>Pista</h3><div id="o-trk" class="opts"></div><p id="trkdesc"></p>
  <h3>Adversários</h3><div id="o-dif" class="opts"></div>
  <h3>Voltas</h3><div id="o-lap" class="opts"></div>
  <button id="go">CORRER</button>
  <p class="help">Setas ou WASD dirigem · C câmera · R reposiciona · Esc volta ao menu</p></div>`;
  opts('o-car', CARS.map(c => c.name), () => sel.car, i => { sel.car = i; sel.color = CARS[i].color; setShowCar(); });
  opts('o-col', PALETTE, () => PALETTE.indexOf(sel.color), i => { sel.color = PALETTE[i]; setShowCar(); }, true);
  opts('o-trk', TRACKS.map(t => t.name), () => sel.track, i => sel.track = i);
  opts('o-dif', DIFFS.map(d => d.n), () => sel.diff, i => sel.diff = i);
  opts('o-lap', ['1', '3', '5', '8'], () => [1, 3, 5, 8].indexOf(sel.laps), i => sel.laps = [1, 3, 5, 8][i]);
  $('go').onclick = startRace;
}
function bestKey() { return 'tb3d_' + TRACKS[sel.track].id; }
function getBest() { try { return parseFloat(localStorage.getItem(bestKey())) || 0; } catch (e) { return 0; } }
function refresh() {
  for (const k in groups) { const g = groups[k], n = g.get(); [...g.el.children].forEach((b, i) => b.classList.toggle('on', i === n)); }
  const c = CARS[sel.car], bar = (n, v) => `<div class="bar"><span>${n}</span><i style="width:${clamp(v, 0.08, 1) * 200}px"></i></div>`;
  $('cardesc').textContent = c.tag;
  $('stats').innerHTML = bar('Velocidade', (c.top - 38) / 26) + bar('Aceleração', (c.acc - 9) / 15) + bar('Controle', (c.grip - 0.7) / 0.5);
  const b = getBest();
  $('trkdesc').textContent = TRACKS[sel.track].desc + (b ? '  Melhor volta: ' + fmt(b) : '');
}

// ---------- mundo
function disposeScene(s) {
  if (!s) return;
  s.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
  });
}
function buildWorld() {
  const T = TRACKS[sel.track], th = T.theme;
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(th.sky[1], th.fogNear || 200, th.fogFar || 1600);
  sky = skyMesh(th.sky[0], th.sky[1], 2000); sky.renderOrder = -1; scene.add(sky);
  scene.environment = envFrom(th.sky[0], th.sky[1]);
  scene.add(new THREE.HemisphereLight(th.sky[0], th.ground, 0.45));
  sunLight = new THREE.DirectionalLight(th.sun, 2.4);
  sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
  const sc = sunLight.shadow.camera; sc.left = sc.bottom = -65; sc.right = sc.top = 65; sc.near = 1; sc.far = 320;
  sunLight.shadow.bias = -0.0005; sunLight.shadow.normalBias = 0.3;
  scene.add(sunLight, sunLight.target);
  track = makeTrack(T, scene);
  // minimapa
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (let i = 0; i < track.N; i++) { a = Math.min(a, track.px[i]); b = Math.max(b, track.px[i]); c = Math.min(c, track.pz[i]); d = Math.max(d, track.pz[i]); }
  const cv = document.createElement('canvas'); cv.width = cv.height = 170;
  const x = cv.getContext('2d'), s = 150 / Math.max(b - a, d - c);
  mini = { cv, s, a, c, ox: (170 - (b - a) * s) / 2, oz: (170 - (d - c) * s) / 2 };
  x.lineJoin = 'round';
  [['rgba(0,0,0,.65)', 8], ['#ffffff', 4]].forEach(([col, lw]) => {
    x.strokeStyle = col; x.lineWidth = lw; x.beginPath();
    for (let i = 0; i <= track.N; i += 2) { const k = i % track.N, p = mp(track.px[k], track.pz[k]); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }
    x.closePath(); x.stroke();
  });
}
const mp = (x, z) => [mini.ox + (x - mini.a) * mini.s, mini.oz + (z - mini.c) * mini.s];

function setOnTrack(c, i, off) {
  c.x = track.px[i] + track.rx[i] * off; c.z = track.pz[i] + track.rz[i] * off;
  c.h = Math.atan2(track.tx[i], track.tz[i]); c.vx = c.vz = 0; c.speed = 0; c.idx = i; c.off = off; c.steer = 0;
}
function buildGrid() {
  cars = []; finCount = 0;
  const D = DIFFS[sel.diff], names = [...NAMES].sort(() => Math.random() - 0.5);
  for (let slot = 0; slot < 8; slot++) {
    const isP = slot === 5;
    const def = isP ? CARS[sel.car] : CARS[Math.floor(Math.random() * CARS.length)];
    const col = isP ? sel.color : PALETTE[Math.floor(Math.random() * PALETTE.length)];
    const b = buildCar(def, col); scene.add(b.group);
    const c = { def, b, isP, name: isP ? 'Você' : names[slot], lap: -1, prog: 0, fin: false, time: 0, topMul: 1, lapStart: 0, best: 1e9, pitch: 0, ax: 0, stuck: 0, braking: false, finPos: 0,
      ai: { skill: rnd(D.skill[0], D.skill[1]), lat: D.lat, brk: D.brk, wob: D.wob, phase: Math.random() * 6, pref: (Math.random() < 0.5 ? -1 : 1) * track.w * 0.22 * Math.random(), lane: 0 } };
    c.ai.lane = c.ai.pref;
    if (isP) Object.assign(c.ai, { skill: 0.85, lat: 24, brk: 22, wob: 0, pref: 0, lane: 0 });
    const row = slot >> 1, i = (track.N - Math.round((9 + row * 9) / track.S) + track.N) % track.N;
    setOnTrack(c, i, (slot & 1 ? 1 : -1) * track.w * 0.2);
    c.prog = c.lap * track.N + c.idx;
    if (isP) player = c;
    cars.push(c);
  }
}

// ---------- fisica
function stepCar(c, dt, inp) {
  const d = c.def;
  let fx = Math.sin(c.h), fz = Math.cos(c.h);
  let vf = c.vx * fx + c.vz * fz;
  const onRoad = Math.abs(c.off) < track.w / 2 + 1.4, maxV = d.top * c.topMul * (onRoad ? 1 : 0.55), v0 = vf;
  if (inp.throttle > 0) {
    if (vf < -0.5) vf += 40 * dt;
    else vf += d.acc * Math.max(0, 1 - Math.max(0, vf) / (maxV * 1.03)) * inp.throttle * dt;
  }
  c.braking = inp.brake > 0 && vf > 0.8;
  if (inp.brake > 0) { if (vf > 0.8) vf -= 36 * inp.brake * dt; else vf = Math.max(-12, vf - d.acc * 0.5 * inp.brake * dt); }
  if (!inp.throttle && !inp.brake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.2 * dt);
  if (!onRoad) vf -= vf * 1.1 * dt;
  if (vf > maxV) vf -= (vf - maxV) * 3 * dt;
  c.vx += fx * (vf - v0); c.vz += fz * (vf - v0);
  // direcao
  c.steer += (inp.steer - c.steer) * Math.min(1, dt * 9);
  const sp = Math.abs(vf), gain = Math.min(1, sp / 6) / (1 + (sp / 32) * (sp / 32));
  c.h -= c.steer * 2.4 * d.grip * gain * (vf < 0 ? -1 : 1) * dt * (onRoad ? 1 : 0.8);
  fx = Math.sin(c.h); fz = Math.cos(c.h);
  const rx = -fz, rz = fx;
  let vf2 = c.vx * fx + c.vz * fz, vl = c.vx * rx + c.vz * rz;
  vl *= Math.exp(-dt * (onRoad ? 7 : 4) * (0.8 + 0.2 * d.grip));
  vf2 -= Math.abs(vl) * 0.25 * dt * Math.sign(vf2 || 1);
  c.vx = fx * vf2 + rx * vl; c.vz = fz * vf2 + rz * vl;
  c.speed = vf2; c.vl = vl; c.ax = (vf2 - v0) / dt;
  c.x += c.vx * dt; c.z += c.vz * dt;
}
function collide(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (dx * dx + dz * dz > 25) return;
  const ca = [-1.25, 1.25].map(k => [a.x + Math.sin(a.h) * k, a.z + Math.cos(a.h) * k]);
  const cb = [-1.25, 1.25].map(k => [b.x + Math.sin(b.h) * k, b.z + Math.cos(b.h) * k]);
  for (const p of ca) for (const q of cb) {
    let nx = q[0] - p[0], nz = q[1] - p[1];
    const d = Math.hypot(nx, nz), R = 1.9;
    if (d < R && d > 1e-4) {
      nx /= d; nz /= d; const pen = (R - d) * 0.5;
      a.x -= nx * pen; a.z -= nz * pen; b.x += nx * pen; b.z += nz * pen;
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
      if (rv < 0) {
        const j = -(1.25) * rv * 0.5;
        a.vx -= nx * j; a.vz -= nz * j; b.vx += nx * j; b.vz += nz * j;
        if ((a.isP || b.isP) && rv < -3) Sound.bump();
      }
    }
  }
}
function locate(c) {
  const N = track.N; let best = 1e18, bi = c.idx;
  for (let k = -12; k <= 12; k++) {
    const i = (c.idx + k + N) % N, dx = c.x - track.px[i], dz = c.z - track.pz[i], d2 = dx * dx + dz * dz;
    if (d2 < best) { best = d2; bi = i; }
  }
  const delta = bi - c.idx, prev = c.lap;
  if (delta < -N / 2) c.lap++; else if (delta > N / 2) c.lap--;
  c.idx = bi;
  c.off = (c.x - track.px[bi]) * track.rx[bi] + (c.z - track.pz[bi]) * track.rz[bi];
  const lim = track.w / 2 + 5.2;
  if (Math.abs(c.off) > lim) {
    const s = Math.sign(c.off), ex = Math.abs(c.off) - lim, nx = track.rx[bi] * s, nz = track.rz[bi] * s;
    c.x -= nx * ex; c.z -= nz * ex; c.off = s * lim;
    const vn = c.vx * nx + c.vz * nz;
    if (vn > 0) { c.vx -= nx * vn * 1.2; c.vz -= nz * vn * 1.2; c.vx *= 0.95; c.vz *= 0.95; if (c.isP && vn > 6) Sound.bump(); }
  }
  c.prog = c.lap * N + bi;
  if (c.lap > prev) {
    if (c.lap >= 1) {
      const lt = raceT - c.lapStart;
      if (lt < c.best) c.best = lt;
      if (c.isP) msg('Volta ' + c.lap + ': ' + fmt(lt), 2200);
    }
    c.lapStart = raceT;
    if (c.lap >= sel.laps && !c.fin) { c.fin = true; c.time = raceT; c.finPos = ++finCount; if (c.isP) { msg('CHEGADA!', 2500); setTimeout(showResults, 1800); } }
  }
}
function aiControl(c, dt) {
  const A = c.ai, N = track.N, S = track.S, sp = Math.max(0, c.speed), lim = track.w / 2 - 2.5;
  let laneT = A.pref, vcap = 1e9;
  for (const o of cars) {
    if (o === c) continue;
    const ds = (o.prog - c.prog) * S;
    if (ds > -5 && ds < 22 && Math.abs(o.off - c.off) < 2.7) { laneT = o.off + (o.off > 0 ? -3.4 : 3.4); if (ds > 0 && ds < 9) vcap = Math.min(vcap, o.speed - 1); }
  }
  laneT = clamp(laneT, -lim, lim);
  A.lane += clamp(laneT - A.lane, -dt * 4, dt * 4);
  const lane = A.lane + Math.sin(raceT * 0.8 + A.phase) * A.wob;
  const look = Math.max(4, Math.round((8 + sp * 0.55) / S)), ti = (c.idx + look) % N;
  const tx = track.px[ti] + track.rx[ti] * lane, tz = track.pz[ti] + track.rz[ti] * lane;
  const err = angDiff(Math.atan2(tx - c.x, tz - c.z), c.h);
  // elastico leve
  let rb = 1;
  if (!c.isP && player) { const gap = (c.prog - player.prog) * S; if (gap > 120) rb = 0.95; else if (gap < -120) rb = 1.04; }
  c.topMul = A.skill * rb;
  const lat = A.lat * c.def.grip, ahead = Math.min(70, Math.round((sp * sp / 40 + 45) / S));
  let vt = c.def.top * c.topMul * 0.99;
  for (let j = 0; j <= ahead; j++) {
    const i = (c.idx + j) % N, vc = Math.sqrt(lat / Math.max(track.kappa[i], 0.002));
    const v = Math.sqrt(vc * vc + 2 * A.brk * j * S);
    if (v < vt) vt = v;
  }
  vt = Math.min(vt, vcap);
  const dv = vt - c.speed;
  if (raceT > 3 && sp < 1.5) c.stuck += dt; else c.stuck = 0;
  if (c.stuck > 2.5) { setOnTrack(c, c.idx, 0); c.stuck = 0; }
  return { steer: clamp(-err * 2.6, -1, 1), throttle: dv > 0 ? clamp(dv * 0.5 + 0.2, 0, 1) : 0, brake: dv < -3 ? clamp(-dv * 0.15, 0, 1) : 0 };
}
function simulate(dt) {
  raceT += dt;
  for (const c of cars) {
    const inp = c.isP && !c.fin ? { throttle: keys.up ? 1 : 0, brake: keys.down ? 1 : 0, steer: (keys.right ? 1 : 0) - (keys.left ? 1 : 0) } : aiControl(c, dt);
    if (c.isP && !c.fin) c.topMul = 1;
    stepCar(c, dt, inp);
  }
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) collide(cars[i], cars[j]);
  for (const c of cars) locate(c);
}

// ---------- visual
function sync(c, dt) {
  const b = c.b;
  b.group.position.set(c.x, 0, c.z); b.group.rotation.y = c.h;
  c.pitch += (clamp(-c.ax * 0.0025, -0.04, 0.06) - c.pitch) * Math.min(1, dt * 6);
  b.tilt.rotation.set(c.pitch, 0, clamp(c.steer * c.speed * 0.0016, -0.07, 0.07));
  b.wheels.forEach(w => w.rotation.x += c.speed * dt / 0.34);
  b.pivots.forEach(p => p.rotation.y = -c.steer * 0.4);
  b.tail.emissiveIntensity = c.braking ? 3.2 : 0.6;
}
function updateCamera(dt) {
  const c = player;
  camH += angDiff(c.h, camH) * clamp(dt * 6, 0, 1);
  const fx = Math.sin(camH), fz = Math.cos(camH), v = clamp(c.speed, 0, 70);
  if (camMode === 2) {
    camera.position.set(c.x + Math.sin(c.h) * 2.4, 0.8, c.z + Math.cos(c.h) * 2.4);
    camera.lookAt(c.x + fx * 30, 0.6, c.z + fz * 30);
  } else {
    const dist = camMode === 0 ? 7.4 : 11.5, hgt = camMode === 0 ? 2.9 : 4.8;
    camera.position.lerp(new THREE.Vector3(c.x - fx * dist, hgt, c.z - fz * dist), 1 - Math.exp(-dt * 10));
    camera.lookAt(c.x + fx * 5, 1.3, c.z + fz * 5);
  }
  camera.fov = 62 + v * 0.28; camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  sunLight.position.set(c.x + 55, 95, c.z + 35); sunLight.target.position.set(c.x, 0, c.z); sunLight.target.updateMatrixWorld();
}
const cache = {};
function setT(id, t) { if (cache[id] !== t) { cache[id] = t; $(id).textContent = t; } }
function msg(t, ms) { const e = $('msg'); e.textContent = t; e.classList.add('show'); clearTimeout(msgT); msgT = setTimeout(() => e.classList.remove('show'), ms || 1500); }
function showCount(t) { const e = $('count'); e.textContent = t; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); if (t === '') return; }
function ranking() { return [...cars].sort((a, b) => a.fin && b.fin ? a.finPos - b.finPos : a.fin ? -1 : b.fin ? 1 : b.prog - a.prog); }
function drawHud() {
  rank = ranking().indexOf(player) + 1;
  setT('pos', rank + 'º/' + cars.length);
  setT('lap', 'VOLTA ' + clamp(player.lap + 1, 1, sel.laps) + '/' + sel.laps);
  setT('time', fmt(Math.max(0, raceT)));
  setT('kmh', String(Math.round(Math.max(0, player.speed) * 3.6)));
  const x = $('map').getContext('2d'); x.clearRect(0, 0, 170, 170); x.drawImage(mini.cv, 0, 0);
  cars.forEach(c => { if (c === player) return; const p = mp(c.x, c.z); x.fillStyle = '#ff4b4b'; x.beginPath(); x.arc(p[0], p[1], 3.5, 0, 6.3); x.fill(); });
  const p = mp(player.x, player.z); x.fillStyle = '#fedd00'; x.strokeStyle = '#000'; x.lineWidth = 2; x.beginPath(); x.arc(p[0], p[1], 5.5, 0, 6.3); x.fill(); x.stroke();
}

// ---------- fluxo
function startRace() {
  Sound.init();
  $('menu').classList.add('hidden'); $('result').classList.add('hidden'); $('hud').classList.remove('hidden');
  if ('ontouchstart' in window) $('touch').classList.remove('hidden');
  disposeScene(scene); buildWorld(); buildGrid();
  mode = 'countdown'; cdT = 3.5; lastN = 4; raceT = 0; camH = player.h;
  camera.position.set(player.x - Math.sin(player.h) * 9, 3.5, player.z - Math.cos(player.h) * 9);
  msg('', 1); showCount('');
  keys.up = keys.down = keys.left = keys.right = false;
}
function toMenu() {
  mode = 'menu'; Sound.stop(); disposeScene(scene); scene = null;
  $('hud').classList.add('hidden'); $('result').classList.add('hidden'); $('touch').classList.add('hidden'); $('menu').classList.remove('hidden');
  refresh();
}
function resetPlayer() { setOnTrack(player, player.idx, 0); camH = player.h; }
function showResults() {
  if (mode === 'menu') return;
  const r = ranking(), P = player;
  let rec = '';
  if (P.best < 1e8) { const b = getBest(); if (!b || P.best < b) { try { localStorage.setItem(bestKey(), P.best); } catch (e) { } rec = ' · NOVO RECORDE!'; } }
  const rows = r.map((c, i) => `<tr class="${c.isP ? 'me' : ''}"><td>${i + 1}º</td><td>${c.name}</td><td>${c.def.name}</td><td>${c.fin ? fmt(c.time) : '—'}</td></tr>`).join('');
  $('result').innerHTML = `<div class="box"><h2>${P.finPos === 1 ? '🏆 VITÓRIA!' : 'Você chegou em ' + P.finPos + 'º'}</h2>
  <table>${rows}</table><p>Melhor volta: ${P.best < 1e8 ? fmt(P.best) : '—'}${rec}</p>
  <div class="row"><button class="btn" id="again">DE NOVO</button><button class="btn" id="tomenu">MENU</button></div></div>`;
  $('result').classList.remove('hidden');
  $('again').onclick = startRace; $('tomenu').onclick = toMenu;
}
function update(dt) {
  if (mode === 'countdown') {
    cdT -= dt;
    const n = Math.ceil(cdT - 0.5);
    if (n !== lastN && n > 0) { lastN = n; showCount(String(n)); Sound.beep(440); }
    if (cdT <= 0.5) { mode = 'race'; showCount('VAI!'); Sound.beep(880, 0.5); }
    Sound.engine(0.1, true);
  } else if (mode === 'race') {
    const n = Math.ceil(dt / (1 / 60));
    for (let k = 0; k < n; k++) simulate(dt / n);
    Sound.engine(clamp(player.speed / player.def.top, 0, 1.2), keys.up && !player.fin);
    wrongT -= dt;
    if (wrongT < 0 && !player.fin && player.speed > 6 && Math.sin(player.h) * track.tx[player.idx] + Math.cos(player.h) * track.tz[player.idx] < -0.3) { msg('SENTIDO ERRADO!', 1200); wrongT = 1.5; }
  }
  cars.forEach(c => sync(c, dt));
  updateCamera(dt); drawHud();
}
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (mode === 'menu') { show.car.group.rotation.y += dt * 0.5; renderer.render(show.scene, show.cam); return; }
  update(dt); renderer.render(scene, camera);
}

// ---------- entrada
const KM = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', e => {
  if (KM[e.code]) { keys[KM[e.code]] = true; if (mode !== 'menu') e.preventDefault(); }
  if (mode === 'menu') return;
  if (e.code === 'KeyC') camMode = (camMode + 1) % 3;
  if (e.code === 'KeyR' && mode === 'race') resetPlayer();
  if (e.code === 'Escape') toMenu();
});
addEventListener('keyup', e => { if (KM[e.code]) keys[KM[e.code]] = false; });
function initTouch() {
  [['left', '◀'], ['right', '▶'], ['up', 'GAS'], ['down', 'FREIO']].forEach(([k, l]) => {
    const d = document.createElement('div'); d.className = 'tb ' + k; d.textContent = l;
    const on = e => { e.preventDefault(); keys[k] = true; }, off = e => { e.preventDefault(); keys[k] = false; };
    d.addEventListener('touchstart', on, { passive: false }); d.addEventListener('touchend', off, { passive: false }); d.addEventListener('touchcancel', off);
    $('touch').appendChild(d);
  });
  $('hud').addEventListener('dblclick', () => { camMode = (camMode + 1) % 3; });
}
initShow(); resize(); addEventListener('resize', resize);
buildMenu(); initTouch(); setShowCar(); refresh();
window.__game = { startRace, get state() { return { mode, raceT, player, cars, track }; } };
requestAnimationFrame(loop);
