"""Edificios del Catastro: volúmenes, plantas reales, época y medianeras."""
import sys;sys.path.insert(0,'/tmp')
import numpy as np,cv2,json
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient
from junta import junta
KS=sys.argv[1:]
raw=np.frombuffer(junta(*KS),np.uint8)
# varint zigzag
fin=(raw&128)==0; ends=np.where(fin)[0]; st=np.r_[0,ends[:-1]+1]
vals=np.zeros(len(ends),np.int64)
for k in range(5):
    m=st+k<=ends; vals[m]|=(raw[(st+k)[m]].astype(np.int64)&127)<<(7*k)
V=((vals>>1)^-(vals&1)).tolist(); p=0
def g():
    global p; p+=1; return V[p-1]
nb=g();B=[[g(),g(),g(),g()] for _ in range(nb)]
def rings():
    o=[]
    for _ in range(g()):
        e=g();n=g();x=y=0;a=[]
        for _ in range(n): x+=g();y+=g();a.append((x/10,y/10))
        o.append((e,a))
    return o
P=[]
for _ in range(g()):
    b=g();f=g();P.append((b,f,rings()))
piscinas=[rings() for _ in range(g())]
print('edificios',nb,'cuerpos',len(P),'piscinas',len(piscinas),'fin',p,len(V))
H=np.load('datos/mdt5.npy');LX,LZ=8834.13,7038.98
def alt(x,y):
    a=np.clip(np.asarray(x)/LX*(H.shape[1]-1),0,H.shape[1]-1.01);b=np.clip(np.asarray(y)/LZ*(H.shape[0]-1),0,H.shape[0]-1.01)
    i=a.astype(int);j=b.astype(int);f=a-i;k=b-j
    return (H[j,i]*(1-f)+H[j,i+1]*f)*(1-k)+(H[j+1,i]*(1-f)+H[j+1,i+1]*f)*k
rng=np.random.default_rng(3)
iglesia=(( -15.6561+15.722)*98157,(28.177-28.14495)*110850)
C=[]
for b,f,rs in P:
    if f<1: continue
    ex=[a for e,a in rs if e==1];ho=[a for e,a in rs if e==0]
    for a in ex:
        try: pg=Polygon(a,[h for h in ho if len(h)>3 and Polygon(a).buffer(.01).contains(Polygon(h))])
        except Exception: continue
        pg=pg.buffer(0).simplify(.22)
        for q in (pg.geoms if pg.geom_type=='MultiPolygon' else [pg]):
            if q.is_empty or q.area<5: continue
            q=orient(q,1.0); c=q.centroid
            if not(2<c.x<LX-2 and 2<c.y<LZ-2): continue
            yr,uso,viv,_=B[b] if b>=0 else (0,0,0,0)
            C.append([b,f,q,yr,uso,viv,c.x,c.y])
print('cuerpos útiles',len(C))
# --- estilo ---
ESC=.6;RW,RH=int(LX/ESC)+1,int(LZ/ESC)+1;T=np.zeros((RH,RW),np.uint16)
nuevo=[]
par={}
for b,f,q,yr,uso,viv,cx,cy in C: par.setdefault(b,[0,0]);par[b][0]+=q.area;par[b][1]=max(par[b][1],f)
for b,f,q,yr,uso,viv,cx,cy in C:
    d=np.hypot(cx-iglesia[0],cy-iglesia[1]); ig=d<34 and uso!=1 or (abs(cx-iglesia[0])<27 and abs(cy-iglesia[1])<13)
    if ig: continue
    area=par[b][0]
    if uso in(2,3) or (uso!=1 and area>900): s=3
    elif uso in(4,6): s=4
    elif 0<yr<=1948: s=0
    elif d<230 and yr<1960 and f<=2: s=0
    elif yr<1978: s=1
    else: s=2
    if abs(cx-(-15.6551+15.722)*98157)<16 and abs(cy-(28.177-28.14415)*110850)<16 and uso==6: s=5
    fh={0:3.7,1:3.0,2:3.0,3:4.6,4:3.7,5:3.8}[s]
    xs=np.array(q.exterior.coords);z=alt(xs[:,0],xs[:,1]);z0=float(z.min())-.4;zt=float(np.percentile(z,35))+f*fh
    nuevo.append([b,s,f,q,z0,zt,fh,yr,cx,cy])
    pts=np.round(xs/ESC).astype(np.int32);v=int(round((zt+50)*10))
    m=np.zeros_like(T[:1,:1]);x0,y0=pts.min(0)-1;x1,y1=pts.max(0)+2;x0=max(x0,0);y0=max(y0,0);sub=T[y0:y1,x0:x1]
    k=np.zeros(sub.shape,np.uint8);cv2.fillPoly(k,[pts-[x0,y0]],1)
    for h in q.interiors: cv2.fillPoly(k,[np.round(np.array(h.coords)/ESC).astype(np.int32)-[x0,y0]],0)
    sub[(k>0)&(sub<v)]=v
