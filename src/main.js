import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as W from './mundo.js';
import { Acabado } from './acabado.js';

const $ = s => document.querySelector(s), U = W.uniformes, movil = matchMedia('(pointer:coarse)').matches || innerWidth < 760, quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const base = import.meta.env.BASE_URL, prog = f => { $('#carga s').style.width = f * 100 + '%'; };
const LUGARES = [
  ['Iglesia de Santiago', 1493, 3079, 4.6, 33, 1.02, 1.12, 'Templo neoclásico levantado entre 1778 y 1826. Su fachada de dos torres mira a la plaza.'],
  ['Plaza de Santiago', 1562, 3078, 1.6, 26, .75, .95, 'El corazón del casco. En las Casas Consistoriales crece un drago documentado ya en 1718.'],
  ['Cueva Pintada', 1620, 3262, 2.4, 34, .25, 1.0, 'Museo y parque arqueológico sobre el poblado aborigen de Agáldar. La gran cubierta blanca protege el yacimiento.'],
  ['Calle Larga', 1760, 3027, 2, 30, .5, .98, 'La calle Capitán Quesada, que en Gáldar todos conocen como calle Larga. Lleva ese nombre oficial desde 1897.'],
  ['Pico de Gáldar', 3096, 2292, 4, 190, 2.45, 1.16, 'Cono volcánico de 434 metros, la antigua montaña de Ajódar. Marca la silueta de todo el noroeste.'],
  ['La Guancha', 1190, 1040, 1.6, 48, -1.1, 1.0, 'Necrópolis aborigen junto al mar, en El Agujero. Su gran túmulo se excavó en 1936.'],
  ['Caleta de Arriba', 2232, 735, 2, 52, 1.95, 1.05, 'Casas apretadas sobre una lengua de lava, con el Atlántico rompiendo a ambos lados.'],
  ['Bocabarranco', 600, 1560, 1.4, 66, -1.0, 1.05, 'La playa donde el barranco de Gáldar llega al mar.'],
];

async function trae(lista) {
  let hecho = 0; const tot = lista.reduce((a, l) => a + l[1], 0);
  return Promise.all(lista.map(async ([f, peso, tipo]) => {
    const r = await fetch(base + 'datos/' + f); if (!r.ok) throw Error(f + ' ' + r.status); const b = tipo ? await r.blob() : await r.arrayBuffer(); hecho += peso; prog(hecho / tot * .8);
    if (!tipo) return b; const t = new THREE.Texture(await createImageBitmap(b, { imageOrientation: 'flipY', colorSpaceConversion: 'none' })); t.flipY = false; if (tipo === 'c') t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
  }));
}

function rotuloSfx(txt, tam, color) {
  const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = 128 * txt.length + 40; c.height = 190; k.font = '128px ReggaeJP'; k.textBaseline = 'middle'; k.lineJoin = 'round';
  [...txt].forEach((l, i) => { k.save(); k.translate(20 + 128 * i + 64, 95 + (i % 2 ? 9 : -9)); k.rotate((i % 2 ? 1 : -1) * .07); k.textAlign = 'center'; k.lineWidth = 26; k.strokeStyle = '#17131f'; k.strokeText(l, 0, 0); k.lineWidth = 12; k.strokeStyle = '#fff'; k.strokeText(l, 0, 0); k.fillStyle = color; k.fillText(l, 0, 0); k.restore(); });
  c.className = 'sfx'; c.style.cssText = `position:absolute;left:0;top:0;height:${tam}px;opacity:0;will-change:transform`; return c;
}

