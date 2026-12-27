"""Relieve MDT05, ortofoto pintada, normales y máscaras. Ámbito: lon -15.7220/-15.6320, lat 28.1135/28.1770."""
import sys;sys.path.insert(0,'/tmp')
import cv2,numpy as np
from scipy import ndimage as nd
from junta import junta
OUT='public/datos/'
H=np.load('datos/mdt5.npy');O=cv2.imread('datos/orto_total.webp');h,w=O.shape[:2]
cls=np.frombuffer(junta('vayayrhujhaw'),np.uint8).reshape(1639,2048);np.save('datos/cls.npy',cls)
LX,LZ=8834.13,7038.98
# --- mar y distancia a la costa ---
sea5=(H<=0).astype(np.uint8);l,n=nd.label(sea5);sz=np.bincount(l.ravel());sz[0]=0;sea5=np.isin(l,np.where(sz>3000)[0]).astype(np.uint8)
dsea=nd.distance_transform_edt(sea5)*4.42; dland=nd.distance_transform_edt(1-sea5)*4.42
# --- relieve a 10 m (cm respecto a -40 m) ---
nx,nz=897,705                                   # 28x22 trozos de 32 celdas
g=cv2.GaussianBlur(H,(0,0),.9); g=np.where(sea5>0,-np.minimum(2+dsea*.05,34),np.maximum(g,.6))
yy,xx=np.mgrid[:nz,:nx].astype(np.float32); mx=xx/(nx-1)*(H.shape[1]-1);mz=yy/(nz-1)*(H.shape[0]-1)
R=cv2.remap(g.astype(np.float32),mx,mz,cv2.INTER_LINEAR)
q=np.round((R+40)*20).astype(np.int32)          # 5 cm
d=q.copy();d[:,1:]-=q[:,:-1];d[1:,0]-=q[:-1,0];d=(d&0xffff).astype(np.uint16)
np.concatenate([(d&255).astype(np.uint8).ravel(),(d>>8).astype(np.uint8).ravel()]).tofile(OUT+'relieve.bin');np.save('datos/R10.npy',R)
print('relieve',R.min(),R.max())
# --- normales a 5 m ---
hh=np.where(sea5>0,0,H);hh=cv2.GaussianBlur(hh,(0,0),.7)
gx=np.gradient(hh,axis=1)/4.42;gz=np.gradient(hh,axis=0)/4.99;ln=np.sqrt(gx**2+gz**2+1)
nm=np.dstack([-gz/ln,1/ln,-gx/ln])*127.5+127.5;nm[sea5>0]=(127,255,127)
cv2.imwrite(OUT+'normales.webp',nm.astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,86])
# --- ortofoto: mar limpio lejos de la costa, grano pictórico suave ---
S=cv2.resize(sea5,(w,h),interpolation=cv2.INTER_NEAREST);D=cv2.resize(dsea.astype(np.float32),(w,h))
o=O.astype(np.float32)
dd=(S>0)&(D>40)&(D<120)&(o.sum(2)>60);mid=np.median(o[dd],0).astype(np.float32);deep=mid*.86;print('mar',mid)
prof=(mid*(1-np.clip(D/900,0,1))[...,None]+deep*np.clip(D/900,0,1)[...,None])
negro=((o.sum(2)<30)&(S>0))|((S>0)&(D>70)&(o[...,2]>=o[...,0]-4)&(o.sum(2)<300)); a=np.clip((D-130)/260,0,1);a[negro]=1;a=cv2.GaussianBlur(a.astype(np.float32),(0,0),6)*(S>0)
o=o*(1-a[...,None])+prof*a[...,None]
def grade(x):
    hs=cv2.cvtColor(np.clip(x/255,0,1).astype(np.float32),cv2.COLOR_BGR2HSV);hs[...,1]=np.clip(hs[...,1]*1.18,0,1);return np.clip(cv2.cvtColor(hs,cv2.COLOR_HSV2BGR),0,1)**.86*255
p=cv2.edgePreservingFilter(np.clip(o,0,255).astype(np.uint8),flags=1,sigma_s=8,sigma_r=.22).astype(np.float32)
o=grade(o*.35+p*.65).astype(np.uint8)
cv2.imwrite(OUT+'base.webp',o,[cv2.IMWRITE_WEBP_QUALITY,78]);cv2.imwrite(OUT+'base-movil.webp',cv2.resize(o,(2048,1639),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_WEBP_QUALITY,78])
# --- invernaderos y estanques ---
hsv=cv2.cvtColor(cv2.GaussianBlur(O,(0,0),1.3),cv2.COLOR_BGR2HSV).astype(int)
el=lambda k:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(k,k))
agri=cv2.resize((cls==1).astype(np.uint8),(w,h),interpolation=cv2.INTER_NEAREST);agri=cv2.morphologyEx(agri,cv2.MORPH_CLOSE,el(5))
gh=((hsv[...,1]<58)&(hsv[...,2]>115)&~((hsv[...,0]<22)&(hsv[...,1]>34))).astype(np.uint8)&(S==0)
gh=cv2.morphologyEx(cv2.morphologyEx(gh,cv2.MORPH_CLOSE,el(9)),cv2.MORPH_OPEN,el(9))&agri
gh=cv2.morphologyEx(gh,cv2.MORPH_OPEN,el(7));n,l,st,_=cv2.connectedComponentsWithStats(gh);gh=np.isin(l,[i for i in range(1,n) if st[i,4]>420]).astype(np.uint8)
n,l,st,_=cv2.connectedComponentsWithStats(1-gh);gh=(gh|np.isin(l,[i for i in range(1,n) if st[i,4]<420])).astype(np.uint8)
pond=cv2.resize((cls==2).astype(np.uint8),(w,h),interpolation=cv2.INTER_NEAREST)&(cv2.GaussianBlur(O,(0,0),1).sum(2)<285)&(S==0)
np.save('datos/gh.npy',gh);print('invernaderos ha',gh.sum()*(LX/w)*(LZ/h)/1e4)
cd=np.clip(dsea/400,0,1);cd=cv2.resize(cd.astype(np.float32),(2048,1639))
mk=np.dstack([(cd*255).astype(np.uint8),cv2.resize(pond.astype(np.uint8)*255,(2048,1639),interpolation=cv2.INTER_AREA),cv2.resize(gh*255,(2048,1639),interpolation=cv2.INTER_AREA)])
cv2.imwrite(OUT+'mascara.webp',mk,[cv2.IMWRITE_WEBP_QUALITY,84])
G=cv2.remap(cv2.GaussianBlur(gh.astype(np.float32),(0,0),1),xx/(nx-1)*(w-1),yy/(nz-1)*(h-1),cv2.INTER_LINEAR)
(G*255).astype(np.uint8).tofile(OUT+'mallas.bin')
V=o.copy();V[gh>0]=(V[gh>0]*.5+np.array([255,0,255])*.5).astype(np.uint8);V[pond>0]=(255,255,0);cv2.imwrite('/tmp/v.jpg',cv2.resize(V,(1600,1280),interpolation=cv2.INTER_AREA),[1,88])
