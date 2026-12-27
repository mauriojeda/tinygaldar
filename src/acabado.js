// Acabado: foto → anime → tinta. Tres pases de pantalla sobre color + normales.
import * as THREE from 'three';
const VS = 'out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mk = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; in vec2 vUv; ' + frag, uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false });

export class Acabado {
  constructor(r, movil) {
    this.r = r; this.movil = movil; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s = new THREE.Scene(); this.s.add(this.q);
    this.rt = new THREE.WebGLRenderTarget(4, 4, { count: 2, type: THREE.HalfFloatType, samples: movil ? 0 : 2 }); this.rt.textures[1].minFilter = this.rt.textures[1].magFilter = THREE.NearestFilter;
    const o = { depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o);
    const px = { value: new THREE.Vector2() }; this.px = px;
    this.tono = mk(`uniform sampler2D t,g; uniform float exp_,noche; uniform vec3 c0,c1; out vec4 o;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){ vec3 c=texture(t,vUv).rgb; float d=texture(g,vUv).a; c=pow(aces(c*exp_),vec3(1./2.2));
        vec3 f=mix(c1,c0,smoothstep(.05,1.,vUv.y)); o=vec4(d<=.001?f:c,1.); }`,
      { t: { value: this.rt.textures[0] }, g: { value: this.rt.textures[1] }, exp_: { value: 1 }, noche: { value: 0 }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() } });
    this.dib = mk(`uniform sampler2D t,g; uniform vec2 px; uniform float modo,esc,noche; out vec4 o;
      float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
      vec3 kuwa(vec2 uv,float r){ vec3 m[4];float v[4]; const int R=2; float n=float((R+1)*(R+1));
        for(int k=0;k<4;k++){ vec2 s=vec2(k%2==0?-1.:1.,k<2?-1.:1.); vec3 a=vec3(0.),b=vec3(0.); for(int i=0;i<=R;i++)for(int j=0;j<=R;j++){vec3 c=texture(t,uv+vec2(i,j)*s*px*r).rgb;a+=c;b+=c*c;} a/=n;b=abs(b/n-a*a); m[k]=a;v[k]=b.r+b.g+b.b; }
        vec3 c=vec3(0.);float w=0.; for(int k=0;k<4;k++){float q=1./(1e-4+pow(v[k]*60.,3.));c+=m[k]*q;w+=q;} return c/w; }
      float borde(vec2 uv,float e){ vec4 c=texture(g,uv); if(c.a<=.001){ float s=0.; for(int i=0;i<4;i++){vec2 d=i==0?vec2(1,0):i==1?vec2(-1,0):i==2?vec2(0,1):vec2(0,-1); s=max(s,step(.001,texture(g,uv+d*px*e).a));} return s; }
        vec4 a=texture(g,uv+vec2(px.x*e,0.)),b=texture(g,uv-vec2(px.x*e,0.)),d=texture(g,uv+vec2(0.,px.y*e)),f=texture(g,uv-vec2(0.,px.y*e));
        float cerca=smoothstep(900.,140.,c.a);
        float id=step(.05,max(max(abs(a.z-c.z),abs(b.z-c.z)),max(abs(d.z-c.z),abs(f.z-c.z))));
        float nn=max(distance(a.xy,b.xy),distance(d.xy,f.xy));
        float dd=max(abs(a.a+b.a-2.*c.a),abs(d.a+f.a-2.*c.a))/c.a;
        bool mar=c.z>.45&&c.z<.55, planta=c.z>.55&&c.z<.75;
        float e1=smoothstep(.45,.95,nn)*(mar?0.:planta?.35:1.); float e2=smoothstep(.006,.02,dd);
        float casaF=c.z>1.?smoothstep(420.,120.,c.a):smoothstep(1100.,300.,c.a); if(planta) casaF=smoothstep(330.,80.,c.a); return clamp(max(max(id*(planta?.45:.9)*casaF,e1*.85*casaF),e2*mix(.35,1.,casaF)),0.,1.); }
      float trama(vec2 p,float cel,float ang,float k){ float c=cos(ang),s=sin(ang); p=mat2(c,-s,s,c)*p/cel; vec2 f=fract(p)-.5; float r=sqrt(clamp(k,0.,1.))*.72; return 1.-smoothstep(r-.09,r+.09,length(f)); }
      void main(){
        vec2 p=vUv/px; vec4 G=texture(g,vUv); vec3 c=texture(t,vUv).rgb; bool fondo=G.a<=.001; float an=clamp(modo,0.,1.), ti=clamp(modo-1.,0.,1.);
        if(modo<.01){ o=vec4(c,1.); return; }
        vec3 k=fondo?c:kuwa(vUv,max(1.,esc*${movil ? '.75' : '1.05'})); float L=lum(k);
        // color plano por escalones, sombras hacia el azul
        float n=5.,q=L*n,b=(floor(q)+smoothstep(.32,.68,fract(q)))/n; vec3 a=k*mix(1.,(b+.02)/(L+.02),.72); float La=lum(a);
        a=mix(vec3(La),a,1.42); a=mix(a,a*vec3(.80,.90,1.22)+vec3(.0,.01,.045),smoothstep(.46,.14,La)*.8); a=clamp(a*1.06,0.,1.);
        float e=borde(vUv,esc*.62); 
        float lx=lum(texture(t,vUv+vec2(px.x*esc,0.)).rgb)-lum(texture(t,vUv-vec2(px.x*esc,0.)).rgb), ly=lum(texture(t,vUv+vec2(0.,px.y*esc)).rgb)-lum(texture(t,vUv-vec2(0.,px.y*esc)).rgb);
        bool mar=G.z>.45&&G.z<.55; float fino=fondo||mar?0.:smoothstep(.34,.7,length(vec2(lx,ly)));
        float som=smoothstep(.36,.12,La); if(!fondo) a=mix(a,a*vec3(.62,.60,.78),trama(p,4.6*esc,.785,som*.55)*.55*(1.-noche*.7));
        else { float s=smoothstep(.62,0.,vUv.y+(vUv.x-.5)*.18); a=mix(c,mix(c,vec3(1.),.5),trama(p,11.*esc,.785,s*.62)); }
        vec3 tin=mix(vec3(.075,.06,.11),vec3(.03,.035,.10),noche); a=mix(a,tin,clamp(e*.88+fino*.34,0.,.92));
        // página en blanco y negro
        float C=smoothstep(.05,.84,L); vec3 pap=vec3(.985,.98,.965); float neg=0.;
        if(!fondo){ neg=max(neg,1.-smoothstep(.07,.13,C)); neg=max(neg,trama(p,4.2*esc,.785,(1.-smoothstep(.08,.80,C))*.6)*step(C,.8)); if(mar){ neg=trama(p,5.*esc,.35,(1.-smoothstep(.1,.75,L))*.42); } }
        else { vec2 v=(vUv-vec2(.5,.46))*vec2(px.y/px.x,1.); float A=atan(v.y,v.x),R=length(v); float h=fract(sin(floor(A*70.)*91.7)*4375.5), w=abs(fract(A*70.)-.5); neg=step(w,.42*smoothstep(.56+h*.22,1.25,R))*step(.35,h); }
        neg=max(neg,max(e,fino*.75)); vec3 ink=mix(pap,vec3(.055,.05,.065),clamp(neg,0.,1.));
        o=vec4(mix(mix(c,a,an),ink,ti),1.); }`,
      { t: { value: this.a.texture }, g: { value: this.rt.textures[1] }, px, modo: { value: 1 }, esc: { value: 1 }, noche: { value: 0 } });
    // desenfoque de maqueta (tilt-shift) según la distancia al punto de interés
    this.fin = mk(`uniform sampler2D t,g; uniform vec2 px; uniform float foco,fuerza,esc,modo; out vec4 o;
      float coc(float d){ if(d<=.001) return 0.; return clamp(abs(d-foco)/foco*3.1-.42,0.,1.)*fuerza; }
      void main(){ float d=texture(g,vUv).a, r=coc(d); vec3 c=texture(t,vUv).rgb; 
        if(r>.03){ float w=1.; for(int i=1;i<${movil ? 12 : 18};i++){ float a=float(i)*2.39996, q=sqrt(float(i)/${movil ? '12.' : '18.'}); vec2 u=vUv+vec2(cos(a),sin(a))*q*r*7.*esc*px; float k=texture(g,u).a<=.001?.25:1.; c+=texture(t,u).rgb*k; w+=k; } c/=w; }
        vec2 v=vUv-.5; float vi=1.-dot(v,v)*.42*(1.-clamp(modo-1.,0.,1.)); o=vec4(c*vi,1.); }`,
      { t: { value: this.b.texture }, g: { value: this.rt.textures[1] }, px, foco: { value: 300 }, fuerza: { value: 1 }, esc: { value: 1 }, modo: { value: 1 } });
  }
  medida(w, h, dpr) { for (const t of [this.rt, this.a, this.b]) t.setSize(w * dpr | 0, h * dpr | 0); this.px.value.set(1 / (w * dpr | 0), 1 / (h * dpr | 0)); const e = Math.max(1, dpr * (w < 700 ? .85 : 1)); this.dib.uniforms.esc.value = this.fin.uniforms.esc.value = e; }
  pase(m, dst) { this.q.material = m; this.r.setRenderTarget(dst); this.r.render(this.s, this.cam); }
  pinta(escena, cam) { this.r.setRenderTarget(this.rt); this.r.setClearColor(0, 0); this.r.clear(); this.r.render(escena, cam); this.pase(this.tono, this.a); this.pase(this.dib, this.b); this.pase(this.fin, null); }
}
