// Gáldar en miniatura: 1 unidad = 10 metros. x = este, z = sur, y = altura.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const PX = 3840, LADO = 362.7, M = LADO / PX, EXAG = 1.22, BASE = -20;
const N = 769;
export const X = px => (px - PX / 2) * M;
const u = {                                   // uniformes compartidos
  tiempo: { value: 0 }, noche: { value: 0 }, manga: { value: 1 }, sol: { value: new THREE.Vector3() }, orto: { value: null },
  mascara: { value: null }, cielo: { value: new THREE.Color() },
};
export { u as uniformes };

// Cada material escribe también normal + id + distancia, para dibujar la tinta.
function conTinta(mat, id = '0.0', extra) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDist; varying vec3 vMundo;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vDist=-mvPosition.z;
        vec4 mm=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mm=instanceMatrix*mm;
        #endif
        vMundo=(modelMatrix*mm).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      layout(location=1) out highp vec4 gTinta;
      varying float vDist; varying vec3 vMundo;
      uniform float tiempo,noche,manga; uniform vec3 sol,cielo; uniform sampler2D orto,mascara;
      float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gTinta=vec4(normalize(normal).xy, ${id}, vDist);`);
    extra?.(s);
  };
  mat.customProgramCacheKey = () => id + (extra ? extra.toString().length + extra.toString().slice(0, 400) : '');
  return mat;
}

export class Relieve {
  constructor(buf, inv) {
    const a = new Uint16Array(buf); this.h = new Float32Array(N * N); this.g = new Float32Array(N * N);
    const g = new Uint8Array(inv);
    for (let i = 0; i < a.length; i++) { this.g[i] = (a[i] / 100 - 40) / 10 * EXAG; this.h[i] = this.g[i] + g[i] / 255 * .52; }
  }
  muestra(x, z, t = this.g) {
    let i = (x / LADO + .5) * N - .5, j = (z / LADO + .5) * N - .5;
    i = Math.min(Math.max(i, 0), N - 1.001); j = Math.min(Math.max(j, 0), N - 1.001);
    const a = i | 0, b = j | 0, f = i - a, k = j - b, q = b * N + a;
    return (t[q] * (1 - f) + t[q + 1] * f) * (1 - k) + (t[q + N] * (1 - f) + t[q + N + 1] * f) * k;
  }
}

export function terreno(R, tex, movil) {
  const paso = 2, n = (N - 1) / paso + 1, pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const x = (i / (n - 1) - .5) * LADO, z = (j / (n - 1) - .5) * LADO;
    pos.set([x, R.h[j * paso * N + i * paso], z], k * 3); uv.set([i / (n - 1), 1 - j / (n - 1)], k * 2);
  }
  const ix = new Uint32Array((n - 1) ** 2 * 6); let q = 0;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.set([a, a + n, a + 1, a + 1, a + n, a + n + 1], q); q += 6; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeVertexNormals();
  const m = conTinta(new THREE.MeshStandardMaterial({ map: tex.orto, normalMap: tex.normales, normalMapType: THREE.ObjectSpaceNormalMap, roughness: .95 }), 'idT', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 mk=texture2D(mascara,vMapUv).rgb; float luzU=mk.b; float idT=mk.r>.5?.12:(mk.g>.5?.2:0.);
      // grano fino al acercarse: la ortofoto da ~0,95 m por píxel
      float cerca=smoothstep(170.,25.,vDist);
      diffuseColor.rgb*=1.+cerca*(ruido(vMundo.xz*9.)*.5+ruido(vMundo.xz*31.)*.5-.5)*.28;
      if(mk.r>.5){ diffuseColor.rgb*=.93+.12*step(.12,fract((vMundo.x*.8+vMundo.z*.6)*1.4)); }
    `).replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(roughness,.12,step(.5,mk.g));roughnessFactor=mix(roughnessFactor,.45,step(.5,mk.r));`)
      .replace('#include <emissivemap_fragment>', `float far=smoothstep(.62,1.,ruido(vMundo.xz*.55)); totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.55,.2)*noche*luzU*(.35+far*2.6)*2.2;`);
  });
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}

// Corte de tierra: los cuatro costados del bloque, con coladas de basalto y picón
export function bloque(R) {
  const P = [], C = [], T = [], K = 200, lados = [[-1, 1, 0], [1, 1, 0], [-1, 0, 1], [1, 0, 1]];
  const pto = (l, t) => { const [s, a] = l, o = s * LADO / 2, v = (t - .5) * LADO; return a ? [v, o] : [o, v]; };
  for (const l of lados) for (let i = 0; i < K; i++) {
    const [x0, z0] = pto(l, i / K), [x1, z1] = pto(l, (i + 1) / K), y0 = R.muestra(x0 * .9999, z0 * .9999, R.h), y1 = R.muestra(x1 * .9999, z1 * .9999, R.h);
    const quad = (a0, a1, b0, b1, t) => { P.push(x0, a0, z0, x0, b0, z0, x1, b1, z1, x0, a0, z0, x1, b1, z1, x1, a1, z1); for (let k = 0; k < 6; k++) T.push(t); const n = l[1] ? [0, 0, l[0]] : [l[0], 0, 0]; for (let k = 0; k < 6; k++) C.push(...n); };
    quad(y0, y1, BASE, BASE, 0); if (y0 < 0 || y1 < 0) quad(.02, .02, Math.min(y0, 0), Math.min(y1, 0), 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('tipo', new THREE.Float32BufferAttribute(T, 1));
  const m = conTinta(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), '.3+vTipo*.1', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tipo;varying float vTipo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTipo=tipo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTipo;').replace('#include <map_fragment>', `
      float hx=vMundo.x+vMundo.z, y=vMundo.y+ruido(vec2(hx*.05,3.))*5.+ruido(vec2(hx*.3,9.))*.9;
      float c=floor(y/2.6), r=h21(vec2(c,7.)), f=fract(y/2.6);
      vec3 ro=mix(vec3(.16,.13,.12),vec3(.46,.24,.15),smoothstep(.45,.95,r)); ro=mix(ro,vec3(.55,.43,.3),step(.86,h21(vec2(c,3.))));
      ro*=.72+.5*ruido(vec2(hx*1.6,y*2.2)); ro*=mix(.55,1.,smoothstep(0.,.12,f)); ro*=1.-.35*step(.9,ruido(vec2(hx*.9,c*5.)));
      vec3 ag=mix(vec3(.02,.12,.2),vec3(.05,.42,.52),smoothstep(-3.,0.,vMundo.y));
      diffuseColor.rgb=mix(ro,ag,vTipo);`);
  });
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

export function mar() {
  const g = new THREE.PlaneGeometry(LADO, LADO, 1, 1); g.rotateX(-Math.PI / 2);
  const m = conTinta(new THREE.MeshStandardMaterial({ roughness: .2 }), '.5', s => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      vec2 uvm=vec2(vMundo.x,-vMundo.z)/${LADO.toFixed(1)}+.5;
      float t=tiempo; vec2 w=vMundo.xz;
      vec2 on=vec2(ruido(w*.55+vec2(t*.35,-t*.5)),ruido(w*.55+vec2(-t*.4,t*.3)))-.5;
      vec3 o=texture2D(orto,uvm+on*.0016).rgb; float esp=smoothstep(.16,.62,dot(o,vec3(.33)));
      // oleaje del norte que rompe hacia la costa
      float fr=ruido(w*1.1+vec2(0.,-t*.7))*.6+ruido(w*2.7-vec2(t*.3,t*.6))*.4;
      float espuma=esp*smoothstep(.22,.62,fr+esp*.38+.12*sin(t*1.1+w.y*.35));
      vec3 hondo=mix(vec3(.010,.085,.17),o*vec3(1.1,1.7,1.75)+vec3(0.,.075,.10),.74);
      diffuseColor.rgb=mix(hondo,vec3(.93,.98,1.),espuma);
      float bor=smoothstep(.93,1.,ruido(w*vec2(.45,1.3)+vec2(t*.1,-t*.45)))*(1.-esp); diffuseColor.rgb+=bor*.35;`)
      .replace('#include <normal_fragment_maps>', `
      vec2 ww=vMundo.xz; float e=.12; float amp=mix(.5,.12,smoothstep(60.,500.,vDist));
      #define OL(p) (ruido((p)*.9+vec2(tiempo*.5,-tiempo*.8))+.5*ruido((p)*2.3-vec2(tiempo*.6,tiempo*.7)))
      float a0=OL(ww),ax=OL(ww+vec2(e,0.)),az=OL(ww+vec2(0.,e));
      vec3 nw=normalize(vec3(-(ax-a0)/e*amp*.35,1.,-(az-a0)/e*amp*.35)); normal=normalize((viewMatrix*vec4(nw,0.)).xyz);`)
      .replace('#include <opaque_fragment>', `
      vec3 vd=normalize(vViewPosition); float fre=pow(1.-max(dot(vd,normal),0.),4.);
      outgoingLight+=cielo*fre*.55;
      #include <opaque_fragment>`);
  });
  const mesh = new THREE.Mesh(g, m); mesh.position.y = .02; mesh.receiveShadow = true; return mesh;
}

