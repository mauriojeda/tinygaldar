"""Altimetría final, máscaras, edificios y vegetación. Salida: public/datos/*"""
import cv2,json,numpy as np
from scipy import ndimage as nd
z=np.load('datos/r.npz'); reg,L,lev=z['reg'],z['L'],dict(z['lev'].tolist())
O=cv2.imread('datos/orto.png');B=cv2.imread('datos/base.png').astype(int);W=3840;MPP=3627/W
# --- mar (azul del mapa base) ---
sea=(np.abs(B-np.array([255,209,176])).sum(2)<26).astype(np.uint8)
sea=cv2.morphologyEx(sea,cv2.MORPH_CLOSE,np.ones((23,23),np.uint8)); sea[:960,:960]=1
md=(cv2.imread('datos/mdt.png',0)>200).astype(np.uint8); sea[:960,960:1920]=cv2.resize(cv2.medianBlur(md,5)[:240,240:480]*255,(960,960),interpolation=cv2.INTER_CUBIC)>127
sea=cv2.morphologyEx(sea,cv2.MORPH_OPEN,np.ones((9,9),np.uint8))
l,n=nd.label(sea);sz=np.bincount(l.ravel());sz[0]=0;sea=np.isin(l,np.where(sz>40000)[0]).astype(np.uint8)
# --- altura ---
S=960; r2=reg[::2,::2]; Lm=cv2.resize(L.astype(np.uint8),(S,S),interpolation=cv2.INTER_AREA)
from collections import Counter
from scipy.sparse import lil_matrix
from scipy.sparse.linalg import lsqr
h0=z['h0']; T=reg.shape[0]; adj=Counter()
for dy,dx in ((5,0),(0,5)):
    a=reg[:T-dy,:T-dx];b=reg[dy:,dx:];k=(a>0)&(b>0)&(a!=b)
    for u,v in zip(a[k].tolist(),b[k].tolist()): adj[(min(u,v),max(u,v))]+=1
ids=list(lev);ix={i:n for n,i in enumerate(ids)};med=nd.median(h0,reg,ids);rows=[]
for (u,v),w in adj.items():
    if u in ix and v in ix and w>20:
        d=lev[v]-lev[u]; sg=np.sign(d) if d else np.sign(med[ix[v]]-med[ix[u]]); rows.append((ix[u],ix[v],sg,w**.5))
Mx=lil_matrix((len(rows)+len(ids),len(ids)));rhs=np.zeros(len(rows)+len(ids))
for n,(u,v,sg,w) in enumerate(rows): Mx[n,v]=w;Mx[n,u]=-w;rhs[n]=sg*w
for n,i in enumerate(ids): k=60 if i in set(z['semilla'].tolist()) else 4; Mx[len(rows)+n,n]=k;rhs[len(rows)+n]=lev[i]*k
sol=lsqr(Mx.tocsr(),rhs)[0]; print('ajuste de niveles, cambio máx',np.abs(sol-[lev[i] for i in ids]).max())
lut=np.full(reg.max()+1,np.nan)
for i,v in zip(ids,sol): lut[i]=v
A=lut[reg]; A[L]=np.nan
hi=nd.grey_dilation(np.nan_to_num(A,nan=-99),size=(5,5)); lo=nd.grey_erosion(np.nan_to_num(A,nan=999),size=(5,5))
fixF=L&(hi>-90)&(hi-lo>.2); val=(hi+lo)*5+5
s2=cv2.resize(sea,(1920,1920),interpolation=cv2.INTER_AREA)>0
fixF[s2]=True; val[s2]=0
def down(f,v,k):
    n=f.shape[0]//k; c=f[:n*k,:n*k].reshape(n,k,n,k).sum((1,3)); s=np.where(f,v,0)[:n*k,:n*k].reshape(n,k,n,k).sum((1,3))
    return c>0,np.where(c>0,s/np.maximum(c,1),0)
h=None
for k,it in ((32,1500),(16,1200),(8,900),(4,700),(2,500)):
    f,v=down(fixF,val,k); m=f.shape[0]
    if k<=4: # cima
        f[int(1146/k),int(1548/k)]=True; v[int(1146/k),int(1548/k)]=434
    h=np.full((m,m),60.) if h is None else cv2.resize(h,(m,m),interpolation=cv2.INTER_LINEAR)
    h[f]=v[f]
    for _ in range(it):
        p=np.pad(h,1,mode='edge'); h=(p[2:,1:-1]+p[:-2,1:-1]+p[1:-1,2:]+p[1:-1,:-2])/4; h[f]=v[f]
