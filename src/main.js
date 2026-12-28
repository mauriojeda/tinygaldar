import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { U, LX, LZ, Relieve, lonX, latZ } from './base.js';
import { Terreno, bloque, mar, fondo } from './relieve.js';
import { Teselas } from './teselas.js';
import { Acabado } from './acabado.js';
import { casas, piscinas } from './casas.js';
import * as P from './piezas.js';
import { Submarino } from './submarino.js';
import { Directo, compania } from './directo.js';
import { Oleaje, rumbo } from './oleaje.js';
import { ABRIGO } from './abrigo.js';
import { LUGARES, CATS, INMERSIONES, PECES, LINEAS, CREDITOS, T } from './lugares.js';
import { ICONOS } from './iconos.js';

const $ = s => document.querySelector(s), V3 = THREE.Vector3, movil = matchMedia('(pointer:coarse)').matches || innerWidth < 760, quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, prueba = location.hash.startsWith('#prueba');
const base = import.meta.env.BASE_URL, prog = f => { $('#carga s').style.width = f * 100 + '%'; }, crea = (e, c = '', h = '') => { const n = document.createElement(e); if (c) n.className = c; if (h) n.innerHTML = h; return n; };
let idioma = 'es'; try { idioma = localStorage.getItem('idioma') || ((navigator.language || 'es').startsWith('es') ? 'es' : 'en'); } catch { } if (!T[idioma]) idioma = 'es'; if (/[?&]en\b/.test(location.search)) idioma = 'en';
$('#carga span').textContent = T[idioma].carga;

async function trae(lista) {
  let hecho = 0; const tot = lista.reduce((a, l) => a + l[1], 0);
  return Promise.all(lista.map(async ([f, peso, tipo]) => {
    const r = await fetch(base + 'datos/' + f); if (!r.ok) throw Error(f + ' ' + r.status); const b = tipo ? await r.blob() : await r.arrayBuffer(); hecho += peso; prog(hecho / tot * .75);
    if (!tipo) return b; const t = new THREE.Texture(await createImageBitmap(b, { colorSpaceConversion: 'none' })); t.flipY = false; if (tipo === 'c') t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = tipo !== 'm'; t.minFilter = tipo === 'm' ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
  }));
}

function sfx(txt, tam, color) { // onomatopeyas dibujadas
  const c = crea('canvas', 'sfx'), k = c.getContext('2d'); c.width = 128 * txt.length + 40; c.height = 190; k.font = '128px ReggaeJP'; k.textBaseline = 'middle'; k.lineJoin = 'round';
  [...txt].forEach((l, i) => { k.save(); k.translate(20 + 128 * i + 64, 95 + (i % 2 ? 9 : -9)); k.rotate((i % 2 ? 1 : -1) * .07); k.textAlign = 'center'; k.lineWidth = 26; k.strokeStyle = '#17131f'; k.strokeText(l, 0, 0); k.lineWidth = 12; k.strokeStyle = '#fff'; k.strokeText(l, 0, 0); k.fillStyle = color; k.fillText(l, 0, 0); k.restore(); });
  c.style.cssText = `position:absolute;left:0;top:0;height:${tam}px;opacity:0`; return c;
}

