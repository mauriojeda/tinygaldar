// Piezas sueltas: templo, faro, aerogeneradores, plantas, nubes, aviones y barcos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LX, LZ, azar, conTinta, lamb, pon, lonX, latZ } from './base.js';

export const tinte = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); return g; };
export const caja = (w, h, d, x, y, z, c, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y + h / 2, z); return tinte(g, c); };
export const cil = (r0, r1, h, x, y, z, c, s = 16) => { const g = new THREE.CylinderGeometry(r1, r0, h, s); g.translate(x, y + h / 2, z); return tinte(g, c); };
export const cupula = (r, x, y, z, c, e = 1) => { const g = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, e, 1); g.translate(x, y, z); return tinte(g, c); };
export const pieza = (gs, id, o = {}, extra) => { const m = new THREE.Mesh(mergeGeometries(gs), conTinta(lamb({ vertexColors: true, ...o }), id, extra)); m.castShadow = m.receiveShadow = true; return m; };
const lamina = (pts, gr, c, f) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ExtrudeGeometry(s, { depth: gr, bevelEnabled: false, curveSegments: 10 }); f?.(g); return tinte(g, c); };

// Templo de Santiago de los Caballeros, tomado de fotografías: cantería dorada, torre norte más alta con reloj, tres bóvedas rosadas
export function iglesia(R) {
  const can = '#b89873', cl = '#d3ba98', os = '#86684c', cal = '#f0e6cf', bov = '#d98f7c', roj = '#b1452f', neg = '#231a18', bla = '#fbf8ee', g = [];
  const este = (pts, gr, x, c) => lamina(pts, gr, c, q => { q.rotateY(Math.PI / 2); q.translate(x, 0, 0); }); // dibujado en (−z, y)
  const arco = (z, y, an, al, x, c, gr = .03) => { const p = [[-an, 0], [an, 0], [an, al - an]]; for (let i = 1; i < 9; i++) p.push([Math.cos(i / 9 * Math.PI) * an, al - an + Math.sin(i / 9 * Math.PI) * an]); p.push([-an, al - an]); return este(p.map(([a, b]) => [-z + a, y + b]), gr, x, c); };
  // naves y bóvedas
  g.push(caja(4.9, 1.05, 2.62, -.15, 0, 0, cal), caja(4.9, 1.42, 1.02, -.15, 0, 0, cal));
  for (let i = 0; i < 8; i++) { const x = -2.45 + i * .62; for (const s of [-1, 1]) { g.push(caja(.1, 1.16, .06, x, 0, s * 1.33, can)); if (i < 7) g.push(caja(.22, .3, .03, x + .31, .62, s * 1.32, neg), caja(.3, .05, .04, x + .31, .95, s * 1.325, can), caja(.05, .13, .05, x, 1.16, s * 1.33, bla)); } }
  for (const s of [-1, 1]) g.push(caja(4.92, .07, .08, -.15, 1.05, s * 1.32, can), caja(4.92, .05, .06, -.15, 1.42, s * .53, can));
  for (const z of [-.88, 0, .88]) { const r = z ? .40 : .50, k = new THREE.CylinderGeometry(r, r, 4.85, 22, 1, false, 0, Math.PI); k.rotateZ(Math.PI / 2); k.computeBoundingBox(); const b = k.boundingBox; k.translate(-.15 - (b.max.x + b.min.x) / 2, (z ? 1.05 : 1.42) - b.min.y, z - (b.max.z + b.min.z) / 2); g.push(tinte(k, bov)); for (let i = 0; i < 6; i++) g.push(cil(.035, .008, .16, -2.2 + i * .82, (z ? 1.05 : 1.42) + r - .01, z, cal, 6)); }
  // cabecera y cúpula roja
  g.push(caja(1.1, 1.75, 1.5, -2.15, 0, 0, cal), caja(1.16, .06, 1.56, -2.15, 1.75, 0, can), cil(.56, .56, .30, -2.15, 1.8, 0, cal, 12), cil(.6, .6, .05, -2.15, 2.08, 0, can, 12), cupula(.56, -2.15, 2.12, 0, roj, .82), cil(.1, .1, .16, -2.15, 2.55, 0, cal, 8), cupula(.12, -2.15, 2.7, 0, roj, 1.2));
  // fachada: dos cuerpos y remate curvo
  g.push(caja(.34, 1.78, 1.5, 2.55, 0, 0, can)); const F = 2.72;
  for (const y of [.0, .93, 1.0, 1.70]) g.push(caja(.12, y ? .06 : .14, 1.56, F, y, 0, y ? cl : os));
  for (const z of [-.70, -.36, .36, .70]) g.push(caja(.08, .92, .1, F + .01, 0, z, cl), caja(.07, .66, .085, F + .01, 1.06, z, cl), caja(.1, .05, .13, F + .01, .87, z, os), caja(.09, .045, .11, F + .01, 1.66, z, os));
  g.push(arco(0, .0, .175, .74, F, cl), arco(0, .0, .135, .68, F + .015, neg), arco(0, .02, .115, .5, F + .03, '#5a3420', .012)); for (const z of [-.53, .53]) g.push(arco(z, 0, .115, .55, F, cl), arco(z, 0, .085, .50, F + .015, neg), arco(z, .02, .07, .38, F + .03, '#5a3420', .012), arco(z, 1.12, .095, .40, F, cl), arco(z, 1.14, .065, .35, F + .015, neg)); g.push(arco(0, 1.10, .13, .50, F, cl), arco(0, 1.12, .095, .45, F + .015, neg));
  const rem = [[-.76, 1.76]]; for (let i = 0; i <= 8; i++) { const t = i / 8; rem.push([-.76 + t * .42, 1.80 + .30 * t * t]); } for (let i = 0; i <= 10; i++) { const a = Math.PI * (1 - i / 10); rem.push([Math.cos(a) * .30, 2.12 + Math.sin(a) * .24]); } for (let i = 8; i >= 0; i--) { const t = i / 8; rem.push([.76 - t * .42, 1.80 + .30 * t * t]); } rem.push([.76, 1.76]);
  g.push(este(rem, .2, 2.52, can), este(rem.map(([a, b]) => [a * 1.03, b + .035]), .06, 2.71, cl), este(rem.map(([a, b]) => [a * .93, b - .03]), .08, 2.715, can)); g.push(tinte((() => { const c = new THREE.CylinderGeometry(.09, .09, .03, 16); c.rotateZ(Math.PI / 2); c.translate(2.8, 2.12, 0); return c; })(), neg), caja(.03, .2, .03, 2.62, 2.36, 0, os), caja(.03, .03, .13, 2.62, 2.46, 0, os));
  // torres
  const torre = (z, alto, reloj) => {
    const w = .62, x = 2.42, y2 = alto - (reloj ? .86 : .52); g.push(caja(w, y2, w, x, 0, z, can)); for (const y of [0, .93, 1.0, 1.70, y2 - .05]) if (y <= y2) g.push(caja(w + .1, y ? .06 : .14, w + .1, x, y, z, y ? cl : os));
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.push(caja(.1, y2, .1, x + a * (w / 2 - .02), 0, z + b * (w / 2 - .02), cl)); g.push(arco(z, .3, .06, .3, x + w / 2, neg), arco(z, 1.14, .08, .34, x + w / 2, cl), arco(z, 1.16, .055, .29, x + w / 2 + .015, neg));
    if (reloj) { const c = new THREE.CylinderGeometry(.135, .135, .05, 24); c.rotateZ(Math.PI / 2); c.translate(x + w / 2 + .02, 1.82, z); const o = new THREE.CylinderGeometry(.165, .165, .03, 24); o.rotateZ(Math.PI / 2); o.translate(x + w / 2 + .015, 1.82, z); g.push(tinte(o, os), tinte(c, bla), caja(.02, .1, .016, x + w / 2 + .055, 1.82, z, neg), caja(.02, .016, .07, x + w / 2 + .055, 1.815, z - .03, neg)); }
    const h = .42, cb = .46; g.push(caja(cb, h, cb, x, y2, z, can), caja(cb + .1, .06, cb + .1, x, y2 + h, z, cl)); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.push(caja(a ? .02 : .15, .27, a ? .15 : .02, x + a * cb / 2, y2 + .07, z + b * cb / 2, neg)); for (const a of [-1, 1]) for (const b of [-1, 1]) g.push(cil(.035, .008, .16, x + a * w / 2 * .88, y2, z + b * w / 2 * .88, cl, 6));
    if (reloj) g.push(cil(.21, .19, .13, x, y2 + h + .06, z, cl, 8), cupula(.2, x, y2 + h + .19, z, can, 1.05), cil(.02, .006, .2, x, y2 + h + .38, z, os, 6)); else g.push(cupula(.2, x, y2 + h + .05, z, can, .5));
  };
  torre(-1.07, 2.62, true); torre(1.07, 2.12, false);
  const m = pieza(g, '20.', { flatShading: true }), x = lonX(-15.656097), z = latZ(28.144944); m.position.set(x, R.muestra(x + 3.2, z) - .03, z); m.rotation.y = -.043; return m;
}

