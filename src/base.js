// Medidas, uniformes y ruido comunes. 1 unidad = 10 metros; x = este, z = sur, y = altura.
import * as THREE from 'three';

export const LX = 883.413, LZ = 703.898, NX = 897, NZ = 705, LON0 = -15.722, LAT0 = 28.177;
export const lonX = lon => (lon - LON0) * 9815.7 - LX / 2, latZ = lat => (LAT0 - lat) * 11085 - LZ / 2;
export const BASE = -21, HONDO = 2.4;      // suelo del bloque y exageración del fondo en el modo submarino
export const azar = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export const U = {
  tiempo: { value: 0 }, buceo: { value: 0 }, sol: { value: new THREE.Vector3(.24, .80, .55).normalize() }, cielo: { value: new THREE.Color('#bfe6f7') },
  baseC: { value: null }, mascara: { value: null }, alturas: { value: null }, niveles: { value: [null, null, null, null] }, centro: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(-1e4, -1e4, 0)) },
  merc: { value: new THREE.Vector4() }, mercZ: { value: new THREE.Vector3() }, ojo: { value: new THREE.Vector3() }, oleaje: { value: null }, nivel: { value: 0 }, ola: { value: new THREE.Vector4(.26, .97, 11, 1.2) },
};

export const RUIDO = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;

// Ruido de tabla para el fondo marino: idéntico en el sombreador y en JS, para posar cosas encima
const TAB = 256, tabla = new Uint8Array(TAB * TAB); { let x = 1234567; for (let i = 0; i < tabla.length; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; tabla[i] = x >>> 11; } }
{ const t = new THREE.DataTexture(tabla, TAB, TAB, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; U.azarT = { value: t }; }
export const FONDO = `
  uniform sampler2D alturas,azarT;
  float altM(vec2 p){ return textureLod(alturas,(p/vec2(${LX},${LZ})+.5)*vec2(${NX - 1}.,${NZ - 1}.)/vec2(${NX}.,${NZ}.)+.5/vec2(${NX}.,${NZ}.),0.).r; }
  float rT(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return textureLod(azarT,(i+f+.5)/${TAB}.,0.).r; }
  float roca(vec2 p,float h){ float costa=smoothstep(2.6,.15,-h); float m=rT(p*.16+3.7)*.62+rT(p*.47+9.1)*.38; return smoothstep(.62-costa*.36,.72-costa*.36,m); }
  float fondoY(vec2 p){ float h=altM(p); if(h>-.02) return h; float r=roca(p,h), a=min(1.,-h*.62);
    float c=abs(rT(p*.62+1.3)*2.-1.), d=abs(rT(p*1.7+5.2)*2.-1.), e=rT(p*4.3);
    return h*${HONDO}+a*(r*(1.05*(1.-c)*(.35+.65*rT(p*.23))+.36*(1.-d)+.10*e)+(1.-r)*.028*sin((p.x*.8+p.y*.6)*7.+rT(p*.7)*6.)-.12); }
`;
const paso = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const rT = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const q = (a, b) => tabla[(b & 255) * TAB + (a & 255)] / 255, u = q(i, j), v = q(i + 1, j), w = q(i, j + 1), z = q(i + 1, j + 1); return (u + (v - u) * f) * (1 - g) + (w + (z - w) * f) * g; };