print('estilos',np.bincount([n[1] for n in nuevo]))
PAL={0:12,1:12,2:12,3:4,4:5,5:1}
def cima(x,y):
    i,j=int(x/ESC),int(y/ESC); return T[j,i]/10-50 if 0<=i<RW and 0<=j<RH and T[j,i] else -99
out=[];est=[0,0,0,0]
hsh=lambda n:(int(n)*2654435761)&0xffffffff
for b,s,f,q,z0,zt,fh,yr,cx,cy in nuevo:
    r=hsh(b+7 if b>=0 else int(cx*7)); costa=cx<3150 and cy>1500 and cy<3400
    col=(r>>8)%PAL[s]
    x0,y0=(int(round(v*10)) for v in q.exterior.coords[0])
    rr=[q.exterior,*q.interiors]
    out+=[s|(col<<4)|((1 if costa else 0)<<9),f,int(round((z0+50)*10)),int(round((zt-z0)*10)),int(fh*10),(b if b>=0 else r)&0xffff,x0&0xffff,x0>>16,y0&0xffff,y0>>16,len(rr)]
    for ring in rr:
        c=np.array(ring.coords)[:-1];n=len(c);out.append(n);px,py=x0,y0
        for X,Y in c:
            X,Y=int(round(X*10)),int(round(Y*10));out+=[(X-px)&0xffff,(Y-py)&0xffff];px,py=X,Y
        for i in range(n):
            a,e=c[i],c[(i+1)%n];L=np.hypot(*(e-a))
            if L<.15: out+=[0,0];est[0]+=1;continue
            nx,ny=(e[1]-a[1])/L,-(e[0]-a[0])/L          # exterior en anillo antihorario (y hacia el sur: se comprueba)
            ts=[cima(a[0]+(e[0]-a[0])*t+nx*1.0,a[1]+(e[1]-a[1])*t+ny*1.0) for t in (.2,.5,.8)];t=sorted(ts)[1];lo=min(ts)
            if lo>=zt-.35: out+=[0,0];est[0]+=1
            elif t>z0+2.0: out+=[3,int(round(max(0,min(lo if lo>0 else t,zt)-z0)*10))];est[3]+=1
            else:
                mx,my=(a+e)/2;libre=9
                for k in (2,3.2,4.4):
                    if cima(mx+nx*k,my+ny*k)>z0+2.5: libre=k;break
                out+=[1 if libre==9 else 2,0];est[1 if libre==9 else 2]+=1
print('aristas ocultas/fachada/patio/medianera',est,'uint16',len(out))
np.array([len(nuevo)&0xffff,len(nuevo)>>16]+out,np.int64).astype(np.uint16).tofile('public/datos/casas.bin')
np.save('datos/techos.npy',T[::4,::4])
A=np.array([[n[8],n[9],n[1],n[2],n[7]] for n in nuevo]);np.save('datos/casas_c.npy',A)
print('año medio casco',np.median(A[(np.hypot(A[:,0]-iglesia[0],A[:,1]-iglesia[1])<400)&(A[:,4]>0),4]))
# piscinas: polígonos en dm con su cota
o=[]
for rs in piscinas:
    for e,a in rs:
        if e!=1 or len(a)<4: continue
        q=Polygon(a).buffer(0).simplify(.2)
        if q.is_empty or q.geom_type!='Polygon' or q.area<8: continue
        c=np.array(q.exterior.coords)[:-1]
        if not((c[:,0]>2).all() and (c[:,1]>2).all() and (c[:,0]<LX-2).all() and (c[:,1]<LZ-2).all()): continue
        z=float(alt(c[:,0],c[:,1]).max());o+=[len(c),int((z+50)*10)]
        for x,y in np.round(c*10).astype(int): o+=[x&0xffff,x>>16,y&0xffff,y>>16]
np.array(o,np.int64).astype(np.uint16).tofile('public/datos/piscinas.bin');print('piscinas.bin',len(o)*2)
