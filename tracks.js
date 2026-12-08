'use strict';
const TRACKS = [
  { id: 'paulista', name: 'Autódromo Paulista', desc: 'Clássico de curvas médias e boa reta.', w: 16,
    pts: [[0,-200],[150,-210],[260,-120],[280,0],[200,100],[80,60],[20,150],[-80,230],[-210,200],[-280,80],[-230,-60],[-120,-120]],
    theme: { sky: ['#2d6fd0', '#c9def5'], ground: '#4e8a3b', mount: '#5f7f6e', sun: '#fff4dc', props: [['tree',650,9,70],['building',40,70,220],['rock',50,10,60]] } },
  { id: 'serra', name: 'Serra Gaúcha', desc: 'Curvas fechadas, pinheiros e neblina.', w: 14,
    pts: [[0,-250],[120,-230],[200,-150],[120,-90],[200,-20],[290,60],[220,150],[100,120],[40,200],[-60,260],[-160,200],[-120,110],[-220,50],[-290,-50],[-200,-140],[-100,-110]],
    theme: { sky: ['#6f8fb3', '#d3dde6'], ground: '#3c6a43', mount: '#4d6458', sun: '#e8eef5', fogNear: 60, fogFar: 850, props: [['pine',1500,8,90],['rock',160,8,50]] } },
  { id: 'litoral', name: 'Litoral Carioca', desc: 'Retas longas com vista pro mar.', w: 17,
    pts: [[-250,0],[-200,-130],[-60,-170],[60,-150],[180,-190],[290,-110],[300,20],[230,110],[100,90],[0,130],[-110,110],[-200,120]],
    theme: { sky: ['#2b8df2', '#dcefff'], ground: '#e6d2a0', mount: '#6c8a78', sun: '#fff0c8', sea: true, props: [['palm',450,8,60],['building',45,60,220],['rock',40,10,50]] } },
  { id: 'sertao', name: 'Sertão Nordestino', desc: 'Deserto quente e curvas técnicas.', w: 15,
    pts: [[0,-220],[140,-200],[240,-100],[160,-20],[250,80],[180,170],[60,150],[-20,60],[-120,110],[-220,60],[-250,-60],[-160,-150]],
    theme: { sky: ['#e98d3f', '#ffe6b8'], ground: '#cc9158', mount: '#b0683c', sun: '#ffd9a0', fogNear: 150, fogFar: 1300, props: [['cactus',500,8,90],['rock',320,8,80]] } }
];

const rnd = (a, b) => a + Math.random() * (b - a);

function canvasTex(w, h, draw, rx, ry) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (rx) t.repeat.set(rx, ry || rx);
  return t;
}

const PROPS = {
  pine: { parts: [[() => new THREE.CylinderGeometry(0.3, 0.45, 2.4, 6), 1.2, 0x4a3320], [() => new THREE.ConeGeometry(2.3, 8, 7), 5.4, 0x1f5a32]], sc: () => { const s = rnd(0.8, 1.6); return [s, s * rnd(0.9, 1.3), s]; } },
  tree: { parts: [[() => new THREE.CylinderGeometry(0.35, 0.5, 3, 6), 1.5, 0x5a3b22], [() => new THREE.IcosahedronGeometry(2.8, 0), 4.6, 0x3d8b3a]], sc: () => { const s = rnd(0.8, 1.5); return [s, s, s]; } },
  palm: { parts: [[() => new THREE.CylinderGeometry(0.22, 0.38, 9, 6), 4.5, 0x8a6a45], [() => new THREE.ConeGeometry(4, 1.6, 7), 9.4, 0x2f9a4a]], sc: () => { const s = rnd(0.8, 1.3); return [s, s, s]; } },
  cactus: { parts: [[() => new THREE.CylinderGeometry(0.5, 0.55, 4.5, 8), 2.25, 0x3f7d3a], [() => new THREE.CylinderGeometry(0.3, 0.3, 2, 6), 3.3, 0x3f7d3a]], sc: () => { const s = rnd(0.7, 1.5); return [s, s, s]; }, dx: [0, 0.9] },
  rock: { parts: [[() => new THREE.DodecahedronGeometry(1.8, 0), 0.7, 0x7a7068]], sc: () => { const s = rnd(0.6, 2.4); return [s, s * 0.7, s * rnd(0.8, 1.3)]; } },
  building: { parts: [[() => new THREE.BoxGeometry(1, 1, 1), 0.5, 0xb4bcc6]], sc: () => [rnd(14, 30), rnd(15, 70), rnd(14, 30)], win: true }
};

