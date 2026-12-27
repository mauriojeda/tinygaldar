// Edificios del Catastro: planta, pisos y época reales; fachadas dibujadas en el sombreador según la época.
import * as THREE from 'three';
import { LX, LZ, SUELO, conTinta, lamb, pon } from './base.js';

const PAL = [ // colores de fachada por estilo (estimados)
  ['#e29a2c', '#c23b30', '#f2e6c4', '#e8c65a', '#d9785a', '#f6f1e4', '#7fa58a', '#b9c9d4', '#eadfce', '#c9583f', '#f0d9a0', '#8fb3c9'],
  ['#fbf8f1', '#f7f3ea', '#f5e6c8', '#fbfaf6', '#f1d9b8', '#f3efe6', '#e9c98f', '#dfe6e3', '#f0cdb4', '#f8f1df', '#e4b98c', '#cfdde2'],
  ['#fbfaf6', '#f6f2ea', '#e7b974', '#e3a587', '#c9795a', '#f4ead2', '#f9f7f2', '#d9b38c', '#c8d6d2', '#efd2a0', '#e8e2d6', '#b95f4b'],
  ['#d9dbd8', '#c7ccd0', '#e9e7e0', '#b9c3c4'], ['#fbf8f1', '#f3e3c3', '#eceae4', '#e6c9a8', '#dfe5e8'], ['#c0683f'],
].map(l => l.map(c => new THREE.Color(c).convertLinearToSRGB()));
const MARINO = ['#7fb8dc', '#f6d273', '#ee9379', '#9ad4c4', '#fbf8f1', '#f9d9bd', '#b9daea', '#fbf8f1', '#f4efe2', '#f7e3a8'].map(c => new THREE.Color(c).convertLinearToSRGB());