export function plaza(R) { // laureles de Indias, araucarias y fuente
  const o = new THREE.Group(), g = [], y = (a, b) => R.muestra(a, b), bola = (r, x, y, z, c, e = 1) => { const k = new THREE.IcosahedronGeometry(r, 2); const p = k.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 + (azar(Math.round(p.getX(i) * 90) + Math.round(p.getZ(i) * 170) + r * 7) - .5) * .16; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * e, p.getZ(i) * f); } k.computeVertexNormals(); k.translate(x, y, z); return tinte(k, c); };
  for (const [la, lo, r] of [[28.14508, -15.65548, .5], [28.14495, -15.65546, .52], [28.14480, -15.65545, .5], [28.14510, -15.65530, .48], [28.14482, -15.65529, .5], [28.14496, -15.65527, .46], [28.14470, -15.65538, .42]]) { const x = lonX(lo), z = latZ(la), h = y(x, z); g.push(cil(.07, .05, .5, x, h, z, '#7d6a55', 7), bola(r, x, h + .78, z, '#3f7a35', .72), bola(r * .7, x + r * .42, h + .70, z + r * .3, '#356c30', .7), bola(r * .62, x - r * .4, h + .84, z - r * .28, '#4f8b3e', .7)); }
  for (const [la, lo, a] of [[28.14502, -15.65567, 2.5], [28.14490, -15.65560, 2.2]]) { const x = lonX(lo), z = latZ(la), h = y(x, z); g.push(cil(.05, .012, a, x, h, z, '#6b5442', 6)); for (let i = 0; i < 9; i++) { const t = i / 9; g.push(cil(.42 * (1 - t) + .05, .02, .09, x, h + .5 + t * (a - .62), z, i % 2 ? '#2f6240' : '#3a7048', 9)); } }
  { const x = lonX(-15.65537), z = latZ(28.14497), h = y(x, z); g.push(cil(.26, .26, .07, x, h, z, '#cfc3ae', 14), cil(.22, .22, .02, x, h + .06, z, '#4bb7d3', 14), cil(.05, .04, .22, x, h, z, '#b9a98f', 8), cil(.05, .13, .04, x, h + .22, z, '#cfc3ae', 12)); }
  o.add(pieza(g, '.65')); return o;
}

