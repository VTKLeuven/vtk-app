"""Zes gebouwen uit de binnenstad erbij (eind december 2026): de Janseniustoren, Tweebronnen, het Tafelrond,
Museum M, de abdij van Vlierbeek en de Sint-Geertruikerk.

Nagetekend naar foto's, elk op het gewone perceel van 60 bij 36. Hun kleuren heten `bs...`, want `C` is
gedeeld en een bestaande naam overschrijven kleurt een ander gebouw anders.
"""
from stad import *

C.update(bswit='#DAD5C6',bswit2='#C9C3B1',bsbruin='#7C4638',bsbruin2='#6F3D31',bsbaks='#A5644E',bsbaks2='#975843',bsband='#E2D9C2',
  bslei='#6D7788',bslei2='#606A7B',bsnok='#525B6B',bsrood='#A83246',bsrood2='#8E2739',bsraam='#44526B',bsglas='#8FB2C9',bsglas2='#7BA0B9',
  bstegel='#C1492E',bstegel2='#B03F27',bstegel3='#D0593B',bsbeton='#BDB5A6',bsbeton2='#ADA596',bsplint='#9A9DA3',bsplint2='#8C8F96',
  bsklim='#8C2F3C',bsklim2='#A8A845',bskalk='#EADFC6',bskalk2='#DACDB0',bskalk3='#C4B594',bsdeur='#6B3A2C',bsdak='#4A4E5A',bsdak2='#3F434F',
  bsgroen='#6FB2A0',bstrav='#ECE7DC',bstrav2='#DFD9CB',bstrav3='#CFC8B8',bsroos='#D7AE98',bsroos2='#CBA08A',bszand='#D8D2C0',bszand2='#C8C1AD',
  bsgeer='#D5CCB4',bsgeer2='#C5BBA1',bsgeer3='#B0A68C',bsgat='#3A3F4C',bsgang='#8B8474',bsgang2='#7F7869',bswater='#7FB2C4',bswater2='#74A7BA')

def cil(v,cx,cy,r,z0,z1,c,c2=None):
  """Een ronde toren: elk blokje binnen de straal."""
  for x in range(int(cx-r)-1,int(cx+r)+2):
    for y in range(int(cy-r)-1,int(cy+r)+2):
      if (x-cx)**2+(y-cy)**2<=r*r+.4: v.box(x,y,z0,x+1,y+1,z1,c,c2)
def kegel(v,cx,cy,r,z,h,c,c2):
  for k in range(h): cil(v,cx,cy,r*(1-k/h),z+k,z+k+1,c,c2)
def op(v,f,u,z,c,lo=0,hi=60):
  """Kleurt het buitenste blokje van een ronde of hoekige gevel: van voren ('v', u=x) of van rechts ('r', u=y)."""
  if f=='v':
    q=np.nonzero(v.a[u,lo:min(hi,v.Y),z,3])[0]
    if len(q): v.p(u,lo+int(q[-1]),z,c)
  else:
    q=np.nonzero(v.a[lo:min(hi,v.X),u,z,3])[0]
    if len(q): v.p(lo+int(q[-1]),u,z,c)
def acht(v,cx,cy,R,z0,z1,c,c2=None):
  """Een achthoek met de vlakke kanten naar voren en naar rechts."""
  for x in range(cx-R,cx+R+1):
    m=min(R,int(R*1.45)-abs(x-cx)); v.box(x,cy-m,z0,x+1,cy+m+1,z1,c,c2)

