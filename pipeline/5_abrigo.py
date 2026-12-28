"""Abrigo de la costa: qué parte del oleaje de cada dirección llega a cada punto, trazando rayos sobre la costa real."""
import numpy as np,cv2,re,json,math
LX,LZ=8834.13,7038.98
B=np.load('datos/fondo.npy');mar0=(B<0).astype(np.uint8)
W,H=298,238;px=LX/W;pz=LZ/H
M=cv2.resize(mar0.astype(np.float32),(W*2,H*2),interpolation=cv2.INTER_AREA)>.5   # ~15 m
h2,w2=M.shape;qx=LX/w2;qz=LZ/h2
def libre(x,z,az,paso=14.,ini=0):
    """x,z en metros (arreglos): 1 si el rayo hacia az (de donde viene la ola) sale a mar abierto"""
    a=math.radians(az);dx,dz=math.sin(a)*paso,-math.cos(a)*paso;ok=np.ones(x.shape,bool);dentro=np.ones(x.shape,bool);X=x+dx*ini;Z=z+dz*ini
    for _ in range(820):
        i=(X/qx).astype(int);j=(Z/qz).astype(int);dentro&=(i>=0)&(j>=0)&(i<w2)&(j<h2)
        if not (dentro&ok).any(): break
        k=dentro&ok;ok[k]&=M[j[k],i[k]];X=X+dx;Z=Z+dz
    return ok&(not 80<az%360<215)   # más allá del mapa sigue la isla: Guía y Arucas al este, Agaete y La Aldea al sur
fino=np.arange(190,456,5)
def abanico(x,z,ini=0):
    A=np.stack([libre(x,z,a,ini=ini) for a in fino]).astype(np.float32)   # [az, ...]
    return A
# mapa: 8 direcciones de procedencia, cada una con la apertura angular del mar de fondo
yy,xx=np.mgrid[:H,:W];x=(xx+.5)*px;z=(yy+.5)*pz
A=abanico(x,z,3);DIR=[210,240,270,300,330,360,390,420];out=[]
costa=(cv2.resize(cv2.distanceTransform(mar0,cv2.DIST_L2,5)*4.42,(W,H))>42).astype(np.uint8)
for d in DIR:
    w=np.exp(-.5*((fino-d)/17.)**2);m=(A*w[:,None,None]).sum(0)/w.sum();m=np.maximum(m,.0)
    # rellena la tierra con el valor del mar vecino para que la orilla no se quede a cero
    v=np.where(costa>0,m,0).astype(np.float32);p=costa.astype(np.float32)
    for _ in range(4): b=cv2.GaussianBlur(p,(0,0),1.6);v2=cv2.GaussianBlur(v,(0,0),1.6)/np.maximum(b,1e-3);v=np.where(p>0,v,np.where(b>.02,v2,0)).astype(np.float32);p=np.maximum(p,(b>.02).astype(np.float32))
    out.append(cv2.GaussianBlur(v,(0,0),.9))
atlas=np.vstack([np.hstack(out[:4]),np.hstack(out[4:])]);cv2.imwrite('public/datos/abrigo.webp',(atlas*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82]);print('abrigo.webp',atlas.shape)
# playas: apertura cada 10 grados, medida unos 70 m mar adentro
s=open('src/lugares.js').read();P=re.findall(r"playa\('(\w+)', ([\d.]+), (-[\d.]+), '([^']+)'",s)+[('fronton','28.16660','-15.65410','El Frontón')]
D=cv2.distanceTransform(mar0,cv2.DIST_L2,5)*4.42;hh,ww=mar0.shape;R={}
for id,la,lo,n in P:
    X=(float(lo)+15.722)/.09*ww;Z=(28.177-float(la))/.0635*hh;yy,xx=np.mgrid[:hh,:ww];d=np.hypot(xx-X,yy-Z)*4.42;ok=(D>55)&(D<95);d[~ok]=1e9
    k=np.argsort(d.ravel())[:60:6];j,i=np.unravel_index(k,d.shape);a=abanico((i+.5)/ww*LX,(j+.5)/hh*LZ).mean(1)
    f=[float(np.interp(g,fino,a)) for g in range(200,451,10)];R[id]=[round(v*9) for v in f]
    abre=[g%360 for g,v in zip(range(200,451,10),f) if v>.5];print(f'{n:26s}{d.ravel()[k[0]]:5.0f} m  abierta a {abre[0] if abre else "-"}..{abre[-1] if abre else "-"}')
open('src/abrigo.js','w').write("// Generado por pipeline/5_abrigo.py: apertura (0–9) de cada playa al oleaje que viene de 200°, 210°… 450°\nexport const ABRIGO = {\n"+"".join(f"  {k}: '{''.join(map(str,v))}',\n" for k,v in R.items())+"};\n")
cv2.imwrite('/tmp/v.png',cv2.resize((atlas*255).astype(np.uint8),None,fx=1.3,fy=1.3))