function makeTrack(def, scene) {
  const th = def.theme, w = def.w;
  const curve = new THREE.CatmullRomCurve3(def.pts.map(p => new THREE.Vector3(p[0], 0, p[1])), true, 'centripetal');
  curve.arcLengthDivisions = 1000;
  const len = curve.getLength(), N = Math.round(len / 3), S = len / N;
  const sp = curve.getSpacedPoints(N);
  const T = { id: def.id, w, N, S, len, px: new Float32Array(N), pz: new Float32Array(N), tx: new Float32Array(N), tz: new Float32Array(N), rx: new Float32Array(N), rz: new Float32Array(N), kappa: new Float32Array(N) };
  for (let i = 0; i < N; i++) { T.px[i] = sp[i].x; T.pz[i] = sp[i].z; }
  for (let i = 0; i < N; i++) {
    const a = (i + 1) % N, b = (i - 1 + N) % N;
    const x = T.px[a] - T.px[b], z = T.pz[a] - T.pz[b], l = Math.hypot(x, z);
    T.tx[i] = x / l; T.tz[i] = z / l; T.rx[i] = -T.tz[i]; T.rz[i] = T.tx[i];
  }
  const k0 = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, cr = T.tx[i] * T.tz[j] - T.tz[i] * T.tx[j];
    k0[i] = Math.abs(Math.asin(Math.max(-1, Math.min(1, cr)))) / S;
  }
  for (let i = 0; i < N; i++) { let s = 0; for (let k = -4; k <= 4; k++) s += k0[(i + k + N) % N]; T.kappa[i] = s / 9; }
  let maxR = 0; for (let i = 0; i < N; i++) maxR = Math.max(maxR, Math.hypot(T.px[i], T.pz[i]));

  // --- geometria de faixas
  function strip(a, b, y, rep) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const k = i % N;
      [[a, 0], [b, 1]].forEach(([o, u]) => { pos.push(T.px[k] + T.rx[k] * o, y, T.pz[k] + T.rz[k] * o); uv.push(u, i / N * rep); });
    }
    for (let i = 0; i < N; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function wall(off, h, rep) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const k = i % N, x = T.px[k] + T.rx[k] * off, z = T.pz[k] + T.rz[k] * off;
      pos.push(x, 0, z, x, h, z); uv.push(0, i / N * rep, 1, i / N * rep);
    }
    for (let i = 0; i < N; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const roadTex = canvasTex(256, 512, (c, W, H) => {
    c.fillStyle = '#3a3d42'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) { const v = 40 + Math.random() * 40 | 0; c.fillStyle = `rgba(${v},${v},${v + 4},0.5)`; c.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(W * 0.2, 0, W * 0.16, H); c.fillRect(W * 0.64, 0, W * 0.16, H);
    c.fillStyle = '#eee'; c.fillRect(W * 0.02, 0, W * 0.018, H); c.fillRect(W * 0.962, 0, W * 0.018, H);
    c.fillRect(W * 0.495, 0, W * 0.01, H * 0.33); c.fillRect(W * 0.495, H * 0.5, W * 0.01, H * 0.33);
  });
  const curbTex = canvasTex(32, 64, (c, W, H) => { c.fillStyle = '#d4202a'; c.fillRect(0, 0, W, H / 2); c.fillStyle = '#f4f4f4'; c.fillRect(0, H / 2, W, H / 2); });
  const wallTex = canvasTex(64, 32, (c, W, H) => { c.fillStyle = '#e8e8e8'; c.fillRect(0, 0, W, H); c.fillStyle = '#009739'; c.fillRect(0, H * 0.35, W, H * 0.3); });
  const grp = new THREE.Group(); scene.add(grp);
  const road = new THREE.Mesh(strip(-w / 2, w / 2, 0.02, Math.round(len / 24)), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.85 }));
  road.receiveShadow = true; grp.add(road);
  const cm = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.7 }), cr = Math.round(len / 3.5);
  [[-w / 2 - 1.4, -w / 2], [w / 2, w / 2 + 1.4]].forEach(([a, b]) => { const m = new THREE.Mesh(strip(a, b, 0.035, cr), cm); m.receiveShadow = true; grp.add(m); });
  const wm = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.6, side: THREE.DoubleSide });
  [-1, 1].forEach(s => { const m = new THREE.Mesh(wall(s * (w / 2 + 5.4), 0.9, Math.round(len / 8)), wm); m.castShadow = true; grp.add(m); });

  // --- chão
  const gTex = canvasTex(256, 256, (c, W, H) => {
    c.fillStyle = th.ground; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 4000; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.07)'; c.fillRect(Math.random() * W, Math.random() * H, 3, 3); }
  }, 400, 400);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshStandardMaterial({ map: gTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true; grp.add(ground);
  if (th.sea) {
    const sea = new THREE.Mesh(new THREE.RingGeometry(maxR + 70, 4000, 48), new THREE.MeshStandardMaterial({ color: 0x1d7fb8, roughness: 0.15, metalness: 0.3 }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = 0; grp.add(sea);
  }

  // --- largada
  const h0 = Math.atan2(T.tx[0], T.tz[0]);
  const chk = new THREE.Mesh(new THREE.PlaneGeometry(w, 3), new THREE.MeshStandardMaterial({ map: canvasTex(256, 64, (c, W, H) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * W / 16, y * H / 4, W / 16, H / 4); } }), roughness: 0.8 }));
  chk.rotation.set(-Math.PI / 2, 0, 0); chk.rotation.order = 'YXZ'; chk.rotation.y = h0; chk.position.set(T.px[0], 0.05, T.pz[0]); grp.add(chk);
  const gantry = new THREE.Group(); gantry.position.set(T.px[0], 0, T.pz[0]); gantry.rotation.y = h0; grp.add(gantry);
  const postM = new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: 0.6, roughness: 0.4 });
  [-1, 1].forEach(s => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.8, 8, 0.8), postM); p.position.set(s * (w / 2 + 2.5), 4, 0); p.castShadow = true; gantry.add(p); });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(w + 6, 2.4, 0.5), new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvasTex(1024, 128, (c, W, H) => {
    c.fillStyle = '#009739'; c.fillRect(0, 0, W, H); c.fillStyle = '#fedd00'; c.fillRect(0, H * 0.08, W, H * 0.84);
    c.fillStyle = '#012169'; c.font = 'bold 84px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LARGADA • CHEGADA', W / 2, H / 2 + 4);
  }) }));
  banner.position.y = 7.6; banner.castShadow = true; gantry.add(banner);

  // --- cenário
  const nearest = (x, z) => { let m = 1e9; for (let k = 0; k < N; k += 2) { const dx = x - T.px[k], dz = z - T.pz[k], d = dx * dx + dz * dz; if (d < m) m = d; } return Math.sqrt(m); };
  th.props.forEach(([kind, count, minO, maxO]) => {
    const P = PROPS[kind], spots = [];
    for (let tries = 0; spots.length < count && tries < count * 25; tries++) {
      let x, z;
      if (Math.random() < 0.75) {
        const i = Math.random() * N | 0, o = (Math.random() < 0.5 ? -1 : 1) * (w / 2 + rnd(minO, maxO));
        x = T.px[i] + T.rx[i] * o + rnd(-6, 6); z = T.pz[i] + T.rz[i] * o + rnd(-6, 6);
      } else { x = rnd(-maxR - 250, maxR + 250); z = rnd(-maxR - 250, maxR + 250); }
      if (th.sea && Math.hypot(x, z) > maxR + 55) continue;
      if (nearest(x, z) < w / 2 + minO * 0.85) continue;
      spots.push([x, z, rnd(0, 6.28), P.sc()]);
    }
    const winTex = P.win ? canvasTex(64, 64, (c, W, H) => { c.fillStyle = '#aab3bd'; c.fillRect(0, 0, W, H); c.fillStyle = '#2b3a4a'; for (let y = 4; y < H; y += 12) for (let x = 4; x < W; x += 12) c.fillRect(x, y, 7, 8); }) : null;
    P.parts.forEach(([gf, y, col]) => {
      const mat = new THREE.MeshStandardMaterial({ color: winTex ? 0xffffff : 0xffffff, map: winTex, roughness: 0.9, flatShading: true });
      const im = new THREE.InstancedMesh(gf(), mat, spots.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
      const base = new THREE.Color(col);
      spots.forEach((s, i) => {
        const sc = s[3]; E.set(0, s[2], 0); Q.setFromEuler(E);
        const dx = P.dx && y > 3 ? P.dx[1] * sc[0] : 0;
        M.compose(new THREE.Vector3(s[0] + dx, y * sc[1], s[1]), Q, new THREE.Vector3(sc[0], sc[1], sc[2]));
        im.setMatrixAt(i, M);
        im.setColorAt(i, base.clone().multiplyScalar(winTex ? rnd(0.5, 1.2) : rnd(0.75, 1.25)));
      });
      im.castShadow = kind !== 'building'; im.receiveShadow = false; im.frustumCulled = false; grp.add(im);
    });
  });
  const mm = new THREE.MeshStandardMaterial({ color: th.mount, roughness: 1, flatShading: true });
  for (let i = 0; i < 28; i++) {
    const a = i / 28 * 6.283 + rnd(-0.1, 0.1), r = rnd(1000, 1500), hh = rnd(120, 320);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rnd(160, 320), hh, 6), mm);
    m.position.set(Math.cos(a) * r, hh / 2 - 2, Math.sin(a) * r); m.rotation.y = rnd(0, 6); grp.add(m);
  }
  const cl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false, depthWrite: false }), 90);
  const M = new THREE.Matrix4();
  for (let i = 0; i < 30; i++) {
    const cx = rnd(-1500, 1500), cz = rnd(-1500, 1500), cy = rnd(260, 380);
    for (let k = 0; k < 3; k++) { M.compose(new THREE.Vector3(cx + rnd(-60, 60), cy + rnd(-8, 8), cz + rnd(-40, 40)), new THREE.Quaternion(), new THREE.Vector3(rnd(60, 120), rnd(14, 24), rnd(40, 70))); cl.setMatrixAt(i * 3 + k, M); }
  }
  cl.frustumCulled = false; grp.add(cl);
  return T;
}