const FACHADAS = ['#fbf9f4', '#f9f7f2', '#f3eee2', '#f7f3ea', '#fbfaf7', '#f5ecd6', '#efdcae', '#e8c98c', '#dfae8a', '#cf8d6d', '#e6cfc0', '#b9c9b6', '#b4c7d1', '#e2bd6c', '#c9c4ba', '#b9654c'].map(c => new THREE.Color(c));
const azar = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

const FRAG_FACHADA = `
  vec3 idc=vec3(0.); float luz=0.;
  if(vPared.z>.5){
    float piso=floor(vPared.y/3.1), fy=fract(vPared.y/3.1)*3.1, vano=floor(vPared.x/2.7), fx=(fract(vPared.x/2.7)-.5)*2.7;
    float r=h21(vec2(vano+vId*91.,piso+vId*37.)), bajo=step(piso,.5);
    float an=mix(.55,.85,step(.94,r)*bajo), y0=mix(.95,.08,bajo*step(.42,r)), y1=2.35;
    float cab=step(y1+piso*3.1,vAlto-.3);
    float hueco=step(abs(fx),an)*step(y0,fy)*step(fy,y1)*step(r,.93)*cab;
    float marco=step(abs(fx),an+.16)*step(y0-.16,fy)*step(fy,y1+.16)*step(r,.93)*cab-hueco;
    float det=smoothstep(330.,120.,vDist);
    vec3 car=mix(vec3(.23,.13,.07),mix(vec3(.10,.22,.16),vec3(.13,.17,.2),step(.6,h21(vec2(vId,2.)))),step(.45,h21(vec2(vId,5.))));
    vec3 vid=mix(car,vec3(.07,.1,.13),step(abs(abs(fx)-an*.5),an*.38)*step(y0+.15,fy)*step(fy,y1-.15));
    float zoc=step(vPared.y,.8)*step(.5,h21(vec2(vId,9.)));
    diffuseColor.rgb*=1.-zoc*.45*det;
    diffuseColor.rgb*=1.-.12*ruido(vPared.xy*vec2(.7,.25)+vId*50.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vid,hueco*mix(.45,1.,det)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.91,.86),marco*det*.8);
    diffuseColor.rgb*=1.-.25*step(abs(fy-3.02),.08)*det;
    luz=hueco*step(.56,h21(vec2(vano*3.+vId*17.,piso+4.)));
  }else{
    diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(orto,vec2(vMundo.x,-vMundo.z)/${LADO.toFixed(1)}+.5).rgb*vec3(1.08,1.04,1.02),vPared.y);
  }`;
