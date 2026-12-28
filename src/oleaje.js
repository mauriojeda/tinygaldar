// Mareas y olas: une la marea oficial con la previsión de mar abierto y el abrigo real de cada playa.
import * as THREE from 'three';
import { U } from './base.js';
import { ABRIGO } from './abrigo.js';

const H = 3600e3, W = 298, A = 238, DIR = [210, 240, 270, 300, 330, 360, 390, 420];
const dif = (a, b) => { const d = Math.abs((a - b) % 360); return d > 180 ? 360 - d : d; }, gau = (d, s) => Math.exp(-.5 * (d / s) ** 2), mez = (a, b, k) => a + (b - a) * k;
const OESTE = new Set(['sardina', 'muelle', 'roquete', 'salgo', 'puntafaro', 'martorell', 'risco', 'arrastradero', 'lagarto', 'juncal']);
export const NIVELES = [.4, .9, 1.6, 2.6]; // metros que separan calma, olas pequeñas, olas, olas fuertes y mar muy fuerte
const TIPICO = [{ h: 1.1, d: 345, t: 10, s: 17 }, { h: .8, d: 30, t: 6, s: 30 }]; // solo para dibujar el mar mientras no hay datos

export class Oleaje {
  constructor(img, avisa) {
    this.avisa = avisa; this.datos = null; this.estado = null; this.media = 1.35; const c = document.createElement('canvas'); c.width = W * 4; c.height = A * 2; const k = c.getContext('2d', { willReadFrequently: true }); k.drawImage(img, 0, 0); const d = k.getImageData(0, 0, W * 4, A * 2).data;
    this.O = DIR.map((_, i) => { const o = new Float32Array(W * A), x0 = i % 4 * W, y0 = (i / 4 | 0) * A; for (let y = 0; y < A; y++) for (let x = 0; x < W; x++) o[y * W + x] = d[((y0 + y) * W * 4 + x0 + x) * 4] / 255; return o; });
    this.a = new Uint16Array(W * A); const t = this.tex = new THREE.DataTexture(this.a, W, A, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; U.oleaje.value = t; this.pinta(); this.pide(); setInterval(() => { if (!document.hidden) this.avisa(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - (this.t0 || 0) > 20 * 60e3) this.pide(); });
  }
  async pide() {
    clearTimeout(this.t); let sig = 20 * 60e3; try { const r = await fetch('/api/mar', { signal: AbortSignal.timeout(25000) }); if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw Error(r.status); const j = await r.json(); if (!j.ok) throw Error('sin datos'); this.pon(j); } catch { if (!this.datos) this.estado = 'error'; sig = 120e3; }
    this.t = setTimeout(() => this.pide(), sig); this.avisa();
  }
  pon(j) { this.datos = j; this.t0 = Date.now(); this.estado = 'ok'; const e = j.marea?.ext; if (e?.length) { const b = e.slice(0, e.length & ~1); this.media = b.reduce((s, m) => s + m.h, 0) / b.length; } this.pinta(); }
  // --- marea ---
  marea(t = Date.now()) {
    const e = this.datos?.marea?.ext; if (!e) return null; const i = e.findIndex(m => m.t > t); if (i < 1) return null; const a = e[i - 1], b = e[i], k = (1 - Math.cos(Math.PI * (t - a.t) / (b.t - a.t))) / 2;
    return { h: mez(a.h, b.h, k), sube: b.alta, sig: b, luego: e[i + 1], quieta: Math.min(t - a.t, b.t - t) < 20 * 60e3 };
  }
  // --- mar abierto ---
  fuera(p = 0, t = Date.now()) {
    const o = this.datos?.olas; if (!o) return null; const q = o.puntos[p] || o.puntos[0], f = Math.max(0, Math.min((t - o.desde) / H, q.wave_height.length - 1.001)), i = f | 0, v = k => { const a = q[k]?.[i], b = q[k]?.[i + 1]; return a == null ? null : /direction/.test(k) || b == null ? a : mez(a, b, f - i); };
    const c = [['swell_wave', 17], ['secondary_swell_wave', 17], ['wind_wave', 30]].map(([k, s]) => ({ h: v(k + '_height'), d: v(k + '_direction'), t: v(k + '_period'), s })).filter(c => c.h > .05 && c.d != null); if (!c.length && v('wave_height') != null) c.push({ h: v('wave_height'), d: v('wave_direction'), t: v('wave_period'), s: 22 });
    return { h: v('wave_height'), d: v('wave_direction'), t: v('wave_period'), agua: v('sea_surface_temperature'), viento: v('wind_speed_10m'), vd: v('wind_direction_10m'), racha: v('wind_gusts_10m'), c };
  }
  // --- lo que llega a cada playa ---
  playa(id, t = Date.now()) {
    const f = this.fuera(OESTE.has(id) ? 1 : 0, t), O = ABRIGO[id]; if (!f || !O) return null; let e = 0, mx = 0, T = 0, d = f.d;
    for (const c of f.c) { let s = 0, n = 0, s2 = 0, n2 = 0; for (let g = 0; g < 360; g += 10) { const q = g >= 200 ? g : g + 360, a = q <= 450 ? +O[(q - 200) / 10] / 9 : 0, w = gau(dif(g, c.d), c.s), w2 = gau(dif(g, c.d), 48); s += a * w; n += w; s2 += a * w2; n2 += w2; } const k2 = .86 * s / n + .14 * s2 / n2, q = c.h * c.h * k2; e += q; if (q > mx) { mx = q; T = c.t; d = c.d; } }
    const m = this.marea(t), h = Math.sqrt(e) * (1 + .1 * Math.max(-1, Math.min(1, m ? m.h - this.media : 0))), ef = h * (1 + Math.max(0, T - 10) * .035); return { h, T, d, n: NIVELES.filter(x => ef >= x).length, viento: f.viento, vd: f.vd };
  }
  // campo de altura de ola para el sombreador del mar
  pinta(t = Date.now()) {
    const f = [0, 1].map(p => this.fuera(p, t)?.c || TIPICO), sum = f.map(c => c.map(c => { const w = DIR.map(d => gau(dif(d, c.d), c.s > 20 ? 27 : 13)); let n = 0; for (let g = 0; g < 360; g += 30) n += gau(dif(g, c.d), c.s > 20 ? 27 : 13); return w.map(x => x / n * c.h * c.h); })).map(l => DIR.map((_, i) => l.reduce((s, w) => s + w[i], 0)));
    for (let y = 0, i = 0; y < A; y++) for (let x = 0; x < W; x++, i++) { const w = sum[x < 72 || x < 112 && y > 62 ? 1 : 0]; let e = 0; for (let d = 0; d < 8; d++) e += w[d] * this.O[d][i]; this.a[i] = THREE.DataUtils.toHalfFloat(Math.sqrt(e + .01)); } this.tex.needsUpdate = true;
    const c = f[0].reduce((a, b) => b.h * b.h * (b.t || 6) > a.h * a.h * (a.t || 6) ? b : a), r = c.d * Math.PI / 180; U.ola.value.set(-Math.sin(r), Math.cos(r), Math.max(5, c.t || 8), c.h); const m = this.marea(t); U.nivel.value = m ? Math.max(-.14, Math.min(.14, (m.h - this.media) / 10)) : 0;
  }
}
const ROSA = { es: ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'], en: ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'] };
export const rumbo = (d, l) => ROSA[l][Math.round(d / 22.5) % 16];