s9=cv2.resize(sea,(S,S),interpolation=cv2.INTER_AREA)>0
g=cv2.GaussianBlur(h,(0,0),4.5); fine=cv2.GaussianBlur(h,(0,0),1.6)
coast=np.exp(-nd.distance_transform_edt(~s9)/14); h=g*(1-coast)+fine*coast
yy,xx=np.mgrid[:S,:S]; dp=np.hypot(yy-573,xx-774); print('cima antes',h.max()); h+=np.maximum(0,434-h.max())*np.exp(-(dp/60)**2)
dl=nd.distance_transform_edt(s9); 
land=np.maximum(h,1.2)
h=np.where(s9,-np.minimum(1.5+dl*.35,26),land)
print('altura max',h.max(),'casco',h[int((28.1712-28.14497)/.0327*S),int((15.6705-15.65609)/.037*S)])
# --- edificios ---
R,G,Bl=B[...,2],B[...,1],B[...,0]
fill=(np.abs(R-254)<9)&(np.abs(G-234)<9)&(np.abs(Bl-215)<14)
salmon=(np.abs(R-250)<12)&(np.abs(G-212)<12)&(np.abs(Bl-190)<16)
F=fill.astype(np.uint8)
line=((R-Bl)>52)&(R>235)&(G<226)         # medianeras
dark=(B.sum(2)<560)                        # rótulos
near=cv2.dilate(F,np.ones((9,9),np.uint8))
F2=((F>0)|((dark)&(cv2.boxFilter(F.astype(np.float32),-1,(15,15))>.42)))&~line
F2=cv2.morphologyEx(F2.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8))
nl,lb,stt,_=cv2.connectedComponentsWithStats(F2,connectivity=4)
bl=[];rng=np.random.default_rng(7);bm=np.zeros((W,W),np.uint8)
hh=cv2.resize(h.astype(np.float32),(W,W))
IG=(1520,3078) 
for i in range(1,nl):
    x,y,w,hh_,a=stt[i]
    if a<34: continue
    m=(lb[y:y+hh_,x:x+w]==i).astype(np.uint8); m=cv2.dilate(np.pad(m,3),np.ones((3,3),np.uint8))
    c=max(cv2.findContours(m,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0],key=cv2.contourArea)
    p=cv2.approxPolyDP(c,1.9 if a<900 else 2.3,True)[:,0]+[x-3,y-3]
    if len(p)<3: continue
    cv2.fillPoly(bm,[p],1); area=a*MPP*MPP; cx,cy=p.mean(0)
    k=rng.random(); d=np.hypot(cx-1560,cy-3060)*MPP
    if area>1500: fl=2
    elif area<25: fl=1
    else: fl=1+(k>.34)+(k>.88)+(d<300 and k>.7)
    if cx>3480 and cy>3330 and area>220: fl=4+(k>.5)
    if d<60 and False: pass
    bl.append((p,int(fl),area))
print('edificios',len(bl))
out=[]
for p,fl,a in bl:
    z0=min(hh[min(max(int(v[1]),0),W-1),min(max(int(v[0]),0),W-1)] for v in p)
    out+= [len(p),fl]+[int(t) for v in p for t in v]
np.array(out,np.uint16).tofile('public/datos/casas.bin')
# --- invernaderos ---
hsv=cv2.cvtColor(cv2.GaussianBlur(O,(0,0),3),cv2.COLOR_BGR2HSV).astype(int)
gh=((hsv[...,1]<58)&(hsv[...,2]>118)&~((hsv[...,0]<22)&(hsv[...,1]>34))).astype(np.uint8)
gh[(cv2.dilate(sea,np.ones((61,61),np.uint8))>0)|(cv2.dilate(bm,np.ones((13,13),np.uint8))>0)]=0
agri=(np.abs(B-np.array([201,234,231])).sum(2)<24).astype(np.uint8); agri[:960,960:1920]=1
el=lambda k: cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k))
gh=cv2.morphologyEx(gh,cv2.MORPH_CLOSE,el(19)); gh=cv2.morphologyEx(gh,cv2.MORPH_OPEN,el(21)); gh=cv2.morphologyEx(gh&cv2.morphologyEx(agri,cv2.MORPH_CLOSE,el(5)),cv2.MORPH_OPEN,el(9))
# fuera montaña
yy,xx=np.mgrid[:W,:W]; gh[(hh>150)]=0
nl2,lb2,st2,_=cv2.connectedComponentsWithStats(gh); keep=np.where(st2[:,4]>2400)[0]; gh=(np.isin(lb2,keep[keep>0])).astype(np.uint8)
print('invernaderos ha',gh.sum()*MPP**2/1e4)
# --- vegetación ---
b,g_,r=[O[...,i].astype(int) for i in range(3)]
veg=((g_-b>8)&(g_>=r-7)&(g_<150)&(g_+r<235)&(sea==0)&(bm==0)&(gh==0)).astype(np.float32)
dens=cv2.boxFilter(veg,-1,(41,41)); v7=cv2.boxFilter(veg,-1,(7,7))
pts=[];step=6.2
for yi in np.arange(6,W-6,step):
    for xi in np.arange(6,W-6,step):
        x=xi+rng.uniform(-2,2);y=yi+rng.uniform(-2,2);q=v7[int(y),int(x)]
        if q>.42: pts.append((x,y,0 if dens[int(y),int(x)]>.42 else 1))