// atributos: pared = (recorrido, altura, largo, alto) en dm · dato = (estilo | tipo<<4, pisos, alto de piso en dm, semilla)
const VS = `attribute vec4 pared;attribute vec4 dato;attribute vec4 tinte;varying vec4 vPared;varying vec3 vTinte;flat varying vec4 vDato;`;
const FACHADA = `
  int est=int(mod(vDato.x+.5,16.)), tip=int(floor((vDato.x+.5)/16.)); float sem=vDato.w/255., vId=1.003+vDato.w*.07; vec3 pin=pow(vTinte,vec3(2.2));
  float s=vPared.x*.1,y=vPared.y*.1,L=vPared.z*.1,H=vPared.w*.1,fh=vDato.z*.1,np=vDato.y; float cerca=smoothstep(300.,70.,vDist), muy=smoothstep(110.,25.,vDist); float brillo=0.;
  if(tip==5){ diffuseColor.rgb=suelo(vMundo.xz)*1.04; }
  else if(tip==6){ diffuseColor.rgb=pin*.96; if(est==0) diffuseColor.rgb=mix(vec3(.36,.24,.15),vec3(.80,.77,.70),step(.6,sem)); }
  else if(tip==7){ diffuseColor.rgb=mix(pin*.9,vec3(.07,.07,.08),step(.5,fract(s*4.5))*step(.35,sem)*step(.12,y)*step(y,.92)); }
  else if(!gl_FrontFacing||tip==3){ diffuseColor.rgb=mix(pin*.86,vec3(.62,.59,.55),step(.62,fract(sem*7.3))*.75)*(.90+.14*ruido(vec2(s*.6,y*.35)+sem*50.)); }
  else {
    float yt=H-y, k=floor(yt/fh), fy=fh-fract(yt/fh)*fh, bajo=step(np-1.5,k), dentro=step(k,np-.5)*step(0.,yt);
    float an=est==3?6.5:est==0?3.1:est==4?3.3:2.9; float n=max(1.,floor(L/an+.35)), w=L/n, b=floor(s/w), x=(fract(s/w)-.5)*w; float hb=h21(vec2(b+sem*97.,sem*31.)), hv=h21(vec2(b+sem*53.,k+sem*17.));
    vec3 ca=est==0?mix(vec3(.30,.19,.115),vec3(.36,.30,.25),step(.5,sem)):vec3(.80,.78,.73); // cantería o recercado claro
    vec3 car=est==0?mix(vec3(.13,.065,.03),mix(vec3(.05,.12,.08),vec3(.20,.09,.04),step(.5,fract(sem*3.7))),step(.45,fract(sem*5.1))):mix(vec3(.62,.63,.63),mix(vec3(.18,.10,.05),vec3(.08,.08,.09),step(.6,fract(sem*3.1))),step(.45,fract(sem*9.7)));
    float w2=est==0?.52:est==4?.85:(hv<.25?.45:.68), y0=est==0?.75:.95, y1=est==0?2.75:2.2, hay=step(1.7,L)*step(hv,tip==2?.62:.93); bool puerta=false,garaje=false;
    if(est==3){ w2=2.0; y0=0.; y1=3.6; hay=bajo*step(hb,.45)*step(5.,L); garaje=hay>.5; }
    else if(bajo>.5&&tip==1){ if(est!=0&&hb<.30&&w>2.6){ garaje=true; w2=min(w*.5-.2,1.45); y0=0.; y1=2.35; hay=1.; } else if(hb<.55||n<1.5){ puerta=true; w2=est==0?.62:.5; y0=0.; y1=est==0?2.85:2.2; hay=1.; } }
    else if(tip==1&&hv<.45&&est!=4&&np>1.5){ y0=.06; y1=est==0?2.8:2.2; }           // balconera
    hay*=dentro; float dx=abs(x)-w2, hu=step(dx,0.)*step(y0,fy)*step(fy,y1)*hay;
    float gr=est==0?.20:.12, ma=step(dx,gr)*step(y0-(puerta||garaje?0.:gr),fy)*step(fy,y1+gr)*hay-hu;
    // paño
    vec3 c=pin*(.93+.10*ruido(vec2(s*.35,y*.22)+sem*50.)); c*=1.-.16*cerca*smoothstep(.55,.9,ruido(vec2(s*1.1,y*.14)+sem*20.))*smoothstep(1.2,0.,yt);
    float nivel=max(0.,H-np*fh); float zo=step(y,nivel+(est==0?.75:.55)); if(est!=3) c=mix(c,est==0?ca*.95:mix(c*.62,vec3(.33,.30,.28),step(.5,fract(sem*2.3))),zo*step(.25,fract(sem*4.9)));
    if(est==0){ float es=min(s,L-s); c=mix(c,ca*(.88+.24*h21(vec2(floor(y/.42),sem))),step(es,.26+.12*step(.5,fract(y/.84)))*step(3.,L)); c=mix(c,ca,step(yt,.02)*0.+step(-.02,-abs(yt-.16)+.16)); }
    else if(est==2||est==1) c=mix(c,vec3(.90,.88,.84),step(abs(fract(yt/fh)*fh-.02),.10)*step(.45,sem)*step(.3,yt)*dentro);
    else if(est==3) c*=.90+.12*step(.5,fract(s*1.7)); else if(est==4) c=mix(c,mix(vec3(.55,.20,.12),vec3(.16,.32,.42),step(.5,sem)),step(abs(yt-.25),.25)); else if(est==5) c*=.80+.4*h21(vec2(floor(s/.9+.5*mod(floor(y/.55),2.)),floor(y/.55)));
    c=mix(c,ca,clamp(ma,0.,1.)*mix(.55,1.,cerca));
    // hueco: carpintería, cristal, persiana
    float u=x/w2, v=(fy-y0)/(y1-y0); vec3 vi=mix(vec3(.035,.055,.075),vec3(.16,.30,.40),smoothstep(.1,1.,v+u*.35)); 
    float mu=est==0?max(step(abs(u),.07),max(step(.90,abs(u)),step(abs(fract(v*4.)-.5),.06))):max(step(abs(u),.05),max(step(.91,abs(u)),max(step(v,.05),step(.95,v)))); vec3 he=mix(vi,car*1.25,mu*mix(.5,1.,muy));
    if(est==0&&!puerta) he=mix(he,car,step(v,.34));
    if(puerta) he=mix(car*(.75+.5*step(.12,abs(fract(v*3.)-.5))*step(.14,abs(abs(u)-.5))),vi,step(.82,v)*step(abs(u),.8)); if(garaje) he=mix(mix(vec3(.42,.43,.44),car,step(.5,fract(sem*6.1))),vec3(.10,.22,.16),step(.86,fract(sem*8.3)))*(.80+.25*step(.25,fract(fy*3.4)));
    if(!puerta&&!garaje&&est!=0&&est!=3){ float pe=h21(vec2(b*3.+sem*7.,k+4.))*1.5-.5; he=mix(he,vec3(.80,.79,.75)*(.86+.14*step(.3,fract(fy*9.))),step(1.-pe,v)); }
    c=mix(c,he,hu*mix(.60,1.,cerca)); c*=1.-.55*hu*step(y1-.16,fy)*muy; brillo=hu*step(.5,v)*(puerta||garaje?0.:1.);
    c*=1.-.20*step(0.,y1+gr-fy+.12)*step(fy,y0-(puerta?9.:gr))*step(y0-gr-.14,fy)*step(dx,gr)*hay*cerca; // sombra bajo el alféizar
    c*=mix(1.,.80,smoothstep(1.4,0.,y-nivel)*.6); diffuseColor.rgb=c;
  }`;