function materialCasas() {
  return conTinta(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88, side: THREE.DoubleSide }), 'vId', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pared;attribute float casa;varying vec3 vPared;varying float vId;varying float vAlto;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPared=pared.xyz;vAlto=pared.w;vId=casa;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPared;varying float vId;varying float vAlto;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_FACHADA)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=luz*noche*mix(vec3(1.,.62,.25),vec3(1.,.85,.6),h21(vec2(vId,vPared.x)))*1.9;');
  });
}

export function casas(buf, R) {
  const d = new Uint16Array(buf), P = [], NO = [], CO = [], PA = [], ID = []; let i = 0, n = 0;
  const v = (x, y, z, nx, ny, nz, c, a, b, t, h, id) => { P.push(x, y, z); NO.push(nx, ny, nz); CO.push(c.r, c.g, c.b); PA.push(a, b, t, h); ID.push(id); };
  const blanco = new THREE.Color('#e9e5dc');
  while (i < d.length) {
    const k = d[i++], pisos = d[i++], p = []; for (let j = 0; j < k; j++) { p.push(new THREE.Vector2(X(d[i]), X(d[i + 1]))); i += 2; } n++;
    if (THREE.ShapeUtils.area(p) < 0) p.reverse();
    let mn = 1e9, mx = -1e9; for (const q of p) { const h = R.muestra(q.x, q.y); mn = Math.min(mn, h); mx = Math.max(mx, h); }
    if (mx < .05) continue;
    mn = Math.max(mn, 0); const alto = pisos * 3.1 + .5 + azar(n) * .5, y0 = mn - .1, tej = Math.min(mx, mn + .5) + alto / 10 * EXAG, y1 = tej + .085, H = (tej - y0) * 10 / EXAG;
    const c = FACHADAS[(azar(n * 3.7) * azar(n * 1.3) ** .6 * FACHADAS.length) | 0], id = 1.003 + (n * 37 % 251) * .07; let s = 0;
    for (let j = 0; j < k; j++) {
      const a = p[j], b = p[(j + 1) % k], L = a.distanceTo(b); if (L < 1e-4) continue; const nx = (b.y - a.y) / L, nz = -(b.x - a.x) / L, s1 = s + L * 10, hp = (y1 - y0) * 10 / EXAG;
      const A = [a.x, y0, a.y, nx, 0, nz, c, s, 0, 1, H, id], B = [b.x, y0, b.y, nx, 0, nz, c, s1, 0, 1, H, id], C = [b.x, y1, b.y, nx, 0, nz, c, s1, hp, 1, H, id], D = [a.x, y1, a.y, nx, 0, nz, c, s, hp, 1, H, id];
      v(...A); v(...C); v(...B); v(...A); v(...D); v(...C); s = s1;
    }
    for (const t of THREE.ShapeUtils.triangulateShape(p, [])) for (const e of [t[0], t[2], t[1]]) v(p[e].x, tej, p[e].y, 0, 1, 0, blanco, 0, .86, 0, H, id);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NO, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(CO, 3)); g.setAttribute('pared', new THREE.Float32BufferAttribute(PA, 4)); g.setAttribute('casa', new THREE.Float32BufferAttribute(ID, 1));
  const m = new THREE.Mesh(g, materialCasas()); m.castShadow = m.receiveShadow = true; return m;
}