export function faro(R) {
  const g = [], x = lonX(-15.70793), z = latZ(28.16471), h = R.muestra(x, z); let y = 0; for (let i = 0; i < 7; i++) { g.push(cil(.21 - i * .008, .205 - i * .008, .27, 0, y, 0, i % 2 ? '#d5382c' : '#fbfaf5', 20)); y += .27; }
  g.push(cil(.27, .29, .05, 0, y, 0, '#fbfaf5', 20), cil(.15, .15, .16, 0, y + .05, 0, '#fbfaf5', 16), cil(.21, .22, .04, 0, y + .21, 0, '#fbfaf5', 18), cil(.12, .12, .19, 0, y + .25, 0, '#8fd4e8', 12), cupula(.14, 0, y + .44, 0, '#d5382c', .8), cil(.012, .006, .16, 0, y + .54, 0, '#444', 5));
  g.push(caja(1.5, .3, .8, .3, 0, .8, '#fbfaf5'), caja(1.56, .04, .86, .3, .3, .8, '#d9d2c4'), caja(2.6, .12, .04, 0, 0, 1.5, '#f3efe6'), caja(2.6, .12, .04, 0, 0, -1.0, '#f3efe6'), caja(.04, .12, 2.5, 1.3, 0, .25, '#f3efe6'), caja(.04, .12, 2.5, -1.3, 0, .25, '#f3efe6'));
  const m = pieza(g, '24.', { flatShading: false }); m.position.set(x, h - .03, z); return m;
}