export class Relieve {
  constructor(buf, mallas) {
    const n = NX * NZ, b = new Uint8Array(buf), q = new Uint16Array(n), g = new Uint8Array(mallas); this.g = new Float32Array(n); this.h = new Float32Array(n);
    for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) { const d = b[k] | b[k + n] << 8; q[k] = d + (i ? q[k - 1] : j ? q[k - NX] : 0); const m = q[k] / 20 - 100; this.g[k] = m / 10; this.h[k] = m > 0 ? (m + g[k] / 255 * 5) / 10 : m / 10; }
    this.mallas = g;
  }
  textura() { const a = new Uint16Array(this.g.length); for (let i = 0; i < a.length; i++) a[i] = THREE.DataUtils.toHalfFloat(this.g[i]); const t = new THREE.DataTexture(a, NX, NZ, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
  muestra(x, z, t = this.g) {
    let i = (x / LX + .5) * (NX - 1), j = (z / LZ + .5) * (NZ - 1); i = Math.min(Math.max(i, 0), NX - 1.001); j = Math.min(Math.max(j, 0), NZ - 1.001);
    const a = i | 0, b = j | 0, f = i - a, k = j - b, q = b * NX + a; return (t[q] * (1 - f) + t[q + 1] * f) * (1 - k) + (t[q + NX] * (1 - f) + t[q + NX + 1] * f) * k;
  }
  roca(x, z, h) { const c = paso(2.6, .15, -h), m = rT(x * .16 + 3.7, z * .16 + 3.7) * .62 + rT(x * .47 + 9.1, z * .47 + 9.1) * .38; return paso(.62 - c * .36, .72 - c * .36, m); }
  fondo(x, z) {
    const h = this.muestra(x, z); if (h > -.02) return h; const r = this.roca(x, z, h), a = Math.min(1, -h * .62), c = Math.abs(rT(x * .62 + 1.3, z * .62 + 1.3) * 2 - 1), d = Math.abs(rT(x * 1.7 + 5.2, z * 1.7 + 5.2) * 2 - 1);
    return h * HONDO + a * (r * (1.05 * (1 - c) * (.35 + .65 * rT(x * .23, z * .23)) + .36 * (1 - d) + .10 * rT(x * 4.3, z * 4.3)) + (1 - r) * .028 * Math.sin((x * .8 + z * .6) * 7 + rT(x * .7, z * .7) * 6) - .12);
  }
}

// Muestra el suelo: ortofoto de base más las teselas nítidas cargadas alrededor del punto de vista
export const SUELO = `
  uniform sampler2D baseC,mascara; uniform sampler2D niveles[4]; uniform vec3 centro[4]; uniform vec4 merc; uniform vec3 mercZ;
  vec2 tesela(vec2 p){ return vec2(merc.x*p.x+merc.y, mercZ.x+mercZ.y*p.y+mercZ.z*p.y*p.y); }
  vec3 lin(vec4 s){ return pow(s.rgb/max(s.a,.003),vec3(2.2))*s.a; }
  vec4 capa(sampler2D s,vec2 t,vec2 dx,vec2 dy,vec3 c){ vec2 d=abs(t-c.xy); float m=max(d.x,d.y); if(c.z<.5||m>3.45) return vec4(0.); return textureGrad(s,t*.125,dx*.125,dy*.125)*smoothstep(3.45,2.9,m); }
  vec3 suelo(vec2 p){ vec2 uv=p/vec2(${LX},${LZ})+.5; vec3 c=texture(baseC,uv).rgb;
    vec2 t=tesela(p),dx=dFdx(t),dy=dFdy(t); vec4 s;
    s=capa(niveles[0],t,dx,dy,centro[0]); c=c*(1.-s.a)+lin(s);
    s=capa(niveles[1],t*2.,dx*2.,dy*2.,centro[1]); c=c*(1.-s.a)+lin(s);
    s=capa(niveles[2],t*4.,dx*4.,dy*4.,centro[2]); c=c*(1.-s.a)+lin(s);
    s=capa(niveles[3],t*8.,dx*8.,dy*8.,centro[3]); c=c*(1.-s.a)+lin(s);
    return c*(1.+1.5*exp(-dot(c,vec3(.33))*16.))+.006; } // aclara las sombras que ya trae la foto
`;

// Cada material escribe además normal + identificador + distancia: con eso se dibuja la tinta.
export function conTinta(mat, id = '0.0', extra) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vDist; varying vec3 vMundo;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vDist=-mvPosition.z; vec4 mm=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          mm=instanceMatrix*mm;
        #endif
        vMundo=(modelMatrix*mm).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      layout(location=1) out highp vec4 gTinta;
      varying float vDist; varying vec3 vMundo; uniform float tiempo,buceo; uniform vec3 sol,cielo,ojo; ${RUIDO}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        gTinta=vec4(normalize(normal).xy, ${id}, vDist);`);
    extra?.(s);
  };
  mat.customProgramCacheKey = () => id + (extra ? extra.toString().length + extra.toString().slice(0, 600) : '');
  return mat;
}
export const lamb = o => new THREE.MeshLambertMaterial(o);
export const pon = (s, a, b) => { if (!s.includes(a)) throw Error('sombreador: falta ' + a); return s.replace(a, b); };
// el agua se come el color con la distancia (solo cuando la cámara está sumergida)
export const NIEBLA = `{ float su=smoothstep(.3,-.4,ojo.y); float f=1.-exp(-vDist*.045); outgoingLight=mix(outgoingLight,vec3(.010,.115,.20),f*su); }`;
