"""Reconstruye el relieve: curvas de nivel cada 10 m + escalones de ~72 m del MDT."""
import cv2,numpy as np
from skimage.morphology import skeletonize
from scipy import ndimage as nd
from collections import defaultdict,deque
N=1920
C=cv2.imread('datos/curvas.png').astype(int)
dist=(255-C[...,0])            # azul baja en las líneas marrones
ink=dist>45
lab,n=nd.label(ink,np.ones((3,3)))
line=np.zeros((N,N),bool); text=np.zeros((N,N),bool)
for i,s in enumerate(nd.find_objects(lab),1):
    h,w=s[0].stop-s[0].start,s[1].stop-s[1].start
    m=lab[s]==i
    if max(h,w)<17: text[s]|=m
    else: line[s]|=m
sk=skeletonize(line)
# extremos libres
k=np.ones((3,3));nb=nd.convolve(sk.astype(int),k.astype(int),mode='constant')-1
ends=np.argwhere(sk&(nb==1)); ends=[e for e in ends if 4<e[0]<N-5 and 4<e[1]<N-5]
print('extremos',len(ends)); E=np.array(ends)
out=sk.astype(np.uint8)*255
D=np.linalg.norm(E[:,None]-E[None],axis=2); np.fill_diagonal(D,1e9)
used=set()
for d,i,j in sorted((D[i,j],i,j) for i in range(len(E)) for j in range(i) if D[i,j]<60):
    if i in used or j in used: continue
    used|={i,j}; cv2.line(out,tuple(int(v) for v in E[i][::-1]),tuple(int(v) for v in E[j][::-1]),255,1)
print('sin unir',len(E)-len(used),[tuple(int(x) for x in E[i]) for i in range(len(E)) if i not in used][:20])
L=cv2.dilate(out,np.ones((2,2),np.uint8))>0
reg,nr=nd.label(~L); sizes=np.bincount(reg.ravel())
# escalones MDT
m=cv2.resize(cv2.imread('datos/mdt.png',0),(N,N),interpolation=cv2.INTER_NEAREST)
m=cv2.medianBlur(m,7); sea=m>200
st=np.clip(np.round(m/8.).astype(int)-1,0,6); st[cv2.dilate(sea.astype(np.uint8),np.ones((25,25)))>0]=0
ST=72.
# h0: Laplace entre fronteras de escalón
f=4; s=st[::f,::f]; se=sea[::f,::f]; h=s*ST+36; fix=np.zeros(s.shape,bool); val=np.zeros(s.shape)
for ax in (0,1):
    d=np.diff(s,axis=ax)!=0; idx=np.argwhere(d)
    for y,x in idx:
        b=(y+(ax==0),x+(ax==1)); v=max(s[y,x],s[b])*ST
        for p in ((y,x),b): fix[p]=True; val[p]=v