export function aerogeneradores(R) {
  const o = new THREE.Group(), rot = []; const pala = i => { const g = new THREE.BoxGeometry(.17, 2.5, .05); g.translate(.02, 1.3, 0); g.rotateZ(i * Math.PI * 2 / 3); return tinte(g, '#fbfbf9'); };
  const T = pieza([cil(.17, .1, 5, 0, 0, 0, '#f4f4f2'), caja(.3, .28, .72, 0, 4.9, .1, '#f4f4f2')], '21.'), P = pieza([pala(0), pala(1), pala(2), tinte(new THREE.SphereGeometry(.17, 10, 8), '#f4f4f2')], '22.');
  for (const [la, lo, e] of [[28.15297, -15.68551, 1], [28.15218, -15.68479, 1], [28.15238, -15.68430, 1], [28.15340, -15.68157, 1], [28.15308, -15.68104, 1], [28.15151, -15.68046, 1], [28.15994, -15.63595, 1.12]]) {
    const q = new THREE.Group(), x = lonX(lo), z = latZ(la), t = T.clone(), p = P.clone(); p.castShadow = false; p.position.set(0, 5.04, -.36); q.add(t, p); q.position.set(x, R.muestra(x, z) - .1, z); q.scale.setScalar(e); q.rotation.y = -.5; rot.push(p); p.rotation.z = azar(lo * 99) * 2; o.add(q);
  }
  o.userData.gira = rot; return o;
}

