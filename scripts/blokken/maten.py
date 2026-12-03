"""De kleinere gebouwen op hun eigen maat, op hetzelfde perceel van 60 bij 36.

Een kot hoort niet zo groot te zijn als het station. Wie niet opnieuw getekend is, gaat door
`krimp`: hetzelfde model met minder blokjes, en groen op wat er vrijkomt.
"""
from leuven import *

def groen(v,vrij,n,seed,kleuren=(('leaf','leaf2'),)):
  """Bomen op de plekken in `vrij` waar nog niets staat."""
  r=np.random.default_rng(seed)
  vrij=[b for b in vrij if b[2]-b[0]>6 and b[3]-b[1]>6]
  if not vrij: return v
  for _ in range(400):
    if n==0: return v
    x0,y0,x1,y1=vrij[r.integers(len(vrij))]; x,y=int(r.integers(x0+3,x1-3)),int(r.integers(y0+3,y1-3))
    if v.a[x-3:x+4,y-3:y+4,G:,3].any(): continue
    tree(v,x,y,int(r.integers(7,10)),*kleuren[r.integers(len(kleuren))]); n-=1
  return v

def krimp(m,f,c,c2,ox=None,oy=None,bomen=5,seed=1,hoog=None):
  h=hoog or f; X,Y,Z=round(m.X*f),round(m.Y*f),round((m.Z-1)*h)
  v=V(60,36,Z+2+12); ground(v,c,c2); ox=(60-X)//2 if ox is None else ox; oy=(36-Y)//2 if oy is None else oy
  xs,ys,zs=((np.arange(X)+.5)/f).astype(int),((np.arange(Y)+.5)/f).astype(int),1+((np.arange(Z)+.5)/h).astype(int)
  zs=np.clip(np.r_[1,zs[zs>1]],1,m.Z-1); s=m.a[np.ix_(xs,ys,zs)]; q=s[...,3]>0; v.a[ox:ox+X,oy:oy+Y,1:1+len(zs)][q]=s[q]
  return groen(v,[(0,0,60,oy),(0,oy+Y,60,36),(0,0,ox,36),(ox+X,0,60,36)],bomen,seed)

def kot():
  """Drie rijhuizen met een tuintje erachter."""
  v=V(60,36,24); ground(v,'grass','grass2'); v.box(0,25,1,60,36,2,'cobble','cobble2')
  for x,w,c,c2,h in((15,9,'#E7B04B','#DBA13A',11),(24,10,'brick','brick2',13),(34,9,'#8FB6D9','#7FA7CC',10)):
    v.box(x,13,G,x+w,25,G+h,c,c2); v.gable(x,13,x+w,25,G+h,6,'slate','slate2','y'); v.front(x+1,G,2,4,'dark',24)
    for z in range(G+(5 if h<13 else 6),G+h-2,4):
      for q in range(1,w-2,3): v.front(x+q,z,2,2,'win',24)
    v.front(x+w-4,G+1,3,2,'win',24)
  for z in(G+1,G+5):
    for y in(15,19): v.side(y,z,2,2,'win',42)
  for q in(17,27,37): v.box(q,30,G,q+4,31,G+1,'dark'); v.p(q+1,30,G+1,'red'); v.p(q+2,30,G+1,'red')
  v.box(14,2,G,44,3,G+2,'brick2')
  return groen(v,[(0,0,14,25),(44,0,60,25),(14,3,44,13)],7,4,(('leaf','leaf2'),('#9DB84A','#87A33D')))

def fonske():
  """Een beeld van een paar meter op een pleintje: het boek in de hand en water in het hoofd."""
  v=V(60,36,24); ground(v,'cobble','cobble2'); b,b2='#8FA19D','#74827F'; x,y=29,17
  v.box(x-7,y-5,G,x+9,y+8,G+2,'zand','zand2'); v.box(x-6,y-4,G+1,x+8,y+7,G+2,'water')
  v.box(x-2,y-1,G+1,x+4,y+4,G+5,'#8E939C','#7C828E')
  v.box(x-1,y,G+5,x,y+2,G+8,b); v.box(x+2,y,G+5,x+3,y+2,G+8,b); v.box(x-1,y,G+8,x+3,y+2,G+12,b,b2); v.box(x,y,G+12,x+2,y+2,G+14,b)
  v.p(x,y+1,G+13,'dark'); v.p(x,y,G+14,'water'); v.p(x+1,y+1,G+14,'#A9D3EC')
  v.box(x-2,y,G+11,x-1,y+1,G+16,b2); v.box(x-2,y+1,G+15,x,y+2,G+17,b2)             # de arm met de fles boven het hoofd
  v.box(x+3,y+1,G+9,x+4,y+3,G+10,b2); v.box(x+4,y+1,G+9,x+5,y+4,G+12,'white','white2')
  for q,r in((8,8),(8,27),(46,8),(46,27)): v.box(q-3,r-2,G,q+5,r+4,G+1,'grass','grass2'); tree(v,q,r,8)
  for q in(18,39): v.box(q,30,G,q+6,32,G+2,'wood')
  for q in range(21,39,2): v.p(q,5,G,'leaf'); v.p(q,5,G+1,('red','gold','#E86FA0')[q//2%3])
  return v

def maak(M):
  g=('grass','grass2'); c=('cobble','cobble2')
  return dict(M,kot=kot,fonske=fonske,begijnhof=lambda:krimp(M['begijnhof'](),.72,*g,bomen=6,seed=2),cba=lambda:krimp(M['cba'](),.82,*g,bomen=4,seed=3,ox=1,oy=2),
    alma3=lambda:krimp(M['alma3'](),.84,*g,bomen=3,seed=4,ox=1),molen=lambda:krimp(M['molen'](),.8,*g,bomen=4,seed=5,ox=1,oy=1),totem=lambda:krimp(M['totem'](),.72,*c,bomen=4,seed=6))