fix|=se; val[se]=0
c=np.array([1146//f,1548//f]); fix[c[0]-1:c[0]+2,c[1]-1:c[1]+2]=True; val[c[0]-1:c[0]+2,c[1]-1:c[1]+2]=430
h[fix]=val[fix]
for _ in range(9000):
    p=np.pad(h,1,mode='edge'); h=(p[2:,1:-1]+p[:-2,1:-1]+p[1:-1,2:]+p[1:-1,:-2])/4; h[fix]=val[fix]
h0=cv2.resize(h.astype(np.float32),(N,N))
# grafo de regiones
near=nd.grey_dilation(reg,size=(3,3))
adj=defaultdict(int)
for dy,dx in ((5,0),(0,5),(4,4),(4,-4)):
    a=reg[:N-dy,max(0,-dx):N-max(0,dx)]; b=reg[dy:,max(0,dx):N+min(0,dx)]
    k=(a>0)&(b>0)&(a!=b)
    # solo pares separados por UNA línea
    for u,v in zip(a[k],b[k]): adj[(min(u,v),max(u,v))]+=1
med=nd.median(h0,reg,np.arange(nr+1)); smax=nd.maximum(st,reg,np.arange(nr+1)); 
big=[i for i in range(1,nr+1) if sizes[i]>150]; print('regiones',len(big))
seaid=np.bincount(reg[sea]).argmax()
lev={i:float(med[i]) for i in big}
seafrac=nd.mean(sea.astype(float),reg,np.arange(nr+1))
G=defaultdict(dict)
for (u,v),w in adj.items():
    if w>12 and u in lev and v in lev: G[u][v]=w;G[v][u]=w
# niveles enteros: relajación, vecinos a exactamente un escalón de 10 m
Lv={};q=[]
import heapq
land=[i for i in big if seafrac[i]<.6]
# rótulos leídos en las curvas del IGN: (cota, x, y) por tesela
R={(0,0):"10,565,667 30,774,591 40,847,694 50,912,736 60,985,774",
(1,0):"20,414,331 30,685,163 40,645,206 60,590,274 70,444,386 80,495,380 90,580,477 100,589,592 110,591,680 120,609,726 130,608,770 140,641,768 150,700,741 160,683,792 190,697,898 210,671,916 230,683,942 250,681,962",
(0,1):"20,145,272 30,171,471 40,183,436 50,226,472 70,400,496 110,620,600 100,613,631 60,564,643 80,647,743 130,104,916 140,83,933 150,66,954 10,285,32",
(1,1):"60,105,61 70,56,171 80,131,213 90,158,211 260,440,231 270,430,262 290,460,265 320,491,254 340,510,245 310,504,293 350,537,198 370,551,206 390,555,232 400,572,234 300,536,340 250,654,347 220,653,404 210,644,437 200,583,463 190,408,389 170,365,436 160,339,486 150,493,520 140,403,534 130,391,568 120,563,632 110,409,706 100,245,772"}
from collections import Counter
votes=defaultdict(Counter)
hs=cv2.GaussianBlur(h0,(0,0),12); gy,gx=np.gradient(hs)
for (tx,ty),t in R.items():
    for r in t.split():
        V,x,y=map(int,r.split(',')); x=x-40+960*tx; y=y-16+960*ty
        x=min(max(x,0),N-1);y=min(max(y,0),N-1)
        g=np.array([gx[y,x],gy[y,x]]); g/=np.linalg.norm(g)+1e-9
        for sg,l in ((1,V//10),(-1,V//10-1)):
            for d in range(3,14):
                X,Y=int(x+sg*d*g[0]),int(y+sg*d*g[1])
                if 0<=X<N and 0<=Y<N and reg[Y,X] in lev: votes[reg[Y,X]][l]+=1; break
top=int(reg[1146,1548]) or int(reg[1140,1548])
for i,c_ in votes.items():
    if i in land:
        Lv[i]=c_.most_common(1)[0][0]
        if len(c_)>1: print('voto dividido',i,dict(c_),round(float(med[i])))
semilla=list(Lv)
for i in list(Lv): heapq.heappush(q,(0,int(i)))
while q:
    _,u=heapq.heappop(q)
    for v,w in G[u].items():
        if v in Lv or v not in land: continue
        d=med[v]-Lv[u]*10-5
        Lv[v]=Lv[u]+(1 if d>0 else -1); heapq.heappush(q,(-w,int(v)))
err=[(Lv[i]*10+5-med[i],i,sizes[i]) for i in Lv]; e=np.array([x[0] for x in err]);print('asignadas',len(Lv),'de',len(land),'error medio',np.abs(e).mean(),'max',np.abs(e).max())
bad=sum(1 for u in G for v in G[u] if u<v and u in Lv and v in Lv and abs(Lv[u]-Lv[v])!=1);print('conflictos',bad,sum(len(g) for g in G.values())//2)
print(sorted(err,key=lambda x:-abs(x[0]))[:12])
np.savez('datos/r.npz',reg=reg,L=L,sea=sea,h0=h0,st=st,lev=np.array([[i,Lv[i]] for i in Lv]),semilla=np.array(semilla))
vis=np.zeros((N,N),np.uint8)
for i,l in Lv.items(): vis[reg==i]=np.clip(l*5+20,0,255)
cv2.imwrite('/tmp/v.png',cv2.resize(np.hstack([cv2.applyColorMap(vis,cv2.COLORMAP_TURBO),cv2.applyColorMap(np.clip(h0/2+20,0,255).astype(np.uint8),cv2.COLORMAP_TURBO)]),(1800,900)))
