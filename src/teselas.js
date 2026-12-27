// Ortofoto en alta resolución, solo donde se mira: teselas del PNOA (IGN) guardadas en cuatro mosaicos cíclicos.
import * as THREE from 'three';
import { U, LX, LZ, LON0, LAT0 } from './base.js';

const URL_ = (z, x, y) => `https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix=${z}&TileCol=${x}&TileRow=${y}`;
const Z0 = 17, N17 = 2 ** 17, xt = lon => (lon + 180) / 360 * N17, yt = lat => { const s = Math.sin(lat * Math.PI / 180); return (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N17; };

export class Teselas {
  constructor(r, R, movil) {
    this.r = r; this.R = R; this.niv = movil ? 3 : 4; this.T = 256; this.lado = 8; this.cola = []; this.vuelo = 0; this.fallos = 0; this.nuevas = [];
    // mercator → unidades: lineal en x, cuadrático en z
    const lonDe = x => (x + LX / 2) / 9815.7 + LON0, latDe = z => LAT0 - (z + LZ / 2) / 11085, a = [-LZ / 2, 0, LZ / 2].map(z => yt(latDe(z)));
    this.rx = Math.floor(xt(LON0) / 8) * 8; this.ry = Math.floor(a[0] / 8) * 8;
    const kx = (xt(lonDe(LX / 2)) - xt(lonDe(-LX / 2))) / LX, h = LZ / 2, c0 = a[1] - this.ry, c1 = (a[2] - a[0]) / (2 * h), c2 = (a[2] + a[0] - 2 * a[1]) / (2 * h * h);
    U.merc.value.set(kx, xt(lonDe(0)) - this.rx, 0, 0); U.mercZ.value.set(c0, c1, c2);
    this.t = (x, z) => [kx * x + U.merc.value.y, c0 + c1 * z + c2 * z * z]; this.inv = (u, v) => { const x = (u - U.merc.value.y) / kx; let z = (v - c0) / c1; for (let i = 0; i < 3; i++) z = (v - c0 - c2 * z * z) / c1; return [x, z]; };
    this.rt = []; this.ran = [];
    for (let i = 0; i < 4; i++) {
      const lado = i < this.niv ? 2048 : 4, t = new THREE.WebGLRenderTarget(lado, lado, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: movil ? 4 : 8 });
      this.rt.push(t); this.ran.push(new Array(64).fill('')); U.niveles.value[i] = t.texture; r.setRenderTarget(t); r.setClearColor(0, 0); r.clear();
    }
    r.setRenderTarget(null);
    this.tex = new THREE.Texture(); this.tex.generateMipmaps = false; this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.tex.flipY = false; this.tex.colorSpace = THREE.NoColorSpace;
    this.m = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: { t: { value: this.tex }, k: { value: 1 }, rad: { value: 1 } },
      vertexShader: 'out vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }',
      // pincel (Kuwahara) + el mismo ajuste de color que la base
      fragmentShader: `precision highp float; in vec2 v; uniform sampler2D t; uniform float k,rad; out vec4 o;
        void main(){ if(k<.5){ o=vec4(0.); return; }
          const float p=1./256.; vec3 m[4]; float va[4];
          for(int q=0;q<4;q++){ vec2 s=vec2(q%2==0?-1.:1.,q<2?-1.:1.); vec3 a=vec3(0.),b=vec3(0.); for(int i=0;i<3;i++)for(int j=0;j<3;j++){ vec3 c=texture(t,clamp(v+vec2(i,j)*s*p*rad,p*.5,1.-p*.5)).rgb; a+=c;b+=c*c; } a/=9.; b=abs(b/9.-a*a); m[q]=a; va[q]=b.r+b.g+b.b; }
          vec3 c=vec3(0.); float w=0.; for(int q=0;q<4;q++){ float g=1./(1e-4+pow(va[q]*70.,2.4)); c+=m[q]*g; w+=g; } c/=w; c=mix(texture(t,v).rgb,c,.8);
          float mx=max(c.r,max(c.g,c.b)); c=mx-(mx-c)*1.18; c=pow(clamp(c,0.,1.),vec3(.86)); o=vec4(c,1.); }`,
    });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.esc = new THREE.Scene(); this.esc.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  // foco del suelo y tamaño de un píxel de pantalla en metros
  mira(x, z, mpx, quieto) {
    const [u, v] = this.t(x, z); this.cola.length = 0;
    for (let k = 0; k < this.niv; k++) {
      const e = 2 ** k, c = U.centro.value[k], activo = mpx < 2.6 / e; if (!activo) { c.z = c.z && mpx < 5 / e ? 1 : 0; continue; }
      c.set(u * e, v * e, 1); const a = Math.floor(u * e - 3.5), b = Math.floor(v * e - 3.5), ran = this.ran[k], viejas = [];
      for (let j = b; j < b + 8; j++) for (let i = a; i < a + 8; i++) {
        const s = (i & 7) + (j & 7) * 8, id = i + '_' + j, hay = ran[s]; if (hay === id || hay === '…' + id) continue;
        if (hay) { ran[s] = ''; viejas.push({ k, i, j }); } if (!quieto) continue;
        const [cx, cz] = this.inv((i + .5) / e, (j + .5) / e); if (Math.abs(cx) > LX / 2 + 12 / e || Math.abs(cz) > LZ / 2 + 12 / e || this.R.muestra(cx, cz) < -2.2) continue;
        this.cola.push({ k, i, j, s, id, d: Math.hypot(i + .5 - u * e, j + .5 - v * e) + k * .4 });
      }
      this.borra(viejas);
    }
    this.cola.sort((a, b) => a.d - b.d); this.sigue();
  }
  sigue() {
    while (this.vuelo < 8 && this.cola.length && this.fallos < 12) {
      const q = this.cola.shift(); if (this.ran[q.k][q.s] === q.id || this.ran[q.k][q.s] === '…' + q.id) continue;
      this.ran[q.k][q.s] = '…' + q.id; this.vuelo++;
      const e = 2 ** q.k; fetch(URL_(Z0 + q.k, this.rx * e + q.i, this.ry * e + q.j), { signal: AbortSignal.timeout(15000) }).then(r => { if (!r.ok) throw Error(r.status); return r.blob(); }).then(b => createImageBitmap(b, { colorSpaceConversion: 'none' }))
        .then(im => { this.fallos = 0; if (this.ran[q.k][q.s] === '…' + q.id) this.nuevas.push([q, im]); else im.close(); }, () => { this.fallos++; if (this.ran[q.k][q.s] === '…' + q.id) this.ran[q.k][q.s] = ''; })
        .finally(() => { this.vuelo--; this.sigue(); });
    }
  }
  quad(q, k) { const t = this.rt[q.k], T = this.T; t.viewport.set((q.i & 7) * T, (q.j & 7) * T, T, T); this.m.uniforms.k.value = k; this.r.setRenderTarget(t); this.r.render(this.esc, this.cam); }
  // vacía los huecos que ya no tocan; los mipmaps se rehacen una sola vez
  borra(l) { if (!l.length) return; const x = this.rt[l[0].k].texture; l.forEach((q, i) => { x.generateMipmaps = i === l.length - 1; this.quad(q, 0); }); this.r.setRenderTarget(null); }
  // sube a la GPU unas pocas por fotograma; devuelve cuántas quedan
  pinta(n = 2) {
    while (n-- > 0 && this.nuevas.length) { const [q, im] = this.nuevas.shift(); if (this.ran[q.k][q.s] !== '…' + q.id) { im.close(); continue; } this.tex.image = im; this.tex.needsUpdate = true; this.m.uniforms.rad.value = q.k > 1 ? 1.25 : .9; this.quad(q, 1); this.ran[q.k][q.s] = q.id; im.close(); }
    return this.nuevas.length + this.vuelo;
  }
}