pts=np.array(pts); rng.shuffle(pts); print('plantas',len(pts),(pts[:,2]==1).sum())
ban=pts[pts[:,2]==0][:34000]; tr=pts[pts[:,2]==1][:7000]
np.round(ban[:,:2]*10).astype(np.uint16).tofile('public/datos/platanos.bin');np.round(tr[:,:2]*10).astype(np.uint16).tofile('public/datos/arboles.bin')
# --- agua dulce (estanques) ---
pond=((np.abs(B-np.array([241,232,190])).sum(2)<30)).astype(np.uint8);pond=cv2.morphologyEx(pond,cv2.MORPH_OPEN,np.ones((5,5),np.uint8))
dk=cv2.GaussianBlur(O,(0,0),2).sum(2)<270; pond=(pond>0)&dk
# --- exportar ---
gh4=cv2.GaussianBlur(cv2.erode(gh,np.ones((3,3),np.uint8)).astype(np.float32),(0,0),1.2)
n=769; H=cv2.resize(h.astype(np.float32),(n,n),interpolation=cv2.INTER_LINEAR); 
(np.clip((H+40)*100,0,65535)).astype(np.uint16).tofile('public/datos/relieve.bin')
cv2.resize(gh4*255,(n,n),interpolation=cv2.INTER_AREA).astype(np.uint8).tofile('public/datos/invernaderos.bin')
# normales con las cárcavas del volcán, sacadas de la luz de la ortofoto
Q=1920; h2=cv2.resize(h.astype(np.float32),(Q,Q),interpolation=cv2.INTER_CUBIC); h2=cv2.GaussianBlur(h2,(0,0),1.5)
gr=cv2.resize(cv2.cvtColor(O,cv2.COLOR_BGR2GRAY),(Q,Q),interpolation=cv2.INTER_AREA).astype(np.float32)
hp=cv2.GaussianBlur(gr,(0,0),.8)-cv2.GaussianBlur(gr,(0,0),9)
yy,xx=np.mgrid[:Q,:Q]; bare=1-cv2.GaussianBlur(cv2.resize((cv2.dilate(bm|gh,np.ones((9,9),np.uint8))|(veg>0)|sea).astype(np.float32),(Q,Q)),(0,0),3)
mt=np.clip((h2-70)/60,0,1)*bare+.25*bare; h3=h2+np.clip(hp,-35,35)*.075*mt
px=3627/Q; ny=np.ones((Q,Q)); nx=-(np.gradient(h3,axis=1)/px); nz=-(np.gradient(h3,axis=0)/px); ln=np.sqrt(nx**2+1+nz**2)
nm=np.dstack([nz/ln,1/ln,nx/ln])*127.5+127.5; cv2.imwrite('public/datos/normales.webp',nm.astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,90])
urb=np.clip(cv2.GaussianBlur(cv2.resize(bm.astype(np.float32),(Q,Q),interpolation=cv2.INTER_AREA),(0,0),7)*2.4,0,1)*(1-cv2.resize(bm.astype(np.float32),(Q,Q),interpolation=cv2.INTER_AREA))
mask=np.dstack([(urb*255).astype(np.uint8),cv2.resize(pond.astype(np.uint8)*255,(Q,Q),interpolation=cv2.INTER_AREA),cv2.resize(gh*255,(Q,Q),interpolation=cv2.INTER_AREA)])
cv2.imwrite('public/datos/mascaras.webp',mask,[cv2.IMWRITE_WEBP_QUALITY,80])
o=O.astype(np.float32); hs=cv2.cvtColor(o/255,cv2.COLOR_BGR2HSV); hs[...,1]=np.clip(hs[...,1]*1.18,0,1); o=cv2.cvtColor(hs,cv2.COLOR_HSV2BGR); o=np.clip(o,0,1)**.86*255
cv2.imwrite('public/datos/orto.webp',o.astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80]); cv2.imwrite('public/datos/orto-movil.webp',cv2.resize(o,(2048,2048),interpolation=cv2.INTER_AREA).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80])
# vista de control
V=O.copy(); V[bm>0]=(V[bm>0]*.3+np.array([0,80,255])*.7).astype(np.uint8);V[gh>0]=(V[gh>0]*.5+np.array([255,0,255])*.5).astype(np.uint8);V[veg>0]=(0,200,0);V[pond]=(255,255,0);V[sea>0]=(V[sea>0]*.6+np.array([100,0,0])*.4).astype(np.uint8)
cv2.imwrite('/tmp/c.jpg',cv2.resize(V,(1500,1500),interpolation=cv2.INTER_AREA)); cv2.imwrite('/tmp/c2.jpg',V[2750:3650,900:2300])
sh=np.clip((nx*-.6+1/ln*.6+nz*-.5)*200,0,255); cv2.imwrite('/tmp/h.jpg',sh.astype(np.uint8)[::2,::2])
