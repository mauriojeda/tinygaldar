"""Vegetación detectada en la ortofoto (plataneras al aire libre y arbolado) y piscinas del Catastro."""
import cv2,numpy as np
LX,LZ=8834.13,7038.98
O=cv2.imread('datos/orto_total.webp');h,w=O.shape[:2];mx=LX/w
cls=cv2.resize(np.load('datos/cls.npy'),(w,h),interpolation=cv2.INTER_NEAREST);gh=np.load('datos/gh.npy')
T=cv2.resize((np.load('datos/techos.npy')>0).astype(np.uint8),(w,h),interpolation=cv2.INTER_NEAREST);T=cv2.dilate(T,np.ones((3,3),np.uint8))
H=np.load('datos/mdt5.npy');tierra=cv2.resize((H>1.5).astype(np.uint8),(w,h),interpolation=cv2.INTER_NEAREST)
hs=cv2.cvtColor(cv2.GaussianBlur(O,(0,0),1.1),cv2.COLOR_BGR2HSV).astype(int);hu,sa,va=hs[...,0],hs[...,1],hs[...,2]
B=cv2.GaussianBlur(O,(0,0),1.6).astype(int);ex=2*B[...,1]-B[...,2]-B[...,0]
verde=((ex>6)&(va<142)&(va>25)).astype(np.uint8)
alt=cv2.resize(H,(w,h));pend=cv2.resize(cv2.GaussianBlur(np.hypot(np.gradient(H,axis=1)/4.42,np.gradient(H,axis=0)/4.99).astype(np.float32),(0,0),3),(w,h))
est=cv2.dilate((cv2.resize(cv2.imread('public/datos/mascara.webp'),(w,h))[...,1]>70).astype(np.uint8),np.ones((5,5),np.uint8))
q=(cv2.blur(((va<72)&(hs[...,1]>30)).astype(np.float32),(31,31))>.97).astype(np.uint8);est|=cv2.dilate(q,np.ones((37,37),np.uint8))
base=(est==0)&(gh==0)&(cls!=2)&(T==0)&(tierra>0)
agri=cv2.morphologyEx((cls==1).astype(np.uint8),cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
dens=cv2.blur(verde.astype(np.float32),(9,9))
campo=np.zeros((h,w),np.uint8);[cv2.circle(campo,(int(a*2.56),int(b*2.56)),int(r*2.56),1,-1) for a,b,r in((1015,1013,24),(848,707,12))]
base&=campo==0
pl=(alt<190)&(pend<.22)&base&(dens>.42)&(verde>0)
n,l,st,_=cv2.connectedComponentsWithStats(cv2.morphologyEx(pl.astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8)));pl=np.isin(l,[i for i in range(1,n) if st[i,4]>260])
osc=((ex>7)&(va>18)&(va<88)&(sa>20)).astype(bool)
ar=base&osc&~pl
urb=cv2.blur(T.astype(np.float32),(61,61));pl&=urb<.16;ar&=urb<.5
print('platanera ha',pl.sum()*mx*mx/1e4,'arbolado ha',ar.sum()*mx*mx/1e4)
rng=np.random.default_rng(5)
def siembra(m,paso,tope,jit):
    gx,gy=np.meshgrid(np.arange(0,LX,paso),np.arange(0,LZ,paso));x=(gx+rng.uniform(-jit,jit,gx.shape)*paso).ravel();y=(gy+rng.uniform(-jit,jit,gx.shape)*paso).ravel()
    i=(x/LX*w).astype(int);j=(y/LZ*h).astype(int);ok=(i>1)&(j>1)&(i<w-2)&(j<h-2);x,y,i,j=x[ok],y[ok],i[ok],j[ok];k=m[j,i];x,y=x[k],y[k]
    if len(x)>tope: s=rng.permutation(len(x))[:tope];x,y=x[s],y[s]
    return x,y
def guarda(x,y,f):
    c=np.minimum((x/LX*14).astype(int),13)+14*np.minimum((y/LZ*11).astype(int),10);o=np.lexsort((rng.random(len(x)),c));x,y,c=x[o],y[o],c[o]
    np.concatenate([np.bincount(c,minlength=154),np.stack([np.round(x/LX*65535),np.round(y/LZ*65535)],1).ravel()]).astype(np.uint16).tofile('public/datos/'+f);print(f,len(x))
guarda(*siembra(pl,4.6,60000,.16),'platanos.bin')
guarda(*siembra(ar,6.4,26000,.42),'arboles.bin')
v=O.copy();v[pl]=(0,200,255);v[ar]=(0,255,0);cv2.imwrite('/tmp/v.jpg',cv2.resize(v,(1600,1280),interpolation=cv2.INTER_AREA),[1,85])
