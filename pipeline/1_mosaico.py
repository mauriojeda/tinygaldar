"""Une las teselas del IGN (PNOA, IGN Base, curvas, MDT) en mosaicos de 3840 px."""
import cv2,glob,numpy as np
S='/tmp/claude-tool-results/*/*-%s-*.jpg'
def g(k):
    a=cv2.imread(glob.glob(S%k)[0]); assert a.shape[:2]==(992,1040),(k,a.shape); return a[16:976,40:1000]
orto={(0,1):'6f9akj',(0,2):'7ewig6',(0,3):'fvmlx4',(1,0):'oo8q4p',(1,1):'ywdxpf',(1,2):'gzhf29',(1,3):'e5s70d',(2,0):'vavadv',(2,1):'ibwrho',(2,2):'lpactu',(2,3):'wik5m7',(3,0):'war6o5',(3,1):'vx2n8s',(3,2):'tifi1q',(3,3):'r20dso'}
base={(3,1):'bsprkf',(3,2):'mgzhlc',(3,3):'ta58sm',(3,0):'jvivew',(2,1):'dvvieu',(2,2):'7rydeg',(2,3):'i6duj4',(2,0):'d301fc',(1,0):'ucjn6f',(1,1):'83hoiw',(1,2):'0tal8v',(1,3):'m1061l',(0,2):'plnh2k',(0,3):'5s0uko'}
O=np.zeros((3840,3840,3),np.uint8); B=np.full((3840,3840,3),(255,209,176),np.uint8)
for (r,c),k in orto.items(): O[r*960:r*960+960,c*960:c*960+960]=g(k)
for (r,c),k in base.items(): B[r*960:r*960+960,c*960:c*960+960]=g(k)
# tesela solo de mar: baja resolución abajo, espejo de la vecina arriba
lo=cv2.imread(glob.glob(S%'4g4cir')[0])
def px(lon,lat): return (lon+15.6825)/.05*1040, 1+(28.172-lat)/.042*990
x0,y0=px(-15.6705,28.1712);x1,y1=px(-15.66125,28.163025)
M=cv2.getAffineTransform(np.float32([[x0,y0],[x1,y0],[x0,y1]]),np.float32([[0,0],[960,0],[0,960]]))
t=cv2.warpAffine(lo,M,(960,960),flags=cv2.INTER_CUBIC).astype(float)
m=g('6f9akj')[:,::-1].astype(float); ri=np.arange(960); ri=np.where(ri>400,np.maximum(800-ri,0),ri); m=m[ri]
w=np.clip((np.arange(960)[:,None,None]-480)/200,0,1); O[:960,:960]=(t*w+m*(1-w)).astype(np.uint8)
cv2.imwrite('datos/orto.png',O);cv2.imwrite('datos/base.png',B)
C=np.zeros((1920,1920,3),np.uint8)
for (r,c),k in {(0,0):'p7x15g',(0,1):'98xk8e',(1,0):'xj7mxp',(1,1):'kmpbkb'}.items(): C[r*960:r*960+960,c*960:c*960+960]=g(k)
cv2.imwrite('datos/curvas.png',C); cv2.imwrite('datos/mdt.png',g('5er1r0'))
