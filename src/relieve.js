// Terreno por trozos con varios niveles de detalle, cortes del bloque, mar y fondo marino.
import * as THREE from 'three';
import { LX, LZ, NX, NZ, BASE, HONDO, RUIDO, SUELO, FONDO, NIEBLA, conTinta, lamb, pon } from './base.js';

const C = 64, CX = (NX - 1) / C, CZ = (NZ - 1) / C, X = i => (i / (NX - 1) - .5) * LX, Z = j => (j / (NZ - 1) - .5) * LZ;

export class Terreno {
  constructor(R, normales, movil) {
    this.o = new THREE.Group(); this.trozos = []; this.fino = movil ? .75 : 1;
    const mat = conTinta(lamb({ normalMap: normales, normalMapType: THREE.ObjectSpaceNormalMap }), 'idT', s => {
      s.uniforms.uCorte = { value: 0 };
      s.fragmentShader = pon(pon(s.fragmentShader, '#include <common>', '#include <common>\n' + SUELO), '#include <map_fragment>', `
        if(vMundo.y<-.03&&(buceo>.01||vMundo.y<-.9)) discard;
        vec3 mk=texture(mascara,vNormalMapUv).rgb; float idT=mk.r>.5?.12:(mk.g>.5?.2:0.); vec3 nT=texture(normalMap,vNormalMapUv).xyz*2.-1.;
        diffuseColor.rgb=suelo(vMundo.xz);
        // en los cantiles la foto aérea se estira: roca volcánica en capas
        float pe=smoothstep(.80,.56,nT.y); if(pe>.01){ float hx=vMundo.x+vMundo.z*.7, y=vMundo.y+ruido(vec2(hx*.35,2.))*.7; float ca=floor(y/.55), r=h21(vec2(ca,7.));
          vec3 ro=mix(vec3(.10,.075,.065),vec3(.34,.20,.13),smoothstep(.35,.95,r)); ro=mix(ro,vec3(.42,.33,.24),step(.84,h21(vec2(ca,3.)))); ro*=.62+.7*ruido(vec2(hx*2.4,y*3.4)); ro*=mix(.6,1.,smoothstep(0.,.16,fract(y/.55))); ro*=1.-.4*smoothstep(.78,.86,ruido(vec2(hx*1.7,ca*5.)));
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(ro,diffuseColor.rgb*1.1,.32),pe*smoothstep(-.1,.25,vMundo.y)); }
        float moj=smoothstep(.15,.03,vMundo.y); if(moj>0.) diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.085,.07,.06),vec3(.26,.21,.15),ruido(vMundo.xz*2.6))*(.8+.4*ruido(vMundo.xz*9.)),moj*.8); // franja que moja la marea
        if(mk.r>.5){ float f=(vMundo.x*.8+vMundo.z*.6)*1.4; float d=smoothstep(260.,40.,vDist); diffuseColor.rgb*=mix(1.,.90+.16*smoothstep(.0,.1,abs(fract(f)-.5)),d); }
        if(mk.g>.5) diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.16,.15),.55)+smoothstep(.86,.95,ruido(vMundo.xz*vec2(2.,7.)+tiempo*.3))*.12;
      `);
    });
    this.mat = mat; const gI = [1, 2, 4, 8].map(p => this.indice(p));
    for (let cz = 0; cz < CZ; cz++) for (let cx = 0; cx < CX; cx++) {
      const n = C + 1, lado = 4 * n, pos = new Float32Array((n * n + lado) * 3), uv = new Float32Array((n * n + lado) * 2); let mx = -99, mn = 99, k = 0;
      const mete = (i, j, baja) => { const h = R.h[j * NX + i]; if (h > mx) mx = h; if (h < mn) mn = h; pos.set([X(i), h - baja, Z(j)], k * 3); uv.set([i / (NX - 1), j / (NZ - 1)], k * 2); k++; };
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) mete(cx * C + i, cz * C + j, 0);
      if (mx <= .02) continue;
      for (let i = 0; i < n; i++) mete(cx * C + i, cz * C, 1.4); for (let i = 0; i < n; i++) mete(cx * C + i, cz * C + C, 1.4); for (let j = 0; j < n; j++) mete(cx * C, cz * C + j, 1.4); for (let j = 0; j < n; j++) mete(cx * C + C, cz * C + j, 1.4);
      const P = new THREE.BufferAttribute(pos, 3), V = new THREE.BufferAttribute(uv, 2), c = new THREE.Vector3((X(cx * C) + X(cx * C + C)) / 2, (mx + mn) / 2, (Z(cz * C) + Z(cz * C + C)) / 2), esf = new THREE.Sphere(c, Math.hypot(C * .7, (mx - mn) / 2 + 1.5));
      const g = gI.map(ix => { const q = new THREE.BufferGeometry(); q.setAttribute('position', P); q.setAttribute('uv', V); q.setIndex(ix); q.boundingSphere = esf; return q; });
      const m = new THREE.Mesh(g[2], mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; this.trozos.push({ m, g, c, l: 2 }); this.o.add(m);
    }
    mat.flatShading = true; // la normal sale del mapa, no hace falta atributo
  }
  indice(p) {
    const n = C + 1, a = [], q = C / p, id = (i, j) => j * n + i, b = n * n;
    for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const A = id(i * p, j * p), B = id(i * p, j * p + p), D = id(i * p + p, j * p), E = id(i * p + p, j * p + p); if (i + j & 1) a.push(A, B, D, D, B, E); else a.push(A, B, E, A, E, D); }
    for (let i = 0; i < C; i += p) {
      const f = (t0, t1, f0, f1, inv) => inv ? a.push(t0, t1, f0, t1, f1, f0) : a.push(t0, f0, t1, t1, f0, f1);
      f(id(i, 0), id(i + p, 0), b + i, b + i + p, 1); f(id(i, C), id(i + p, C), b + n + i, b + n + i + p, 0); f(id(0, i), id(0, i + p), b + 2 * n + i, b + 2 * n + i + p, 0); f(id(C, i), id(C, i + p), b + 3 * n + i, b + 3 * n + i + p, 1);
    }
    return new THREE.BufferAttribute(new Uint16Array(a), 1);
  }
  detalle(ojo, fov) { for (const t of this.trozos) { const d = Math.max(t.c.distanceTo(ojo) - 40, 1) * fov / this.fino, l = d < 150 ? 0 : d < 330 ? 1 : d < 1000 ? 2 : 3; if (l !== t.l) { t.l = l; t.m.geometry = t.g[l]; } } }
}