// Plantas: solo se dibujan las de los trozos cercanos
export class Plantas {
  constructor(buf, R, tipo, tope) {
    const d = new Uint16Array(buf); this.n = d.subarray(0, 154); this.d = d.subarray(154); this.ini = [0]; for (let i = 0; i < 154; i++) this.ini.push(this.ini[i] + this.n[i]); this.R = R; this.tope = tope; this.tipo = tipo; this.clave = ''; let g;
    if (tipo === 'platano') {
      const h = [cil(.035, .028, .24, 0, 0, 0, '#6b6a38', 5)], P = [], C = [];
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + (i % 2) * .3, c = Math.cos(a), s = Math.sin(a), L = .26 + (i % 3) * .05, w = .055, v = [[0, .22, 0], [L * .55, .4 - (i % 2) * .05, w], [L * .55, .4 - (i % 2) * .05, -w], [L, .25, 0]], r = ([x, y, z]) => [x * c - z * s, y, x * s + z * c];
        for (const f of [[0, 1, 2], [2, 1, 3]]) for (const e of f) { P.push(...r(v[e])); const k = new THREE.Color(e === 3 ? '#b4c252' : e ? '#68993a' : '#3c6a28'); C.push(k.r, k.g, k.b); } }
      const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? .9 : .25 * Math.sign(P[i])), 3)); f.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); h.push(f); g = mergeGeometries(h);
    } else { const a = new THREE.IcosahedronGeometry(.27, 1); a.scale(1, .9, 1); a.translate(0, .46, 0); const b = new THREE.IcosahedronGeometry(.18, 0); b.translate(.15, .34, .08); g = mergeGeometries([cil(.035, .025, .3, 0, 0, 0, '#5a4532', 5), tinte(a, '#4f7a35'), tinte(b, '#3e6630')]); }
    const m = this.m = new THREE.InstancedMesh(g, conTinta(lamb({ vertexColors: true, side: THREE.DoubleSide }), tipo === 'platano' ? '.6' : '.7'), tope); m.setColorAt(0, new THREE.Color(1, 1, 1)); m.castShadow = tipo !== 'platano'; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
  }
  cerca(x, z, radio) {
    const W = LX / 14, H = LZ / 11, L = []; for (let j = 0; j < 11; j++) for (let i = 0; i < 14; i++) { const dx = Math.max(Math.abs((i + .5) * W - LX / 2 - x) - W / 2, 0), dz = Math.max(Math.abs((j + .5) * H - LZ / 2 - z) - H / 2, 0), D = Math.hypot(dx, dz), k = j * 14 + i; if (D < radio && this.n[k]) L.push([D, k]); }
    L.sort((a, b) => a[0] - b[0]); const clave = L.map(l => l[1]).join(); if (clave === this.clave) return false; this.clave = clave;
    const { m, R, d } = this, M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), p = new THREE.Vector3(), e = new THREE.Vector3(); let n = 0;
    for (const [, k] of L) for (let i = this.ini[k]; i < this.ini[k + 1] && n < this.tope; i++, n++) { const px = (d[i * 2] / 65535 - .5) * LX, pz = (d[i * 2 + 1] / 65535 - .5) * LZ, s = .85 + azar(i) * .5; q.setFromAxisAngle(Y, azar(i * 3) * 6.28); m.setMatrixAt(n, M4.compose(p.set(px, R.muestra(px, pz, R.h) - .03, pz), q, e.set(s, s * (.9 + azar(i * 7) * .3), s))); m.setColorAt(n, c.setHSL(.24 + azar(i * 5) * .05, .25, .78 + azar(i * 9) * .22)); }
    m.count = n; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; return true;
  }
}

export function nubes() {
  const o = new THREE.Group(), mat = conTinta(lamb({ color: '#fff', emissive: '#8fb4cc', emissiveIntensity: .25 }), '30.');
  for (const [i, [x, y, z, e]] of [[250, 118, 40, 1.9], [330, 104, 190, 1.3], [300, 96, -210, 1.5], [-330, 104, -240, 1.8], [-120, 112, -300, 1.4], [60, 126, -250, 1.1], [-360, 96, 150, 1.2]].entries()) {
    const gs = []; for (let k = 0; k < 15; k++) { const t = k / 14 - .5, r = (3.6 + azar(i * 13 + k) * 3.6) * (1 - (t * 2) ** 2 * .72) * e, g = new THREE.IcosahedronGeometry(r, 3); g.translate(t * 26 * e, r * .5, (azar(i * 7 + k * 3) - .5) * 7 * e); gs.push(g); }
    const g = mergeGeometries(gs), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) p.setY(k, p.getY(k) * .12);
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.userData.x = x; o.add(m);
  }
  return o;
}

export function gaviotas() {
  const o = new THREE.Group(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.06, .45, .15, 0, 0, 0, .1, 0, 0, -.06, 0, 0, .1, -.45, .15, 0], 3)); g.computeVertexNormals();
  const m = conTinta(lamb({ color: '#fff', side: THREE.DoubleSide }), '31.'), C = [[28.1530, -15.6980], [28.1590, -15.6660], [28.1655, -15.6505]].map(([a, b]) => [lonX(b), latZ(a)]);
  for (let i = 0; i < 12; i++) { const b = new THREE.Mesh(g, m); b.userData.f = i * 1.7; b.userData.c = C[i % 3]; o.add(b); } return o;
}