// --- piezas sueltas ---------------------------------------------------------
const tinte = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
const caja = (w, h, d, x, y, z, c, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x, y + h / 2, z); return tinte(g, c); };
const cil = (r0, r1, h, x, y, z, c, s = 16) => { const g = new THREE.CylinderGeometry(r1, r0, h, s); g.translate(x, y + h / 2, z); return tinte(g, c); };
const cupula = (r, x, y, z, c, e = 1) => { const g = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, e, 1); g.translate(x, y, z); return tinte(g, c); };
const pieza = (gs, id, o = {}) => { const m = new THREE.Mesh(mergeGeometries(gs), conTinta(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o }), id)); m.castShadow = m.receiveShadow = true; return m; };

// Templo de Santiago: tres naves, cúpula en el crucero y dos torres mirando a la plaza (este)
export function iglesia(R) {
  const cal = '#f3ecdc', cant = '#6f6a63', teja = '#b5604a', osc = '#2a211d', g = [], medio = (r, L, x, y, z, c) => { const k = new THREE.CylinderGeometry(r, r, L, 18, 1, false, 0, Math.PI); k.rotateX(Math.PI / 2); k.rotateZ(Math.PI / 2); k.rotateY(0); k.translate(x, y, z); return tinte(k, c); };
  g.push(caja(5.3, 1.25, 3.7, -.2, 0, 0, cal), caja(5.36, .1, 3.76, -.2, 1.25, 0, cant));
  for (const z of [-1.2, 0, 1.2]) { const r = z ? .52 : .66, y = z ? 1.3 : 1.55, k = new THREE.CylinderGeometry(r, r, 5.1, 20, 1, false, -Math.PI / 2, Math.PI); k.rotateZ(Math.PI / 2); k.rotateX(z ? 0 : 0); k.computeBoundingBox(); k.translate(-.2, y, z); g.push(tinte(k, teja)); }
  g.push(caja(5.1, .3, 1.36, -.2, 1.25, 0, cal));
  // crucero y cúpula
  g.push(caja(1.6, 1.0, 1.6, -1.3, 1.25, 0, cal), cil(.74, .74, .5, -1.3, 2.25, 0, cal, 20), cil(.79, .79, .07, -1.3, 2.73, 0, cant, 20), cupula(.74, -1.3, 2.78, 0, teja, .95), cil(.13, .13, .28, -1.3, 3.44, 0, cal, 8), cupula(.15, -1.3, 3.72, 0, cant));
  // fachada
  g.push(caja(.3, 2.05, 1.7, 2.5, 0, 0, cal), caja(.36, .09, 1.76, 2.5, 1.2, 0, cant), caja(.36, .09, 1.76, 2.5, 2.05, 0, cant));
  for (const z of [-.8, -.36, .36, .8]) g.push(caja(.1, 2.05, .1, 2.68, 0, z, cant));
  const fr = new THREE.CylinderGeometry(.95, .95, .3, 3, 1); fr.rotateZ(Math.PI / 2); fr.rotateX(Math.PI / 2); fr.scale(1, .42, 1); fr.translate(2.5, 2.32, 0); g.push(tinte(fr, cal));
  g.push(caja(.06, .78, .42, 2.66, 0, 0, osc), caja(.06, .42, .3, 2.66, 1.4, 0, osc)); for (const z of [-.58, .58]) g.push(caja(.06, .55, .24, 2.66, 0, z, osc));
  for (const z of [-1.42, 1.42]) {
    g.push(caja(1.0, 2.5, 1.0, 2.25, 0, z, cal), caja(1.08, .1, 1.08, 2.25, 1.22, z, cant), caja(1.1, .12, 1.1, 2.25, 2.45, z, cant), caja(.86, .82, .86, 2.25, 2.55, z, cal), caja(.98, .1, .98, 2.25, 3.35, z, cant));
    for (const [a, b] of [[.45, 0], [-.45, 0], [0, .45], [0, -.45]]) g.push(caja(a ? .06 : .3, .5, a ? .3 : .06, 2.25 + a, 2.68, z + b, osc));
    for (const [a, b] of [[.48, .48], [-.48, .48], [.48, -.48], [-.48, -.48]]) g.push(caja(.12, 2.5, .12, 2.25 + a, 0, z + b, cant));
    g.push(cil(.4, .36, .22, 2.25, 3.45, z, cal, 8), cupula(.38, 2.25, 3.67, z, teja, 1.1), cil(.03, .01, .4, 2.25, 4.05, z, cant, 5), caja(.05, .3, .2, 2.77, 1.6, z, osc));
  }
  const m = pieza(g, '20.'); const x = X(1493), z = X(3079); m.position.set(x, R.muestra(x, z) - .05, z); m.scale.set(1, 1.05, 1); return m;
}