export const matCasas = () => conTinta(lamb({ side: THREE.DoubleSide, flatShading: true }), 'vId', s => {
  s.vertexShader = pon(pon(s.vertexShader, '#include <common>', '#include <common>\n' + VS), '#include <begin_vertex>', '#include <begin_vertex>\nvPared=pared;vDato=dato;vTinte=tinte.rgb;');
  s.fragmentShader = pon(pon(pon(s.fragmentShader, '#include <common>', '#include <common>\nvarying vec4 vPared;varying vec3 vTinte;flat varying vec4 vDato;' + SUELO), '#include <map_fragment>', FACHADA),
    '#include <opaque_fragment>', 'vec3 vv=normalize(ojo-vMundo); outgoingLight+=cielo*brillo*pow(1.-abs(dot(normalize(vMundo-ojo),normalize(cross(dFdx(vMundo),dFdy(vMundo))))),3.)*.5;\n#include <opaque_fragment>');
});

class Malla { // acumula cuadros en arreglos que crecen solos
  constructor() { this.n = 0; this.cap = 4096; this.P = new Float32Array(this.cap * 3); this.A = new Int16Array(this.cap * 4); this.D = new Uint8Array(this.cap * 4); this.T = new Uint8Array(this.cap * 4); this.I = []; }
  v(x, y, z, s, h, L, H, d, t) { if (this.n === this.cap) { this.cap *= 2; for (const k of ['P', 'A', 'D', 'T']) { const v = new this[k].constructor(this[k].length * 2); v.set(this[k]); this[k] = v; } } const i = this.n++; this.P[i * 3] = x; this.P[i * 3 + 1] = y; this.P[i * 3 + 2] = z; const q = i * 4; this.A[q] = s; this.A[q + 1] = h; this.A[q + 2] = L; this.A[q + 3] = H; this.D.set(d, q); this.T.set(t, q); return i; }
  pared(ax, az, bx, bz, y0, y1, h0, h1, L, H, d, t) { const a = this.v(ax, y0, az, 0, h0, L, H, d, t), b = this.v(bx, y0, bz, L, h0, L, H, d, t), c = this.v(bx, y1, bz, L, h1, L, H, d, t), e = this.v(ax, y1, az, 0, h1, L, H, d, t); this.I.push(a, c, b, a, e, c); }
  plano(p, d, t) { const i = p.map(q => this.v(q[0], q[1], q[2], 0, 0, 0, 0, d, t)); this.I.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
  malla(m) { const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('pared', new THREE.BufferAttribute(this.A.slice(0, n * 4), 4)); g.setAttribute('dato', new THREE.BufferAttribute(this.D.slice(0, n * 4), 4)); g.setAttribute('tinte', new THREE.BufferAttribute(this.T.slice(0, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.I), 1)); g.computeBoundingSphere(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; return o; }
}

export async function casas(buf, movil, pausa) {
  const d = new Uint16Array(buf), n = d[0] | d[1] << 16, GX = 9, GZ = 7, G = new Map(), mat = matCasas(), o = new THREE.Group(), s16 = v => v << 16 >> 16; let p = 2;
  const X = dm => dm / 100 - LX / 2, Z = dm => dm / 100 - LZ / 2;
  for (let q = 0; q < n; q++) {
    const a = d[p], f = d[p + 1], z0 = d[p + 2] / 10 - 50, H = d[p + 3], fh = d[p + 4], par = d[p + 5]; let x0 = d[p + 6] | d[p + 7] << 16, y0 = d[p + 8] | d[p + 9] << 16; const nr = d[p + 10]; p += 11;
    const est = a & 15, sem = (par * 40503 >>> 4) & 255, co = (a >> 9 & 1) && est < 3 ? MARINO[(sem * 7) % MARINO.length] : PAL[est][(a >> 4 & 31) % PAL[est].length], t = [co.r * 255, co.g * 255, co.b * 255, 255];
    const gk = Math.min(GX - 1, x0 / 100 / LX * GX | 0) + GX * Math.min(GZ - 1, y0 / 100 / LZ * GZ | 0); let M = G.get(gk); if (!M) G.set(gk, M = new Malla());
    const base = z0 / 10, techo = base + H / 100, pre = est === 3 ? .02 : est === 0 ? .055 : .09, top = techo + pre, hp = H + pre * 100, anillos = []; const px = x0, py = y0; x0 = px; y0 = py; let cx = 0, cz = 0;
    for (let r = 0; r < nr; r++) {
      const m = d[p++], pt = []; let x = px, y = py; for (let i = 0; i < m; i++) { x += s16(d[p++]); y += s16(d[p++]); pt.push(new THREE.Vector2(X(x), Z(y))); } anillos.push(pt);
      for (let i = 0; i < m; i++) {
        const tipo = d[p++], h = d[p++]; if (!tipo) continue; const A = pt[i], B = pt[(i + 1) % m], L = Math.round(A.distanceTo(B) * 100), dt = [est | (tipo === 3 ? 3 : tipo) << 4, Math.min(f, 255), fh, sem];
        if (tipo === 3) { M.pared(A.x, A.y, B.x, B.y, base + h / 100, top, h, hp, L, H, dt, t); continue; }
        M.pared(A.x, A.y, B.x, B.y, base, top, 0, hp, L, H, dt, t);
        if (tipo !== 1 || L < 26) continue; const ux = (B.x - A.x) / L * 100, uz = (B.y - A.y) / L * 100, nx = uz, nz = -ux;
        // cornisa volada en las casas antiguas y alero en las demás
        if (est < 3 || est === 4) { const v = est === 0 ? .035 : .018, y1 = est === 0 ? techo - .02 : top - .012, y2 = est === 0 ? techo + .012 : top + .008, d6 = [est | 6 << 4, 1, fh, sem], a1 = [A.x + nx * v, A.y + nz * v], b1 = [B.x + nx * v, B.y + nz * v];
          M.pared(a1[0], a1[1], b1[0], b1[1], y1, y2, 0, 3, L, 3, d6, t); M.plano([[A.x, y2, A.y], [B.x, y2, B.y], [b1[0], y2, b1[1]], [a1[0], y2, a1[1]]].reverse(), d6, t); if (!movil) M.plano([[A.x, y1, A.y], [a1[0], y1, a1[1]], [b1[0], y1, b1[1]], [B.x, y1, B.y]].reverse(), d6, t); }
        // balcones
        const suerte = (sem * 13 + i * 71) % 100; if (!movil && f > 1 && L > 42 && est < 3 && suerte < (est === 0 ? 38 : 46)) {
          const bL = Math.min(L * .72, est === 0 ? 34 : 58) / 100, m0 = (L / 100 - bL) / 2, v = est === 0 ? .055 : .10, at = u => [A.x + ux * u, A.y + uz * u], a0 = at(m0), b0 = at(m0 + bL), a1 = [a0[0] + nx * v, a0[1] + nz * v], b1 = [b0[0] + nx * v, b0[1] + nz * v];
          for (let k = 1; k < f; k++) { const y = techo - (f - k) * fh / 100, d7 = [est | 7 << 4, 1, fh, sem], d6 = [est | 6 << 4, 1, fh, sem], h = .1; if (y < base + .2) continue;
            M.pared(a1[0], a1[1], b1[0], b1[1], y, y + h, 0, 10, bL * 100, 10, d7, t); M.pared(a0[0], a0[1], a1[0], a1[1], y, y + h, 0, 10, v * 100, 10, d7, t); M.pared(b1[0], b1[1], b0[0], b0[1], y, y + h, 0, 10, v * 100, 10, d7, t);
            M.plano([[a0[0], y, a0[1]], [b0[0], y, b0[1]], [b1[0], y, b1[1]], [a1[0], y, a1[1]]].reverse(), d6, t); M.plano([[a0[0], y - .012, a0[1]], [a1[0], y - .012, a1[1]], [b1[0], y - .012, b1[1]], [b0[0], y - .012, b0[1]]].reverse(), d6, t); }
        }
      }
    }
    const [c, ...hu] = anillos, tr = THREE.ShapeUtils.triangulateShape(c, hu), todo = anillos.flat(), d5 = [est | 5 << 4, f, fh, sem], i0 = todo.map(q => M.v(q.x, techo, q.y, 0, 0, 0, 0, d5, t));
    for (const [i, j, k] of tr) { const A = todo[i], B = todo[j], C = todo[k]; if ((B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) > 0) M.I.push(i0[i], i0[j], i0[k]); else M.I.push(i0[i], i0[k], i0[j]); }
    if (q % 2500 === 2499) await pausa();
  }
  for (const M of G.values()) o.add(M.malla(mat)); return o;
}

export function piscinas(buf) {
  const d = new Uint16Array(buf), P = [], I = []; let p = 0;
  while (p < d.length) { const n = d[p++], y = (d[p++] / 10 - 50) / 10 + .03, c = []; for (let i = 0; i < n; i++) { c.push(new THREE.Vector2((d[p] | d[p + 1] << 16) / 100 - LX / 2, (d[p + 2] | d[p + 3] << 16) / 100 - LZ / 2)); p += 4; } const b = P.length / 3; for (const q of c) P.push(q.x, y, q.y); for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(c, [])) I.push(b + i, b + k, b + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeBoundingSphere();
  return new THREE.Mesh(g, conTinta(lamb({ color: '#29b6d8', side: THREE.DoubleSide, flatShading: true }), '.4', s => { s.fragmentShader = pon(s.fragmentShader, '#include <map_fragment>', 'diffuseColor.rgb+=smoothstep(.62,.8,ruido(vMundo.xz*9.+tiempo*.5))*.35;'); }));
}