// Avión y barco de juguete para el tráfico real
export function avion(tipo, cola) {
  const g = [], helice = /^(AT|DH|SF|P0|P2|C1|C2|BE|PC|DA|SR|TB|PA|CN|TBM|E12)/.test(tipo) || tipo === '', chico = /^(P0|P2|C1|DA|SR|PA|TB|ULAC|GLID)/.test(tipo), bl = '#fdfdfb', b = new THREE.CylinderGeometry(.09, .09, .95, 14); b.rotateX(Math.PI / 2); g.push(tinte(b, bl)); const n = new THREE.SphereGeometry(.09, 14, 10); n.scale(1, 1, 1.8); n.translate(0, 0, -.47); g.push(tinte(n, bl)); const t = new THREE.ConeGeometry(.09, .34, 14); t.rotateX(Math.PI / 2); t.translate(0, .02, .64); g.push(tinte(t, bl));
  const pl = (pts, y, c, e = .018) => lamina(pts, e, c, q => { q.rotateX(Math.PI / 2); q.translate(0, y, 0); }), al = helice ? [[0, -.12], [.72, -.08], [.72, .02], [0, .1]] : [[0, -.16], [.74, .16], [.74, .24], [0, .12]], yA = helice ? .09 : -.03;
  g.push(pl(al, yA, '#e9edf0'), pl(al.map(([x, z]) => [-x, z]), yA, '#e9edf0'), pl([[0, .56], [.28, .68], [.28, .76], [0, .74]], helice ? .32 : .05, cola), pl([[0, .56], [-.28, .68], [-.28, .76], [0, .74]], helice ? .32 : .05, cola)); g.push(lamina([[-.5, .04], [-.74, .04], [-.80, .36], [-.66, .36]], .02, cola, q => { q.rotateY(Math.PI / 2); q.translate(-.01, 0, 0); }));
  for (const s of [-1, 1]) if (!chico) { const m = new THREE.CylinderGeometry(.045, .038, .24, 10); m.rotateX(Math.PI / 2); m.translate(s * .27, helice ? .07 : -.085, helice ? -.12 : -.03); g.push(tinte(m, helice ? bl : cola)); } g.push(caja(.192, .035, .62, 0, .008, -.02, '#3d5870'), caja(.12, .04, .1, 0, .05, -.52, '#24364a'));
  const o = new THREE.Group(), a = pieza(g, '26.', { side: THREE.DoubleSide }); a.castShadow = a.receiveShadow = false; o.add(a); o.userData.helices = [];
  if (helice) for (const s of chico ? [0] : [-1, 1]) { const h = pieza([caja(.02, .24, .012, 0, -.12, 0, '#33363c'), caja(.24, .02, .012, 0, -.01, 0, '#33363c')], '26.'); h.castShadow = h.receiveShadow = false; h.position.set(s * .27, chico ? 0 : .07, chico ? -.64 : -.25); o.add(h); o.userData.helices.push(h); }
  return o;
}
export function barco(tipo, eslora) { // tipo AIS: 30 pesca, 36-37 recreo, 60-69 pasaje, 70-79 carga, 80-89 petrolero
  const pas = tipo >= 60 && tipo < 70 || tipo >= 40 && tipo < 50, car = tipo >= 70 && tipo < 90, vela = tipo === 36, c = pas ? '#fbfaf6' : car ? '#9c2f2a' : tipo === 30 ? '#2f7fb5' : '#f4f1e8', g = [];
  const cas = lamina([[-.5, -.13], [.28, -.13], [.42, -.09], [.52, 0], [.42, .09], [.28, .13], [-.5, .13]], .13, c, q => { q.rotateX(-Math.PI / 2); q.rotateY(Math.PI / 2); }); g.push(cas); // proa hacia −z
  if (pas) g.push(caja(.22, .1, .72, 0, .13, .06, '#fff'), caja(.225, .025, .68, 0, .17, .06, '#2b4b66'), caja(.18, .06, .4, 0, .23, .0, '#fff'), caja(.07, .09, .1, 0, .27, .16, '#d5382c')); else if (car) { g.push(caja(.2, .2, .12, 0, .13, .40, '#fff'), caja(.05, .08, .05, 0, .33, .42, '#e9b53a')); for (let i = 0; i < 6; i++) g.push(caja(.2, .06 + azar(i) * .06, .095, 0, .13, -.30 + i * .1, ['#d5583c', '#3f86b8', '#e9b53a', '#5fae9b'][i % 4])); } else if (vela) { g.push(cil(.008, .005, .9, 0, .12, 0, '#8a8f96', 5), lamina([[0, .2], [.36, .22], [0, .98]], .01, '#fffdf6', q => { q.rotateY(-Math.PI / 2); }), lamina([[0, .2], [-.34, .2], [0, .84]], .01, '#f3efe2', q => { q.rotateY(-Math.PI / 2); })); } else g.push(caja(.13, .13, .2, 0, .13, .02, '#fff'), caja(.135, .04, .12, 0, .19, -.03, '#2b4b66'), cil(.008, .006, .3, 0, .25, .06, '#777', 5));
  const m = pieza(g, '27.', { side: THREE.DoubleSide, flatShading: true }); m.castShadow = m.receiveShadow = false; m.scale.setScalar(THREE.MathUtils.clamp((eslora || (pas ? 90 : car ? 120 : 14)) / 10 * 1.6, 3.2, 22)); return m;
}

