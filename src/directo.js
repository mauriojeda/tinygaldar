// Tráfico real: pregunta a /api/aviones y /api/barcos, y mueve cada uno entre dato y dato según su rumbo y velocidad.
import * as THREE from 'three';
import { LX, LZ, lonX, latZ } from './base.js';
import { avion, barco } from './piezas.js';

const LINEAS = { IBB: ['Binter', '#2f9b57'], NAY: ['Binter', '#2f9b57'], CNF: ['Canaryfly', '#f2b632'], RYR: ['Ryanair', '#1f4fa3'], VLG: ['Vueling', '#ffcc00'], IBE: ['Iberia', '#c8202f'], IBS: ['Iberia Express', '#c8202f'], AEA: ['Air Europa', '#2f6fc4'], EXS: ['Jet2', '#d8262f'], TOM: ['TUI', '#5aa9dd'], TUI: ['TUI', '#5aa9dd'], BLX: ['TUI', '#5aa9dd'], TFL: ['TUI', '#5aa9dd'], SAS: ['SAS', '#1d3f8f'], TAP: ['TAP', '#2d9a47'], NOS: ['Neos', '#2f8fd0'], CND: ['Corendon', '#e2382c'], CFG: ['Condor', '#f2b632'], EZY: ['easyJet', '#ff7a1a'], EJU: ['easyJet', '#ff7a1a'], NSZ: ['Norwegian', '#d8262f'], NOZ: ['Norwegian', '#d8262f'], FIN: ['Finnair', '#1b2f7a'], EDW: ['Edelweiss', '#d8262f'], EWG: ['Eurowings', '#a3195b'], WZZ: ['Wizz Air', '#c6007e'], WMT: ['Wizz Air', '#c6007e'], TRA: ['Transavia', '#2dab4f'], BAW: ['British Airways', '#1d3f8f'], AAL: ['American', '#1d3f8f'], KLM: ['KLM', '#3aa7dd'], DLH: ['Lufthansa', '#12275a'], AFR: ['Air France', '#1d3f8f'], CNA: ['Escuela de vuelo', '#ee4527'], AME: ['Ejército del Aire', '#6c7480'], SWT: ['Swiftair', '#1d3f8f'], HTI: ['Salvamento', '#ff7a1a'] };
export const compania = v => LINEAS[(v || '').slice(0, 3)] || ['', '#ee4527'];

// Barcos: red abierta Open Waters AIS, sin clave. La consulta sale del navegador de cada visitante.
const BARCOS = 'https://ais.openwaters.io/v1/vessels?bbox=27.95,-16.15,28.55,-15.50&max_age=60m&max_age_moving=30m';
const num = v => typeof v === 'number' && isFinite(v) ? v : null, hora = v => { const n = typeof v === 'number' ? (v < 1e11 ? v * 1000 : v) : Date.parse(v); return isFinite(n) ? n : Date.now(); };
const buque = f => { const p = f.properties || {}, c = f.geometry?.coordinates; if (!c || p.kind && p.kind !== 'vessel' || num(c[0]) === null) return null; const cog = num(p.cog), hdg = num(p.heading), curso = cog !== null && cog < 360 ? cog : hdg !== null && hdg < 360 ? hdg : 0, L = num(p.length) || (num(p.to_bow) || 0) + (num(p.to_stern) || 0); return { id: p.mmsi || f.id, nombre: (p.name || '').trim(), tipo: num(p.type) || 0, lat: c[1], lon: c[0], vel: num(p.sog) !== null && p.sog < 102 ? Math.round(p.sog * 10) / 10 : 0, curso, rumbo: hdg !== null && hdg < 360 ? hdg : curso, eslora: L || undefined, hora: hora(p.position_at ?? p.seen) }; };
const textos = a => { const l = new Set(), ve = v => { if (typeof v === 'string') l.add(v.trim()); else if (v && typeof v === 'object') { const t = v.attribution || v.text || v.credit; if (typeof t === 'string') l.add(t.trim()); else Object.values(v).forEach(ve); } }; ve(a); return [...l].filter(t => t.length > 6 && !/^https?:\S+$/.test(t)).slice(0, 8); };

