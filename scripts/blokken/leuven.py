"""Sint-Pieter (koorzijde), het station, het gerechtshof, de Universiteitshal, de Oude Markt, Sint-Michiel en Fonske."""
from arenberg import *
C.update(zand='#D9C08C',zand2='#C7AC76',kalk='#EFE3C6',kalk2='#DDCDA8',perron='#8E95A3',rail='#4A505C',glasd='#3F5478',st1='#ECE6D8',st2='#E0D8C6',st3='#CFC6B1',st4='#B9AF9A',muur='#CDB787')

def spits(v,x,z,h,y,c='win',k='kalk'):
  """Spitsboogvenster van 3 breed met een stijl, op het vlak y."""
  v.front(x,z,3,h,c,y); v.p(x,y,z+h-1,k); v.p(x+2,y,z+h-1,k)
  for j in range(h-1): v.p(x+1,y,z+j,'glasd')
def zspits(v,y,z,h,x,c='win',k='kalk'):
  v.side(y,z,3,h,c,x); v.p(x,y,z+h-1,k); v.p(x,y+2,z+h-1,k)
  for j in range(h-1): v.p(x,y+1,z+j,'glasd')

def pieter():
  v=V(60,36,74); ground(v,'cobble','cobble2'); cy=17
  # schip en lage zijbeuk
  v.box(2,cy-6,G,40,cy+7,G+22,'kalk','kalk2'); v.box(2,cy-11,G,38,cy+12,G+11,'kalk','kalk2')
  v.box(2,cy+7,G+11,38,cy+12,G+12,'slate'); v.box(2,cy+7,G+12,38,cy+10,G+13,'slate')
  for x in range(3,38,6):
    spits(v,x+1,G+2,8,cy+11); spits(v,x+1,G+14,7,cy+6)
    v.box(x-1,cy+11,G,x,cy+14,G+12,'kalk2'); v.box(x-1,cy+12,G+12,x,cy+13,G+15,'kalk')    # steunbeer met pinakel
    for k in range(5): v.box(x-1,cy+11-k,G+13+k//2,x,cy+12-k,G+15+k//2,'kalk2')            # luchtboog
  for x in range(2,40,2): v.p(x,cy+6,G+22,'kalk')
  v.gable(2,cy-6,40,cy+7,G+22,11,'slate','slate2')
  # dwarsschip: gevel met een groot venster, driehoekige top
  v.box(18,cy-14,G,28,cy+16,G+22,'kalk','kalk2'); v.gable(18,cy-14,28,cy+15,G+22,9,'slate','slate2','y')
  for k in range(10):
    o=k//2; v.box(18+o,cy+15,G+22+k,28-o,cy+16,G+23+k,'kalk')
  v.front(20,G+8,6,12,'win',cy+15); 
  for q in (22,23): 
    for j in range(11): v.p(q,cy+15,G+8+j,'glasd' if q==22 else 'kalk2')
  for q in (20,25): v.p(q,cy+15,G+19,'kalk'); v.p(q,cy+15,G+18,'kalk2')
  v.box(20,cy+15,G,26,cy+17,G+7,'kalk2','kalk'); v.front(22,G,2,5,'dark',cy+16); v.box(22,cy+15,G+7,24,cy+17,G+8,'kalk')
  for x in (17,28): v.box(x,cy+14,G,x+1,cy+17,G+24,'kalk2'); v.box(x,cy+15,G+24,x+1,cy+16,G+29,'kalk')
  # koor: hoge veelhoek met een lage krans van kapellen
  def rond(z0,z1,R,c,c2,cx=40):
    for x in range(cx,60):
      for y in range(0,36):
        if max((x-cx),abs(y-cy),((x-cx)+abs(y-cy))*.74)<=R: v.box(x,y,z0,x+1,y+1,z1,c,c2)
  rond(G,G+11,14,'kalk','kalk2'); rond(G+11,G+12,14,'kalk','kalk'); rond(G+12,G+13,12.4,'slate','slate2')
  rond(G+13,G+25,7.4,'kalk','kalk2')
  for k in range(13): rond(G+25+k,G+26+k,7.6*(1-k/13),'slate','slate2')
  v.box(40,cy,G+37,41,cy+1,G+41,'gold')
  # vensters in de krans en het koor, per zijvlak het buitenste blokje
  def buiten(y,z):
    xs=[x for x in range(60) if v.a[x,y,z,3]]; return xs[-1] if xs else None
  for y in range(36):
    for z0,h,per in ((G+2,7,5),(G+15,8,4)):
      for z in range(z0,z0+h):
        x=buiten(y,z)
        if x is None or x<42: continue
        m=(y-cy)%per
        if m in (1,2,3)[:per-2] and not(z==z0+h-1 and m!=2): v.p(x,y,z,'glasd' if m==2 and per==5 else 'win')
        elif m==0: v.p(x,y,z,'kalk2')
  for y in range(36):                                                     # balustrade en pinakels
    x=buiten(y,G+11)
    if x and x>40:
      if y%2: v.p(x,y,G+12,'kalk')
      if (y-cy)%5==0: v.box(x,y,G+12,x+1,y+1,G+17,'kalk')
  for x0 in (31,37,43):                                                   # luchtbogen langs de voorkant
    for k in range(6): v.box(x0,cy+13-k,G+13+k,x0+1,cy+14-k,G+15+k,'kalk')
    v.box(x0,cy+12,G+11,x0+1,cy+14,G+17,'kalk2')
  for x0 in (33,39):
    y=max(y for y in range(36) if v.a[x0+1,y,G+18,3]); spits(v,x0,G+15,8,y)
  for x0 in (33,39,44):
    y=max(y for y in range(36) if v.a[x0+1,y,G+5,3]); spits(v,x0,G+2,7,y)
  # slanke vieringtoren
  v.box(21,cy-1,G+31,25,cy+3,G+38,'slate2','slate')
  for z in range(G+38,G+64):
    r=2 if z<G+46 else 1 if z<G+57 else 0
    for a in range(-r,r+1):
      for b in range(-r,r+1):
        if abs(a)+abs(b)<=r+(r==2): v.p(23+a,cy+1+b,z,'slate' if (a+z)%3 else 'slate2')
  v.box(23,cy+1,G+64,24,cy+2,G+71,'gold'); v.box(22,cy+1,G+68,25,cy+2,G+69,'gold')
  return v

def station():
  v=V(60,36,56); ground(v,'cobble','cobble2'); v.box(0,0,1,60,9,2,'perron')
  for y in (2,6): v.box(0,y,G,60,y+1,G+1,'rail')
  # treintje op het spoor achteraan en de gebogen perronkap
  v.box(34,4,G+1,58,8,G+7,'white','white2'); v.box(34,4,G+2,58,8,G+3,'#1F5FAE')
  for x in range(36,57,4): v.front(x,G+4,3,2,'win',7)
  v.box(56,4,G+1,58,8,G+4,'gold')
  for x in range(0,34):
    h=int(round(6*np.sin(np.pi*(x+1)/35))); v.box(x,0,G+14+h,x+1,9,G+15+h,'glas' if x%3 else 'steel2')
  for x in (1,32): v.box(x,8,G,x+1,9,G+15,'steel2')
  def vleugel(x0,y0,x1,y1,h):
    v.box(x0,y0,G,x1,y1,G+h,'st1','st2'); v.box(x0,y0,G,x1,y1,G+2,'st4')
    v.box(x0-1,y0,G+h,x1+1,y1+1,G+h+1,'st3'); v.box(x0+1,y0+1,G+h,x1-1,y1-1,G+h+2,'steel2')
  def raam(x,z,y,h=5):
    v.front(x,z,2,h,'glasd',y); v.p(x,y,z+h,'st4'); v.p(x+1,y,z+h,'st4')
  vleugel(2,11,20,21,11); vleugel(38,11,56,21,11)
  for x in list(range(4,19,4))+list(range(40,55,4)): raam(x,G+3,20)
  for y in (13,17): v.side(y,G+3,2,5,'glasd',55)
  vleugel(1,10,9,23,15); vleugel(50,10,58,23,15)
  for x0 in (1,50):
    raam(x0+3,G+3,22); raam(x0+3,G+10,22,3); v.side(13,G+3,2,5,'glasd',x0+7); v.side(18,G+3,2,5,'glasd',x0+7)
  # middendeel met bogen, fronton en beelden
  vleugel(19,10,39,24,20)
  for x in (21,27,33):
    v.front(x,G,4,7,'dark',23); v.p(x,23,G+6,'st3'); v.p(x+3,23,G+6,'st3'); v.front(x,G+11,4,7,'glasd',23); v.p(x,23,G+17,'st3'); v.p(x+3,23,G+17,'st3'); v.box(x+1,23,G+11,x+2,24,G+18,'st3')
  for x in (19,25,31,37): v.box(x,23,G,x+2,25,G+19,'st2')
  v.box(18,23,G+9,40,25,G+10,'st3'); v.box(18,23,G+20,40,25,G+21,'st1')
  for y in (13,18): v.side(y,G+11,2,6,'glasd',38)
  for k in range(6): v.box(22+k+k//3,21,G+21+k,36-k-k//3,24,G+22+k,'st1','st3')
  v.front(28,G+22,2,3,'gold',23); v.box(28,22,G+27,30,23,G+30,'steel'); 
  for x in (19,37): v.box(x,22,G+21,x+2,24,G+25,'st3')
  # zuil van het Martelarenplein
  v.box(40,27,G,54,35,G+3,'kalk','kalk2'); v.box(43,28,G+3,52,34,G+7,'kalk2','kalk'); v.box(45,29,G+7,50,33,G+10,'kalk')
  v.box(46,29,G+10,49,32,G+40,'kalk','kalk2')
  for z in range(G+13,G+38,5): v.front(47,z,1,3,'zand2',31); v.side(30,z,1,3,'zand2',48)
  v.box(45,28,G+36,50,33,G+37,'kalk2'); v.box(46,29,G+40,49,32,G+42,'kalk2'); v.p(47,30,G+42,'kalk'); v.p(47,30,G+43,'kalk')
  v.box(8,28,G,22,33,G+3,'white'); v.box(8,28,G+3,22,33,G+6,'white2'); v.front(9,G+3,12,2,'win',32); v.front(8,G+1,14,1,'red',32)
  for q in (10,18): v.p(q,32,G,'dark'); v.p(q+1,32,G,'dark')
  return v

def gerechtshof():
  v=V(60,36,42); ground(v,'cobble','cobble2'); v.box(0,30,1,60,36,2,'grass','grass2'); v.box(24,28,1,36,36,2,'path')
  def raam(x,z,h,y):
    v.front(x-1,z-1,5,h+2,'kalk',y); v.front(x,z,3,h,'glasd',y); v.box(x+1,y,z,x+2,y+1,z+h,'white2'); v.front(x,z+h//2,3,1,'white2',y)
  def zraam(y,z,h,x):
    v.side(y-1,z-1,5,h+2,'kalk',x); v.side(y,z,3,h,'glasd',x); v.side(y,z+h//2,3,1,'white2',x)
  v.box(2,9,G,58,24,G+19,'brick','brick2'); v.box(2,9,G,58,24,G+2,'#8E939C')
  for z in (G+10,G+18): v.box(2,9,z,58,25,z+1,'kalk')
  for x in (4,10,16,41,47,53): raam(x,G+3,6,23); raam(x,G+12,5,23)
  for y in (11,17): zraam(y,G+3,6,57); zraam(y,G+12,5,57)
  for z in range(G,G+19,2):
    for x in (2,57): v.p(x,23,z,'kalk')
    v.p(57,9,z,'kalk')
  v.box(1,8,G+19,59,25,G+20,'kalk2')
  for k in range(9): o=int(k*.9)+1; v.box(1+o,8+o,G+20+k,59-o,25-o,G+21+k,'slate','slate2')
  for x in (6,13,44,51): v.box(x,19,G+20,x+4,24,G+24,'kalk'); v.front(x+1,G+21,2,2,'win',23); v.box(x,19,G+24,x+4,25,G+25,'slate2')
  # middendeel in natuursteen: drie deuren, drie hoge ramen, fries, koepeldak
  v.box(20,8,G,40,28,G+25,'kalk','kalk2')
  for z in range(G+1,G+11,2): v.front(20,z,20,1,'kalk2',27)
  for x in (22,28,34): v.front(x,G,4,8,'dark',27); v.box(x-1,27,G+8,x+5,28,G+9,'zand'); v.front(x,G+12,4,7,'glasd',27); v.box(x+1,27,G+12,x+3,28,G+13,'kalk'); v.front(x,G+15,4,1,'white2',27)
  for x in (20,26,32,38): v.box(x,27,G+11,x+2,29,G+20,'kalk')
  v.box(20,27,G+20,40,28,G+24,'zand','zand2')
  for x in range(21,39,2): v.p(x,27,G+21+(x//2)%2,'kalk'); v.p(x,27,G+22,'kalk')
  for y in range(10,26,5): v.side(y,G+13,3,6,'glasd',39) if y>20 else None
  v.box(19,7,G+25,41,29,G+26,'kalk'); v.box(18,7,G+26,42,30,G+27,'kalk2')
  for k in range(9): o=int(2+2.6*(k/8)**2*2); v.box(19+o,8+o//2,G+27+k,41-o,28-o//2,G+28+k,'slate','slate2')
  v.box(22+2,12,G+36,36,24,G+37,'copper','copper2')
  for x in (24,34): v.box(x,23,G+28,x+3,27,G+32,'copper'); v.p(x+1,26,G+30,'win')
  v.box(21,28,G,39,31,G+1,'steel'); v.box(22,28,G+1,38,30,G+2,'w3') if False else None
  v.box(48,30,G,51,33,G+4,'kalk'); v.box(49,31,G+4,50,32,G+9,'copper2'); v.p(48,31,G+7,'copper2')
  for x,y in ((7,31),(14,32),(55,31)): tree(v,x,y,7,'#9DB84A','#87A33D')
  return v

def hal():
  v=V(60,36,48); ground(v,'cobble','cobble2'); a,b,c,d=3,8,56,27
  v.box(a,b,G,c,d,G+14,'zand','zand2'); v.box(a,b,G+14,c,d,G+29,'kalk','#E6D8B6')
  # onderaan: kruiskozijnen en poorten
  for x in range(a+3,c-3,7):
    v.front(x,G+1,4,6,'dark',d-1); v.box(x+1,d-1,G+1,x+2,d,G+7,'zand'); v.front(x,G+4,4,1,'zand',d-1)
  v.front(24,G,7,9,'zand2',d-1); v.front(25,G,5,8,'#6B3F2A',d-1); v.p(25,d-1,G+7,'zand2'); v.p(29,d-1,G+7,'zand2')
  for y in (11,18): v.side(y,G+1,4,6,'dark',c-1); v.side(y,G+4,4,1,'zand',c-1)
  # de fries van spitsboogjes
  v.box(a,d-1,G+9,c,d+1,G+10,'zand2'); v.box(c-1,b,G+9,c+1,d+1,G+10,'zand2')
  def fr(i,m): return {0:(G+10,G+13),1:(G+12,G+14),2:(G+13,G+15),3:(G+12,G+14)}[m]
  for x in range(a,c):
    z0,z1=fr(0,(x-a)%4); v.box(x,d,z0,x+1,d+1,z1,'kalk'); 
    if (x-a)%4: v.box(x,d-1,G+10,x+1,d,z0,'#8C7448')
  for y in range(b,d):
    z0,z1=fr(0,(y-b)%4); v.box(c,y,z0,c+1,y+1,z1,'kalk')
    if (y-b)%4: v.box(c-1,y,G+10,c,y+1,z0,'#8C7448')
  # hoge rondboogvensters
  for x in range(a+2,c-5,7):
    if 23<x<31: continue
    v.front(x,G+17,5,9,'kalk2',d-1); v.front(x+1,G+17,3,8,'glasd',d-1); v.p(x+1,d-1,G+24,'kalk2'); v.p(x+3,d-1,G+24,'kalk2'); v.p(x+2,d-1,G+20,'win')
  for y in (10,18): v.side(y,G+17,5,9,'kalk2',c-1); v.side(y+1,G+17,3,8,'glasd',c-1); v.p(c-1,y+1,G+24,'kalk2'); v.p(c-1,y+3,G+24,'kalk2')
  v.box(a-1,b-1,G+28,c+1,d+1,G+29,'kalk2'); 
  for x in range(a-1,c+1,2): v.p(x,d,G+29,'kalk')
  for y in range(b-1,d+1,2): v.p(c,y,G+29,'kalk')
  v.box(a-1,d,G+30,c+1,d+1,G+31,'kalk'); v.box(c,b-1,G+30,c+1,d+1,G+31,'kalk')
  for x in (a-1,c): v.box(x,d,G+29,x+1,d+1,G+33,'kalk2')
  for k in range(9): o=2+int(k*.85); v.box(a+o,b+o,G+29+k,c-o,d-o,G+30+k,'slate','slate2')
  # gevel met fronton in het midden
  v.box(21,d-3,G+14,34,d+1,G+31,'kalk','kalk2'); v.front(25,G+17,5,9,'kalk2',d); v.front(26,G+17,3,8,'glasd',d); v.p(26,d,G+24,'kalk2'); v.p(28,d,G+24,'kalk2')
  for x in (21,33,23,31): v.box(x,d,G+16,x+1,d+2,G+30,'kalk')
  v.box(20,d-4,G+31,35,d+2,G+32,'kalk2')
  for k in range(7): v.box(21+k,d-3,G+32+k,34-k,d+1,G+33+k,'kalk','kalk2')
  v.front(27,G+33,1,2,'gold',d); v.box(27,d-1,G+38,28,d,G+42,'kalk2')
  for q in (8,16,46): v.box(q,32,G,q+5,33,G+1,'dark'); v.p(q+2,32,G+2,'red'); v.p(q+1,32,G+1,'red'); v.p(q+3,32,G+1,'red')
  return v

def oudemarkt():
  v=V(60,36,46); ground(v,'cobble','cobble2')
  def trap(x,w,h,c,c2,r,y0=4,y1=15,vorm='trap'):
    v.box(x,y0,G,x+w,y1,G+h,c,c2); v.gable(x,y0,x+w,y1-1,G+h,w//2+1,'slate','slate2','y')
    n=w//2+1
    for k in range(n+1):
      o=(k//2)*2 if vorm=='trap' else int((w/2)*(k/n)**1.8)
      if x+o<x+w-o: v.box(x+o,y1-1,G+h+k,x+w-o,y1+1,G+h+k+1,c,c2); v.p(x+o,y1,G+h+k,'stone'); v.p(x+w-o-1,y1,G+h+k,'stone')
    for z in range(G+8,G+h-2,6):
      for q in range(2,w-2,3): v.front(x+q,z,2,4,r,y1-1); v.p(x+q,y1-1,z+4,'stone')
    v.front(x+w//2-1,G+h+1,2,3,r,y1)
    v.front(x+1,G,w-2,5,'#5B3A22',y1-1); v.front(x+2,G+1,w-4,3,'lit',y1-1); v.front(x+w//2,G,2,4,'dark',y1-1)
  trap(0,9,18,'brick','brick2','win'); trap(9,11,23,'kalk','kalk2','glasd',vorm='klok'); trap(20,9,17,'#E7B04B','#DBA13A','win')
  trap(29,11,25,'brick','brick2','win'); trap(40,9,19,'#D98B6B','#C97B5C','win',vorm='klok'); trap(49,11,22,'orange','orange2','win')
  # Atlas met de wereldbol op de witte gevel
  v.box(14,14,G+30,15,16,G+33,'steel2')
  for a in range(-2,3):
    for b in range(-2,3):
      for k in range(-2,3):
        if a*a+b*b+k*k<=5: v.p(14+a,14+b,G+35+k,'steel' if (a+k)%2 else 'steel2')
  # luifels, terrassen en parasols
  for x,w,k in ((0,9,'red'),(9,11,'green2'),(20,9,'#1F5FAE'),(29,11,'red'),(40,9,'gold'),(49,11,'green2')):
    for i in range(w-1): v.box(x+i,15,G+6,x+i+1,19,G+7,k if i%4<2 else 'white'); v.p(x+i,18,G+5,k if i%4<2 else 'white')
  def tafel(x,y): v.box(x,y,G+2,x+2,y+2,G+3,'steel'); v.p(x,y,G,'steel2'); v.p(x,y,G+1,'steel2'); v.box(x-2,y,G,x-1,y+2,G+2,'#B98A55'); v.box(x+3,y,G,x+4,y+2,G+2,'#B98A55'); v.p(x,y+1,G+3,'gold'); v.p(x,y+1,G+4,'white')
  def parasol(x,y,c):
    v.box(x,y,G,x+1,y+1,G+9,'wood')
    v.box(x-2,y-2,G+7,x+3,y+3,G+8,c); v.box(x-1,y-1,G+8,x+2,y+2,G+9,c); v.p(x,y,G+9,c)
    for q in (-2,2): v.p(x+q,y+2,G+7,'white2'); v.p(x+2,y+q,G+7,'white2')
  for x,y in ((5,24),(16,24),(27,24),(44,24),(54,24),(10,31),(22,31),(38,31),(49,31)): tafel(x,y)
  for x,y,c in ((11,26,'#F2EBDD'),(35,25,'#F2EBDD'),(50,26,'red'),(32,31,'red'),(17,32,'#F2EBDD')): parasol(x,y,c)
  tree(v,3,31,10); tree(v,57,32,9); return v

def michiel():
  v=V(60,36,76); ground(v,'cobble','cobble2'); yf=29                       # yf: het vlak van de gevel
  # schip, zijbeuken en koor erachter; de gevel is hoger dan het dak
  v.box(11,2,G,49,yf,G+20,'kalk2','st3'); v.box(18,2,G+20,42,yf,G+32,'kalk','kalk2')
  v.box(11,2,G+20,18,yf,G+21,'slate'); v.box(42,2,G+20,49,yf,G+21,'slate','slate2'); v.box(42,2,G+21,46,yf,G+22,'slate','slate2')
  v.gable(17,2,43,yf-1,G+32,11,'slate','slate2','y')
  for y in (5,12,19):
    zspits(v,y,G+7,9,48); v.box(49,y+4,G,50,y+6,G+18,'kalk'); v.side(y,G+24,3,5,'glasd',41)
  # trappen voor de deur
  for k in range(3): v.box(19-2*(2-k),yf,G+k,41+2*(2-k),yf+6-2*k,G+k+1,'st4','steel')
  def lijst(x0,x1,z,d=2,c='st1'): v.box(x0-1,yf-1,z,x1+1,yf+d,z+1,c); v.box(x0,yf-1,z-1,x1,yf+d-1,z,'#A8906A')
  def zuil(x,z,h,d=2): v.box(x,yf,z,x+2,yf+d-1,z+h,'st1'); v.box(x-0,yf,z+h-2,x+2,yf+d,z+h,'kalk'); v.box(x,yf,z,x+2,yf+d,z+2,'st3')
  def vaas(x,z,h=5): v.box(x,yf-1,z,x+2,yf+1,z+2,'st3'); v.box(x,yf,z+2,x+1,yf+1,z+h,'st1'); v.box(x,yf-1,z+h-2,x+2,yf+1,z+h-1,'kalk')
  # onderste verdieping: brede gevel met gekoppelde zuilen, nissen en de deur
  v.box(9,yf-2,G,51,yf,G+23,'zand','muur'); v.box(9,yf-2,G,51,yf+1,G+3,'st4')
  for x in (9,17,21,37,41,49): zuil(x,G+3,17)
  for x in (12,44): v.front(x,G+7,4,8,'st1',yf-1,True); v.front(x+1,G+7,2,7,'#8C7448',yf-1); v.front(x,G+16,4,1,'st1',yf)
  v.box(25,yf,G+3,35,yf+1,G+16,'st1'); v.front(27,G+3,6,10,'dark',yf,True); v.front(27,G+3,6,9,'#4A3327',yf); v.front(29,G+3,1,9,'dark',yf)
  v.front(26,G+13,8,1,'st4',yf); v.front(28,G+14,4,1,'zand',yf+1)
  lijst(9,51,G+21); v.box(9,yf-2,G+22,51,yf,G+25,'muur','zand2'); lijst(9,51,G+25,3)
  for k in range(4): v.box(22+k*2,yf,G+26+k,25+k,yf+2,G+27+k,'st1'); v.box(35-k,yf,G+26+k,38-k*2,yf+2,G+27+k,'st1')   # gebroken fronton
  # bovenste verdieping met het grote venster, en een krul aan elke kant
  v.box(19,yf-2,G+26,41,yf,G+44,'zand','muur')
  for k in range(13):
    o=int(9*(1-k/12)**1.9); v.box(19-o-1,yf-2,G+26+k,19,yf,G+27+k,'muur','zand2'); v.p(19-o-1,yf-1,G+26+k,'st1'); v.box(41,yf-2,G+26+k,41+o+1,yf,G+27+k,'muur','zand2'); v.p(41+o,yf-1,G+26+k,'st1')
  for x in (11,47):
    for a,b in ((0,0),(1,0),(0,1),(1,1)): v.p(x+a,yf,G+27+b,'st4')
  for x in (19,23,35,39): zuil(x,G+27,14)
  v.box(26,yf,G+29,34,yf+1,G+41,'st1'); v.front(27,G+30,6,10,'glasd',yf,True); v.front(27,G+34,6,1,'win',yf); v.front(29,G+30,1,9,'win',yf); v.front(32,G+30,1,9,'win',yf)
  lijst(19,41,G+43); v.box(19,yf-2,G+44,41,yf,G+46,'muur','zand2'); lijst(18,42,G+46,3)
  # de top: het schild met de stralenkrans, een fronton en het kruis
  v.box(23,yf-2,G+47,37,yf,G+58,'zand','muur')
  for x in (23,35): zuil(x,G+47,10)
  for a in range(-4,5):
    for b in range(-4,5):
      if a*a+b*b<=17: v.p(30+a,yf,G+52+b,'st1' if a*a+b*b>8 and (a+b)%2 else 'kalk')
  v.front(30,G+50,1,6,'green',yf+1); v.front(29,G+53,3,1,'green',yf+1); v.p(28,yf+1,G+51,'green'); v.p(32,yf+1,G+51,'green')
  lijst(22,38,G+58,3)
  for k in range(5): v.box(23+k+k//2,yf-2,G+59+k,37-k-k//2,yf+1,G+60+k,'kalk','st1')
  v.box(29,yf-1,G+63,31,yf+1,G+65,'st1'); v.box(30,yf-1,G+65,31,yf,G+72,'copper2'); v.box(28,yf-1,G+69,33,yf,G+70,'copper2')
  for x in (9,49): vaas(x,G+26,11)
  for x in (19,39): vaas(x,G+47,6)
  for x in (22,36): vaas(x,G+59,6)
  tree(v,55,31,9,'#D98B2B','#C4741D'); tree(v,4,32,6); return v

def fonske():
  v=V(60,36,62); ground(v,'cobble','cobble2'); z0=G+19; b,b2,b3='#AEBBB8','#74827F','#C6D0CD'
  # het bekken met water, en een bloemperk erachter
  v.box(13,6,G,47,32,G+4,'st4','steel'); v.box(15,8,G,45,30,G+4,'water'); v.a[15:45,8:30,G+3:G+4]=0
  for x,y in ((18,27),(25,28),(41,26),(40,12),(20,12),(34,27)): v.p(x,y,G+2,'#A9D3EC'); v.p(x+1,y,G+2,'#A9D3EC')
  v.box(3,3,G,57,5,G+2,'st4'); v.box(4,2,G+1,56,4,G+3,'leaf','leaf2')
  for x in range(5,55,3): v.p(x,3,G+3,('#EE86AE','red','gold')[x//3%3])
  # de sokkel met het opschrift en vier spuiers
  v.box(24,13,G,37,25,G+15,'#7F8A8C','#737E80'); v.box(24,15,G+15,37,24,z0,'#8B9698','#7F8A8C')
  v.box(26,25,G+5,35,26,G+13,'#A3ADAE')
  for k,w in enumerate((6,7,4,6)): v.front(27,G+11-2*k,w,1,'dark',25)
  v.box(33,17,z0,38,24,z0+4,'#8B9698','#7F8A8C')                         # het hogere blok onder zijn voet
  for x,y,dx,dy in ((30,25,0,1),(37,19,1,0)):
    v.box(x,y,G+13,x+1+dx,y+1+dy,G+15,b3)
    for k in range(10): v.p(x+dx*(2+k//4),y+dy*(2+k//4),G+12-k,'#CFE7F5')
  # zijn benen: het ene recht, het andere gebogen met de voet op het blok
  v.box(25,18,z0,28,21,z0+12,b,b3); v.box(25,18,z0,28,23,z0+1,b)
  v.box(34,19,z0+4,37,22,z0+11,b,b3); v.box(34,19,z0+4,37,24,z0+5,b)
  v.box(25,16,z0+11,35,21,z0+16,b2); v.box(33,17,z0+10,37,22,z0+14,b2)
  # een smalle romp met brede schouders
  v.box(27,16,z0+16,34,20,z0+26,b,b3); v.box(25,16,z0+23,36,20,z0+26,b,b3); v.front(30,z0+18,1,5,b2,19)
  # de arm opzij en dan recht omhoog, met het glas dat in zijn hoofd leegloopt
  for k in range(6): v.box(24-k,16,z0+23+k//2,26-k,19,z0+26+k//2,b,b3)
  v.box(18,16,z0+25,21,19,z0+41,b,b3)
  v.box(17,15,z0+40,27,20,z0+45,'#5E6C70','#6D797B'); v.box(26,15,z0+40,27,20,z0+45,b3); v.box(26,16,z0+41,27,19,z0+44,'water')
  for z in range(z0+35,z0+43): v.box(28+(z<z0+41),17,z,30+(z<z0+41),19,z+1,'#CFE7F5')
  # het hoofd zonder deksel: holle ogen, en water in de kruin
  v.box(29,17,z0+26,32,19,z0+27,b2); v.box(26,14,z0+27,35,22,z0+35,b); v.box(25,13,z0+34,36,23,z0+36,b3); v.box(27,15,z0+35,34,21,z0+36,'water')
  for x in (27,32): v.front(x,z0+31,2,2,'dark',21)
  v.box(30,22,z0+29,31,23,z0+32,b3); v.front(29,z0+28,4,1,b2,21)
  # de andere arm draagt het open boek
  v.box(36,16,z0+18,38,19,z0+26,b,b3); v.box(36,16,z0+17,43,19,z0+20,b,b3)
  v.box(38,18,z0+19,49,19,z0+30,'#5E6C70'); v.box(38,19,z0+20,49,20,z0+30,'white'); v.front(43,z0+20,1,10,'steel2',19)
  for z in range(z0+22,z0+29,2): v.front(39,z,3,1,'steel',19); v.front(45,z,3,1,'steel',19)
  for q in (6,48): v.box(q,30,G,q+5,31,G+1,'dark'); v.p(q+2,30,G+2,'red'); v.p(q+1,30,G+1,'red'); v.p(q+3,30,G+1,'red')
  return v

L=dict(michiel=michiel,fonske=fonske,pieter=pieter,station=station,gerechtshof=gerechtshof,hal=hal,oudemarkt=oudemarkt); M.update(L)
if __name__=='__main__':
  import sys
  sc=6; s=Image.new('RGB',(1960,1300),'#BFD9EE')
  for k,(n,f) in enumerate(L.items()):
    i=iso(f()); i=i.crop(i.getbbox()); i=i.resize((i.width*sc,i.height*sc),0); s.paste(i,(k%3*650,k//3*650+(645-i.height)),i)
  s.save(sys.argv[1])
