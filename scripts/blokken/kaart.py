"""De stadsplannen onder het eiland: een ring, steenwegen, kromme straten en de Dijle.

De gebouwen duwen elkaar weg tot ze passen, de straten lopen halverwege tussen de buren
(Voronoi), en daar kiezen we doorgaande wegen, steegjes en een rivier uit. Alles volgt uit
een vast zaadje, dus `maak.py` geeft elke keer dezelfde stad. `x` loopt naar rechtsonder,
`y` naar linksonder, in blokjes.
"""
import numpy as np, networkx as nx
from scipy.spatial import Voronoi, ConvexHull
from scipy.ndimage import gaussian_filter1d, distance_transform_edt
from scipy.spatial import cKDTree

PLOT,BIG=(60,36),(120,72)
WEG,STEEG,RING,DIJLE=6.5,3.2,8,5.5                                         # halve breedtes
VEEL=500                                                                  # vanaf zoveel percelen enkel met de buren rekenen; eronder blijft elk plan byte voor byte gelijk
GAP=19                                                                    # zoveel plaats is er tussen twee percelen

def duw_buren(c,half):
  """Zoals de duw in `pak`, maar enkel tussen buren: alles met alles vraagt bij 1600 percelen te lang."""
  reik=2*half.max(0); ij=cKDTree(c/reik).query_pairs(1,p=np.inf,output_type='ndarray')
  i,j=ij.T; d=c[i]-c[j]; o=half[i]+half[j]-np.abs(d); hit=(o>0).all(1)
  if not hit.any(): return None
  i,j,d,o=i[hit],j[hit],d[hit],o[hit]; as_=(o[:,0]>=o[:,1]).astype(int); r=np.arange(len(i)); s=o[r,as_]*np.sign(d[r,as_]+1e-9)
  push=np.zeros_like(c); np.add.at(push,(i,as_),s); np.add.at(push,(j,as_),-s); return push

def overlapt(c,half):
  reik=2*half.max(0); i,j=cKDTree(c/reik).query_pairs(1,p=np.inf,output_type='ndarray').T
  return ((half[i]+half[j]-np.abs(c[i]-c[j])-5)>0).all(1).any()

def pak(n,b,seed):
  """Percelen rond een midden, de grote naar achter zodat er niets achter verdwijnt."""
  rnd=np.random.default_rng(seed); k=n+b
  size=np.array([BIG]*b+[PLOT]*n,float); half=size/2+GAP/2+rnd.uniform(0,1,(k,2))**2*8
  R=np.sqrt((4*half[:,0]*half[:,1]).sum()/np.pi)
  a=rnd.uniform(0,2*np.pi,k); r=R*np.sqrt(rnd.uniform(0,1,k)); c=np.stack([r*np.cos(a),r*np.sin(a)],1)
  if b: c[:b]=np.array([(-.55,-.35),(.15,-.75),(-.75,.35),(.55,-.6),(-.8,-.85),(-.25,-1.05)])[:b]*R
  pull=np.zeros((k,2)); pull[:b]=np.array([(-.5,-.3),(.2,-.7),(-.7,.3),(.6,-.5),(-.75,-.8),(-.2,-.95)])[:b]*R
  for step in range(1500):
    c+=(pull-c)*(.012 if step<900 else 0)
    if k>=VEEL:
      for _ in range(2 if step<900 else 6):
        push=duw_buren(c,half)
        if push is None: break
        c+=push*.3
      continue
    for _ in range(2 if step<900 else 6):
      d=c[:,None]-c[None]; o=half[:,None]+half[None]-np.abs(d); o[np.arange(k),np.arange(k)]=-1
      hit=(o>0).all(2)
      if not hit.any(): break
      ax=(o[...,0]<o[...,1])[...,None]; push=np.where(np.concatenate([ax,~ax],2),o*np.sign(d+1e-9),0)*hit[...,None]
      c+=push.sum(1)*.3
  if k>=VEEL:
    for _ in range(20000):                                                  # een grote stad heeft meer stappen nodig om van binnen naar buiten uit te wijken
      push=duw_buren(c,half)
      if push is None or not overlapt(c,half): break
      c+=push*.3
    assert not overlapt(c,half),('percelen overlappen',n,b,seed)
    return np.round(c-size/2).astype(int),size.astype(int)
  o=half[:,None]+half[None]-np.abs(c[:,None]-c[None]); o[np.arange(k),np.arange(k)]=-1
  assert not ((o-5)>0).all(2).any(),('percelen overlappen',n,b,seed)
  return np.round(c-size/2).astype(int),size.astype(int)