// Los cuatro costados: coladas de basalto y picón; en el mar, corte de agua
export function bloque(R) {
  const P = [], N = [], T = [], K = 260, lados = [[-1, 1], [1, 1], [-1, 0], [1, 0]];
  for (const [s, a] of lados) for (let i = 0; i < K; i++) {
    const L = a ? LX : LZ, o = s * (a ? LZ : LX) / 2, u0 = (i / K - .5) * L, u1 = ((i + 1) / K - .5) * L, p = u => a ? [u * .99999, o * .99999] : [o * .99999, u * .99999], [x0, z0] = p(u0), [x1, z1] = p(u1);
    const f = (x, z) => { const h = R.muestra(x, z, R.h); return h < 0 ? h * HONDO : h; }, y0 = f(x0, z0), y1 = f(x1, z1);
    const quad = (a0, a1, b0, b1, t) => { P.push(x0, a0, z0, x0, b0, z0, x1, b1, z1, x0, a0, z0, x1, b1, z1, x1, a1, z1); for (let k = 0; k < 6; k++) { T.push(t); N.push(...(a ? [0, 0, s] : [s, 0, 0])); } };
    quad(y0, y1, BASE, BASE, 0); if (y0 < 0 || y1 < 0) quad(.02, .02, Math.min(y0, 0), Math.min(y1, 0), 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('tipo', new THREE.Float32BufferAttribute(T, 1));
  const m = conTinta(lamb({ side: THREE.DoubleSide }), '.3+vTipo*.1', s => {
    s.vertexShader = pon(pon(s.vertexShader, '#include <common>', '#include <common>\nattribute float tipo;varying float vTipo;uniform float nivel;'), '#include <begin_vertex>', '#include <begin_vertex>\nvTipo=tipo;if(tipo>.5&&position.y>.0)transformed.y+=nivel;');
    s.fragmentShader = pon(pon(s.fragmentShader, '#include <common>', '#include <common>\nvarying float vTipo;'), '#include <map_fragment>', `
      if(vTipo>.5&&buceo>.5) discard;
      float hx=vMundo.x+vMundo.z, y=vMundo.y+ruido(vec2(hx*.05,3.))*5.+ruido(vec2(hx*.3,9.))*.9; float c=floor(y/2.6), r=h21(vec2(c,7.)), f=fract(y/2.6);
      vec3 ro=mix(vec3(.16,.13,.12),vec3(.46,.24,.15),smoothstep(.45,.95,r)); ro=mix(ro,vec3(.55,.43,.3),step(.86,h21(vec2(c,3.))));
      ro*=.72+.5*ruido(vec2(hx*1.6,y*2.2)); ro*=mix(.55,1.,smoothstep(0.,.12,f)); ro*=1.-.35*step(.9,ruido(vec2(hx*.9,c*5.)));
      vec3 ag=mix(vec3(.01,.07,.17),vec3(.04,.40,.52),smoothstep(-14.,0.,vMundo.y)); ag+=.05*smoothstep(.7,.9,ruido(vec2(hx*.12+tiempo*.1,vMundo.y*.9)));
      diffuseColor.rgb=mix(ro,ag,vTipo);`);
  });
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; return mesh;
}

export function mar() {
  const g = new THREE.PlaneGeometry(LX, LZ, 1, 1); g.rotateX(-Math.PI / 2);
  const m = conTinta(lamb({ transparent: false, side: THREE.DoubleSide }), 'bajo?.0:.5', s => {
    s.fragmentShader = pon(pon(pon(pon(s.fragmentShader, '#include <common>', '#include <common>\nuniform sampler2D oleaje; uniform vec4 ola; uniform float nivel;\n' + SUELO + FONDO + '\n#define OL(p) (ruido((p)*.9+vec2(tiempo*.5,-tiempo*.8))+.5*ruido((p)*2.3-vec2(tiempo*.6,tiempo*.7)))'), '#include <map_fragment>', `
      vec2 w=vMundo.xz; float t=tiempo; bool bajo=ojo.y<-.02; float prof=nivel-altM(w); if(prof<-.35) discard;
      if(buceo>.5){ // de cristal: solo quedan unos trazos de espuma
        float br=ruido(w*vec2(.5,1.7)+vec2(t*.2,-t*.5)); if(!bajo&&(br<.945||vDist>900.)&&prof>.05) discard; }
      vec2 on=vec2(ruido(w*.55+vec2(t*.35,-t*.5)),ruido(w*.55+vec2(-t*.4,t*.3)))-.5; vec3 o=suelo(w+on*.5); float Hs=texture(oleaje,w/vec2(${LX},${LZ})+.5).r, pm=prof*10.; // altura de ola real (m) y profundidad (m)
      float foto=smoothstep(.10,.42,min(o.r,min(o.g,o.b))), esp=foto*smoothstep(.7,2.4,Hs), D=smoothstep(0.,2.4,prof); o=mix(o,vec3(.10,.40,.42),foto*(1.-.35*smoothstep(.7,2.4,Hs))); // la espuma del día de la foto solo cuenta si hoy hay olas
      vec3 ag=mix(vec3(.05,.46,.52),vec3(.006,.19,.33),smoothstep(0.,1.5,prof)); ag=mix(ag,vec3(.004,.095,.20),smoothstep(1.2,4.5,prof)); ag=mix(ag,o*vec3(.9,1.5,1.6)+ag*.45,.42*(1.-D));
      float fr=ruido(w*1.1+vec2(0.,-t*.7))*.6+ruido(w*2.7-vec2(t*.3,t*.6))*.4, hilo=1.-abs(ruido(w*2.1+vec2(t*.25,-t*.35))*2.-1.);
      // rompe donde la profundidad ya no aguanta la ola: ancho y blancura salen de la previsión
      float zona=smoothstep(1.4,.5,pm/max(Hs*1.28,.05))*smoothstep(.3,1.7,Hs), fase=fract(pm*.62/max(Hs,.6)+t/ola.z*1.25+ruido(w*.21)*.9);
      float espuma=esp*smoothstep(.34,.70,fr*.8+esp*.26+hilo*.22)*.8; espuma=max(espuma,zona*smoothstep(.70,.80,fase*.72+fr*.42)); espuma=max(espuma,zona*smoothstep(.70,.84,fr*.62+hilo*.42)*min(.85,Hs*.4)); espuma=max(espuma,zona*.13*min(1.,Hs*.5));
      float ri=fract(prof*2.2+t*.16+ruido(w*.5)*.7); espuma=max(espuma,smoothstep(.10+.10*min(Hs,1.6),.03,prof)*smoothstep(.88,.93,ri)*smoothstep(.36,.40,fr)*.9);
      // trenes de olas en mar abierto, con su dirección, longitud y periodo reales
      float lon=ola.z*ola.z*.156, cr=fract(dot(w,ola.xy)/lon-t/ola.z+(ruido(w*.045)-.5)*1.1); float lin=smoothstep(.80,.97,cr)*smoothstep(1.,.985,cr)*smoothstep(.42,.62,ruido(w*.06+vec2(t*.02,0.)))*smoothstep(.5,2.4,Hs)*smoothstep(1100.,260.,vDist)*(1.-zona); ag=mix(ag,ag*1.5+vec3(.06,.13,.14),lin*.8); ag*=1.-.16*smoothstep(.45,.75,cr)*(1.-smoothstep(.75,.82,cr))*smoothstep(.8,2.4,Hs)*(1.-zona);
      diffuseColor.rgb=mix(ag,vec3(.93,.98,1.),buceo>.5?1.:espuma);
      float bor=smoothstep(.92,.99,ruido(w*vec2(.45,1.3)+vec2(t*.1,-t*.45)))*smoothstep(900.,120.,vDist)*D; diffuseColor.rgb+=bor*.30;
      if(bajo){ float ca=smoothstep(.55,1.,OL(w*1.6)); vec3 vd=normalize(vMundo-ojo); float ven=smoothstep(.55,.8,vd.y); diffuseColor.rgb=mix(vec3(.02,.20,.30),vec3(.65,.95,.95),ven*.75+ca*.35); }`),
      '#include <normal_fragment_maps>', `
      vec2 ww=vMundo.xz; float e=.12, amp=mix(.5,.10,smoothstep(60.,500.,vDist)); vec3 nw=vec3(0.,1.,0.); if(vDist<760.){ float a0=OL(ww),ax=OL(ww+vec2(e,0.)),az=OL(ww+vec2(0.,e)); nw=normalize(vec3(-(ax-a0)/e*amp*.3,1.,-(az-a0)/e*amp*.3)); } normal=normalize((viewMatrix*vec4(nw,0.)).xyz);`),
      '#include <opaque_fragment>', `vec3 vv=normalize(ojo-vMundo); vec3 hh=normalize(vv+sol); if(!bajo){ outgoingLight+=cielo*pow(1.-max(dot(vv,nw),0.),4.)*.5; outgoingLight+=vec3(1.,.97,.88)*smoothstep(.9925,.9965,dot(hh,nw))*smoothstep(500.,60.,vDist)*.75; } else outgoingLight=diffuseColor.rgb;
      #include <opaque_fragment>`);
  });
  const mesh = new THREE.Mesh(g, m); mesh.position.y = .02; mesh.receiveShadow = true; return mesh;
}

// Fondo marino: rejillas encajadas alrededor del punto de vista, del detalle fino al borde del mapa
export function fondo() {
  const N = 72, NIV = 9, s0 = .11, P = [], I = []; let b = 0;
  for (let k = 0; k < NIV; k++) {
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) P.push(i - N / 2, k, j - N / 2);
    const h = N / 4 - 2; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i - N / 2, y = j - N / 2; if (k && x >= -h && x < h && y >= -h && y < h) continue; const a = b + j * (N + 1) + i; if (i + j & 1) I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); else I.push(a, a + N + 1, a + N + 2, a, a + N + 2, a + 1); }
    b += (N + 1) ** 2;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const foco = { value: new THREE.Vector2() };
  const m = conTinta(lamb({ flatShading: true }), '.05', s => {
    s.uniforms.foco = foco;
    s.vertexShader = pon(pon(s.vertexShader, '#include <common>', `#include <common>\nuniform vec2 foco; ${RUIDO} ${FONDO}`), '#include <begin_vertex>', `
      float pa=${s0}*exp2(position.y), re=pa*2.; vec2 q=(floor(foco/re+.5)*re+position.xz*pa); q=clamp(q,vec2(${-LX / 2},${-LZ / 2}),vec2(${LX / 2},${LZ / 2})); vec3 transformed=vec3(q.x,fondoY(q)-position.y*.012,q.y);`);
    s.fragmentShader = pon(pon(pon(s.fragmentShader, '#include <common>', '#include <common>\n' + FONDO), '#include <map_fragment>', `
      vec2 w=vMundo.xz; float h=altM(w); if(h>.02) discard; float r=roca(w,h), cer=smoothstep(60.,4.,vDist);
      vec3 are=vec3(.52,.44,.34),roc=vec3(.21,.18,.12); if(vDist<110.){
      are=mix(vec3(.62,.54,.40),vec3(.50,.42,.33),ruido(w*.9)); are*=.92+.10*sin((w.x*.8+w.y*.6)*7.+ruido(w*.7)*6.)*cer; are*=.9+.2*ruido(w*23.)*cer;
      float ma=smoothstep(.62,.75,ruido(w*.21+40.))*smoothstep(-1.,-1.9,h); are=mix(are,vec3(.62,.36,.36)*(.7+.6*ruido(w*9.)),ma*.65); /* maërl */
      roc=mix(vec3(.13,.10,.10),vec3(.27,.21,.15),ruido(w*1.9)); float al=ruido(w*3.3+7.); roc=mix(roc,vec3(.19,.22,.11),smoothstep(.5,.7,al)*.65); if(cer>0.){ roc=mix(roc,vec3(.52,.27,.16),smoothstep(.70,.8,ruido(w*5.1+3.))*.8*cer); roc=mix(roc,vec3(.52,.35,.46),smoothstep(.82,.89,ruido(w*4.1+21.))*.6*cer); }
      roc*=.7+.6*ruido(w*11.)*cer+.3*(1.-cer); }
      diffuseColor.rgb=mix(are,roc,r);
      float dp=-h; diffuseColor.rgb*=mix(1.,.62,smoothstep(1.,7.,dp));
      // curvas de profundidad: 5, 10, 20 y 50 m (tinta blanca, solo a vista de pájaro)
      float lej=smoothstep(14.,60.,vDist), fw=fwidth(h)*1.4+1e-4; float cu=0.; cu=max(cu,1.-smoothstep(0.,fw,abs(h+.5))); cu=max(cu,1.-smoothstep(0.,fw,abs(h+1.))); cu=max(cu,1.-smoothstep(0.,fw,abs(h+2.))); cu=max(cu,1.-smoothstep(0.,fw,abs(h+5.))); 
      vec2 k=w*.9; float t=tiempo*.7; float ca=0.; if(vDist<70.) ca=pow(1.-abs(ruido(k*1.7+vec2(t*.6,t*.3))-ruido(k*1.7-vec2(t*.4,t*.5)+9.)),9.);`),
      '#include <opaque_fragment>', `
      outgoingLight+=diffuseColor.rgb*ca*vec3(.9,1.2,1.05)*1.4*(1.-lej*.8)*smoothstep(-14.,-1.,vMundo.y)*max(normalize(cross(dFdx(vMundo),dFdy(vMundo))).y,0.);
      outgoingLight=mix(outgoingLight,vec3(.9,1.,1.),cu*lej*.55); outgoingLight*=mix(vec3(1.),vec3(.34,.80,1.0),mix(.72,1.,lej)); vec3 az=mix(vec3(.05,.50,.56),mix(vec3(.02,.24,.44),vec3(.006,.05,.17),smoothstep(1.8,6.,dp)),smoothstep(.1,2.2,dp)); outgoingLight=mix(outgoingLight,az,lej*mix(.55,.84,smoothstep(.4,4.,dp)));
      ${NIEBLA}
      #include <opaque_fragment>`);
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = false; mesh.userData.foco = foco.value; mesh.visible = false; return mesh;
}