def jansenius():
  """De twee torens van de eerste stadsomwalling aan de Dijle: links de brede van witte steen met een bakstenen
  bovenkant, rechts de smalle met witte banden, het huis ertegen en zijn rode glazen erker."""
  v=V(60,36,50); ground(v,'grass','grass2')
  for y in range(36):                                                      # de Dijle, tussen de twee door
    m=27+int(round(1.6*math.sin(y/7))); v.box(m-4,y,1,m+5,y+1,2,'bswater','bswater2'); v.p(m-5,y,1,'kade'); v.p(m+5,y,1,'kade')
  cx,cy=12,16
  cil(v,cx,cy,8,G,G+21,'bswit','bswit2')
  for z in(G+3,G+4,G+7): cil(v,cx,cy,8,z,z+1,'bsbruin','bsbruin2')
  cil(v,cx,cy,8.4,G+21,G+31,'bsbruin','bsbruin2')
  for u in(6,10,14,18): op(v,'v',u,G+29,'bsband',0,36)
  for u in(10,14,18,22): op(v,'r',u,G+29,'bsband',0,24)
  for f,u,z,lim in(('v',11,G+11,36),('r',15,G+13,24),('v',9,G+24,36),('r',17,G+24,24)):
    for i in(-1,0,1,2):
      for j in range(-1,4): op(v,f,u+i,z+j,'bsraam' if i in(0,1) and 0<=j<3 else 'bsband',0,lim)
  cil(v,cx,cy,8.9,G+31,G+32,'bslei2'); kegel(v,cx,cy,8.4,G+32,12,'bslei','bslei2'); v.box(cx,cy,G+43,cx+1,cy+1,G+48,'gold')
  v.box(8,21,G+31,11,23,G+41,'bsbruin','bsbruin2'); v.box(8,21,G+41,11,23,G+42,'bsband')
  for x,y in((13,20),(16,13)): v.box(x,y,G+32,x+4,y+4,G+36,'bskalk2'); v.box(x+1,y+3,G+33,x+3,y+4,G+35,'win'); v.box(x+3,y+1,G+33,x+4,y+3,G+35,'win'); v.box(x,y,G+36,x+4,y+4,G+37,'bslei2'); v.box(x+1,y+1,G+37,x+3,y+3,G+38,'bslei')
  # een stuk stadsmuur met een trapgevel
  for k,(a,b) in enumerate(((1,11),(2,10),(3,9),(4,8),(5,7))): v.box(a,28,G+k*2,b,30,G+4+k*2,'brick','brick2'); v.box(a,28,G+3+k*2,b,30,G+4+k*2,'bsband')
  # het huis en de smalle toren
  v.box(35,6,G,52,18,G+17,'bsbaks','bsbaks2'); zadel(v,35,6,52,18,G+17,9,'bsbaks','bsbaks2','bslei','bslei2')
  for z in(G+3,G+10): rij(v,'v',17,36,41,z,3,4,4,'win','bsband')
  v.box(38,10,G+22,41,13,G+30,'bsbaks2')
  v.box(41,18,G+3,46,20,G+18,'bsrood','bsrood2')
  for z in range(G+4,G+18,5): v.box(42,19,z,45,20,z+4,'bsglas','bsglas2'); v.box(45,18,z,46,19,z+4,'bsglas')
  for k in range(4): v.box(41,19-k,G+18+k,46,21-k,G+19+k,'bstrav3','bsrood')
  tx,ty=52,13
  cil(v,tx,ty,6.6,G,G+7,'bswit','bswit2'); cil(v,tx,ty,6.6,G+7,G+27,'bsbaks','bsbaks2')
  for z in(G+8,G+12,G+17,G+21,G+26): cil(v,tx,ty,6.6,z,z+1,'bsband','bswit2')
  for z in(G+13,G+22):
    for f,u in(('v',50),('r',16)):
      for i in(0,1):
        for j in range(4): op(v,f,u+i,z+j,'win',0 if f=='v' else 36,36 if f=='v' else 60)
  kegel(v,tx,ty,7.2,G+27,13,'bslei','bslei2'); cil(v,tx,ty,1,G+39,G+41,'bsnok'); v.box(tx,ty,G+41,tx+1,ty+1,G+45,'gold')
  v.box(50,16,G+28,53,20,G+31,'bskalk2'); v.box(51,19,G+28,52,20,G+30,'win'); v.box(50,16,G+31,53,20,G+32,'bslei2'); v.box(51,16,G+32,52,20,G+33,'bslei')
  # groen langs het water
  tm_=((21,31,9),(34,29,7),(38,24,6),(56,29,8),(3,33,6),(20,3,8),(33,3,7))
  for x,y,h in tm_: tree(v,x,y,h,*(('#6FA44E','#5E9142') if x in(21,34) else ('leaf','leaf2')))
  for x,y in((44,30),(47,32),(15,32),(40,30)): v.box(x,y,G,x+3,y+2,G+2,'leaf2','leaf')
  lantaarn(v,51,31,9); return v