export class Directo {
  constructor(esc, avisa) { this.o = new THREE.Group(); esc.add(this.o); this.avisa = avisa; this.av = new Map(); this.ba = new Map(); this.estado = { aviones: null, barcos: null }; this.t = {}; this.creditos = []; this.rellena(); document.addEventListener('visibilitychange', () => { if (!document.hidden) this.rellena(); }); }
  rellena() { this.pide('aviones', 12000); this.pide('barcos', 60000); }
  async pide(q, cada) {
    clearTimeout(this.t[q]); if (document.hidden) return; let sig = cada;
    try {
      const r = await fetch(q === 'aviones' ? '/api/aviones' : BARCOS, { signal: AbortSignal.timeout(20000) }); if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) throw Error(r.status); const j = await r.json();
      if (q === 'barcos') { this.creditos = textos(j.attribution); this.mete(this.ba, (j.features || []).map(buque).filter(Boolean), Date.now(), b => barco(b.tipo || 0, b.eslora)); this.estado.barcos = 'ok'; }
      else if (j.ok) { this.estado.aviones = 'ok'; this.mete(this.av, j.aviones, j.hora, a => avion(a.tipo || '', compania(a.vuelo)[1])); } else this.estado.aviones = 'error';
    } catch { this.estado[q] = 'error'; sig = cada * 3; }
    this.avisa(); this.t[q] = setTimeout(() => this.pide(q, cada), sig);
  }
  mete(M, lista, hora, crea) {
    const vistos = new Set(), ya = performance.now(), retraso = Math.max(0, Math.min((Date.now() - hora) / 1000, 60));
    for (const d of lista) { const id = d.id; vistos.add(id); let e = M.get(id); if (!e) { e = { m: crea(d), nuevo: 1 }; this.o.add(e.m); M.set(id, e); } e.d = d; e.t0 = ya; e.edad = M === this.av ? (d.edad || 0) + retraso : Math.max(0, (Date.now() - (d.hora || hora)) / 1000); }
    for (const [id, e] of M) if (!vistos.has(id)) { this.o.remove(e.m); M.delete(id); }
  }
  // fuera de la maqueta se acercan al borde, en su dirección real
  encaja(x, z) { const q = Math.max(Math.abs(x) / (LX / 2), Math.abs(z) / (LZ / 2)); if (q <= 1) return [x, z, false]; const k = (1 + .30 * (1 - Math.exp(-(q - 1) / 2.5))) / q; return [x * k, z * k, true]; }
  mueve(t, dt, D, agua) {
    this.o.visible = !agua; if (agua) return; const s = 1 - Math.exp(-dt * .0016);
    for (const [M, esAv] of [[this.av, 1], [this.ba, 0]]) for (const e of M.values()) {
      const d = e.d, seg = Math.min(e.edad + (t - e.t0) / 1000, esAv ? 90 : 900), r = (esAv ? d.rumbo : d.curso ?? d.rumbo) * Math.PI / 180, v = (esAv ? d.vel / 3.6 : d.vel * .5144) / 10 * seg, X = lonX(d.lon) + Math.sin(r) * v, Z = latZ(d.lat) - Math.cos(r) * v;
      const [x, z, fuera] = this.encaja(X, Z), y = esAv ? 9 + 150 * (1 - Math.exp(-Math.max(d.alt, 0) / 3600)) : fuera ? 0 : .02, p = e.m.position; e.fuera = fuera; e.km = Math.hypot(X, Z) / 100;
      if (e.nuevo) { p.set(x, y, z); e.nuevo = 0; } else { p.x += (x - p.x) * s; p.y += (y - p.y) * s; p.z += (z - p.z) * s; }
      const g = -(d.rumbo || 0) * Math.PI / 180; e.m.rotation.set(esAv ? THREE.MathUtils.clamp((d.sube || 0) / 600, -.2, .2) : Math.sin(t * .001 + x) * .02, g, esAv ? 0 : Math.sin(t * .0013 + z) * .04, 'YXZ');
      if (esAv) { e.m.scale.setScalar(THREE.MathUtils.clamp(D * .024, 3, 24)); for (const h of e.m.userData.helices) h.rotation.z = t * .04; } else { e.k ??= e.m.scale.x; e.m.scale.setScalar(Math.max(e.k * (fuera ? .8 : 1), THREE.MathUtils.clamp(D * .023, 1, 28))); }
    }
  }
}
