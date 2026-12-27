// Acabado anime: un pase que da color, línea de tinta y trama, y otro que suaviza los bordes.
import * as THREE from 'three';
const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; in vec2 vUv; ' + frag, uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

export class Acabado {
  constructor(r, movil) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, samples: movil ? 0 : 4 }); this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = THREE.NearestFilter;
    this.a = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); const px = this.px = { value: new THREE.Vector2() };
    this.dib = mk(`uniform sampler2D t,g; uniform vec2 px; uniform float esc,agua,tiempo; uniform vec3 c0,c1; uniform vec2 solP; out vec4 o;
      float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
      vec3 tono(vec3 x){ x=clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); return pow(x,vec3(1./2.2)); }
      vec3 col(vec2 u){ return tono(texture(t,u).rgb); }
      float h1(float n){return fract(sin(n*91.7)*4375.5);}
      float borde(vec4 c,float e){ if(c.a<=.001){ float s=0.; s=max(s,step(.001,texture(g,vUv+vec2(px.x*e,0.)).a)); s=max(s,step(.001,texture(g,vUv-vec2(px.x*e,0.)).a)); s=max(s,step(.001,texture(g,vUv+vec2(0.,px.y*e)).a)); s=max(s,step(.001,texture(g,vUv-vec2(0.,px.y*e)).a)); return s; }
        vec4 a=texture(g,vUv+vec2(px.x*e,0.)),b=texture(g,vUv-vec2(px.x*e,0.)),d=texture(g,vUv+vec2(0.,px.y*e)),f=texture(g,vUv-vec2(0.,px.y*e));
        float id=step(.05,max(max(abs(a.z-c.z),abs(b.z-c.z)),max(abs(d.z-c.z),abs(f.z-c.z))));
        float nn=max(distance(a.xy,b.xy),distance(d.xy,f.xy)), dd=max(abs(a.a+b.a-2.*c.a),abs(d.a+f.a-2.*c.a))/c.a;
        bool mar=c.z>.45&&c.z<.55, planta=c.z>.55&&c.z<.75;
        float e1=smoothstep(.45,.95,nn)*(mar?0.:planta?.3:1.), e2=smoothstep(.006,.02,dd);
        float F=c.z>1.?smoothstep(460.,90.,c.a):smoothstep(1100.,300.,c.a); if(planta) F=smoothstep(300.,60.,c.a);
        return clamp(max(max(id*(planta?.4:.92)*F,e1*.85*F),e2*mix(.3,1.,F)),0.,1.); }
      float trama(vec2 p,float cel,float ang,float k){ float c=cos(ang),s=sin(ang); p=mat2(c,-s,s,c)*p/cel; vec2 f=fract(p)-.5; float r=sqrt(clamp(k,0.,1.))*.72; return 1.-smoothstep(r-.09,r+.09,length(f)); }
      void main(){
        vec2 p=vUv/px; vec4 G=texture(g,vUv); bool fondo=G.a<=.001; vec3 a;
        if(fondo){ a=mix(c1,c0,smoothstep(.02,1.,vUv.y)); float s=smoothstep(.62,0.,vUv.y+(vUv.x-.5)*.18)*(1.-agua); a=mix(a,mix(a,vec3(1.),.5),trama(p,11.*esc,.785,s*.62));
          a+=agua*vec3(.02,.05,.06)*(.5+.5*sin(vUv.y*9.+tiempo*.6)); }
        else { vec3 k=col(vUv); float L=lum(k), n=5., q=L*n, b=(floor(q)+smoothstep(.3,.7,fract(q)))/n; a=k*mix(1.,(b+.02)/(L+.02),.62); float La=lum(a);
          a=mix(vec3(La),a,1.34); a=mix(a,a*vec3(.80,.90,1.22)+vec3(0.,.01,.045),smoothstep(.42,.10,La)*.7*(1.-agua)); a=clamp(a*1.05,0.,1.);
          float lx=lum(col(vUv+vec2(px.x*esc,0.)))-lum(col(vUv-vec2(px.x*esc,0.))), ly=lum(col(vUv+vec2(0.,px.y*esc)))-lum(col(vUv-vec2(0.,px.y*esc)));
          bool mar=G.z>.45&&G.z<.55; float fino=mar?0.:smoothstep(.30,.62,length(vec2(lx,ly)));
          float som=smoothstep(.34,.1,La)*(1.-agua); a=mix(a,a*vec3(.66,.64,.80),trama(p,4.4*esc,.785,som*.5)*.45);
          a=mix(a,mix(vec3(.075,.06,.11),vec3(.0,.10,.17),agua),clamp(borde(G,esc*.62)*mix(.86,.55,agua)*mix(1.,smoothstep(34.,5.,G.a),agua)+fino*.3*(1.-agua),0.,.9)); }
        if(agua>.01){ // rayos de sol que entran por la superficie
          vec2 d=vUv-solP; float an=atan(d.x,-d.y), r=length(d*vec2(px.y/px.x,1.)); float R=0.; for(int i=0;i<3;i++){ float f=float(i); R+=smoothstep(.55,1.,sin(an*(17.+f*11.)+tiempo*(.22+f*.13)*(mod(f,2.)*2.-1.)+f*2.)*.5+.5); }
          a+=agua*R*.075*smoothstep(1.5,.1,r)*vec3(.75,1.,.95)*smoothstep(0.,14.,fondo?40.:G.a); }
        vec2 v=vUv-.5; o=vec4(a*(1.-dot(v,v)*mix(.3,.75,agua)),1.); }`,
      { t: { value: this.rt.textures[0] }, g: { value: this.rt.textures[1] }, px, esc: { value: 1 }, agua: { value: 0 }, tiempo: { value: 0 }, solP: { value: new THREE.Vector2(.4, 1.25) }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() } });
    // FXAA reducido
    this.fin = mk(`uniform sampler2D t; uniform vec2 px; out vec4 o; float l(vec3 c){return dot(c,vec3(.299,.587,.114));}
      void main(){ vec3 M=texture(t,vUv).rgb; float m=l(M),a=l(texture(t,vUv+vec2(-px.x,-px.y)).rgb),b=l(texture(t,vUv+vec2(px.x,-px.y)).rgb),c=l(texture(t,vUv+vec2(-px.x,px.y)).rgb),d=l(texture(t,vUv+px).rgb);
        float mn=min(m,min(min(a,b),min(c,d))),mx=max(m,max(max(a,b),max(c,d))); if(mx-mn<max(.05,mx*.125)){ o=vec4(M,1.); return; }
        vec2 D=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float r=max((a+b+c+d)*.03125,.0078),k=1./(min(abs(D.x),abs(D.y))+r); D=clamp(D*k,-6.,6.)*px;
        vec3 A=.5*(texture(t,vUv+D*(1./3.-.5)).rgb+texture(t,vUv+D*(2./3.-.5)).rgb),B=A*.5+.25*(texture(t,vUv-D*.5).rgb+texture(t,vUv+D*.5).rgb); float q=l(B); o=vec4(q<mn||q>mx?A:B,1.); }`, { t: { value: this.a.texture }, px });
  }
  medida(w, h, dpr) { const W = Math.round(w * dpr), H = Math.round(h * dpr); this.rt.setSize(W, H); this.a.setSize(W, H); this.px.value.set(1 / W, 1 / H); this.dib.uniforms.esc.value = Math.max(1, dpr * (w < 700 ? .85 : 1)); }
  pase(m, dst) { this.q.material = m; this.r.setRenderTarget(dst); this.r.render(this.s, this.cam); }
  pinta(escena, cam) { this.r.setRenderTarget(this.rt); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(escena, cam); this.pase(this.dib, this.a); this.pase(this.fin, null); }
}