// La ola de El Frontón: crece, tubea y rompe hacia la costa con un bodyboarder dentro
export function olaFronton() {
  const o = new THREE.Group(), NU = 40, A = [[-2.6, 0], [-1.7, .08], [-1.0, .30], [-.5, .66], [-.12, .95], [.22, 1.0], [.50, .86], [.66, .60], [.70, .34], [.60, .50], [.42, .70], [.14, .74], [-.10, .56], [-.16, .32], [.02, .10], [.45, .01], [1.1, 0]], B = [[-2.6, 0], [-1.9, .05], [-1.3, .18], [-.8, .36], [-.35, .50], [0, .54], [.2, .52], [.38, .46], [.52, .39], [.64, .33], [.76, .27], [.9, .2], [1.05, .14], [1.2, .09], [1.4, .05], [1.6, .02], [1.9, 0]], K = A.length;
  const P = new Float32Array(NU * K * 3), C = new Float32Array(NU * K * 3), I = [], col = i => new THREE.Color(i < 3 ? '#1a86b8' : i < 6 ? '#35b6d0' : i < 10 ? '#ffffff' : i < 14 ? '#58d3dc' : '#2aa8c6'); for (let u = 0; u < NU; u++) for (let k = 0; k < K; k++) { const c = col(k); C.set([c.r, c.g, c.b], (u * K + k) * 3); if (u < NU - 1 && k < K - 1) { const a = u * K + k; I.push(a, a + K, a + 1, a + 1, a + K, a + K + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, conTinta(lamb({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, emissive: '#0b4a5c', emissiveIntensity: .5 }), '33.')); m.frustumCulled = false;
  const tabla = lamina([[-.09, -.17], [.09, -.17], [.09, .12], [.05, .19], [-.05, .19], [-.09, .12]], .025, '#ffd21f', q => q.rotateX(-Math.PI / 2)), b = pieza([tabla, caja(.12, .07, .24, 0, .025, .08, '#17181d'), caja(.05, .05, .2, .035, .02, .28, '#17181d'), caja(.05, .05, .2, -.035, .02, .28, '#17181d'), caja(.055, .02, .13, .04, .02, .42, '#ee4527'), caja(.055, .02, .13, -.04, .02, .42, '#ee4527'), tinte(new THREE.SphereGeometry(.055, 10, 8).translate(0, .10, -.10), '#c98c5e'), caja(.03, .03, .16, .07, .03, -.08, '#17181d', .3), caja(.03, .03, .16, -.07, .03, -.08, '#17181d', -.3)], '34.'); b.scale.setScalar(1.15); b.castShadow = false;
  const esp = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.13, 1), conTinta(lamb({ color: '#fff', emissive: '#9fd4e4', emissiveIntensity: .35 }), '35.'), 60); esp.frustumCulled = false; o.add(m, b, esp);
  const M4 = new THREE.Matrix4(), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  o.userData.mueve = t => {
    const f = (t * .001 / 7) % 1, crece = sm(0, .28, f) * (1 - sm(.80, 1, f)), av = -3.2 + f * 5.2, L = 7.5; let bu = 0;
    const tubo = u => sm(.24, .40, f - Math.abs(u - .3) * .34) * (1 - sm(.84, .98, f)), alto = u => 1.05 * crece * Math.sin(Math.PI * u) ** .55 * (1 - .25 * sm(.7, 1, f));
    for (let u = 0; u < NU; u++) { const s = u / (NU - 1), q = tubo(s), h = alto(s), x = (s - .5) * L, on = Math.sin(s * 23 + t * .002) * .03; for (let k = 0; k < K; k++) { const i = (u * K + k) * 3; P[i] = x; P[i + 1] = (B[k][1] + (A[k][1] - B[k][1]) * q + (k > 2 && k < 9 ? on * q : 0)) * h + .01; P[i + 2] = av + (B[k][0] + (A[k][0] - B[k][0]) * q) * (.35 + .65 * h); } }
    g.attributes.position.needsUpdate = true; const v = sm(.30, .82, f), ub = .34 + v * .36, h = alto(ub); b.visible = f > .2 && f < .9; bu = ub; b.position.set((bu - .5) * L, .30 * h + .05, av + .16 * (.35 + .65 * h)); b.rotation.set(-.12 + .25 * Math.sin(t * .004), -Math.PI / 2 + .25 * Math.sin(t * .003), .75, 'YXZ');
    for (let i = 0; i < 60; i++) { const s = azar(i * 3.3), q = tubo(s) * alto(s), r = (t * .0011 + azar(i)) % 1, e = q * (.35 + 1.0 * Math.sin(r * Math.PI)) * (.7 + azar(i * 7)); esp.setMatrixAt(i, M4.makeScale(e + 1e-4, e + 1e-4, e + 1e-4).setPosition((s - .5) * L, .06 + Math.sin(r * Math.PI) * .42 * q, av + .55 + r * .55)); } esp.instanceMatrix.needsUpdate = true;
  };
  o.position.set(lonX(-15.654), .02, latZ(28.16615)); o.rotation.y = -.12; return o;
}