def glad(p,s,closed=False):
  """Even ver uit elkaar en afgerond; de uiteinden blijven staan."""
  p=np.asarray(p,float); q=np.vstack([p,p[:1]]) if closed else p
  l=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; m=max(4,int(l[-1])); t=np.linspace(0,l[-1],m,endpoint=not closed)
  q=np.stack([np.interp(t,l,q[:,i]) for i in(0,1)],1)
  if closed: return gaussian_filter1d(q,s,axis=0,mode='wrap')
  f=gaussian_filter1d(np.vstack([2*q[0]-q[1:][::-1],q,2*q[-1]-q[:-1][::-1]]),s,axis=0); return f[m-1:2*m-1]

def ringweg(pos,size):
  """Een lus om alles heen, zoals een ring op de plaats van de oude stadswallen (de R23, de Antwerpse
  Leien, de Périphérique): enkele lange, bijna rechte stukken met brede bochten ertussen, ongelijk
  van lengte, en nergens een deuk naar binnen."""
  pts=np.concatenate([pos+size*np.array(q) for q in((0,0),(0,1),(1,0),(1,1))]).astype(float); h=pts[ConvexHull(pts).vertices]
  mid=(h.min(0)+h.max(0))/2; a=np.linspace(0,2*np.pi,360,endpoint=False); u=np.stack([np.cos(a),np.sin(a)],1)
  r=np.array([((h-mid)@d).max() for d in u])                               # steunfunctie
  hull=np.array([min(r[j]/max(1e-6,u[i]@u[j]) for j in range(360) if u[i]@u[j]>.2) for i in range(360)])
  krap=hull+GAP/2+5; R=krap.mean(); rnd=np.random.default_rng(int(np.abs(pos).sum())+len(pos))
  # De wal: een veelhoek van vijf tot acht zijden die de stad raakt, elke zijde op een eigen afstand
  n=int(rnd.integers(5,9)); stap=2*np.pi/n; phi=rnd.uniform(0,stap)+stap*np.arange(n)+rnd.uniform(-.16,.16,n)*stap
  ver=np.interp(phi%(2*np.pi),a,r,period=2*np.pi)+GAP/2+5+R*rnd.uniform(0,.05,n); nu=np.stack([np.cos(phi),np.sin(phi)],1)
  wal=np.array([min(ver[j]/c for j,c in enumerate(nu@d) if c>.05) for d in u])
  wal*=1+sum(rnd.uniform(.012,.025)*np.cos(k*a+rnd.uniform(0,2*np.pi)) for k in(2,3,5))    # geen stuk is helemaal recht
  # De hoeken worden brede bochten; dichter dan `krap` mag de ring nergens komen
  z=glad(mid+u*wal[:,None],max(8,R*.3),True)-mid; o=np.arctan2(*z.T[::-1])%(2*np.pi); s=o.argsort()
  hull=np.maximum(np.interp(a,o[s],np.hypot(*z.T)[s],period=2*np.pi),krap)
  rand=np.concatenate([np.concatenate([[(x+t,y+s*d) for t in range(0,w+1,4) for s in(0,1)],[(x+s*w,y+t) for t in range(0,d+1,4) for s in(0,1)]]) for (x,y),(w,d) in zip(pos,size)]).astype(float)
  d=rand-mid; pw=np.arctan2(*d.T[::-1])%(2*np.pi); pr=np.hypot(*d.T); hoek=lambda b: np.abs((a-b+np.pi)%(2*np.pi)-np.pi)
  for _ in range(90):                                                     # waar een perceel te dicht komt, wijkt de ring uit
    ring=glad(mid+u*hull[:,None],6,True); af=cKDTree(ring).query(rand)[0] if len(pos)>=VEEL else np.hypot(*(rand[:,None]-ring[None]).transpose(2,0,1)).min(1)
    q=ring-mid; w=np.arctan2(*q.T[::-1])%(2*np.pi); o=w.argsort(); r=np.hypot(*q.T)
    kort=np.maximum(pr+2-np.interp(pw,w[o],r[o],period=2*np.pi),RING+4-af)
    if kort.max()<=0: break
    for i in np.argsort(-kort)[:24]:
      if kort[i]>0: hull=np.maximum(hull,hull+(kort[i]+.5)*.12*np.exp(-(hoek(pw[i])/.22)**2))
  return ring,mid