async function inicio() {
  const lienzo = $('#lienzo'), r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = false;
  const [rel, mal, cas, pis, pla, arb, baseC, normales, mascara, abrigo] = await trae([['relieve.bin', 1265], ['mallas.bin', 632], ['casas.bin', 1430], ['piscinas.bin', 6], ['platanos.bin', 240], ['arboles.bin', 57], [movil ? 'base-movil.webp' : 'base.webp', movil ? 400 : 1180, 'c'], ['normales.webp', 180, 'l'], ['mascara.webp', 124, 'm'], ['abrigo.webp', 11, 'm']]);
  await document.fonts.load('40px ReggaeJP', 'ザゴ').catch(() => { });
  const pausa = () => new Promise(f => setTimeout(f)), esc = new THREE.Scene(), R = new Relieve(rel, mal), cam = new THREE.PerspectiveCamera(26, 1, .5, 4000);
  U.baseC.value = baseC; U.mascara.value = mascara; U.alturas.value = R.textura();
  const tes = new Teselas(r, R, movil), ter = new Terreno(R, normales, movil), agua = mar(), lecho = fondo(), corte = bloque(R); esc.add(ter.o, corte, agua, lecho); prog(.8); await pausa();
  const ciudad = await casas(cas, movil, pausa); esc.add(ciudad, piscinas(pis)); prog(.92); await pausa();
  const aero = P.aerogeneradores(R), nub = P.nubes(), gav = P.gaviotas(), tubo = P.olaFronton(), PL = [new P.Plantas(pla, R, 'platano', movil ? 6000 : 22000), new P.Plantas(arb, R, 'arbol', movil ? 2500 : 9000)]; esc.add(P.iglesia(R), P.plaza(R), P.faro(R), P.cubierta(R), aero, nub, gav, tubo, ...PL.map(p => p.m)); prog(.97); await pausa();
  let sub = null; const mar_ = new Oleaje(abrigo.image, () => pintaOlas()); const directo = new Directo(esc, () => pintaVivo());

  // luz fija de media mañana
  const sol = new THREE.DirectionalLight('#fff1da', 2.95), hemi = new THREE.HemisphereLight('#bfe3f5', '#c2ab8c', 2.05), SC = sol.shadow.camera; sol.castShadow = true; sol.shadow.mapSize.setScalar(movil ? 2048 : 4096); sol.shadow.bias = -.0004; esc.add(sol, sol.target, hemi);
  const F = new Acabado(r, movil), ctl = new OrbitControls(cam, lienzo); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.zoomToCursor = true; ctl.autoRotateSpeed = .3; ctl.autoRotate = !quieto && !prueba; lienzo.addEventListener('contextmenu', e => e.preventDefault());

  // --- estado y cámara ---
  let buceo = false, vuelo = null, cat = null, elegido = null, panel = null, w, h, D = 800, dpr = 1, hundida = 0; const tope = movil ? Math.min(devicePixelRatio || 1, 2) : THREE.MathUtils.clamp(devicePixelRatio || 1, 1.5, 2); let dprMov = Math.min(tope, movil ? 1.6 : 1.75);
  const alto = () => innerWidth < innerHeight, general = () => buceo ? { t: new V3(-150, -4, -140), d: alto() ? 1500 : 800, az: -.72, po: .80 } : { t: new V3(alto() ? 0 : 26, 0, alto() ? 24 : 10), d: Math.min(2500, 1740 * Math.max(1, 1.62 * innerHeight / innerWidth)), az: -.62, po: .98 };
  const pone = (q, k = 0) => { ctl.target.copy(q.t); cam.position.setFromSphericalCoords(q.d, q.po, q.az).add(q.t); if (!k) ctl.update(); };
  function vuela(q, ms = 2000) { if (quieto || prueba) return pone(q); const o = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)); let az = q.az; while (az - o.theta > Math.PI) az -= 2 * Math.PI; while (az - o.theta < -Math.PI) az += 2 * Math.PI; const salto = ctl.target.distanceTo(q.t); vuelo = { a: { t: ctl.target.clone(), d: o.radius, az: o.theta, po: o.phi }, b: { ...q, az }, arco: Math.max(0, salto * .9 - Math.max(o.radius, q.d)), t0: performance.now(), ms: ms + Math.min(salto * 2, 900) }; }
  const limites = () => { ctl.minDistance = buceo ? 1.6 : 4; ctl.maxDistance = buceo ? 900 : 2600; ctl.maxPolarAngle = buceo ? 1.56 : 1.45; }; limites();

  // --- sitios ---
  const S = LUGARES.map(([id, c, la, lo, up, d, az, po, nes, tes_, nen, ten, x = {}]) => { const X = lonX(lo), Z = latZ(la), y = Math.max(R.muestra(X, Z, R.h), 0); return { id, c, p: new V3(X, y + up, Z), ojo: { t: new V3(X, y + Math.min(up * .5, 2), Z), d, az, po }, es: [nes, tes_], en: [nen, ten], x, icono: x.icono || c, la, lo }; });
  const M = INMERSIONES.map(([id, tipo, la, lo, prof, d, az, nes, tes_, nen, ten]) => { const X = lonX(lo), Z = latZ(la), y = R.fondo(X, Z); return { id, c: 'mar', p: new V3(X, Math.min(y + (id === 'tamaran' ? 4.2 : 2.6), -.2), Z), ojo: { t: new V3(X, y + (id === 'tamaran' ? 1.9 : id === 'pecio' ? .55 : .85), Z), d, az, po: tipo === 'cueva' || id === 'pecio' ? 1.5 : tipo === 'arco' ? 1.44 : 1.36 }, es: [nes, tes_], en: [nen, ten], x: { prof }, icono: tipo, la, lo }; });
  const L = () => T[idioma], txt = s => s[idioma];
  for (const s of [...S, ...M]) { const e = s.e = crea('button', s.x.grande ? 'grande' : '', ICONOS[s.icono] || ''); e.append(crea('span')); e.tabIndex = -1; e.onclick = () => ir(s); $('#rotulos').append(e); }

  function ir(s, abre = true) { ctl.autoRotate = false; elegido = s; if (s.c === 'mar' && !buceo) return cambiaMar(true, s); if (s.c !== 'mar' && buceo) return cambiaMar(false, s); vuela({ ...s.ojo, d: s.ojo.d * (alto() ? 1.55 : 1) }); if (abre) pintaFicha(); if (innerWidth < 1250) cierraPanel(); marca(); }
  const marca = () => document.querySelectorAll('.lista button[data-id]').forEach(b => b.setAttribute('aria-current', b.dataset.id === elegido?.id));
  function pintaFicha() {
    const f = $('#ficha'), s = elegido; f.hidden = !s; document.body.classList.toggle('con-ficha', !!s); if (!s) return; const l = L(), g = crea('div', 'acc'); f.replaceChildren(); const ar = crea('div', 'arriba'), h2 = crea('h2'), x = crea('button', 'x', '×'); h2.textContent = txt(s)[0]; x.setAttribute('aria-label', l.cerrar); x.onclick = () => { elegido = null; pintaFicha(); marca(); }; ar.append(h2, x); f.append(ar);
    if (s.x.grande) f.append(crea('div', '', ICONOS[s.icono])); const p = crea('p'); p.textContent = txt(s)[1]; f.append(p); if (ABRIGO[s.id]) estadoPlaya(f, s); if (s.x.prof) { const q = crea('p'); q.textContent = `${l.prof} ${s.x.prof} m. ${l.aprox}.`; f.append(q); } if (s.x.aprox) { const q = crea('p', 'nota'); q.style.margin = '0 0 10px'; q.textContent = l.aprox; f.append(q); }
    for (const n of s.x.lin || []) { const a = crea('a'); a.href = `https://guaguasglobal.com/lineas-horarios/linea/?id=${n}`; a.target = '_blank'; a.rel = 'noopener'; a.textContent = `${l.horario} ${n}`; g.append(a); }
    if (s.x.bucea) { const b = crea('button', 'agua-b'); b.textContent = l.bucear; b.onclick = () => ir(M[0]); g.append(b); }
    if (s.x.lineas) { const b = crea('button'); b.textContent = l.lineas; b.onclick = () => abrePanel('bus'); g.append(b); }
    if (!s.x.prof) { const a = crea('a'); a.href = 'https://www.google.com/maps/search/?api=1&query=' + (s.x.mapa ? encodeURIComponent(s.x.mapa) : `${s.la},${s.lo}`); a.target = '_blank'; a.rel = 'noopener'; a.textContent = l.mapa; g.append(a); } if (g.children.length) f.append(g);
  }

  // --- mareas y olas ---
  const met = (v, d = 1) => v.toLocaleString(idioma, { minimumFractionDigits: d, maximumFractionDigits: d }) + ' m', altura = v => v < .15 ? '0 m' : met(v), hhmm = t => new Intl.DateTimeFormat(idioma, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Atlantic/Canary' }).format(t), par = (t, c = '') => { const p = crea('p', c); p.textContent = t; return p; };
  const mareaTxt = m => { const l = L(); return m.quieta ? l.quieta[Math.abs(m.sig.t - Date.now()) < 21 * 60e3 ? (m.sig.alta ? 'P' : 'B') : (m.sig.alta ? 'B' : 'P')] : m.sube ? l.sube : l.baja; }, sigTxt = e => `${e.alta ? L().plea : L().baja_} ${hhmm(e.t)} (${met(e.h)})`;
  function estadoPlaya(f, s) {
    const l = L(), e = mar_.playa(s.id), m = mar_.marea(); if (!e) { if (mar_.estado === 'error') f.append(par(l.sinMar, 'nota')); return; }
    const c = crea('div', 'mar-e n' + e.n), b = crea('b'), q = crea('span'); b.textContent = l.estado[e.n]; q.textContent = `${altura(e.h)}${e.h > .3 && e.T ? ` · ${l.cada} ${Math.round(e.T)} s · ${l.del} ${rumbo(e.d, idioma)}` : ''}`; c.append(b, q); f.append(c);
    if (m) f.append(par(`${mareaTxt(m)}. ${sigTxt(m.sig)}.`, 'marea-l'));
    const av = [e.n >= 3 && s.id !== 'fronton' && l.fuerte, s.x.pozas && e.n >= 1 && m && m.h > mar_.media + .35 && l.pozas, e.n >= 1 && e.n < 3 && e.T >= 13 && l.fondoL].filter(Boolean); if (av[0]) f.append(par(av[0], 'ojo'));
    const g = crea('div', 'barras'), t0 = Math.ceil(Date.now() / 3600e3) * 3600e3; g.setAttribute('role', 'img'); const serie = []; for (let i = 0; i < 8; i++) { const t = t0 + i * 3 * 3600e3, k = mar_.playa(s.id, t); if (!k) break; const d = crea('div'), x = crea('i', 'n' + k.n), n = crea('small'); x.style.height = Math.min(46, 4 + k.h * 15) + 'px'; n.textContent = hhmm(t).slice(0, 2) + 'h'; d.title = `${hhmm(t)} · ${altura(k.h)}`; d.append(x, n); g.append(d); serie.push(d.title); } g.setAttribute('aria-label', l.proximas + ': ' + serie.join(', ')); const h = crea('small', 'tit'); h.textContent = l.proximas; f.append(h, g, par(l.avisoMar, 'nota'));
  }
  function curva() { // marea de las próximas horas
    const W = 288, H = 104, t0 = Date.now() - 3 * 3600e3, t1 = t0 + 24 * 3600e3, X = t => (t - t0) / (t1 - t0) * W, lo = mar_.media - 1.35, hi = mar_.media + 1.35, Y = v => 84 - (v - lo) / (hi - lo) * 58; let d = ''; for (let i = 0; i <= 96; i++) { const m = mar_.marea(t0 + (t1 - t0) * i / 96); if (m) d += `${d ? 'L' : 'M'}${X(t0 + (t1 - t0) * i / 96).toFixed(1)} ${Y(m.h).toFixed(1)}`; } if (!d) return ''; const m = mar_.marea(), xa = X(Date.now());
    return `<svg class="curva" viewBox="0 0 ${W} ${H}" role="img" aria-label="${mareaTxt(m)}. ${sigTxt(m.sig)}. ${m.luego ? sigTxt(m.luego) : ''}"><path d="${d}L${W} 104L0 104z" fill="#8fdcf0"/><path d="${d}" fill="none" stroke="#17131f" stroke-width="2.5"/><path d="M${xa} 8V104" stroke="#d93a1c" stroke-width="2" stroke-dasharray="4 3"/><circle cx="${xa}" cy="${Y(m.h)}" r="5.500" fill="#d93a1c" stroke="#fffefb" stroke-width="2"/>${mar_.datos.marea.ext.filter(e => e.t > t0 + 9e5 && e.t < t1 - 9e5).map(e => `<text x="${Math.max(18, Math.min(W - 18, X(e.t)))}" y="${e.alta ? Y(e.h) - 7 : Y(e.h) + 15}" text-anchor="middle">${hhmm(e.t)}</text>`).join('')}</svg>`;
  }
  function pintaOlas() {
    mar_.pinta(); for (const s of S) if (ABRIGO[s.id]) { const e = mar_.playa(s.id), sp = s.e.lastChild; sp.querySelector('i')?.remove(); if (e) { const i = crea('i', 'alt n' + e.n); i.textContent = altura(e.h); sp.append(' ', i); } s.a = 0; }
    const e = mar_.playa('fronton'); tubo.userData.h = e ? e.h : null; if (panel === 'olas') abrePanel('olas'); if (elegido && ABRIGO[elegido.id]) pintaFicha();
  }

  // --- panel de la derecha ---
  const llano = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const cierraPanel = () => { panel = null; cat = null; $('#panel').hidden = true; document.body.classList.remove('con-panel'); $('#vivo').setAttribute('aria-expanded', 'false'); marcaCats(); };
  const marcaCats = () => document.querySelectorAll('#cats button').forEach(b => b.setAttribute('aria-expanded', b.dataset.c === panel));
  function abrePanel(c, foco) {
    panel = c; cat = CATS[c] ? c : null; const l = L(), p = $('#panel'); p.hidden = false; document.body.classList.add('con-panel'); if (innerWidth < 760) { elegido = null; pintaFicha(); } p.replaceChildren(); const cab = crea('div', 'cab'), h2 = crea('h2'), x = crea('button', 'x', '×'), ul = crea('ul', 'lista'); h2.textContent = CATS[c]?.[idioma] || (c === 'vivo' ? l.directo : l.datos); x.setAttribute('aria-label', l.cerrar); x.onclick = cierraPanel; cab.append(h2, x); p.append(cab); marcaCats(); $('#vivo').setAttribute('aria-expanded', c === 'vivo');
    const nota = t => { const n = crea('p', 'nota'); n.textContent = t; p.append(n); }, sub_ = t => { const n = crea('li', 'sub'); n.textContent = t; ul.append(n); };
    const fila = (icono, a, b, f, id) => { const li = crea('li'), q = crea('button', '', icono), s = crea('span'), t = crea('b'); t.textContent = a; s.append(t); if (b) { const m = crea('small'); m.textContent = b; s.append(m); } q.append(s); q.onclick = f; if (id) q.dataset.id = id; li.append(q); ul.append(li); };
    if (c === 'datos') { nota(l.datosTxt); sub_(l.fuentes); for (const [es, u, en] of CREDITOS) { const li = crea('li'), a = crea('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = idioma === 'en' ? en : es; li.append(a); ul.append(li); } p.append(ul); return; }
    if (c === 'olas') {
      const m = mar_.marea(), f = mar_.fuera(0), caja = crea('div', 'cuerpo'); p.append(caja); if (!m && !f) { nota(mar_.estado === 'error' ? l.sinMar : '…'); return; }
      if (m) { const t = crea('div', 'gran'), a = crea('b'), b = crea('span'); a.textContent = mareaTxt(m); b.textContent = met(m.h); t.append(a, b); caja.append(t); caja.insertAdjacentHTML('beforeend', curva()); caja.append(par(`${sigTxt(m.sig)}${m.luego ? ` · ${sigTxt(m.luego)}` : ''}`)); }
      if (f) { const t = crea('div', 'gran'), a = crea('b'), b = crea('span'); a.textContent = l.fueraT; b.textContent = met(f.h); t.append(a, b); caja.append(t, par([`${l.olasDe[0].toUpperCase() + l.olasDe.slice(1)} ${met(f.h)} ${l.del} ${rumbo(f.d, idioma)}, ${l.cada} ${Math.round(f.t)} s`, f.viento != null && `${l.viento} ${l.del} ${rumbo(f.vd, idioma)} ${Math.round(f.viento)} km/h, ${l.rachas} ${Math.round(f.racha)}`, f.agua != null && `${l.aguaT} ${Math.round(f.agua)}\u00a0°C`].filter(Boolean).join('. ') + '.')); }
      const ps = S.filter(s => ABRIGO[s.id]).map(s => [s, mar_.playa(s.id)]).filter(q => q[1]).sort((a, b) => a[1].h - b[1].h); if (ps.length) sub_(l.porPlaya); for (const [s, e] of ps) fila(`<span class="chip n${e.n}">${altura(e.h)}</span>`, txt(s)[0], l.estado[e.n], () => ir(s), s.id); const li = crea('li', 'nota'); li.textContent = `${l.avisoMar} ${mar_.datos.marea?.fuente === 'IHM' ? l.mareaDe : l.mareaMod}`; ul.append(li); caja.append(ul); marca(); return;
    }
    if (c === 'vivo') {
      sub_(l.cielo); const av = [...directo.av.values()].sort((a, b) => a.km - b.km); if (!av.length) { const n = crea('li', 'nota'); n.textContent = directo.estado.aviones === 'ok' ? l.nadie : l.sinSenal; ul.append(n); } for (const e of av) fila(ICONOS.avion, `${compania(e.d.vuelo)[0]} ${e.d.vuelo || l.vuelo}`.trim(), `${Math.max(0, e.d.alt).toLocaleString(idioma)} m · ${e.d.vel} km/h · ${l.a} ${Math.round(e.km)} km`, () => mira(e));
      sub_(l.aguas); const ba = [...directo.ba.values()].sort((a, b) => a.km - b.km); if (!ba.length) { const n = crea('li', 'nota'); n.textContent = directo.estado.barcos === 'ok' ? l.nadie : l.sinSenal; ul.append(n); } for (const e of ba) fila(ICONOS.barco, e.d.nombre || l.anonimo, `${e.d.vel} ${l.nudos} · ${l.a} ${Math.round(e.km)} km`, () => mira(e)); if (ba.length) { const n = crea('li', 'nota'); n.textContent = ['Open Waters AIS (openwaters.io/ais)', ...directo.creditos].join(' · '); ul.append(n); } p.append(ul); return;
    }
    if (c === 'comer') nota(l.comerTxt);
    const bu = crea('div', 'busca'), inp = crea('input'); inp.type = 'search'; inp.placeholder = l.buscar; inp.setAttribute('aria-label', l.buscar); bu.append(inp); p.append(bu, ul);
    const lista = () => {
      ul.replaceChildren(); const q = llano(inp.value.trim()), casa = s => llano([...s.es, ...s.en].join(' ')).includes(q), pon = s => fila(ICONOS[s.icono] || ICONOS[s.c], txt(s)[0], q && s.c !== c ? CATS[s.c][idioma] : s.c === 'comer' ? txt(s)[1].replace(/\.$/, '') : s.x.prof ? `${s.x.prof} m` : s.c === 'playas' ? txt(s)[1].split('.')[0] : '', () => ir(s), s.id);
      const todos = [...S, ...M], hay = q ? todos.filter(casa).sort((a, b) => (b.c === c) - (a.c === c)) : todos.filter(s => s.c === c); hay.forEach(pon); if (q && !hay.length) { const n = crea('li', 'nota'); n.textContent = l.nada; ul.append(n); }
      if (c === 'bus' && !q) { sub_(l.lineas); const n = crea('li', 'nota'); n.textContent = l.busTxt; ul.append(n); for (const [k, t] of LINEAS) { const li = crea('li'), a = crea('a', '', `<span class="num">${k}</span>`), s = crea('span'); a.href = `https://guaguasglobal.com/lineas-horarios/linea/?id=${k}`; a.target = '_blank'; a.rel = 'noopener'; s.textContent = idioma === 'en' ? t.replace('(directo)', '(direct)') : t; a.append(s); li.append(a); ul.append(li); } }
      if (c === 'mar' && !q) { if (buceo) { sub_(l.fauna); const n = crea('li', 'nota'); n.textContent = l.faunaTxt; ul.append(n); } for (const [k, col, es, en] of buceo ? PECES : []) { fila(`<span class="punto" style="background:${col}"></span>`, idioma === 'en' ? en : es, '', () => miraPez(k)); } } marca();
    }; inp.oninput = lista; lista(); if (foco) inp.focus();
  }
  const mira = e => { ctl.autoRotate = false; elegido = null; pintaFicha(); if (innerWidth < 760) cierraPanel(); const s = e.m.scale.x; vuela({ t: e.m.position.clone(), d: Math.max(s * 9, 60), az: Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z), po: 1.12 }); };
  function miraPez(k) { const b = sub.bancos.find(b => b.userData.esp === k), a = sub.vivos.find(m => m.userData.e === k), id = k === 'jardinera' ? 'hundido' : null; const t = b ? b.userData.c.clone() : a ? a.userData.c.clone().add(new V3(0, a.userData.al * .8 + .1, 0)) : sub.en(id, -3.2, 0); elegido = null; pintaFicha(); if (innerWidth < 760) cierraPanel(); vuela({ t, d: b ? 4.6 : a?.userData.r ? 8 : 2.6, az: -1.8, po: a && !a.userData.r ? 1.05 : 1.32 }, 1500); }

  // --- superficie ↔ fondo ---
  function cambiaMar(v, destino) {
    if (!quieto && !prueba) { const o = $('#ola'); o.classList.remove('va'); void o.offsetWidth; o.classList.add('va'); }
    setTimeout(() => {
      if (v && !sub) { sub = new Submarino(R, movil); esc.add(sub.o); } buceo = v; U.buceo.value = v ? 1 : 0; lecho.visible = v; sub.o.visible = v; document.body.classList.toggle('agua', v); limites(); vuelo = null; ctl.autoRotate = false; r.shadowMap.needsUpdate = true; sombraDe = null;
      if (v) { const g = destino || null; if (g) { pone({ ...g.ojo, d: g.ojo.d * 3.2, po: 1.15 }); ir(g); } else { pone({ ...general(), d: general().d * 1.25 }); vuela(general()); elegido = null; pintaFicha(); } if (!destino || innerWidth >= 1250) abrePanel('mar'); }
      else { if (destino) { pone({ ...destino.ojo, d: destino.ojo.d * 4 }); ir(destino); } else { pone({ ...S.find(s => s.id === 'bucear').ojo, d: 200 }); vuela(general(), 2400); elegido = null; pintaFicha(); } cierraPanel(); } textos();
    }, quieto || prueba ? 0 : 430);
  }

  // --- textos ---
  function textos() {
    const l = L(); document.documentElement.lang = idioma; document.title = l.titulo; $('#hondura i').textContent = l.fondo; $('#vista').textContent = buceo ? l.costa : l.general; $('#firma span').textContent = l.hecho; $('#datos').textContent = l.datos; $('#idioma').textContent = l.idioma; $('#idioma').lang = idioma === 'es' ? 'en' : 'es'; lienzo.setAttribute('aria-label', l.titulo);
    const c = $('#cats'); c.setAttribute('aria-label', l.buscar); c.replaceChildren(); for (const k of ['museos', 'comer', 'playas', 'olas', 'bus', 'ver', 'mar']) { const b = crea('button', k === 'mar' ? 'mar' : '', ICONOS[k]), s = crea('span'); s.textContent = k === 'mar' ? (buceo ? l.salir : l.bucear) : CATS[k][idioma]; b.append(s); b.dataset.c = k; b.onclick = () => k === 'mar' ? cambiaMar(!buceo) : panel === k ? cierraPanel() : (abrePanel(k), encuadra(k)); c.append(b); }
    for (const s of [...S, ...M]) { s.e.lastChild.textContent = txt(s)[0]; s.a = 0; } for (const e of [...directo.av.values(), ...directo.ba.values()]) e.dv = null; pintaOlas(); marcaCats(); pintaVivo(); pintaFicha();
  }
  function encuadra(k) { if (buceo || k === 'ver') return; if (k === 'olas') k = 'playas'; const q = S.filter(s => s.c === k), caja = new THREE.Box3().setFromPoints(q.filter(s => k !== 'comer' && k !== 'museos' || s.lo > -15.658 && s.la < 28.15).map(s => s.p)), t = caja.getCenter(new V3()), g = caja.getSize(new V3()); ctl.autoRotate = false; vuela({ t, d: Math.max(38, Math.hypot(g.x, g.z) * (alto() ? 3.6 : 2.1)), az: k === 'playas' ? -2.3 : .35, po: k === 'playas' ? .85 : .82 }); }
  function pintaVivo() { const l = L(), a = directo.estado.aviones === 'ok' ? l.aviones(directo.av.size) : directo.estado.aviones ? l.sinA : '…', b = directo.estado.barcos === 'ok' ? l.barcos(directo.ba.size) : directo.estado.barcos ? (innerWidth < 760 ? '' : l.sinB) : '', v = $('#vivo'); v.innerHTML = '<i></i><span></span>'; v.lastChild.textContent = [a, b].filter(Boolean).join(' · '); v.title = l.directo; v.classList.toggle('mudo', directo.estado.aviones !== 'ok' && directo.estado.barcos !== 'ok'); if (panel === 'vivo') abrePanel('vivo'); }
  $('#idioma').onclick = () => { idioma = idioma === 'es' ? 'en' : 'es'; try { localStorage.setItem('idioma', idioma); } catch { } const p = panel; textos(); if (p) abrePanel(p); };
  $('#vivo').onclick = () => panel === 'vivo' ? cierraPanel() : abrePanel('vivo'); $('#datos').onclick = () => panel === 'datos' ? cierraPanel() : abrePanel('datos'); $('#vista').onclick = () => { elegido = null; pintaFicha(); marca(); if (buceo) abrePanel('mar'); else cierraPanel(); vuela(general()); ctl.autoRotate = !quieto && !buceo; };
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (elegido) { elegido = null; pintaFicha(); marca(); } else cierraPanel(); } });
  ctl.addEventListener('start', () => { vuelo = null; ctl.autoRotate = false; }); lienzo.addEventListener('wheel', () => { vuelo = null; ctl.autoRotate = false; }, { passive: true });

  // --- medida, sombras y rótulos ---
  let n = 0;
  const medida = d => { w = innerWidth; h = innerHeight; if (d) dpr = d; r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; centra(true);  F.medida(w, h, dpr); };
  let sombraDe = null, sombraT = -1e9;
  function sombras(t, parado) {
    if (buceo) return; const c = ctl.target, ra = THREE.MathUtils.clamp(D * .62, 26, 560); if (sombraDe && !(Math.hypot(c.x - sombraDe.x, c.z - sombraDe.z) > sombraDe.ra * (parado ? .12 : .3) || ra > sombraDe.ra * 1.25 || ra < sombraDe.ra * (parado ? .8 : .5)) || t - sombraT < 260 && t > sombraT) return;
    sombraT = t; sombraDe = { x: ra > 500 ? 0 : c.x, z: ra > 500 ? 0 : c.z, ra }; const y = Math.max(R.muestra(sombraDe.x, sombraDe.z), 0); sol.target.position.set(sombraDe.x, y, sombraDe.z); sol.position.copy(sol.target.position).addScaledVector(U.sol.value, 700); SC.left = SC.bottom = -ra; SC.right = SC.top = ra; SC.near = 80; SC.far = 1500; SC.updateProjectionMatrix(); sol.shadow.normalBias = ra * .00062; r.shadowMap.needsUpdate = true;
  }
  const hueco = { x: 0, y: 14 }, meta = { x: 0, y: 14 };
  function centra(ya) { // el punto de interés queda en el centro de lo que se ve libre entre fichas y paneles
    if (n % 20 === 1 || ya) { const f = $('#ficha'), p = $('#panel'), anc = w >= 760, fi = !f.hidden && f.getBoundingClientRect(), pa = !p.hidden && p.getBoundingClientRect(); meta.x = anc ? w / 2 - ((fi ? fi.right : 0) + (pa ? pa.left : fi ? $('#cats').getBoundingClientRect().left : w)) / 2 : 0; meta.y = anc ? 14 : fi ? h / 2 - (fi.top + 70) / 2 : pa ? h / 2 - (pa.top + 70) / 2 : 40; }
    const k = ya ? 1 : .09, x = hueco.x + (meta.x - hueco.x) * k, y = hueco.y + (meta.y - hueco.y) * k; if (ya || Math.abs(x - hueco.x) + Math.abs(y - hueco.y) > .05) { hueco.x = x; hueco.y = y; cam.setViewOffset(w, h, x, y, w, h); }
  }
  const v = new V3(), ono = [['ザザーン', 28.1668, -15.6555, 3, 54, '#2f8fd0', 0], ['ザザーン', 28.1580, -15.6660, 3, 46, '#2f8fd0', 3.1], ['ゴゴゴゴ', 28.1520, -15.6407, 14, 56, '#ee4527', 1.6], ['ザザーン', 28.1600, -15.7100, 3, 48, '#2f8fd0', 4.6]].map(([t, la, lo, up, tam, c, f]) => { const e = sfx(t, tam, c), x = lonX(lo), z = latZ(la); $('#rotulos').prepend(e); return { e, f, p: new V3(x, Math.max(R.muestra(x, z), 0) + up, z) }; });
  const tapado = p => { if (buceo) { for (let i = 1; i < 14; i++) { v.lerpVectors(p, cam.position, i / 15); if (R.fondo(v.x, v.z) > v.y) return true; } return false; } for (let i = 1; i < 30; i++) { v.lerpVectors(p, cam.position, (i / 30) ** 2 * .8); if (Math.abs(v.x) < LX / 2 && Math.abs(v.z) < LZ / 2 && R.muestra(v.x, v.z) > v.y) return true; } return false; };
  const estorbos = [], reb = { l: 0, r: 0, t: 0, b: 0 }, poneR = (s, mal, x, y) => { if (!mal) s.e.style.transform = `translate(${x | 0}px,${y | 0}px)`; if (s.mal !== mal) { s.mal = mal; s.e.style.opacity = mal ? 0 : 1; s.e.style.pointerEvents = mal ? 'none' : ''; } };
  function rotula(t) {
    if (n % 20 === 1) { estorbos.length = 0; for (const e of document.querySelectorAll('header,#hondura,#cats,#panel,#ficha,#pie>*')) { const c = e.getBoundingClientRect(); if (c.width) estorbos.push([c.left - 3, c.top - 3, c.right + 3, c.bottom + 3]); } reb.r = w - 4; reb.b = h - 6; reb.l = 0; reb.t = 4; }
    const cajas = estorbos.slice();
    const orden = (buceo ? M : S).filter(s => cat && !buceo ? (cat === 'olas' ? !!ABRIGO[s.id] : s.c === cat) : buceo || D < 95 && s.p.distanceTo(ctl.target) < D * .75 || s.x.clave && s.c === 'ver'); if (elegido && !orden.includes(elegido)) orden.unshift(elegido); orden.sort((a, b) => (b === elegido) - (a === elegido) || !!b.x.grande - !!a.x.grande || !!b.x.clave - !!a.x.clave); const son = new Set(orden);
    for (const s of buceo ? S : M) poneR(s, true); for (const s of buceo ? M : S) if (!son.has(s)) poneR(s, true);
    for (const s of orden) {
      v.copy(s.p).project(cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; s.a ||= s.e.offsetWidth; s.al ||= s.e.offsetHeight; const gr = s.al + 17, c = [x - s.a / 2 - 3, y - gr - 2, x + s.a / 2 + 3, y - 14]; if (n % 9 === 0 || s.tap === undefined) s.tap = tapado(s.p);
      const mal = v.z > 1 || c[0] < reb.l || c[2] > reb.r || c[1] < reb.t || y > reb.b || s.tap && s !== elegido || cajas.some(q => q[0] < c[2] && q[2] > c[0] && q[1] < c[3] && q[3] > c[1]); if (!mal) cajas.push(c); poneR(s, mal, x - s.a / 2, y - gr);
    }
    for (const [Mx, av] of [[directo.av, 1], [directo.ba, 0]]) for (const e of Mx.values()) {
      if (!e.e) { e.e = crea('button', 'tra'); e.e.tabIndex = -1; e.e.append(crea('b'), crea('small')); e.e.onclick = () => mira(e); $('#rotulos').append(e.e); } if (e.dv !== e.d) { e.dv = e.d; e.a = 0; e.e.children[0].textContent = av ? e.d.vuelo || L().vuelo : e.d.nombre || L().anonimo; e.e.children[1].textContent = av ? `${Math.max(0, e.d.alt).toLocaleString(idioma)} m` : `${e.d.vel} ${L().nudos}`; }
      v.copy(e.m.position); v.y += e.m.scale.x * .4; v.project(cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; e.a ||= e.e.offsetWidth; const c = [x - e.a / 2, y - 34, x + e.a / 2, y - 8], mal = buceo || v.z > 1 || c[0] < reb.l || c[2] > reb.r || c[1] < reb.t || y > reb.b || !!cat && panel !== 'vivo' || cajas.some(q => q[0] < c[2] && q[2] > c[0] && q[1] < c[3] && q[3] > c[1]); if (!mal) cajas.push(c); poneR(e, mal, x - e.a / 2, y - 33);
    }
    if (n % 60 === 0) for (const b of document.querySelectorAll('#rotulos .tra')) if (![...directo.av.values(), ...directo.ba.values()].some(e => e.e === b)) b.remove();
    for (const s of ono) { const k = (t * .001 / 6.4 + s.f / 6.4) % 1, on = !quieto && !buceo && !panel && !elegido && k < .5; if (!on) { if (s.v) s.e.style.opacity = 0; s.v = 0; continue; } s.v = 1; v.copy(s.p).project(cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h, e = THREE.MathUtils.clamp(900 / D, .62, 1.4) * (w < 760 ? .6 : 1) * (k < .05 ? k / .05 * 1.15 : 1 + .05 * Math.sin(k * 60)); s.e.style.opacity = v.z > 1 || y < 90 || y > h - 120 || x > reb.r - 60 || D < 60 ? 0 : Math.min(1, (.5 - k) * 9); s.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(-8deg) scale(${e})`; }
  }

  addEventListener('resize', () => medida()); medida(tope); textos(); pone(general());
  // --- bucle ---
  const cA = new THREE.Color('#5bbbe6').convertLinearToSRGB(), cB = new THREE.Color('#d8f1f7').convertLinearToSRGB(), mA = new THREE.Color('#0d5f86').convertLinearToSRGB(), mB = new THREE.Color('#042236').convertLinearToSRGB(), hA = new THREE.Color('#2b86b0').convertLinearToSRGB(), hB = new THREE.Color('#0b3a5c').convertLinearToSRGB(); const du = F.dib.uniforms, ant = { p: new V3(), q: new THREE.Quaternion() }; let tMov = 0, tPl = 0, tAnt = performance.now(), media = 16, saltado = 0, veces = 0, antes = 0, dprAntes = dprMov, fijo = false;
  function cuadro(t, dt) {
    n++; U.tiempo.value = quieto ? 3 : t * .001;
    if (vuelo) { const k = Math.min((performance.now() - vuelo.t0) / vuelo.ms, 1), s = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, { a, b } = vuelo; pone({ t: a.t.clone().lerp(b.t, s), d: Math.exp(Math.log(a.d) + (Math.log(b.d) - Math.log(a.d)) * s) + vuelo.arco * Math.sin(Math.PI * s), az: a.az + (b.az - a.az) * s, po: a.po + (b.po - a.po) * s }, 1); cam.lookAt(ctl.target); if (k >= 1) { vuelo = null; ctl.update(); } } else ctl.update();
    const c = ctl.target; c.x = THREE.MathUtils.clamp(c.x, -LX * .62, LX * .62); c.z = THREE.MathUtils.clamp(c.z, -LZ * .62, LZ * .62); c.y = buceo ? THREE.MathUtils.clamp(c.y, -17, .5) : THREE.MathUtils.clamp(c.y, 0, 165);
    const q = cam.position; if (Math.abs(q.x) < LX / 2 && Math.abs(q.z) < LZ / 2) { const s = buceo ? R.fondo(q.x, q.z) + .35 : Math.max(R.muestra(q.x, q.z, R.h), 0) + .5; if (q.y < s) { q.y = s; cam.lookAt(c); } }
    D = q.distanceTo(c); cam.near = buceo ? THREE.MathUtils.clamp(D * .03, .05, 4) : THREE.MathUtils.clamp(D * .04, .25, 20); cam.far = Math.max(1500, D * 3); centra(prueba); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.ojo.value.copy(q);
    const mov = ant.p.distanceToSquared(q) > 1e-6 * D * D * .02 || 1 - Math.abs(ant.q.dot(cam.quaternion)) > 1e-9; ant.p.copy(q); ant.q.copy(cam.quaternion); if (mov) tMov = t; const parado = t - tMov > 170 || prueba;
    // suelo nítido donde se mira
    if (n % 6 === 0 || prueba) tes.mira(c.x, c.z, 2 * Math.tan(cam.fov * Math.PI / 360) * D * 10 / (h * dpr) * (buceo ? 9 : 1), t - tMov > 90 || prueba || ctl.autoRotate); tes.pinta(prueba ? 99 : 3); ter.detalle(q, cam.fov / 26); sombras(t, parado);
    if (t - tPl > 300 || prueba) { tPl = t; const ra = buceo || D > 420 ? 0 : THREE.MathUtils.clamp(D * .8, 45, 210); for (const p of PL) { p.m.visible = ra > 0; if (ra && p.cerca(c.x, c.z, ra)) r.shadowMap.needsUpdate = true; } }
    if (!quieto) { aero.userData.gira.forEach((g, i) => g.rotation.z = t * .0011 + i); nub.children.forEach((m, i) => m.position.x = m.userData.x + Math.sin(t * .00005 + i) * 9); }
    nub.visible = !buceo && D > 1050; gav.visible = !buceo && D < 420; if (gav.visible) gav.children.forEach((b, i) => { const a = t * .0003 + b.userData.f; b.position.set(b.userData.c[0] + Math.cos(a) * (9 + i), 5 + i % 4 + Math.sin(a * 3), b.userData.c[1] + Math.sin(a) * 8); b.rotation.set(0, -a, .3 + Math.sin(t * .006 + i) * .2); });
    const ho = tubo.userData.h; tubo.visible = !buceo && D < 620 && (ho == null || ho > .5); if (tubo.visible) { tubo.scale.setScalar(ho == null ? 1 : THREE.MathUtils.clamp(ho / 1.9, .4, 1.4)); tubo.position.y = .02 + U.nivel.value; } agua.position.y = .02 + (buceo ? 0 : U.nivel.value); if (tubo.visible) tubo.userData.mueve(quieto ? 3900 : t + 2000); ciudad.visible = !(buceo && q.y < -.1); directo.mueve(t, dt, D, buceo); lecho.userData.foco.set(c.x, c.z); corte.visible = !(buceo && q.y < -.1);
    const bajo = buceo ? THREE.MathUtils.smoothstep(-q.y, -.2, .5) : 0; du.agua.value = bajo; du.tiempo.value = U.tiempo.value; du.c0.value.copy(buceo ? hA : cA).lerp(mA, bajo); du.c1.value.copy(buceo ? hB : cB).lerp(mB, bajo); if (buceo) { sub.mueve(t, q); if (bajo < .1) sub.nieve.visible = false; else if (sub.cerca) sub.nieve.visible = true; const m = bajo > .5 ? Math.max(0, Math.round(-R.muestra(c.x, c.z) * 10)) : 0; if (m !== hundida || $('#hondura').hidden) { hundida = m; $('#hondura').hidden = m < 1; $('#hondura b').textContent = m; } } else if (!$('#hondura').hidden) $('#hondura').hidden = true;
    F.pinta(esc, cam); rotula(t); return mov;
  }
  if (prueba) window.prueba = { S, M, ir: id => { const s = [...S, ...M].find(s => s.id === id); ir(s); }, mar: v => cambiaMar(v), panel: abrePanel, idioma: () => $('#idioma').click(), cam: q => pone({ t: new V3(...q.t), d: q.d, az: q.az, po: q.po }), general: () => pone(general()), pinta: t => cuadro(t, 16), tes, directo, mar_, pintaOlas, info: r.info, R, U };
  else {
    r.setAnimationLoop(t => {
      if (document.hidden) return; const dt = Math.min(t - tAnt, 200), calma = t - tMov > 170; if (calma && !vuelo && (saltado = !saltado) && dt < 30) return; tAnt = t; const mov = cuadro(t, dt);
      if (mov) { // si va lento baja la resolución mientras se mueve; si bajar no ayuda (pantalla o batería limitan), la devuelve
        media = media * .93 + dt * .07; if (!fijo && ++veces > 45) { veces = 0; if (antes && media > antes * .92) { dprMov = dprAntes; fijo = true; } else if (media > 23 && dprMov > 1.001) { antes = media; dprAntes = dprMov; dprMov = Math.max(1, dprMov * .84); } else if (media < 21) antes = 0; }
        if (dpr !== dprMov) medida(dprMov); } else if (calma && dpr !== tope) medida(tope);
    });
  }
  cuadro(performance.now(), 16); prog(1); $('#carga').classList.add('fin'); setTimeout(() => $('#carga').remove(), 700); document.documentElement.dataset.listo = 1;
  const id = location.hash.slice(1), destino = [...S, ...M].find(s => s.id === id); if (destino) ir(destino);
}
// Sin WebGL no hay maqueta, pero sí lo que importa hoy: marea, mar abierto y tráfico cercano
function sinMaqueta() {
  const l = T[idioma], caja = crea('p', 'resumen'); $('#carga').append(caja); let m, d; const hh = t => new Intl.DateTimeFormat(idioma, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Atlantic/Canary' }).format(t), n = v => v.toLocaleString(idioma, { maximumFractionDigits: 1 });
  const pinta = () => { const a = m?.marea(), f = m?.fuera(0), x = []; if (a) x.push(`${a.sube ? l.sube : l.baja}. ${a.sig.alta ? l.plea : l.baja_} ${hh(a.sig.t)} (${n(a.sig.h)} m)`); if (f) x.push(`${l.fueraT}: ${l.olasDe} ${n(f.h)} m ${l.del} ${rumbo(f.d, idioma)}, ${l.cada} ${Math.round(f.t)} s`); if (d?.estado.aviones === 'ok') x.push(l.aviones(d.av.size)); if (d?.estado.barcos === 'ok') x.push(`${l.barcos(d.ba.size)}${d.ba.size ? ': ' + [...d.ba.values()].map(e => e.d.nombre || l.anonimo).slice(0, 8).join(', ') : ''} (Open Waters AIS)`); caja.textContent = x.length ? x.join('. ') + '.' : ''; };
  const im = new Image(); im.onload = () => { m = new Oleaje(im, pinta); }; im.src = base + 'datos/abrigo.webp'; d = new Directo({ add() { } }, pinta);
}
inicio().catch(e => { console.error(e); $('#carga i')?.remove(); const s = $('#carga span'), hay = document.createElement('canvas').getContext('webgl2'); if (!hay) sinMaqueta(); if (s) s.textContent = idioma === 'en' ? (hay ? 'The model could not load. Reload the page to try again.' : 'This browser has WebGL 2 turned off, and the 3D model needs it. Try an up-to-date Chrome, Edge, Firefox or Safari.') : (hay ? 'La maqueta no ha podido cargarse. Recarga la página para intentarlo otra vez.' : 'Este navegador no tiene activado WebGL 2, que hace falta para ver la maqueta en 3D. Prueba con Chrome, Edge, Firefox o Safari actualizados.'); });