async function inicio() {
  const lienzo = $('#lienzo'), r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = false;
  const [rel, inv, cas, pla, arb, orto, normales, mascara] = await trae([['relieve.bin', 1182], ['invernaderos.bin', 590], ['casas.bin', 92], ['platanos.bin', 90], ['arboles.bin', 30], [movil ? 'orto-movil.webp' : 'orto.webp', movil ? 980 : 3570, 'c'], ['normales.webp', 415, 'l'], ['mascaras.webp', 117, 'l']]);
  mascara.generateMipmaps = false; mascara.minFilter = THREE.LinearFilter; U.orto.value = orto; U.mascara.value = mascara;
  await document.fonts.load('40px ReggaeJP', 'ザゴ').catch(() => { });
  const esc = new THREE.Scene(), R = new W.Relieve(rel, inv);
  const cam = new THREE.PerspectiveCamera(26, 1, 4, 2600);
  const pausa = () => new Promise(f => setTimeout(f));
  esc.add(W.terreno(R, { orto, normales }, movil), W.bloque(R), W.mar()); prog(.86); await pausa();
  esc.add(W.casas(cas, R), W.iglesia(R)); prog(.93); await pausa();
  const PL = [W.plantas(pla, R, movil ? 6500 : 21000, 'platano'), W.plantas(arb, R, movil ? 2200 : 7000, 'arbol')]; esc.add(...PL);
  const nub = W.nubes(), aero = W.aerogenerador(R), bar = W.barcas(), gav = W.gaviotas(); esc.add(nub, aero, bar, gav); prog(1);

  const sol = new THREE.DirectionalLight('#fff', 3), hemi = new THREE.HemisphereLight('#bfe3f5', '#8a745c', 1); sol.castShadow = true;
  sol.shadow.mapSize.setScalar(movil ? 2048 : 4096); const sc = sol.shadow.camera; sc.left = sc.bottom = -262; sc.right = sc.top = 262; sc.near = 20; sc.far = 1100; sol.shadow.normalBias = .16; sol.shadow.bias = -.0004; esc.add(sol, sol.target, hemi);
  const F = new Acabado(r, movil), ctl = new OrbitControls(cam, lienzo); ctl.enableDamping = true; ctl.dampingFactor = .07; ctl.minDistance = 13; ctl.maxDistance = 1250; ctl.maxPolarAngle = 1.46; ctl.zoomToCursor = true; ctl.autoRotateSpeed = .35; ctl.autoRotate = !quieto;

  // --- luz según la hora ---
  const C = h => new THREE.Color(h), PASOS = [ // hora, sol, intensidad, cielo, suelo, hemi, alto, bajo
    [6, '#ff9d6b', .5, '#6f86b8', '#4a4250', .7, '#5b7fc0', '#ffc9a0'], [8, '#ffdcb4', 3, '#a9d3ee', '#8a745c', .95, '#6cc0e8', '#fbe9cf'], [12, '#fff6e6', 3.5, '#bfe3f5', '#9a8468', 1.05, '#5bbbe6', '#d8f1f7'],
    [16, '#ffedcc', 3.4, '#b5dcf2', '#94795a', 1, '#5bb6e2', '#e6f3ee'], [18.4, '#ffb067', 3, '#9db9dc', '#7d5f50', .85, '#5f9ad2', '#ffd3a1'], [19.7, '#ff6f45', 1.5, '#7f7fb5', '#5d4450', .75, '#4b5fae', '#ff9f78'], [20.8, '#8fa9ff', .55, '#4a5583', '#2a2a42', .62, '#1c2560', '#7a5f9a'], [23, '#c2cdf2', .7, '#46527c', '#2a2838', .6, '#0d1338', '#2d3c7c']];
  let hora = 10.5, modo = 1;
  function luz() {
    let i = 0; while (i < PASOS.length - 2 && hora > PASOS[i + 1][0]) i++; const a = PASOS[i], b = PASOS[i + 1], t = THREE.MathUtils.clamp((hora - a[0]) / (b[0] - a[0]), 0, 1), mx = k => C(a[k]).lerp(C(b[k]), t), nm = k => a[k] + (b[k] - a[k]) * t;
    const luna = hora > 20.4, g = luna ? 1.0 : (hora - 13.4) / 6.9 * Math.PI / 2, alt = luna ? .8 : Math.max(Math.cos(g) * 1.18, .1), az = luna ? -2.2 : g * 1.12; // este → sur → oeste
    U.sol.value.set(-Math.sin(az) * Math.cos(alt), Math.sin(alt), Math.cos(az) * Math.cos(alt)).normalize();
    sol.position.copy(U.sol.value).multiplyScalar(560); sol.color.copy(mx(1)); sol.intensity = nm(2); hemi.color.copy(mx(3)); hemi.groundColor.copy(mx(4)); hemi.intensity = nm(5) * 1.25; U.cielo.value.copy(mx(3));
    const no = THREE.MathUtils.smoothstep(hora, 19.1, 20.6); U.noche.value = no; F.dib.uniforms.noche.value = no; F.tono.uniforms.exp_.value = .98 + no * .5;
    F.tono.uniforms.c0.value.copy(mx(6)).convertLinearToSRGB(); F.tono.uniforms.c1.value.copy(mx(7)).convertLinearToSRGB();
    r.shadowMap.needsUpdate = true; $('#hora').value = hora; $('#reloj').textContent = `${hora | 0}:${String((hora % 1) * 60 | 0).padStart(2, '0')}`; document.documentElement.classList.toggle('noche', no > .5);
  }
  function acab() { F.dib.uniforms.modo.value = F.fin.uniforms.modo.value = modo; U.manga.value = modo; $('#modo').value = modo; document.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', Math.abs(b.dataset.m - modo) < .34)); }

  // --- cámara ---
  let vuelo = null; const V3 = THREE.Vector3;
  const general = () => { const v = innerWidth / innerHeight; return { t: new V3(v < .8 ? 14 : 6, 4, v < .8 ? 16 : 14), d: v < .8 ? 1130 : v < 1.25 ? 880 : 800, az: -.62, po: .99 }; };
  const pone = (q, k = 0) => { ctl.target.copy(q.t); cam.position.setFromSphericalCoords(q.d, q.po, q.az).add(q.t); if (!k) ctl.update(); };
  function vuela(q, ms = 1900) { const o = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)); let az = q.az; while (az - o.theta > Math.PI) az -= 2 * Math.PI; while (az - o.theta < -Math.PI) az += 2 * Math.PI; if (quieto) return pone(q); vuelo = { a: { t: ctl.target.clone(), d: o.radius, az: o.theta, po: o.phi }, b: { ...q, az }, t0: performance.now(), ms }; }
  const L = LUGARES.map(([n, px, pz, up, d, az, po, txt], i) => {
    const x = W.X(px), z = W.X(pz), y = R.muestra(x, z, R.h), p = new V3(x, y + up, z), ir = () => { ctl.autoRotate = false; vuela({ t: new V3(x, y + Math.min(up * .45, 1.8), z), d: innerWidth < innerHeight ? d * 1.6 : d, az, po }); $('#ficha h2').textContent = n; $('#ficha p').textContent = txt; $('#ficha').hidden = false; marca(i); };
    const b = document.createElement('button'); b.textContent = n; b.onclick = ir; $('#lugares').append(b); const e = document.createElement('button'); e.textContent = n; e.onclick = ir; e.tabIndex = -1; e.setAttribute('aria-hidden', 'true'); $('#rotulos').append(e); return { p, e, b };
  });
  const marca = i => L.forEach((l, k) => l.b.setAttribute('aria-pressed', k === i));
  const cierra = () => { $('#ficha').hidden = true; marca(-1); };
  $('#cerrar').onclick = cierra; $('#vista').onclick = () => { cierra(); vuela(general()); ctl.autoRotate = !quieto; };
  addEventListener('keydown', e => { if (e.key === 'Escape') cierra(); });
  ctl.addEventListener('start', () => { vuelo = null; ctl.autoRotate = false; });
  $('#modo').oninput = e => { modo = +e.target.value; for (const k of [0, 1, 2]) if (Math.abs(modo - k) < .06) modo = k; acab(); };
  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const a = modo, z = +b.dataset.m, t0 = performance.now(); const f = n => { const k = quieto ? 1 : Math.min((n - t0) / 500, 1); modo = a + (z - a) * k; acab(); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  $('#hora').oninput = e => { hora = +e.target.value; luz(); };

  // onomatopeyas: el mar rompe, el volcán ruge, el molino silba
  const S = [['ザザーン', 1330, 700, 3, 58, '#2f8fd0', 0], ['ザザーン', 640, 1330, 3, 50, '#2f8fd0', 3.1], ['ゴゴゴゴ', 3000, 2130, 13, 60, '#ee4527', 1.6], ['ヒュウ', 3600, 1250, 8, 44, '#17a37a', 4.4]].map(([t, px, pz, up, tam, c, f]) => { const e = rotuloSfx(t.replace('ウ', 'ュ'), tam, c), x = W.X(px), z = W.X(pz); $('#rotulos').prepend(e); return { e, f, p: new V3(x, Math.max(R.muestra(x, z), 0) + up, z) }; });

  let w, h, dpr = Math.min(devicePixelRatio, movil ? 1.5 : 1.4);
  const medida = () => { w = innerWidth; h = innerHeight; r.setPixelRatio(dpr); r.setSize(w, h, false); cam.aspect = w / h; cam.setViewOffset(w, h, 0, w < 760 ? 20 : 48, w, h); cam.updateProjectionMatrix(); F.medida(w, h, dpr); };
  addEventListener('resize', medida); medida(); luz(); acab(); pone(general());

  const v = new V3(), tapado = p => { for (let i = 1; i < 26; i++) { v.lerpVectors(p, cam.position, (i / 26) ** 2 * .7); if (Math.abs(v.x) < 181 && Math.abs(v.z) < 181 && R.muestra(v.x, v.z) > v.y) return true; } return false; };
  let n = 0, lento = 0, ant = performance.now();
  function rotula(t) {
    const cajas = []; const lejos = cam.position.distanceTo(ctl.target);
    for (const l of L) { v.copy(l.p).project(cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; l.a ??= l.e.offsetWidth; const caja = [x - l.a / 2 - 4, y - 50, x + l.a / 2 + 4, y - 18];
      const mal = v.z > 1 || x < 60 || x > w - 40 || y < 110 || y > h - 130 || cajas.some(c => c[0] < caja[2] && c[2] > caja[0] && c[1] < caja[3] && c[3] > caja[1]) || l.b.getAttribute('aria-pressed') === 'true' || (n % 6 === 0 ? (l.o = tapado(l.p)) : l.o);
      if (!mal) cajas.push(caja); l.e.style.transform = `translate(${x - l.a / 2}px,${y - 47}px)`; l.e.style.opacity = mal ? 0 : 1; l.e.style.pointerEvents = mal ? 'none' : ''; }
    for (const s of S) { const k = (t * .001 / 6.4 + s.f / 6.4) % 1, on = modo > .5 && !quieto && k < .5; if (!on) { if (s.v) s.e.style.opacity = 0; s.v = 0; continue; } s.v = 1; v.copy(s.p).project(cam); const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h, e = THREE.MathUtils.clamp(420 / lejos, .55, 1.5) * (w < 760 ? .6 : 1) * (k < .05 ? k / .05 * 1.15 : 1 + .05 * Math.sin(k * 60)); s.e.style.opacity = v.z > 1 || y < 100 ? 0 : Math.min(1, (.5 - k) * 9); s.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(-8deg) scale(${e})`; }
  }
  function cuadro(t, prueba) {
    n++; U.tiempo.value = quieto ? 3 : t * .001;
    if (vuelo) { const k = Math.min((t - vuelo.t0) / vuelo.ms, 1), s = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, { a, b } = vuelo; pone({ t: a.t.clone().lerp(b.t, s), d: Math.exp(Math.log(a.d) + (Math.log(b.d) - Math.log(a.d)) * s), az: a.az + (b.az - a.az) * s, po: a.po + (b.po - a.po) * s }, 1); cam.lookAt(ctl.target); if (k >= 1) { vuelo = null; ctl.update(); } } else ctl.update();
    v.copy(cam.position); const suelo = R.muestra(v.x, v.z) + 1.2; if (Math.abs(v.x) < 181 && Math.abs(v.z) < 181 && v.y < suelo) cam.position.y = suelo;
    ctl.target.x = THREE.MathUtils.clamp(ctl.target.x, -180, 180); ctl.target.z = THREE.MathUtils.clamp(ctl.target.z, -180, 180); ctl.target.y = THREE.MathUtils.clamp(ctl.target.y, 0, 56);
    if (!quieto) { aero.userData.gira.rotation.z = t * .0011; nub.children.forEach((c, i) => c.position.x = c.userData.x + Math.sin(t * .00005 + i) * 7); bar.children.forEach((b, i) => { b.position.y = .2 + Math.sin(t * .0013 + i) * .09; b.rotation.z = Math.sin(t * .001 + i) * .07; }); }
    gav.children.forEach((b, i) => { const a = t * .00022 + b.userData.f; b.position.set(b.userData.c[0] + Math.cos(a) * (12 + i), 7 + i % 4 + Math.sin(a * 3), b.userData.c[1] + Math.sin(a) * 9); b.rotation.set(0, -a, .3 + Math.sin(t * .006 + i) * .2); });
    nub.visible = cam.position.distanceTo(ctl.target) > 330; const D = cam.position.distanceTo(ctl.target); cam.near = Math.max(.8, D * .03); cam.updateProjectionMatrix(); F.fin.uniforms.foco.value = D; const fr = r.shadowMap.needsUpdate ? 1 : THREE.MathUtils.clamp(1.25 - D / 560, .3, 1); for (const m of PL) m.count = m.userData.todas * fr | 0; /* de lejos basta con la ortofoto */ F.fin.uniforms.fuerza.value = THREE.MathUtils.clamp(1.1 - D / 1400, .4, 1);
    F.pinta(esc, cam); rotula(t);
    if (!prueba) { const dt = t - ant; ant = t; if (n > 20 && dt < 400) { lento = lento * .95 + dt * .05; if (n % 40 === 0 && lento > 24 && dpr > .85) { dpr = Math.max(.85, dpr * .84); lento = 16; medida(); } } }
  }
  if (location.hash === '#prueba') window.prueba = { pinta: (t = 1000) => cuadro(t, 1), pon: q => { if (q.hora) hora = q.hora; if (q.modo != null) modo = q.modo; luz(); acab(); ctl.autoRotate = false; if (q.lugar != null) { const l = LUGARES[q.lugar], x = W.X(l[1]), z = W.X(l[2]); pone({ t: new V3(x, R.muestra(x, z, R.h) + Math.min(l[3] * .45, 1.8), z), d: innerWidth < innerHeight ? l[4] * 1.6 : l[4], az: l[5], po: l[6] }); } else if (q.cam) pone({ t: new V3(...q.cam.t), ...q.cam }); else pone(general()); }, info: r.info };
  else r.setAnimationLoop(t => { if (!document.hidden) cuadro(t); });
  cuadro(1000, 1); $('#carga').classList.add('fin'); setTimeout(() => $('#carga').remove(), 700); document.documentElement.dataset.listo = 1;
}
inicio().catch(e => { console.error(e); $('#carga i').remove(); $('#carga span').textContent = document.createElement('canvas').getContext('webgl2') ? 'La maqueta no ha podido cargarse. Recarga la página para intentarlo otra vez.' : 'Este navegador no tiene activado WebGL 2, que hace falta para ver la maqueta en 3D. Prueba con Chrome, Edge, Firefox o Safari actualizados.'; });