export function aerogenerador(R) {
  const o = new THREE.Group(), x = X(3586), z = X(1322), t = pieza([cil(.2, .11, 5.6, 0, 0, 0, '#f4f4f2'), caja(.34, .32, .8, 0, 5.5, .1, '#f4f4f2')], '21.');
  const pala = i => { const g = new THREE.BoxGeometry(.2, 2.9, .05); g.translate(0, 1.5, 0); g.rotateZ(i * Math.PI * 2 / 3); return tinte(g, '#fbfbf9'); };
  const r = pieza([pala(0), pala(1), pala(2), tinte(new THREE.SphereGeometry(.2, 10, 8), '#f4f4f2')], '22.'); r.position.set(0, 5.66, -.42); r.castShadow = false;
  o.add(t, r); o.position.set(x, R.muestra(x, z) - .1, z); o.rotation.y = -.5; o.userData.gira = r; return o;
}

export function plantas(buf, R, tope, tipo) {
  const d = new Uint16Array(buf), n = Math.min(d.length / 2, tope); let g;
  if (tipo === 'platano') {
    const h = [cil(.035, .028, .24, 0, 0, 0, '#6b6a38', 5)], P = [], C = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + (i % 2) * .3, c = Math.cos(a), s = Math.sin(a), L = .26 + (i % 3) * .05, w = .055, v = [[0, .22, 0], [L * .55, .4 - (i % 2) * .05, w], [L * .55, .4 - (i % 2) * .05, -w], [L, .25, 0]], r = ([x, y, z]) => [x * c - z * s, y, x * s + z * c];
      for (const f of [[0, 1, 2], [2, 1, 3]]) for (const e of f) { P.push(...r(v[e])); const k = new THREE.Color(e === 3 ? '#a8b84a' : e ? '#5f8f34' : '#3c6a28'); C.push(k.r, k.g, k.b); }
    }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? .9 : .25 * Math.sign(P[i])), 3)); f.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); h.push(f); g = mergeGeometries(h);
  } else {
    const a = new THREE.IcosahedronGeometry(.27, 1); a.scale(1, .9, 1); a.translate(0, .48, 0); const b = new THREE.IcosahedronGeometry(.18, 0); b.translate(.15, .36, .08);
    g = mergeGeometries([cil(.035, .025, .3, 0, 0, 0, '#5a4532', 5), tinte(a, '#4f7a35'), tinte(b, '#3e6630')]);
  }
  const m = new THREE.InstancedMesh(g, conTinta(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide }), tipo === 'platano' ? '.6' : '.7'), n), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = X(d[i * 2] / 10), z = X(d[i * 2 + 1] / 10), s = .85 + azar(i) * .5; q.setFromAxisAngle(Y, azar(i * 3) * 6.28);
    M4.compose(new THREE.Vector3(x, R.muestra(x, z, R.h) - .03, z), q, new THREE.Vector3(s, s * (.9 + azar(i * 7) * .3), s)); m.setMatrixAt(i, M4); m.setColorAt(i, c.setHSL(.24 + azar(i * 5) * .05, .25, .78 + azar(i * 9) * .22));
  }
  m.castShadow = tipo !== 'platano'; m.receiveShadow = true; m.frustumCulled = false; m.userData.todas = n; return m;
}

