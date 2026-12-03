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
  global M_; M_=M
  g=('grass','grass2'); c=('cobble','cobble2')
  return dict(M,kot=kot,fonske=fonske,begijnhof=begijnhof,gevangenis=gevangenis,cba=lambda:krimp(M['cba'](),.82,*g,bomen=4,seed=3,ox=1,oy=2),
    alma3=lambda:krimp(M['alma3'](),.84,*g,bomen=3,seed=4,ox=1),molen=molen,totem=totem)

# ── Opnieuw getekend op hun eigen maat (december 2026) ─────────────────────────
from groot import vlak, bol

def totem():
  """Het Ladeuzeplein: de kever van Jan Fabre op zijn naald van 23 meter, de spuiters in de stenen, en lindes langs de kant."""
  v=V(60,36,46); ground(v,'cobble','cobble2')
  for y in(8,27): v.box(0,y,1,60,y+1,2,'white2')
  for x in range(4,58,9): tree(v,x,3,9)                                                  # lindes langs de bib
  for x in range(4,58,9): v.box(x-2,5,G,x+3,6,G+1,'wood') if x in(13,40) else None
  # de spuiters: een rij putjes, en hier en daar een straal
  for i,x in enumerate(range(6,56,4)):
    for y in(30,33):
      v.p(x,y,1,'water'); h=(2,4,3,5,2,3)[(i+y)%6]
      if (i+y)%3: v.box(x,y,G,x+1,y+1,G+h,'#A9D3EC'); v.p(x,y,G+h,'white'); v.p(x+1,y,G,'#A9D3EC'); v.p(x,y+1,G,'#A9D3EC')
  cx,cy=30,17
  v.box(cx-2,cy-2,G,cx+3,cy+3,G+1,'kalk2','kalk'); v.box(cx-1,cy-1,G+1,cx+2,cy+2,G+2,'kalk')
  v.box(cx,cy,G+2,cx+1,cy+1,G+40,'steel','steel2'); v.p(cx,cy,G+40,'white')
  # de kever: een glanzend schild met een naad, het borststuk, de kop met sprieten en zes poten
  z0=G+29
  for x in range(cx-9,cx+5):
    for y in range(cy-5,cy+7):
      for k in range(-1,4):
        q=((x-cx+2.5)/7.2)**2+((y-cy-.5)/5)**2+(k/3.4)**2
        if q<=1:
          top=k>=2 or q>.75
          c='#2B6E4F' if k<0 else '#57C08B' if top and (x+y)%3==0 else '#1FA37A' if top else '#1B7F86'
          if y in(cy,cy+1) and k>=1: c='#134F4A'                                       # de naad tussen de dekschilden
          v.p(x,y,z0+k,c)
  for x in range(cx+5,cx+8):
    for y in range(cy-2,cy+4):
      for k in range(0,3):
        if ((y-cy-.5)/2.6)**2+((k-1)/1.6)**2<=1: v.p(x,y,z0+k,'#1B7F86' if k<2 else '#1FA37A')
  v.box(cx+8,cy-1,z0,cx+10,cy+3,z0+2,'#134F4A'); v.p(cx+9,cy+2,z0+1,'gold'); v.p(cx+9,cy-1,z0+1,'gold')
  for k in range(4): v.p(cx+10+k,cy-1-k//2,z0+1+k//2,'dark'); v.p(cx+10+k,cy+2+k//2,z0+1+k//2,'dark')
  for x in(cx-5,cx-1,cx+3):
    for y,s in((cy+6,1),(cy-5,-1)): v.p(x,y,z0,'dark'); v.p(x,y+s,z0-1,'dark')
  for x,y in((8,13),(52,13),(8,22),(52,22)): v.box(x,y,G,x+5,y+1,G+1,'wood'); v.box(x,y+1,G,x+5,y+2,G+2,'wood')
  return v

def begijnhof():
  """Het Groot Begijnhof: rode baksteen, witte vensters met kleine ruitjes, trapgevels, kasseien en een arm van de Dijle."""
  v=V(60,36,30); ground(v,'cobble','cobble2'); v.box(0,30,1,60,36,2,'grass','grass2'); v.box(0,31,1,60,35,2,'water')
  for x in range(0,60,7): v.p(x,33,1,'#A9D3EC'); v.p(x+1,33,1,'#A9D3EC')
  v.box(0,30,G,60,31,G+1,'brick2'); v.box(0,35,G,60,36,G+1,'brick2')
  v.box(24,30,G,31,36,G+2,'brick','brick2'); v.box(25,31,G,30,35,G+1,'water'); v.box(24,30,G+2,31,36,G+3,'stone')   # brugje
  def raam(f,at,u,z,w=2,h=3):
    vlak(v,f,at,u-1 if w>1 else u,z-1,w+2 if w>1 else 1,1,'stone'); vlak(v,f,at,u,z,w,h,'white')
    for i in range(w):
      for j in range(h-1): vlak(v,f,at,u+i,z+j,1,1,'win' if (i+j)%2==0 else 'glasd')
  def huis(x,y,w,d,h,gevel='trap',c='brick',c2='brick2',deur='green2'):
    v.box(x,y,G,x+w,y+d,G+h,c,c2); v.box(x,y,G,x+w,y+d,G+1,'stone2')
    n=w//2+1; v.gable(x,y,x+w,y+d,G+h,n,'slate','slate2','y')
    for k in range(n+1):                                                       # de gevel naar de straat, als trap of als punt
      o=(k//2)*2 if gevel=='trap' else k
      if x+o<x+w-o: v.box(x+o,y+d-1,G+h+k,x+w-o,y+d,G+h+k+1,c,c2)
      if gevel=='trap' and k%2==0 and x+o<x+w-o: v.p(x+o,y+d-1,G+h+k+1,'stone'); v.p(x+w-o-1,y+d-1,G+h+k+1,'stone')
    for z in range(G+3,G+h-1,5):
      for u in range(x+2,x+w-2,4): raam('v',y+d-1,u,z)
      for u in range(y+2,y+d-2,5): raam('r',x+w-1,u,z)
    raam('v',y+d-1,x+w//2-1,G+h+1,2,2)
    vlak(v,'v',y+d-1,x+w//2-1,G,2,4,deur); vlak(v,'v',y+d,x+w//2-1,G+4,2,1,'stone')
    v.box(x+w-3,y+2,G+h,x+w-1,y+4,G+h+n-1,'brick2')
  huis(1,2,13,12,12); huis(14,4,9,11,10,'punt',deur='#7A2E2A'); huis(23,2,12,13,13); huis(35,4,10,11,10,'punt'); huis(45,2,14,12,12,deur='#7A2E2A')
  huis(40,18,18,9,9,'punt'); v.box(40,18,G+9,58,19,G+10,'stone')
  v.box(2,18,1,36,28,2,'grass','grass2')                                         # het weitje met bomen
  for x,y,h in((7,22,9),(18,24,8),(29,22,9)): bol(v,x,y,h,3)
  for x in range(2,36): v.p(x,18,G,'brick2')
  v.box(12,27,G,17,28,G+1,'wood'); v.box(12,28,G,17,29,G+2,'wood')
  return v

def gevangenis():
  """Leuven-Centraal: zes vleugels in een ster rond een middenhal, een hoge muur met torentjes en de poort met twee torens."""
  v=V(60,36,40); ground(v,'cobble','cobble2'); v.box(0,31,1,60,36,2,'grass','grass2')
  def kanteel(x0,y0,x1,y1,z,c='stone2'):
    for x in range(x0,x1):
      for y in range(y0,y1):
        if (x in(x0,x1-1) or y in(y0,y1-1)) and (x+y)%2==0: v.p(x,y,z,c)
  # de muur rond alles
  v.box(2,1,G,58,3,G+7,'brick','brick2'); v.box(2,1,G,4,28,G+7,'brick','brick2'); v.box(56,1,G,58,28,G+7,'brick','brick2'); v.box(2,26,G,58,28,G+6,'brick','brick2')
  for x0,y0,x1,y1,h in((2,1,58,3,7),(2,1,4,28,7),(56,1,58,28,7),(2,26,58,28,6)): v.box(x0,y0,G+h,x1,y1,G+h+1,'stone2')
  for x,y in((1,0),(55,0),(1,25),(55,25)): v.box(x,y,G,x+4,y+4,G+11,'brick','brick2'); v.box(x,y,G+11,x+4,y+4,G+12,'brick2'); kanteel(x,y,x+4,y+4,G+12,'brick')
  # zes vleugels; drie liggen achter de hal, twee opzij en een naar de poort
  cx,cy=30,13
  def vleugel(x0,y0,x1,y1,as_):
    v.box(x0,y0,G,x1,y1,G+11,'brick','brick2'); v.gable(x0,y0,x1,y1,G+11,4,'slate','slate2',as_)
    if as_=='x':
      for z in(G+3,G+7):
        for x in range(x0+1,x1-1,3): v.box(x,y1-1,z,x+1,y1,z+2,'dark'); v.p(x,y1-1,z+2,'stone')
    else:
      for z in(G+3,G+7):
        for y in range(y0+1,y1-1,3): v.box(x1-1,y,z,x1,y+1,z+2,'dark'); v.p(x1-1,y,z+2,'stone')
  vleugel(5,cy-3,cx,cy+3,'x'); vleugel(cx,cy-3,55,cy+3,'x'); vleugel(cx-3,3,cx+3,cy,'y'); vleugel(cx-3,cy,cx+3,24,'y')
  for s in(-1,1):                                                              # twee schuine vleugels naar achter
    for k in range(9):
      x=cx+s*(4+k); y=cy-3-k
      if 3<=y: v.box(x-2,y-1,G,x+3,y+2,G+10,'brick','brick2'); v.box(x-1,y,G+10,x+2,y+1,G+12,'slate')
  # de middenhal: acht zijden en een lantaarn
  for z in range(G,G+15):
    for x in range(cx-6,cx+7):
      for y in range(cy-6,cy+7):
        if max(abs(x-cx),abs(y-cy),(abs(x-cx)+abs(y-cy))*.72)<=6: v.p(x,y,z,'brick' if (x+y+z)%5 else 'brick2')
  for k in range(6):
    R=6.5-k
    for x in range(cx-7,cx+8):
      for y in range(cy-7,cy+8):
        if max(abs(x-cx),abs(y-cy),(abs(x-cx)+abs(y-cy))*.72)<=R: v.p(x,y,G+15+k,'slate' if (x+y)%3 else 'slate2')
  v.box(cx-1,cy-1,G+20,cx+2,cy+2,G+23,'stone'); v.p(cx,cy+1,G+21,'win'); v.box(cx,cy,G+23,cx+1,cy+1,G+26,'slate2')
  for z in(G+4,G+9):
    for x in(cx-2,cx+2): v.box(x,cy+6,z,x+1,cy+7,z+3,'dark')
  # de poort: een laag gebouw met twee torens met kantelen, en de boog ertussen
  v.box(20,24,G,40,31,G+12,'brick','brick2'); v.box(20,24,G+12,40,31,G+13,'slate2'); kanteel(20,24,40,31,G+13,'brick')
  for x0 in(18,35):
    v.box(x0,25,G,x0+7,32,G+20,'brick','brick2'); v.box(x0-1,24,G+19,x0+8,33,G+20,'stone'); v.box(x0,25,G+20,x0+7,32,G+21,'brick2'); kanteel(x0-1,24,x0+8,33,G+20,'brick')
    for z in(G+6,G+13): v.box(x0+3,31,z,x0+4,32,z+4,'dark'); v.box(x0+6,28,z,x0+7,29,z+4,'dark')
    for z in range(G,G+20,4): v.p(x0,31,z,'stone'); v.p(x0+6,31,z,'stone')
  vlak(v,'v',30,26,G,8,9,'stone'); vlak(v,'v',30,27,G,6,8,'dark'); vlak(v,'v',31,27,G+8,6,1,'stone')
  for x in(28,30,32): vlak(v,'v',31,x,G,1,8,'steel2')
  for x in range(23,36,4): vlak(v,'v',30,x,G+9,2,2,'dark') if not 25<x<34 else None
  return v

def molen():
  """De watermolen, kleiner gemaakt, met twee schoepenraderen die echt in het water staan."""
  import math
  v=krimp(M_['molen'](),.8,'grass','grass2',bomen=4,seed=5,ox=1,oy=1)
  for cx in(28,41):
    cz=G+3; R=4.6
    v.box(cx,17,cz,cx+1,23,cz+1,'#5B3A22')                                   # de as uit de muur
    for a in range(-6,7):
      for b in range(-6,7):
        q=(a*a+b*b)**.5
        if cz+b<1: continue
        for y in(20,22):                                                     # twee velgen met spaken
          if R-.6<=q<=R+.4: v.p(cx+a,y,cz+b,'#5B3A22')
          elif q<R-.6 and (a==0 or b==0): v.p(cx+a,y,cz+b,'#8A5D36')
    for k in range(10):                                                      # tien schoepen tussen de velgen
      t=k*2*math.pi/10+.15
      for r in(R-1,R,R+1):
        x,z=cx+int(round(r*math.cos(t))),cz+int(round(r*math.sin(t)))
        if z>=1: v.box(x,20,z,x+1,23,z+1,'#A77A4E')
    for y in(20,21,22):
      for x in range(cx-5,cx+6):
        if v.a[x,y,1,3] and tuple(v.a[x,y,1,:3])==rgb('water'): v.p(x,y,1,'#A9D3EC')   # schuim waar het rad het water raakt
  return v