// Gran cubierta blanca que protege el yacimiento de la Cueva Pintada (contorno tomado de la ortofoto)
export function cubierta(R) {
  const p = [[215.78, 15.35], [214.71, 18.36], [213.41, 19.0], [211.9, 23.94], [217.08, 24.37], [219.67, 24.8], [222.69, 24.37], [219.02, 20.29], [218.59, 17.29], [216.43, 15.14]], h = p.map(([x, z]) => R.muestra(x, z)), y = Math.max(...h) + .34, g = [];
  g.push(lamina(p.map(([x, z]) => [x, -z]), .07, '#fdfdfb', q => { q.rotateX(-Math.PI / 2); q.translate(0, y, 0); }));
  p.forEach(([x, z], i) => { const cx = 217.4 + (x - 217.4) * .95, cz = 20.6 + (z - 20.6) * .95, a = R.muestra(cx, cz) - .05; g.push(cil(.035, .035, y - a, cx, a, cz, '#c9ced2', 6)); const [X, Z] = p[(i + 1) % p.length], L = Math.hypot(X - x, Z - z); g.push(caja(L, .05, .05, (x + X) / 2, y - .05, (z + Z) / 2, '#b9c2c8', Math.atan2(-(Z - z), X - x))); });
  for (let i = 0; i < 9; i++) { const z = 16.4 + i * .95, a = 214.3 - i * .25 + (z > 19 ? -.0 : .6), b = 217.6 + i * .42; g.push(caja(b - a, .02, .05, (a + b) / 2, y + .07, z, '#dfe5e8')); }
  return pieza(g, '36.', { flatShading: true });
}