export function nubes() {
  const o = new THREE.Group(), mat = conTinta(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1, emissive: '#8fb4cc', emissiveIntensity: .22 }), '30.');
  for (const [i, [x, y, z, e]] of [[96, 66, 4, 1.25], [150, 60, 52, .85], [128, 52, -86, 1], [-120, 56, -92, 1.15], [-40, 64, -150, .9], [20, 74, -96, .65]].entries()) {
    const gs = []; for (let k = 0; k < 15; k++) { const t = k / 14 - .5, r = (3.6 + azar(i * 13 + k) * 3.6) * (1 - (t * 2) ** 2 * .72) * e, g = new THREE.IcosahedronGeometry(r, 3); g.translate(t * 26 * e, r * .5, (azar(i * 7 + k * 3) - .5) * 7 * e); gs.push(g); }
    const g = mergeGeometries(gs), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) p.setY(k, p.getY(k) * .12);
    const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.userData.x = x; m.castShadow = true; o.add(m);
  }
  return o;
}

export function barcas() {
  const o = new THREE.Group();
  for (const [i, [px, pz, c]] of [[700, 1130, '#2f7fb5'], [1500, 480, '#e4452f'], [2000, 330, '#f2b632'], [2520, 400, '#3aa17e']].entries()) {
    const h = new THREE.SphereGeometry(.5, 12, 6, 0, 6.29, Math.PI / 2, Math.PI / 2); h.scale(1.9, .8, .7);
    const m = pieza([tinte(h, c), caja(1.5, .07, .55, 0, -.02, 0, '#f3ead6'), caja(.5, .45, .42, -.25, .05, 0, '#ffffff'), caja(.54, .06, .46, -.25, .5, 0, c), cil(.02, .02, .9, .2, .05, 0, '#5a4532', 5)], String(23 + i) + '.', { side: THREE.DoubleSide });
    m.position.set(X(px), .25, X(pz)); m.rotation.y = i * 1.4; m.scale.setScalar(1.5); o.add(m);
  }
  return o;
}

export function gaviotas() {
  const o = new THREE.Group(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.12, .9, .3, 0, 0, 0, .2, 0, 0, -.12, 0, 0, .2, -.9, .3, 0], 3)); g.computeVertexNormals();
  const m = conTinta(new THREE.MeshStandardMaterial({ color: '#fff', side: THREE.DoubleSide }), '31.');
  for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(g, m); b.userData.f = i * 1.7; b.userData.c = i < 5 ? [X(1900), X(640)] : [X(620), X(1380)]; b.scale.setScalar(1.1); o.add(b); }
  return o;
}