def maat(ring): s,t=ring[:,0]-ring[:,1],(ring[:,0]+ring[:,1])/2; return np.ptp(s),np.ptp(t)
def beste(n,b,tries):
  """Het zaadje dat op een telefoon de grootste gebouwen geeft, en niet scheef ligt."""
  def score(seed):
    ring,_=ringweg(*pak(n,b,seed)); w,h=maat(ring); return w+.5*abs(h-w*.52)
  return min(range(tries),key=score)

def plan(n,b,seed):
  pos,size=pak(n,b,seed); ring,mid=ringweg(pos,size); k=n+b; rnd=np.random.default_rng(seed+1)
  # punten langs elke rand; de grens tussen twee percelen is een straat
  P,L=[],[]
  for i,((x,y),(w,d)) in enumerate(zip(pos,size)):
    e=[(x+t,y+s*d) for t in range(0,w+1,4) for s in(0,1)]+[(x+s*w,y+t) for t in range(4,d,4) for s in(0,1)]
    P+=e; L+=[i]*len(e)
  out=ring+(ring-mid)/np.hypot(*(ring-mid).T)[:,None]*6; P+=list(out[::4]); L+=[k]*len(out[::4])
  far=ring+(ring-mid)*3; P+=list(far[::40]); L+=[k]*len(far[::40])
  V=Voronoi(np.array(P,float)); L=np.array(L); g=nx.Graph(); R2=nx.Graph()
  for (p,q),(v,w) in zip(V.ridge_points,V.ridge_vertices):
    if L[p]==L[q] or v<0 or w<0 or k in(L[p],L[q]): continue
    g.add_edge(v,w,len=float(np.hypot(*(V.vertices[v]-V.vertices[w]))))
  g.remove_edges_from(nx.selfloop_edges(g))
  ends=[v for v in g if g.degree(v)==1]                                    # hier komt een straat op de ring uit
  # wegen samenvatten: knooppunten met daartussen een lijn
  junction={v for v in g if g.degree(v)!=2}; h=nx.MultiGraph(); seen=set()
  for s in junction:
    for t in g[s]:
      if (s,t) in seen: continue
      path=[s,t]; seen.add((s,t))
      while path[-1] not in junction: path.append(next(q for q in g[path[-1]] if q!=path[-2]))
      seen.add((path[-1],path[-2])); line=V.vertices[path]
      h.add_edge(s,path[-1],line=line,len=float(np.hypot(*np.diff(line,axis=0).T).sum()),a=s)
  s=nx.Graph()
  for u,v,dat in h.edges(data=True):
    if u!=v and (not s.has_edge(u,v) or s[u][v]['len']>dat['len']): s.add_edge(u,v,**dat)
  angle={e:float(np.arctan2(*(V.vertices[e]-mid)[::-1])) for e in ends if e in s}
  def route(a,z,wet=()):
    """Over de Dijle kan, maar het is om: daar loopt ze dan even onder de straat."""
    w=lambda u,v,dat: dat['len']*(2.5 if frozenset((u,v)) in wet else .6 if dat.get('weg') else 1)
    try: return nx.shortest_path(s,a,z,weight=w)
    except nx.NetworkXNoPath: return None
  def near(t): return min(angle,key=lambda e:abs((angle[e]-t+np.pi)%(2*np.pi)-np.pi))
  def line(r):
    out=[]
    for u,v in zip(r,r[1:]):
      l=s[u][v]['line']; l=l if np.allclose(l[0],V.vertices[u]) else l[::-1]; out+=list(l[:-1])
    return np.array(out+[V.vertices[r[-1]]])
  def buiten(p,far):
    """Tot op de ring, en `far` blokjes verder voor een steenweg."""
    def verder(e):
      d=(e-mid)/np.hypot(*(e-mid)); i=np.argmin(np.hypot(*(ring-e).T)); return ring[i]+d*far
    return np.vstack([verder(p[0]),p,verder(p[-1])])
  # De Dijle stroomt van achter naar voor door de stad
  river=None; wet=set()
  if n>=6:
    r=route(near(-2.6),near(.75))
    if r and len(r)>2: wet={frozenset(e) for e in zip(r,r[1:])}; river=glad(buiten(line(r),40),7)
  roads=[]
  tries=[(1.9,-1.1),(2.9,.1)]+[(1.4,-1.9),(2.4,-.4)]*(n+2*b>12)+[(-2.9,1.1),(-2.2,2.5)]*(n>40)
  for a,z in tries:
    r=route(near(a),near(z),wet)
    if not r or len(r)<3: continue
    for u,v in zip(r,r[1:]): s[u][v]['weg']=True
    roads.append(glad(buiten(line(r),40),7))
  alleys=[]; keep=s.copy(); keep.remove_edges_from([tuple(e) for e in wet if not s.edges[tuple(e)].get('weg')]); used=[angle[e] for e in angle if any(d.get('weg') for _,_,d in s.edges(e,data=True))]
  for u,v,dat in list(keep.edges(data=True)):
    if dat.get('weg'): continue
    e=u if u in angle else v if v in angle else None
    if e is not None:                                                     # twee poortjes vlak naast elkaar is er een te veel
      if any(abs((angle[e]-q+np.pi)%(2*np.pi)-np.pi)<min(.35,1.6/np.sqrt(k)) for q in used): keep.remove_edge(u,v)
      else: used.append(angle[e])
    elif rnd.random()<.25 and keep.degree(u)>2 and keep.degree(v)>2: keep.remove_edge(u,v)   # niet elk perceel heeft rondom een straat
  for u,v,dat in keep.edges(data=True):
    if dat.get('weg'): continue
    l=dat['line']; l=np.array(l)
    for end,at in((u,0),(v,-1)):
      if end in angle:
        e=ring[np.argmin(np.hypot(*(ring-l[at]).T))]; l=np.vstack([e,l]) if at==0 else np.vstack([l,e])
    if len(l)>2 and dat['len']>12: alleys.append(glad(l,5))
  return dict(pos=pos,size=size,big=b,ring=ring,mid=mid,river=river,roads=roads,alleys=alleys)