def tweebronnen():
  """Tweebronnen in de Diestsestraat en Rijschoolstraat: rode tegels, een plint van grijze steen, en twee lagen grote
  ramen in een raster van beton. Rechts springt een hoger gesloten vlak naar voren, met klimop op de hoek."""
  v=V(60,36,42); ground(v,'asfalt','asfalt2'); v.box(0,0,1,60,29,2,'cobble','cobble2')
  X0,X1,Y0,Y1,H=2,57,6,22,27
  def tegels(x0,x1,z0,z1,at):
    for x in range(x0,x1):
      for z in range(z0,z1): v.p(x,at,z,'bstegel2' if (x-x0)%4==3 or (z-z0)%4==3 else 'bstegel3' if ((x-x0)//4*5+(z-z0)//4*3)%7==0 else 'bstegel')
  def tegelsr(y0,y1,z0,z1,at):
    for y in range(y0,y1):
      for z in range(z0,z1): v.p(at,y,z,'bstegel2' if (y-y0)%4==3 or (z-z0)%4==3 else 'bstegel3' if ((y-y0)//4*5+(z-z0)//4*3)%7==0 else 'bstegel')
  v.box(X0,Y0,G,X1,Y1,G+H,'bstegel','bstegel2'); tegels(X0,X1,G,G+H,Y1-1); tegelsr(Y0,Y1,G,G+H,X1-1)
  v.box(X0-1,Y0-1,G+H,X1+1,Y1+1,G+H+1,'bsbeton','bsbeton2'); v.box(X0,Y0,G+H+1,X1,Y1,G+H+2,'platdak','platdak2')
  v.box(8,9,G+H+2,20,16,G+H+6,'bsbeton','bsbeton2'); v.box(30,9,G+H+2,48,15,G+H+4,'bsglas','bsbeton')
  # het raster met de grote ramen, twee lagen boven elkaar
  v.box(9,Y1-1,G+11,50,Y1,G+26,'bsbeton','bsbeton2')
  for z,h in((G+12,5),(G+19,6)):
    for x in range(10,49,5):
      vlak(v,'v',Y1-1,x,z,4,h,'bsglas'); vlak(v,'v',Y1-1,x+2,z,1,h,'bsglas2'); vlak(v,'v',Y1-1,x,z+h//2,4,1,'bsklim')
  rij(v,'r',X1-1,Y0+2,Y1-1,G+19,3,5,5,'bsglas','bsbeton')
  # de lage voorbouw met de plint, de inkom en de luifel, en rechts het hogere gesloten vlak
  y=Y1; v.box(X0,y,G,X1,y+4,G+10,'bstegel','bstegel2'); tegels(X0,X1,G+6,G+10,y+3); tegelsr(y,y+4,G+6,G+10,X1-1)
  v.box(38,y,G+6,X1,y+4,G+17,'bstegel','bstegel2'); tegels(38,X1,G+6,G+17,y+3); tegelsr(y,y+4,G+6,G+17,X1-1); v.box(38,y,G+17,X1,y+4,G+18,'bsbeton','bsbeton2')
  v.box(X0,y,G+10,38,y+4,G+11,'bsbeton','bsbeton2'); v.box(X0,y,G+10,9,y+4,G+15,'bstegel','bstegel2'); tegels(X0,9,G+10,G+15,y+3); v.box(X0,y,G+15,9,y+4,G+16,'bsbeton')
  v.box(X0,Y0,G,X1,y+4,G+6,'bsplint','bsplint2')
  for x in(4,9,22,28,34,40): vlak(v,'v',y+3,x,G+2,4,3,'bsglas'); vlak(v,'v',y+3,x+2,G+2,1,3,'bsrood')
  rij(v,'r',X1-1,Y0+2,y+2,G+2,3,3,5,'bsglas')
  vlak(v,'v',y+3,15,G,5,5,'dark'); vlak(v,'v',y+3,17,G,1,5,'bsrood'); v.box(13,y+4,G+5,22,y+7,G+6,'bsbeton','bsbeton2')
  vlak(v,'v',y+3,47,G,7,5,'bsrood2'); vlak(v,'v',y+3,46,G+5,9,1,'bsbeton')
  for x in(11,24): v.box(x,y+4,G+5,x+2,y+5,G+13,'white'); v.p(x,y+4,G+7,'red'); v.p(x+1,y+4,G+9,'red'); v.p(x,y+4,G+11,'red')
  # klimop op de hoek rechts
  for z in range(G+1,G+18):
    for q in range(12):
      if (q*7+z*5)%11>(1 if q<5 else 4 if q<9 else 7):
        k='bsklim2' if (q+z)%3 else 'leaf2'
        if q<4: v.p(X1,y+3-q,z,k)
        if q<11-abs(z-G-11)//2: v.p(X1-1-q,y+4,z,'bsklim' if q>2 else k) if z>G+5 else None
  v.box(0,29,1,60,30,2,'stone2'); wagen(v,3,30,'#2C4F7C',8); wagen(v,38,31,'white2',9); v.box(38,31,G+2,43,34,G+4,'white2'); lantaarn(v,33,28,11)
  for x,c in((29,'red'),): mens(v,x,28,c)
  v.p(24,32,G,'dark'); v.p(27,32,G,'dark'); v.p(25,32,G+1,'red'); v.p(26,32,G+1,'red'); v.p(25,32,G+2,'green'); v.p(25,32,G+3,'huid'); return v

def tafelrond():
  """Het Tafelrond op de Grote Markt: drie lagen van twaalf boogvensters, een opengewerkte balustrade, een steil dak
  met drie rijen dakkapelletjes, een nok met een kam, torentjes op de hoeken, en achteraan de bakstenen traptoren."""
  v=V(60,36,70); ground(v,'cobble','cobble2'); a,b,c,d=5,8,54,26; H=G+30
  v.box(a-1,b-1,G,c+1,d+2,G+1,'bskalk3','stone2'); v.box(a,b,G,c,d,H,'bskalk','bskalk2')
  def boog(f,at,u,z,h,k='win'):
    vlak(v,f,at,u,z,3,h-1,k); vlak(v,f,at,u+1,z+h-1,1,1,k); vlak(v,f,at,u+1,z,1,h-2,'glasd'); vlak(v,f,at,u,z+h-3,3,1,'bskalk3')
  for i,z in enumerate((G+2,G+12,G+21)):
    for k in range(12): boog('v',d-1,a+1+k*4,z,8 if i==0 else 7)
    for k in range(4): boog('r',c-1,b+1+k*4,z,8 if i==0 else 7)
    zz=z+(8 if i==0 else 7); v.box(a,d-1,zz,c,d+1,zz+1,'bskalk3','bskalk2'); v.box(c-1,b,zz,c+1,d,zz+1,'bskalk3','bskalk2')
    if i:                                                                   # de beelden tussen de vensters
      for k in range(0,13,2): x=min(c-1,a+k*4); v.box(x,d,z,x+1,d+1,z+1,'bskalk3'); v.box(x,d,z+1,x+1,d+1,z+4,'bskalk2'); v.p(x,d,z+6,'bskalk')
  for k in(2,5,6,9): vlak(v,'v',d-1,a+1+k*4,G+1,3,6,'bsdeur')
  v.box(a+20,d,G+9,a+28,d+1,G+11,'bskalk3','bskalk'); 
  for x in range(a-1,c+1): v.box(x,d,H,x+1,d+1,H+3 if x%4==1 else H+1,'bskalk'); v.p(x,d,H+2,'bskalk2' if x%2 else 'bskalk')
  for y in range(b,d+1): v.p(c,y,H,'bskalk'); v.p(c,y,H+2,'bskalk2' if y%2 else 'bskalk')
  h=22; v.gable(a,b,c,d,H,h,'bsdak','bsdak2')
  for x in range(a,c): v.p(x,(b+d)//2,H+h,'bskalk2' if x%2 else 'bskalk3')
  for r,q,n in((2,0,6),(8,4,5),(14,0,4)):
    y=d-int(r*9/h); s=(c-a-6-2*q)/(n-1)
    for k in range(n):
      x=int(round(a+2+q+k*s)); v.box(x,y-4,H+r,x+3,y+1,H+r+3,'bskalk'); v.box(x+1,y,H+r,x+2,y+1,H+r+2,'win'); v.box(x,y-4,H+r+3,x+3,y+1,H+r+4,'bslei'); v.box(x+1,y-4,H+r+4,x+2,y+1,H+r+5,'bslei')
  for k in range(h):                                                       # de topgevels, met trapjes en pinakels
    o=int(k*9/h)
    for x in(a-1,c): v.box(x,b+o,H+k,x+1,d-o,H+k+1,'bskalk','bskalk2')
    if k%5==0:
      for y in(b+o,d-o-1): v.box(c,y,H+k,c+1,y+1,H+k+5,'bskalk3'); v.box(a-1,y,H+k,a,y+1,H+k+5,'bskalk3')
  for z,ys in((H+3,(b+5,b+9,b+12)),(H+11,(b+8,))):
    for y in ys: v.side(y,z,2,5,'win',c)
  for x in(a-1,c): v.box(x-1,(b+d)//2-1,H+h-1,x+1,(b+d)//2+1,H+h+7,'bskalk','bskalk3'); v.p(x,(b+d)//2,H+h+7,'bskalk3')
  for x in(a+14,c-16): v.box(x,(b+d)//2-1,H+h-3,x+2,(b+d)//2+1,H+h+5,'bskalk','bskalk3')
  for x,y in((a-1,d),(c,d),(c,b-1)):                                      # de hoektorentjes
    cil(v,x,y,1.5,G+18,H+9,'bskalk','bskalk2'); cil(v,x,y,2.1,H+9,H+10,'bskalk3')
    for k,r in enumerate((1.5,1.5,1.1,1.1,1,1,.5,.5,0,0)): cil(v,x,y,r,H+10+k,H+11+k,'bskalk2' if k%2 else 'bskalk')
    v.p(x,y,H+20,'gold')
  tx,ty=48,4; acht(v,tx,ty,3,G,H+22,'bsbaks','bsbaks2')
  for z in range(G+34,H+22,4): acht(v,tx,ty,3,z,z+1,'bsband','bsbaks')
  acht(v,tx,ty,4,H+22,H+23,'bskalk'); acht(v,tx,ty,3,H+23,H+28,'bskalk','bskalk2')
  for q in(-1,1): v.box(tx+q,ty+3,H+24,tx+q+1,ty+4,H+27,'dark'); v.box(tx+3,ty+q,H+24,tx+4,ty+q+1,H+27,'dark')
  acht(v,tx,ty,4,H+28,H+29,'bskalk3')
  for k,r in enumerate((2,2,1,1)): acht(v,tx,ty,r,H+29+k,H+30+k,'bsgroen')
  v.box(tx,ty,H+33,tx+1,ty+1,H+36,'gold')
  for x in(10,20,38,47): v.box(x,31,G,x+3,33,G+2,'wood'); v.box(x,31,G+2,x+3,33,G+4,'leaf','leaf2')
  for x in(27,33): v.box(x,30,G,x+1,31,G+5,'dark'); v.box(x-2,28,G+5,x+3,33,G+6,'cream','cream2')
  for x,y,k in((16,33,'red'),(30,34,'green'),(43,34,'gold'),(56,30,'white')): mens(v,x,y,k)
  return v

def museumm():
  """Museum M in de Vanderkelenstraat: de zuilengang van het oude gebouw, met ervoor en erachter de blinde blokken van
  bleke steen, het hoge blok met zijn ene hoekraam, en de lage muur van roze steen langs de straat."""
  v=V(60,36,46); ground(v,'cobble','cobble2')
  def steen(x0,y0,z0,x1,y1,z1):
    v.box(x0,y0,z0,x1,y1,z1,'bstrav')
    for z in range(z0,z1):
      if (z-z0)%2==0: continue
      for x in range(x0,x1): v.p(x,y1-1,z,'bstrav2' if (x*3+z*5)%7 else 'bstrav3')
      for y in range(y0,y1): v.p(x1-1,y,z,'bstrav2' if (y*3+z*5)%7 else 'bstrav3')
    v.box(x0,y0,z1,x1,y1,z1+1,'bstrav2'); v.box(x0+1,y0+1,z1,x1-1,y1-1,z1+1,'platdak','platdak2')
  steen(2,3,G,40,22,G+17); steen(20,2,G+17,38,20,G+34)                       # het brede blok met de toren erop
  v.box(19,1,G+24,39,21,G+34,'bstrav','bstrav2'); steen(19,1,G+24,39,21,G+34)
  vlak(v,'r',38,8,G+26,10,5,'bsglas'); vlak(v,'v',20,31,G+26,8,5,'bsglas')
  for q in(11,14): vlak(v,'r',38,q,G+26,1,5,'bsraam')
  for q in(34,): vlak(v,'v',20,q,G+26,1,5,'bsraam')
  vlak(v,'v',21,6,G+10,5,5,'bsglas'); vlak(v,'v',21,8,G+10,1,5,'bsglas2')
  v.box(3,4,G+18,18,18,G+22,'bstrav2','bstrav3'); v.box(3,4,G+22,18,18,G+23,'platdak','platdak2')          # het dakterras
  for x in range(3,18): v.p(x,21,G+18,'bsglas')
  # de glazen strook en de lage muur van roze steen, met een lang venster
  v.box(2,22,G,40,26,G+9,'bsglas','bsglas2'); v.box(2,22,G+9,40,26,G+10,'bstrav3')
  v.box(2,26,G,37,29,G+7,'bsroos','bsroos2'); 
  for z in(G+2,G+4): v.box(2,28,z,37,29,z+1,'bsroos2')
  vlak(v,'v',28,14,G+1,14,3,'bsraam')
  # de zuilengang met het fronton
  x0,x1,y1=40,57,29
  v.box(x0,8,G,x1,y1-4,G+17,'bskalk','bskalk2'); v.box(x0,8,G,x1,y1+1,G+1,'bskalk3'); v.box(x0,y1-5,G+1,x1,y1-4,G+15,'bsgang','bsgang2'); vlak(v,'v',y1-5,46,G+1,5,10,'dark')
  for x in(40,43,46,50,53,56): v.box(x,y1-1,G+1,x+1,y1,G+14,'bskalk'); v.p(x,y1-1,G+1,'bskalk3'); v.p(x,y1-1,G+13,'bskalk3')
  v.box(x0,y1-5,G+14,x1,y1,G+17,'bskalk','bskalk2'); v.box(x0-1,y1-5,G+17,x1+1,y1+1,G+18,'bskalk3')
  for k in range(8):
    o=k; v.box(x0+o,8,G+18+k,x1-o,y1,G+19+k,'bslei','bslei2'); v.box(x0+o,y1-1,G+18+k,x1-o,y1,G+19+k,'bskalk2','bskalk'); v.p(x0+o,y1-1,G+18+k,'bskalk3'); v.p(x1-o-1,y1-1,G+18+k,'bskalk3')
  rij(v,'r',x1-1,10,22,G+4,2,7,4,'win','bskalk3')
  # fietsen tegen de muur, een boom en bezoekers
  fietsen(v,(4,9,14,20,26),30); tree(v,38,32,13,'#D98B2B','#C4741D'); tree(v,7,33,7); lantaarn(v,31,33,9)
  v.box(58,24,G,59,25,G+12,'dark'); v.box(58,25,G+5,59,28,G+12,'red')
  for x,y,k in((45,33,'red'),(49,32,'white'),(18,34,'green')): mens(v,x,y,k)
  return v

def vlierbeek():
  """De abdij van Vlierbeek in Kessel-Lo: de kerk rond een achthoek met een hoog tentdak en vier lagere armen, de
  toren met zijn klok en zijn twee bollen, en ervoor een lage bakstenen vleugel."""
  v=V(60,36,66); ground(v,'grass','grass2'); cx,cy=25,14
  def tent(x0,y0,x1,y1,z,h,c='bslei',c2='bslei2'): v.pyr(x0,y0,x1,y1,z,h,c,c2)
  # de armen en het hart
  H=G+18
  for x0,y0,x1,y1 in((9,8,41,21),(18,1,32,27)): v.box(x0,y0,G,x1,y1,H,'bszand','bszand2'); v.box(x0-1,y0-1,H,x1+1,y1+1,H+1,'bskalk3')
  acht(v,cx,cy,11,G,H,'bszand','bszand2'); acht(v,cx,cy,12,H,H+1,'bskalk3')
  tent(8,7,42,22,H+1,8); tent(17,0,33,28,H+1,8)
  for k in range(22): acht(v,cx,cy,int(round(11*(1-k/22))),H+1+k,H+2+k,'bslei','bslei2')
  v.box(cx,cy,H+23,cx+1,cy+1,H+29,'gold'); v.p(cx+1,cy,H+27,'gold'); v.p(cx-1,cy,H+27,'gold')
  def halfrond(f,at,u,z,w):
    for k in range(3):
      o=(0,0,1)[k]; vlak(v,f,at,u+o,z+k,w-2*o,1,'bsraam')
    vlak(v,f,at,u+w//2,z,1,3,'glasd'); vlak(v,f,at,u-1,z-1,w+2,1,'bskalk')
  halfrond('v',26,22,G+11,6); halfrond('r',40,11,G+11,6); halfrond('v',20,11,G+11,5); halfrond('v',20,35,G+11,5)
  for x in(12,37): vlak(v,'v',20,x,G+3,2,4,'bsraam')
  for x in(18,31): v.box(x,26,G,x+1,27,H,'bskalk'); 
  for x in(9,40): v.box(x,20,G,x+1,21,H,'bskalk')
  # groene dakraampjes
  for x,y in((24,24),(13,19),(36,19)): v.box(x,y-3,H+3,x+3,y,H+6,'bslei2'); v.box(x,y-1,H+3,x+3,y,H+5,'copper2'); v.box(x-1,y-3,H+6,x+4,y+1,H+7,'bslei')
  v.box(39,13,H+3,42,16,H+5,'copper2'); v.box(38,12,H+5,42,17,H+6,'bslei')
  # de lage kapel vooraan met haar eigen tentdak
  acht(v,25,27,4,G,G+7,'bszand','bszand2'); acht(v,25,27,5,G+7,G+8,'bskalk3')
  for k in range(5): acht(v,25,27,4-k if k<4 else 0,G+8+k,G+9+k,'bslei','bslei2')
  vlak(v,'v',31,24,G+2,3,4,'bsraam')
  # de toren rechts, met de klok, de galmgaten en de twee bollen
  tx,ty=48,14; T=G+30
  v.box(tx-5,ty-5,G,tx+6,ty+6,G+21,'bszand','bszand2'); v.box(tx-6,ty-6,G+20,tx+7,ty+7,G+21,'bskalk3')
  for z in(G+4,G+12): vlak(v,'r',tx+5,ty-1,z,2,4,'bsraam'); vlak(v,'v',ty+5,tx-1,z,2,4,'bsraam')
  acht(v,tx,ty,5,G+21,T+5,'bszand','bszand2')
  for f,at,u in(('v',ty+5,tx-1),('r',tx+5,ty-1)): vlak(v,f,at,u,G+22,3,6,'bsgat'); vlak(v,f,at,u,G+30,3,3,'gold'); vlak(v,f,at,u+1,G+31,1,1,'dark')
  acht(v,tx,ty,6,T+5,T+6,'bskalk3')
  for k,r in enumerate((5,5,5,5,4,4,3)): acht(v,tx,ty,r,T+6+k,T+7+k,'bslei','bslei2')
  v.box(tx,ty+5,T+8,tx+1,ty+6,T+9,'bskalk'); v.box(tx+5,ty,T+8,tx+6,ty+1,T+9,'bskalk')
  acht(v,tx,ty,2,T+13,T+18,'bslei','bslei2'); acht(v,tx,ty,3,T+18,T+19,'bsnok')
  for k,r in enumerate((2,2,2,1,1)): acht(v,tx,ty,r,T+19+k,T+20+k,'bslei','bslei2')
  v.box(tx,ty,T+24,tx+1,ty+1,T+30,'gold'); v.box(tx-1,ty,T+27,tx+2,ty+1,T+28,'gold')
  # de lage vleugel in baksteen, een pad, een haag en bomen
  v.box(1,25,G,17,33,G+8,'bsbaks','bsbaks2'); v.box(0,24,G+8,18,34,G+9,'bsband'); v.box(1,25,G+9,17,33,G+10,'bslei','bslei2')
  rij(v,'v',32,2,17,G+2,2,5,4,'win','white'); rij(v,'r',16,26,33,G+2,2,5,3,'win','white')
  v.box(38,28,1,42,36,2,'path'); v.box(18,33,1,60,35,2,'path')
  v.box(44,25,G,59,27,G+3,'leaf2','leaf'); 
  for x,y,h in((57,8,9),(56,31,8),(33,32,6),(4,5,8),(47,30,6)): tree(v,x,y,h)
  mens(v,40,31,'red'); mens(v,30,34,'white'); return v

def geertrui():
  """De Sint-Geertruikerk aan de Mechelsestraat: de hoge toren met zijn opengewerkte stenen spits en vier pinakels, het
  roosvenster boven het portaal, en erachter het schip met zijn donkere dak en een klein klokkentorentje."""
  v=V(60,36,84); ground(v,'cobble','cobble2'); cy=15
  # het schip loopt van de toren naar rechts, met lage zijbeuken en het koor
  v.box(18,cy-6,G,50,cy+7,G+22,'bsgeer','bsgeer2'); v.box(18,cy-11,G,42,cy+12,G+12,'bsgeer','bsgeer2')
  for k in range(5): v.box(18,cy+7,G+12+k,42,cy+12-k,G+13+k,'bsdak','bsdak2')
  for x in range(20,41,7): spits(v,x+1,G+3,7,cy+11); v.box(x-1,cy+12,G,x,cy+14,G+10,'bsgeer3'); v.box(x-1,cy+12,G+10,x,cy+13,G+13,'bsgeer')
  for x in range(20,48,6): v.front(x+1,G+18,3,3,'win',cy+6); v.p(x+2,cy+6,G+18,'glasd'); v.p(x+2,cy+6,G+19,'glasd')
  for x in range(50,57): m=7-(x-50) if x>50 else 7; v.box(x,cy-m+1,G,x+1,cy+m,G+22,'bsgeer','bsgeer2')
  h=15; v.gable(18,cy-6,50,cy+7,G+22,h,'bsdak','bsdak2')
  for k in range(h):
    m=6.5*(1-k/h)
    for x in range(50,57):
      w=m-(x-50)*1.0
      if w>0: v.box(x,int(cy+.5-w),G+22+k,x+1,int(cy+.5+w)+1,G+23+k,'bsdak','bsdak2')
  for y in(cy-4,cy-1,cy+3):                                               # hoge smalle vensters in het koor, met steunberen ertussen
    for z in range(G+6,G+19): op(v,'r',y,z,'win',44); op(v,'r',y+1,z,'glasd' if z<G+18 else 'bsgeer',44) if y!=cy+3 else None
  acht(v,38,cy,1,G+36,G+43,'bskalk3','bsgeer3'); acht(v,38,cy,2,G+41,G+42,'bsdak'); 
  for k,r in enumerate((2,2,1,1,0,0)): acht(v,38,cy,r,G+43+k,G+44+k,'bsdak','bsdak2')
  v.box(38,cy,G+49,39,cy+1,G+52,'gold')
  # een lage kapel met een puntdak voor het koor
  v.box(43,cy+7,G,53,cy+15,G+10,'bsgeer','bsgeer2'); v.pyr(42,cy+6,54,cy+16,G+10,7,'bsdak','bsdak2'); spits(v,46,G+2,6,cy+14); zspits(v,cy+10,G+2,6,52)
  # de toren
  a,b,w=4,cy-8,16; e,f=a+w,b+w; T=G+43
  v.box(a,b,G,e,f,T,'bsgeer','bsgeer2')
  for z in(G+17,G+28): v.box(a-1,b-1,z,e+1,f+1,z+1,'bsgeer3','bsgeer2')
  for x in(a,e-2): v.box(x,f,G,x+2,f+2,G+17,'bsgeer','bsgeer2'); v.box(x,f,G+17,x+2,f+1,G+36,'bsgeer','bsgeer2')
  for y in(b,f-2): v.box(e,y,G,e+2,y+2,G+17,'bsgeer','bsgeer2'); v.box(e,y,G+17,e+1,y+2,G+36,'bsgeer','bsgeer2')
  m=a+w//2; n=b+w//2
  for x,z,ww in((m-3,G,6),): vlak(v,'v',f-1,x,z,ww,8,'bsgeer3'); vlak(v,'v',f-1,x+1,z,ww-2,9,'bsgeer3'); vlak(v,'v',f-1,x+1,z,ww-2,6,'bsdeur'); vlak(v,'v',f-1,x+1,z+6,ww-2,2,'win'); vlak(v,'v',f-1,x+2,z+8,2,2,'bsgeer3')
  for i in range(-3,4):
    for j in range(-3,4):
      q=i*i+j*j
      if q<=11: v.p(m+i,f-1,G+13+j,'bsgeer3' if q>7 else 'win' if (i+j)%2 else 'glasd')
  for u in(-5,2):                                                          # blinde vensters in het midden, galmgaten erboven
    for z,k in((G+19,'bsgeer3'),(G+30,'bsgat')):
      for ff,at,mm in(('v',f-1,m),('r',e-1,n)):
        vlak(v,ff,at,mm+u,z,3,8,k); vlak(v,ff,at,mm+u+1,z+8,1,1,k); vlak(v,ff,at,mm+u+1,z,1,7,k if k=='bsgeer3' else '#8A3F2E')
  v.box(a-1,b-1,T,e+1,f+1,T+1,'bsgeer3','bsgeer')
  for q in range(-1,w+1): 
    for z in(T+1,T+2): 
      if z==T+2 or q%2: v.p(a+q,f,z,'bsgeer'); v.p(e,b+q,z,'bsgeer'); v.p(a+q,b-1,z,'bsgeer2'); v.p(a-1,b+q,z,'bsgeer2')
  for x in(a,e-1):
    for y in(b,f-1):
      v.box(x-1,y-1,T-6,x+2,y+2,T+7,'bsgeer','bsgeer2'); v.box(x-1,y-1,T+7,x+2,y+2,T+8,'bsgeer3')
      for k in range(7): v.box(x if k>2 else x-1+k%2,y,T+8+k,x+1,y+1,T+9+k,'bsgeer')
      v.p(x,y,T+15,'gold')
  hs=30                                                                     # de spits: ribben met openingen ertussen, zodat je erdoor kijkt
  for k in range(hs):
    r=6*(1-k/hs); R=int(round(r)); z=T+1+k
    if R<1: v.box(m,n,z,m+1,n+1,z+1,'bsgeer'); continue
    ring=k%5==4
    for x in range(-R,R+1):
      for y in range(-R,R+1):
        if max(abs(x),abs(y),(abs(x)+abs(y))*.72)>R+.01: continue
        rand_=max(abs(x),abs(y),(abs(x)+abs(y))*.72)>R-1
        if not rand_: v.p(m+x,n+y,z,'bsgat'); continue
        rib=ring or R<3 or x==0 or y==0 or abs(x)==abs(y) or (abs(abs(x)-abs(y))<=1 and abs(x)+abs(y)>=R*1.2)
        v.p(m+x,n+y,z,'bsgeer' if rib else 'bsgat')
    if k%5==2 and R>1: v.p(m,n+R+1,z,'bsgeer3'); v.p(m+R+1,n,z,'bsgeer3')
  z=T+1+hs; v.box(m-1,n-1,z-1,m+2,n+2,z,'bsgeer3'); v.box(m,n,z,m+1,n+1,z+4,'gold')
  tree(v,20,32,9,'#9DB84A','#87A33D'); tree(v,56,32,8); lantaarn(v,3,31,10); v.box(26,32,G,32,33,G+1,'wood'); v.box(26,33,G,32,34,G+2,'wood')
  mens(v,12,30,'red'); mens(v,37,33,'white'); mens(v,15,33,'green'); return v

N=dict(jansenius=jansenius,tweebronnen=tweebronnen,tafelrond=tafelrond,museumm=museumm,vlierbeek=vlierbeek,geertrui=geertrui)
