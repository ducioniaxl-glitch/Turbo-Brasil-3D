'use strict';
// Carros inspirados em populares brasileiros (nomes e formas livres, sem marcas).
const CARS = [
  { id: 'besouro', name: 'Besouro', tag: 'Redondinho clássico, fácil de guiar', color: 0x3aa8e0, top: 50, acc: 15, grip: 1.15, L: 4.0, W: 1.62,
    lower: [[0.1,0.3],[3.9,0.3],[4.0,0.55],[3.92,0.8],[3.2,0.95],[2.4,1.0],[1.0,1.0],[0.2,0.9],[0.03,0.6]],
    cabin: [[2.8,0.95],[2.45,1.42],[2.0,1.52],[1.4,1.52],[0.95,1.38],[0.55,0.95]], roof: [1.4,2.0,1.52] },
  { id: 'bolinha', name: 'Bolinha', tag: 'Hatch esperto e equilibrado', color: 0xd62828, top: 55, acc: 20, grip: 1.0, L: 3.9, W: 1.65,
    lower: [[0,0.3],[3.9,0.3],[3.95,0.62],[3.85,0.86],[2.9,0.98],[0.4,1.0],[0.03,0.95],[0,0.7]],
    cabin: [[2.75,0.95],[2.3,1.42],[0.6,1.42],[0.2,0.95]], roof: [0.7,2.25,1.42] },
  { id: 'caixote', name: 'Caixotinho', tag: 'Quadradão ágil nas curvas', color: 0xf4c20d, top: 53, acc: 21, grip: 1.08, L: 3.7, W: 1.6,
    lower: [[0,0.3],[3.7,0.3],[3.76,0.62],[3.66,0.86],[2.7,0.98],[0.35,1.0],[0.03,0.95],[0,0.7]],
    cabin: [[2.6,0.95],[2.25,1.55],[0.45,1.55],[0.15,0.95]], roof: [0.5,2.2,1.55] },
  { id: 'opalao', name: 'Opalão', tag: 'Muscle car: rápido, mas arisco', color: 0x1f7a4d, top: 62, acc: 22, grip: 0.88, L: 4.6, W: 1.78,
    lower: [[0,0.3],[4.6,0.3],[4.67,0.6],[4.55,0.82],[3.3,0.92],[0.5,0.95],[0.05,0.9],[0,0.65]],
    cabin: [[3.1,0.9],[2.6,1.3],[1.3,1.3],[0.75,0.92]], roof: [1.35,2.55,1.3] },
  { id: 'paozinho', name: 'Pãozinho', tag: 'Perua baixinha: lenta, porém firme', color: 0xe9e4d4, top: 46, acc: 13, grip: 0.98, L: 4.3, W: 1.72,
    lower: [[0.05,0.3],[4.2,0.3],[4.3,0.62],[4.3,1.0],[3.95,1.1],[0.3,1.15],[0.05,1.0]],
    cabin: [[3.95,1.05],[3.72,1.72],[0.4,1.8],[0.15,1.05]], roof: [0.5,3.65,1.8] },
  { id: 'cacamba', name: 'Caçamba', tag: 'Picape durona e estável', color: 0xe67e22, top: 54, acc: 17, grip: 0.95, L: 4.2, W: 1.68,
    lower: [[0,0.3],[4.2,0.3],[4.26,0.6],[4.15,0.84],[3.1,0.96],[1.75,1.0],[1.7,0.95],[0.02,0.95],[0,0.7]],
    cabin: [[3.0,0.95],[2.6,1.4],[1.85,1.4],[1.75,0.95]], roof: [1.9,2.55,1.4] }
];
const PALETTE = [0xd62828, 0xf4c20d, 0x3aa8e0, 0x2ecc71, 0xffffff, 0x1d1d1f, 0xe67e22, 0x9b59b6, 0xff5fa2, 0x7f8c8d];

function buildCar(def, color) {
  const g = new THREE.Group(), tilt = new THREE.Group();
  g.add(tilt);
  const L = def.L, W = def.W;
  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.28 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1118, metalness: 0.9, roughness: 0.08 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, metalness: 0.9, roughness: 0.3 });
  function ext(pts, w, bevel, mat) {
    const s = new THREE.Shape();
    pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
    const b = bevel || 0;
    const geo = new THREE.ExtrudeGeometry(s, { depth: w - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 1 });
    geo.translate(-L / 2, 0, -(w - 2 * b) / 2);
    geo.rotateY(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; tilt.add(m); return m;
  }
  function box(w, h, d, x, y, z, mat) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; tilt.add(m); return m;
  }
  ext(def.lower, W, 0.1, paint);
  ext(def.cabin, W * 0.86, 0, glass);
  const [r1, r2, ry] = def.roof;
  box(W * 0.86 + 0.02, 0.07, r2 - r1, 0, ry + 0.01, (r1 + r2) / 2 - L / 2, paint);
  // para-choques, faróis e lanternas
  box(W * 0.96, 0.13, 0.2, 0, 0.4, L / 2 + 0.08, chrome);
  box(W * 0.96, 0.13, 0.2, 0, 0.4, -L / 2 - 0.08, chrome);
  const head = new THREE.MeshStandardMaterial({ color: 0xfff2c0, emissive: 0xfff2c0, emissiveIntensity: 1.3 });
  const tail = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1010, emissiveIntensity: 0.6 });
  [-1, 1].forEach(s => {
    box(0.3, 0.15, 0.08, s * W * 0.32, 0.63, L / 2 + 0.1, head);
    box(0.28, 0.14, 0.08, s * W * 0.34, 0.68, -L / 2 - 0.1, tail);
  });
  // rodas
  const tg = new THREE.CylinderGeometry(0.34, 0.34, 0.25, 20); tg.rotateZ(Math.PI / 2);
  const rg = new THREE.CylinderGeometry(0.2, 0.2, 0.27, 10); rg.rotateZ(Math.PI / 2);
  const wheels = [], pivots = [];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
    const piv = new THREE.Group(); piv.position.set(sx * (W / 2 - 0.08), 0.34, sz * L * 0.3);
    const sp = new THREE.Group();
    const t = new THREE.Mesh(tg, dark); t.castShadow = true;
    sp.add(t, new THREE.Mesh(rg, chrome)); piv.add(sp); tilt.add(piv);
    wheels.push(sp); if (sz > 0) pivots.push(piv);
  });
  return { group: g, tilt, wheels, pivots, tail };
}