# ── De bodem in blokjes ──────────────────────────────────────────────────────
LAND=4                                                                    # zo hoog ligt het land; de straat ligt een blokje lager, de Dijle twee
RAND=15                                                                   # het groen buiten de ring

def bodem(m):
  from groot import W,C
  from vox import tree,rgb
  C.update(plein='#E9DFC6',plein2='#DED3B7',asfalt='#7C8393',asfalt2='#757C8C',streep='#E9ECF2',aarde='#8A6B4B',aarde2='#7A5D40',kade='#B7A98A',klinker='#CFC3A4',klinker2='#C3B696',ring='#667394',ring2='#5F6C8C')
  lo=np.floor(m['ring'].min(0)-RAND-2).astype(int); X,Y=np.ceil(m['ring'].max(0)+RAND+2).astype(int)-lo
  X+=X%2; Y+=Y%2; m['lo']=lo
  def ver(lines):
    a=np.ones((X,Y),bool)
    for l in lines:
      q=np.round(l-lo).astype(int); q=q[(q>=0).all(1)&(q[:,0]<X)&(q[:,1]<Y)]; a[q[:,0],q[:,1]]=False
    return distance_transform_edt(a) if not a.all() else np.full((X,Y),1e3)
  from PIL import Image,ImageDraw
  im=Image.new('1',(int(X),int(Y))); ImageDraw.Draw(im).polygon([tuple(p) for p in m['ring']-lo],fill=1); binnen=np.array(im).T
  ring=ver([np.vstack([m['ring'],m['ring'][:1]])]); weg=ver(m['roads']); steeg=ver(m['alleys']); water=ver([m['river']] if m['river'] is not None else [])
  eiland=binnen|(ring<RAND); x,y=np.mgrid[:X,:Y]; ruis=(x+y)%5==0
  v=W(int(X),int(Y),LAND+14); H=np.where(eiland,LAND,0); T=np.full((X,Y),'grass',object); T[ruis]='grass2'
  percelen=np.zeros((X,Y),bool)
  for p,s in zip(m['pos']-lo,m['size']): percelen[p[0]:p[0]+s[0],p[1]:p[1]+s[1]]=True
  bij=np.minimum.reduce([weg-WEG,steeg-STEEG])
  stoep=binnen&(bij<4.5)&~percelen; T[stoep]='cobble'; T[stoep&ruis]='cobble2'
  # Een groot bouwwerk staat op een eigen plein, met een goudgele rand en lantaarns
  voor=np.zeros((X,Y),int)
  for p,s in list(zip(m['pos']-lo,m['size']))[:m['big']]:
    for k,q in((6,1),(5,2),(4,1)):
      a0=np.maximum(p-k,0); voor[a0[0]:p[0]+s[0]+k,a0[1]:p[1]+s[1]+k]=q
  voor[percelen|~binnen]=0; T[voor==1]='plein'; T[(voor==1)&ruis]='plein2'; T[voor==2]='gold'
  a=(steeg<=STEEG)&~percelen&(voor==0); T[a]='klinker'; T[a&((x*2+y)%5==0)]='klinker2'
  w=(water<=DIJLE)&eiland&~percelen; T[(water<=DIJLE+1.5)&~w&~percelen]='kade'; T[w]='water'; T[w&((x-y)%11==0)&(x%7<4)]='#A9D3EC'; H[w]=LAND-2
  for d,b,c,c2 in((weg,WEG,'asfalt','asfalt2'),(ring,RING,'ring','ring2')):
    q=(d<=b)&eiland&~percelen; T[q]=c; T[q&ruis]=c2; H[q]=LAND-1
  def strepen(l,c='streep'):
    for i in range(0,len(l)-5,11):
      for p in l[i:i+5]:
        a,b=np.round(p-lo).astype(int)
        if 0<=a<X and 0<=b<Y and H[a,b]==LAND-1: T[a,b]=c
  for l in m['roads']: strepen(l[ver_van_ring(l,m['ring'])])
  strepen(m['ring'])
  brug=(water<=DIJLE)&eiland&((np.abs(weg-WEG)<.8)&(ring>RING)|(np.abs(ring-RING)<.8)&(weg>WEG)); T[brug]='kade'; H[brug]=LAND+1
  smal=(water<=DIJLE)&(steeg<=STEEG)&(H==LAND-2); T[smal]='klinker'; H[smal]=LAND          # een voetgangersbrug
  v.a[eiland,0]=(*rgb('aarde'),255); v.a[eiland&ruis,0]=(*rgb('aarde2'),255); v.a[eiland,1]=(*rgb('aarde2'),255)
  kleur={c:rgb(c) for c in set(T.ravel())}; top=np.array([kleur[c] for c in T.ravel()],np.uint8).reshape(X,Y,3)
  for z in range(1,LAND+1): q=eiland&(H>z); v.a[q,z,:3]=top[q]; v.a[q,z,3]=255
  # Bomen waar niemand achter hen kan lopen en geen gebouw staat
  bezet=percelen|(voor>0)|(weg<WEG+2)|(steeg<STEEG+2)|(ring<RING+2)|(water<DIJLE+2)|~eiland
  rnd=np.random.default_rng(5); n=0
  for _ in range(int(X*Y/95)):
    a,b=rnd.integers(12,X-4),rnd.integers(12,Y-4)
    if bezet[a-2:a+3,b-2:b+3].any() or any(bezet[a-q,b-q] and not percelen[a-q,b-q] for q in range(1,11)) or any(percelen[a-q,b-q] for q in range(1,11)): continue
    v.a[a-3:a+4,b-3:b+4]  # leesbaar houden: geen twee bomen in elkaar
    if v.a[a-3:a+4,b-3:b+4,LAND+2,3].any(): continue
    boom(v,a,b,LAND,rnd.integers(7,10)); n+=1
  for i,(p,s) in enumerate(zip(m['pos']-lo,m['size'])):                    # een leeg perceel is een veldje met wat groen
    for _ in range(3 if i>=m['big'] else 12):
      a,b=p[0]+rnd.integers(12,s[0]-4),p[1]+rnd.integers(12,s[1]-4)
      if not v.a[a-3:a+4,b-3:b+4,LAND+2,3].any(): boom(v,a,b,LAND,8)
  for p,s in list(zip(m['pos']-lo,m['size']))[:m['big']]:
    for x0,y0 in((-3,s[1]+2),(s[0]+2,s[1]+2),(s[0]+2,-3),(s[0]//2,s[1]+2),(s[0]+2,s[1]//2)):
      a,b=p[0]+x0,p[1]+y0
      if 0<=a<X and 0<=b<Y and H[a,b]==LAND: v.box(a,b,LAND,a+1,b+1,LAND+7,'dark'); v.box(a,b,LAND+7,a+1,b+1,LAND+9,'lit')
  m['eiland']=eiland; m['water']=w&(H<LAND-1)
  return v

def ver_van_ring(l,ring): return np.array([np.hypot(*(ring-p).T).min()>RING+1 for p in l])
def boom(v,x,y,g,h):
  from vox import rgb
  v.box(x,y,g,x+1,y+1,g+3,'wood')
  for dx in range(-2,3):
    for dy in range(-2,3):
      for k in range(h-2):
        if dx*dx+dy*dy+(k-2)**2*.8<=5.2: v.p(x+dx,y+dy,g+2+k,'leaf2' if (dx+dy+k)%3==0 else 'leaf')

# ── Wat de app nodig heeft: plaatsen, banen en diepte ────────────────────────
MATEN=(6,10,16,26,42,70,120); GROTE=(0,2,4,5,6)
ZAAD={(6,0):18,(6,2):20,(6,4):16,(6,5):12,(10,0):3,(10,2):18,(10,4):10,(10,5):6,(16,0):8,(16,2):5,(16,4):3,(16,5):17,(26,0):4,(26,2):17,(26,4):15,(26,5):21,(42,0):10,(42,2):14,(42,4):19,(42,5):6,(70,0):3,(70,2):6,(70,4):0,(70,5):1,(120,0):1,(120,2):3,(120,4):3,(120,5):4,(6,6):6,(10,6):10,(16,6):5,(26,6):21,(42,6):8,(70,6):0,(120,6):2}
# De grote steden voor het eiland van een groep (21 december 2026): die groeit tot 400 gebouwen,
# en daarboven komt er een eiland bij. Zonder grote bouwwerken, want een groep heeft er geen. Met
# `beste(n,0,8)` gezocht, zoals de rest. Groter dan 400 gaat niet: de app tekent een plan dubbel
# zo groot, en een plan van 400 is op de telefoon dan al zo'n 85 MB; daarom staan deze op ware grootte.
GROOT_ZAAD={(200,0):3,(400,0):3}
STAP=7                                                                    # om de zoveel blokjes een punt op een baan

def volgorde(pos,size):
  """Van achter naar voren; los van elkaar staande rechthoeken hebben altijd zo'n volgorde."""
  k=len(pos); end=pos+size; g=nx.DiGraph(); g.add_nodes_from(range(k))
  if k>=VEEL:
    voor=(end[:,None]<=pos[None]).any(2)&~(end[None]<=pos[:,None]).any(2); np.fill_diagonal(voor,False); g.add_edges_from(zip(*(q.tolist() for q in np.nonzero(voor))))
  else:
   for i in range(k):
    for j in range(k):
      if i!=j and (end[i]<=pos[j]).any() and not (end[j]<=pos[i]).any(): g.add_edge(i,j)
  rank=np.zeros(k,int)
  for r,i in enumerate(nx.lexicographical_topological_sort(g,key=lambda i:int(pos[i].sum()))): rank[i]=r+1
  return rank

def laag(p,pos,size,rank):
  """Na welk gebouw iets op `p` getekend wordt: het laatste dat erachter staat en dezelfde kolom raakt."""
  end=pos+size; s=p[0]-p[1]; col=(pos[:,0]-end[:,1]-12<s)&(s<end[:,0]-pos[:,1]+12)
  achter=(end<=p+1).any(1)&~(pos>=p+1).any(1)|((end<=p+1).any(1)&(pos+size/2).sum(1).__lt__(p.sum()))
  q=rank[col&achter]; return int(q.max()) if len(q) else 0

def opzij(l,o,closed):
  d=np.roll(l,-1,0)-np.roll(l,1,0) if closed else np.gradient(l,axis=0)
  d=gaussian_filter1d(d,3,axis=0,mode='wrap' if closed else 'nearest'); d/=np.hypot(*d.T)[:,None]+1e-9
  return l+np.stack([-d[:,1],d[:,0]],1)*o

def vrij(l,pos,size,marge):
  """Duwt een baan van de percelen af."""
  l=l.copy(); a,b=pos-marge,pos+size+marge
  for _ in range(3):
    for i in range(len(pos)):
      q=((l>a[i])&(l<b[i])).all(1)
      if not q.any(): continue
      p=l[q]; d=np.stack([p[:,0]-a[i,0],b[i,0]-p[:,0],p[:,1]-a[i,1],b[i,1]-p[:,1]],1); w=d.argmin(1); r=np.arange(len(p))
      p[r[w==0],0]=a[i,0]; p[r[w==1],0]=b[i,0]; p[r[w==2],1]=a[i,1]; p[r[w==3],1]=b[i,1]; l[q]=p
  return l

def banen(m):
  """Rijbanen, wandelpaden en de stukken waar je een easter egg kan zien staan."""
  lo=m['lo']; pos,size=m['pos']-lo,m['size']; rank=volgorde(pos,size); E=m['eiland']; X,Y=E.shape
  def op(l):
    q=np.round(l).astype(int); ok=(q>=0).all(1)&(q[:,0]<X)&(q[:,1]<Y); ok[ok]=E[q[ok,0],q[ok,1]]; i=np.nonzero(ok)[0]
    return l[i[0]:i[-1]+1] if len(i) else l[:0]
  def baan(l,closed=False,fijn=1):
    t=np.round(np.linspace(0,len(l),max(3,len(l)//STAP),endpoint=False) if closed else np.linspace(0,len(l)-1,max(3,len(l)//STAP))).astype(int)
    kort=lambda q: int(q) if q==int(q) else float(q)                       # wie rijdt, wiebelt niet op halve blokjes
    p=np.round(l[t]*fijn)/fijn; return dict(loop=closed,points=[q for a,b in p for q in(kort(a),kort(b),laag(np.array([a,b]),pos,size,rank))])
  rij,wandel,ruw=[],[],[]
  ring=m['ring']-lo
  for o in(4,-4): l=glad(opzij(ring,o,True),1,True); rij.append(baan(l if o>0 else l[::-1],True,2))
  for r in m['roads']:
    for o in(3,-3):
      l=op(glad(vrij(opzij(r-lo,o,False),pos,size,2),4)); l=l if o>0 else l[::-1]
      if len(l)>60: rij.append(baan(l,False,2))
    for o in(8,-8):
      l=op(opzij(r-lo,o,False)); l=l[[np.hypot(*(ring-p).T).min()>RING+1 and E[tuple(np.clip(np.round(p).astype(int),0,[X-1,Y-1]))] for p in l]] if len(l) else l
      if len(l)>50: ruw.append(vrij(l,pos,size,1))
  for a in m['alleys']:
    if len(a)>45: ruw.append(vrij(a-lo,pos,size,1))
  buiten=max((opzij(ring,o,True) for o in(11,-11)),key=lambda l:np.ptp(l[:,0])); k=int((buiten.sum(1)).argmin()); ruw.append(glad(np.roll(buiten,-k,0),1))   # een pad in het groen rond de ring
  droog=[]
  for l in ruw:                                                           # niet door de Dijle waden: een pad stopt aan het water
    q=np.clip(np.round(l).astype(int),0,[X-1,Y-1]); nat=m['water'][q[:,0],q[:,1]]|(np.r_[0,np.hypot(*np.diff(l,axis=0).T)]>5)
    for d in np.split(np.arange(len(l)),np.nonzero(nat)[0]):
      d=d[~nat[d]]
      if len(d)>40: droog.append(glad(l[d],2))
  wandel=[baan(l) for l in sorted(droog,key=len,reverse=True)[:16]]
  hoog=np.where(np.arange(len(pos))<m['big'],125,48); gast=[]
  for l in droog if len(pos)<VEEL else ():                                # op een heel grote stad staan geen easter eggs
    def dicht(p):
      """Staat er een gebouw voor?"""
      s=p[0]-p[1]; t=p.sum()/2; a,b=pos,pos+size
      v=(rank>laag(p,pos,size,rank))&(a[:,0]-b[:,1]-5<s)&(s<b[:,0]-a[:,1]+5)
      top=np.maximum(a[:,0]+np.maximum(a[:,1],a[:,0]-s),0)                 # ruwe bovenkant van de achterrand in die kolom
      back=np.where(s>a[:,0]-a[:,1],(a[:,1]*2+s)/2,(a[:,0]*2-s)/2)
      return (v&(back-hoog<t)).any()
    z=np.array([not dicht(p) for p in l]); 
    for d in np.split(np.arange(len(l)),np.nonzero(~z)[0]):
      d=d[z[d]]
      if len(d)>=26: gast.append(l[d])
  gast=[baan(l) for l in sorted(gast,key=len,reverse=True)[:6]]
  mid=m['mid']-lo; c=pos+size/2; u,t=c[:,0]-c[:,1],c.sum(1)/2
  achter=lambda i: any(rank[g]>rank[i] and abs(u[i]-u[g])<80 and t[g]-t[i]<115 for g in range(m['big']))     # grotendeels verborgen: dat perceel komt laatst
  klein=sorted(range(m['big'],len(pos)),key=lambda i:(achter(i),float(np.hypot(*(c[i]-mid)))))
  slots=[[int(pos[i][0]),int(pos[i][1]),int(rank[i])] for i in [*range(m['big']),*klein]]   # de stad groeit vanuit het midden
  return dict(slots=slots,drives=rij,walks=wandel,guests=gast)

def snij(im):
  r=np.nonzero((im>=0).any(1))[0]; c=np.nonzero((im>=0).any(0))[0]; return im[r[0]:r[-1]+1,c[0]:c[-1]+1],int(r[0]),int(c[0])

if __name__=='__main__':                                                  # zoekt de zaadjes hieronder opnieuw, dat duurt minuten
  from multiprocessing import Pool
  t=[(n,b,24 if n<50 else 8) for n in MATEN for b in GROTE]
  with Pool() as p: print('ZAAD =',{q[:2]:s for q,s in zip(t,p.starmap(beste,t,1))})
