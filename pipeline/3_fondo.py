"""Fondo marino: isóbatas del IGN (5, 10, 20, 50 m) cerca de la costa y EMODnet mar adentro."""
import cv2,numpy as np
from scipy import ndimage as nd
from scipy.interpolate import griddata
LX,LZ=8834.13,7038.98;W,Hh=2000,1594
H=np.load('datos/mdt5.npy')
s=(H<=0).astype(np.uint8);l,n=nd.label(s);sz=np.bincount(l.ravel());sz[0]=0;sea=np.isin(l,np.where(sz>3000)[0]).astype(np.uint8)
S=cv2.resize(sea,(W,Hh),interpolation=cv2.INTER_NEAREST)
c=cv2.imread('datos/curvas2.png');ink=(c.min(2)<215).astype(np.uint8)
D=cv2.distanceTransform(S,cv2.DIST_L2,5)*4.42
lin=ink&(D>22).astype(np.uint8)
tb=cv2.dilate(((S==0)).astype(np.uint8),np.ones((7,7),np.uint8))|ink;barr=cv2.morphologyEx(cv2.morphologyEx(tb,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(19,19)))*0+tb,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(13,13)));barr=cv2.dilate(barr,np.ones((3,3),np.uint8))
free=((S>0)&(barr==0)).astype(np.uint8)
lon=-15.7220+np.arange(W)/W*.09; lat=28.1770-np.arange(Hh)/Hh*.0635
e=cv2.imread('datos/emod.tif',cv2.IMREAD_UNCHANGED)
X=((lon+15.75)/.13*125-.5).astype(np.float32);Y=((28.19-lat)/.09*86-.5).astype(np.float32)
E=cv2.remap(e,np.tile(X,(Hh,1)),np.tile(Y[:,None],(1,W)),cv2.INTER_CUBIC)
n,L,st,_=cv2.connectedComponentsWithStats(free,connectivity=4)
deep=[1+int(np.argmax(st[1:,4]))]+[i for i in range(1,n) if st[i,4]>2000 and np.median(E[L==i])<-46]
print('regiones',[(i,int(st[i,4]),round(float(np.median(E[L==i])),1)) for i in range(1,n) if st[i,4]>1500],'mar abierto',deep)
niv=np.zeros((Hh,W),np.float32);vis=np.isin(L,deep);k7=np.ones((9,9),np.uint8)
puro=lin>0; prof50=(E<-40)&puro
niv[prof50]=-50
for z in(-20,-10,-5):
    t=puro&(niv==0)&(cv2.dilate(vis.astype(np.uint8),k7)>0);niv[t]=z
    near=cv2.dilate((niv==z).astype(np.uint8),k7)>0
    ids=[i for i in np.unique(L[near]) if i>0 and not vis[L==i].any()];vis=vis|np.isin(L,ids)
print({z:int((niv==z).sum()) for z in(-50,-20,-10,-5)})
# puntos de control
P=[];V=[]
borde=(S>0)&(cv2.erode(S,np.ones((3,3),np.uint8))==0)
for m,z,q in((borde,-.4,3),(niv==-5,-5,2),(niv==-10,-10,2),(niv==-20,-20,2),(niv==-50,-50,3)):
    y,x=np.where(m);y,x=y[::q],x[::q];P.append(np.c_[x,y]);V.append(np.full(len(x),z,np.float32))
d20=cv2.distanceTransform(((niv!=-20)&(S>0)).astype(np.uint8),cv2.DIST_L2,5)*4.42
fuera=vis&False
y,x=np.mgrid[6:Hh:24,6:W:24];y=y.ravel();x=x.ravel();reg=np.isin(L,deep)
ok=(reg[y,x])&(d20[y,x]>260)&(D[y,x]>420);y,x=y[ok],x[ok];P.append(np.c_[x,y]);V.append(np.clip(E[y,x],-200,-21))
P=np.concatenate(P);V=np.concatenate(V);print('puntos',len(P))
gy,gx=np.mgrid[0:Hh:4,0:W:4]
g=griddata(P,V,(gx,gy),'linear');gn=griddata(P,V,(gx,gy),'nearest');g=np.where(np.isnan(g),gn,g).astype(np.float32)
B=cv2.GaussianBlur(cv2.resize(g,(W,Hh),interpolation=cv2.INTER_CUBIC),(0,0),4)
B=np.minimum(B,-.3-np.minimum(D,40)*.035); B[S==0]=0
np.save('datos/fondo.npy',B.astype(np.float32))
print('min',B.min(),'mediana',np.median(B[S>0]))
# --- relieve final ---
nx,nz=897,705
yy,xx=np.mgrid[:nz,:nx].astype(np.float32)
hh=cv2.GaussianBlur(H,(0,0),.9);sg=lambda a:(xx/(nx-1)*(a.shape[1]-1),yy/(nz-1)*(a.shape[0]-1))
land=cv2.remap(np.maximum(hh,.6).astype(np.float32),*sg(hh),cv2.INTER_LINEAR);mar=cv2.remap(B,*sg(B),cv2.INTER_LINEAR);m=cv2.remap(sea.astype(np.float32),*sg(sea),cv2.INTER_LINEAR)>.5
R=np.where(m,np.clip(np.minimum(mar,-.5),-72,0),land)
q=np.round((R+100)*20).astype(np.int32);d=q.copy();d[:,1:]-=q[:,:-1];d[1:,0]-=q[:-1,0];d=(d&0xffff).astype(np.uint16)
np.concatenate([(d&255).astype(np.uint8).ravel(),(d>>8).astype(np.uint8).ravel()]).tofile('public/datos/relieve.bin');np.save('datos/R10.npy',R)
# --- vista ---
v=np.zeros((Hh,W,3),np.uint8);t=np.clip(-B/72,0,1)[...,None];v[:]=(np.array([230,220,120])*(1-t)**2+np.array([90,20,10])*t**.5);v[S==0]=(150,170,180)
for z in(-5,-10,-15,-20,-30,-40,-50):
    cs,_=cv2.findContours((B<z).astype(np.uint8),cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE);cv2.drawContours(v,cs,-1,(255,255,255) if z%10 else (0,0,0),1)
for a,o in((28.1532,-15.6989),(28.1525,-15.6985),(28.1636,-15.6814),(28.16125,-15.6605),(28.1565,-15.7039)): cv2.circle(v,(int((o+15.722)/.09*W),int((28.177-a)/.0635*Hh)),6,(0,0,255),-1)
cv2.imwrite('/tmp/v.png',cv2.resize(v,None,fx=.7,fy=.7,interpolation=cv2.INTER_AREA))
