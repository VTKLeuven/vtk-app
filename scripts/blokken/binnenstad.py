"""Zestien gebouwen uit de binnenstad erbij (eind december 2026): de Janseniustoren, Tweebronnen, het Tafelrond,
Museum M, de abdij van Vlierbeek en de Sint-Geertruikerk, en daarna de Grote Spui, het Anatomisch Theater, het
houten huis van Wijsbegeerte, de Stadsschouwburg, de Sint-Kwintenskerk en de Sint-Jacobskerk, en als laatste
STUK, de Sint-Donatustoren, het Iers College en het Provinciehuis.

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

# ── De tweede zes, met hun eigen kleuren achteraan (`bt...`) ─────────────────
C.update(btbaks='#A8553D',btbaks2='#9A4B35',btwater='#7F9C82',btwater2='#749178',btklim='#5E9A3F',btklim2='#4E8635',btwit='#D3CEBF',btwit2='#BFB9A8',
  btschiet='#2B2F3A',btraam='#8FA0A8',btraam2='#7C8D96',btlei='#77808F',btlei2='#697282',btnok='#5A6272',bthout='#B8762C',bthout2='#A66823',bthout3='#C98838',
  btrand='#5A3527',btsier='#E2B84E',btblauw='#7FB0CE',btsteen='#DDD6C6',btsteen2='#CFC7B5',btsteen3='#B4AB98',bturn='#55483F',
  btkerk='#DCCB9F',btkerk2='#CDB988',btkerk3='#BFA36C',btglas='#4B5A74',btblind='#B9B6AE',btblind2='#8C9AA6',btdeur='#6F8FA3',btgrijs='#B6B9BE')

def spitsraam(v,f,at,u,z,w,h,k='btglas',rand_='btkerk3',stijl='glasd'):
  """Een hoog spitsboogvenster met stijlen, op de voorkant ('v') of de rechterkant ('r')."""
  vlak(v,f,at,u-1,z,1,h-2,rand_); vlak(v,f,at,u+w,z,1,h-2,rand_)
  vlak(v,f,at,u,z,w,h-2,k); vlak(v,f,at,u+1,z+h-2,max(1,w-2),1,k)
  if w>3: vlak(v,f,at,u+w//2-(w%2==0),z+h-1,2-(w%2),1,k)
  vlak(v,f,at,u,z+h-2,1,1,rand_); vlak(v,f,at,u+w-1,z+h-2,1,1,rand_)
  for q in range(1,w,2): vlak(v,f,at,u+q,z,1,h-3,stijl)

def spui():
  """De Grote Spui, waar de Dijle Leuven binnenkomt: bogen over het water, een torentje op een pijler, een ronde
  bakstenen hoek, en bovenop de betonnen galerij van de sluis. Links is alles klimop."""
  v=V(60,36,42); ground(v,'grass','grass2'); v.box(0,14,1,60,34,2,'btwater','btwater2')
  for x in range(60):                                                      # de oever vooraan
    m=33+int(round(1.3*math.sin(x/6))); v.box(x,m,1,x+1,36,2,'grass','grass2'); v.p(x,m,1,'kade')
  H=G+17; v.box(0,5,1,42,17,H,'btwit','btwit2'); v.box(0,5,H,42,17,H+1,'bsbeton2')
  cil(v,53,13,8,1,G+8,'btwit','btwit2'); cil(v,53,13,8,G+8,H,'btbaks','btbaks2'); cil(v,53,13,8.4,H,H+1,'bsbeton','bsbeton2')
  v.box(53,4,1,60,20,G+8,'btwit','btwit2'); v.box(53,4,G+8,60,20,H,'btbaks','btbaks2'); v.box(53,4,H,60,21,H+1,'bsbeton','bsbeton2'); v.box(42,5,1,53,14,H,'btwit','btwit2')
  def boog(x,w,h):                                                         # een boog in de muur, met een ring van steen
    for i in range(-1,w+1):
      t=abs((i+.5)-w/2)/(w/2); top=int(round(h*math.sqrt(max(0,1-min(1,t)**2)*.75+.25))) if 0<=i<w else int(h*.5)
      if 0<=i<w: v.box(x+i,11,1,x+i+1,17,1+top,'btschiet'); v.box(x+i,12,1,x+i+1,17,2,'btwater2'); v.p(x+i,16,1+top,'bsband')
      else: v.box(x+i,16,1,x+i+1,17,1+top,'bsband')
      if 0<=i<w:
        for z in range(2,1+top):
          for y in(15,16): v.a[x+i,y,z]=0
  boog(8,13,12); boog(33,9,9)
  v.box(8,16,4,21,17,5,'steel'); v.box(8,16,7,21,17,8,'steel')           # het loopbruggetje onder de boog
  for x in range(9,21,5): v.box(x,16,5,x+1,17,8,'steel2')
  v.box(25,17,1,30,21,G+8,'btwit2','kade'); v.box(26,21,1,29,23,G+7,'btwit2','kade'); v.box(27,23,1,28,24,G+6,'kade')
  cil(v,27,18,3.4,G+7,G+8,'btwit2'); cil(v,27,18,3.1,G+8,H+1,'btwit','btwit2'); cil(v,27,18,3.4,H+1,H+2,'bsbeton2')
  for z in range(G+11,G+15): op(v,'v',27,z,'btschiet',0,36); op(v,'r',18,z,'btschiet',0,32)
  op(v,'v',26,G+13,'btschiet',0,36); op(v,'v',28,G+13,'btschiet',0,36)
  for z in range(G+11,G+14): v.p(37,16,z,'btschiet')
  v.p(36,16,G+12,'btschiet'); v.p(38,16,G+12,'btschiet')
  for x in(47,50,53,56):                                                # de ijzeren stangen op de ronde hoek
    for z in range(G+5,G+8): op(v,'v',x,z,'btrand',0,36)
  # de galerij van de sluis, met het bakstenen huisje in het midden
  v.box(22,6,H+1,37,12,H+8,'btbaks','btbaks2'); vlak(v,'v',11,32,H+3,3,3,'btblauw'); vlak(v,'v',11,25,H+1,3,6,'btrand'); v.box(28,7,H+9,30,9,H+13,'btbaks')
  for x in(3,10,17,43,50,57): v.box(x,7,H+1,x+1,8,H+8,'btrand'); v.box(x,10,H+1,x+1,11,H+8,'btrand')
  v.box(1,6,H+8,59,12,H+9,'bsbeton','bsbeton2')
  for x in(13,40,47): v.box(x,8,H+4,x+1,9,H+8,'dark'); v.box(x-1,8,H+2,x+2,10,H+4,'dark')
  # klimop: van links dicht tot naar het torentje toe ijl, en wat berkjes in de muur
  for x in range(0,42):
    for z in range(2,H+4):
      d=(x*7+z*11+x*z)%13
      dicht=13 if x<6 else 10 if x<8 or (x<22 and z>G+14) else 6 if x>30 and z>G+13 else 0
      if d<dicht and v.a[x,16,min(z,H),3]: v.p(x,17,z,'btklim' if d%3 else 'btklim2')
  for x in range(0,20): v.box(x,13,H+1,x+1,17,H+2+(x*5)%3,'btklim','btklim2')
  for x,y,h in((21,14,8),): tree(v,x,y,h+0,'#9DB84A','#87A33D')
  for x in range(46,59,3): v.box(x,14,H+1,x+2,17,H+2+(x%2),'btklim2','btklim')
  tree(v,3,30,9); tree(v,56,31,7); v.box(8,34,G,12,35,G+1,'btklim2')
  for x,y in((18,27),(22,29),(40,28)): v.box(x,y,2,x+2,y+1,3,'white'); v.p(x+1,y,3,'white'); v.p(x+2,y,3,'gold')      # eenden
  mens(v,50,34,'red'); return v

def anatomie():
  """Het Anatomisch Theater op de hoek van de Minderbroedersstraat: een achthoek van baksteen met witte hoekstenen,
  op elke kant een hoog venster, en een mansardedak van leien."""
  v=V(60,36,52); ground(v,'cobble','cobble2'); v.box(0,31,1,60,36,2,'asfalt','asfalt2'); cx,cy,R=24,16,14; H=G+25
  acht(v,cx,cy,R,G,H,'btbaks','btbaks2'); acht(v,cx,cy,R,G,G+1,'bsband'); acht(v,cx,cy,R,G+10,G+11,'bsband')
  e=int(R*1.45)-R                                                          # waar de voorkant ophoudt en de schuine kant begint
  for z in range(G,H):
    for i in range(2 if z%4<2 else 1):
      for s_ in(-1,1): op(v,'v',cx+s_*(e-i),z,'bsband',0,36); op(v,'r',cy+s_*(e-i),z,'bsband',0,60)
  def hoog(f,u,w,lim):
    for i in range(-1,w+1):
      for z in range(G+11,G+23):
        rand_=i in(-1,w) or z==G+22 or (z==G+21 and i in(0,w-1))
        op(v,f,u+i,z,'bskalk' if rand_ else 'btraam2' if (z-G)%3==0 else 'btraam',0,lim)
    for i in range(-1,w+1):
      for z in range(G+3,G+7): op(v,f,u+i,z,'bskalk' if i in(-1,w) or z==G+6 else 'btgrijs',0,lim)
  hoog('v',cx-2,5,36); hoog('r',cy-2,5,60); hoog('v',cx+e+4,3,36); hoog('v',cx-e-6,3,36)
  acht(v,cx,cy,R+1,H,H+1,'bskalk'); acht(v,cx,cy,R+1,H+1,H+2,'btnok')
  for k,r in enumerate((R,R-1,R-1,R-2,R-2,R-3,R-3,R-4)): acht(v,cx,cy,r,H+2+k,H+3+k,'btlei','btlei2')
  acht(v,cx,cy,R-4,H+10,H+11,'btnok')
  for k,r in enumerate((R-6,R-8,R-10,R-12)): acht(v,cx,cy,r,H+11+k,H+12+k,'btlei','btlei2')
  acht(v,cx,cy,1,H+15,H+17,'btnok'); v.box(cx,cy,H+17,cx+1,cy+1,H+23,'dark')
  for f in 'vr':                                                           # een dakkapel op elke kant
    if f=='v': v.box(cx-2,cy+R-5,H+3,cx+3,cy+R,H+7,'btwit'); v.box(cx-1,cy+R-1,H+3,cx+2,cy+R,H+6,'btschiet'); v.box(cx-3,cy+R-5,H+7,cx+4,cy+R+1,H+8,'btnok')
    else: v.box(cx+R-5,cy-2,H+3,cx+R,cy+3,H+7,'btwit'); v.box(cx+R-1,cy-1,H+3,cx+R,cy+2,H+6,'btschiet'); v.box(cx+R-5,cy-3,H+7,cx+R+1,cy+4,H+8,'btnok')
  # rechts het muurtje met de poort, en het huis met de trapgevel in de Minderbroedersstraat
  v.box(38,20,G,45,27,G+9,'btbaks','btbaks2'); v.gable(38,20,45,27,G+9,3,'btlei','btlei2')
  v.box(45,22,G,50,28,G+12,'btsteen3','btwit2'); vlak(v,'v',27,46,G,3,8,'deurgroen'); vlak(v,'v',27,47,G+8,1,1,'deurgroen'); v.box(44,22,G+12,51,29,G+13,'btwit')
  for k in range(3): v.box(45+k,22,G+13+k,50-k,28,G+14+k,'btsteen3')
  v.box(47,4,G,59,20,G+17,'btbaks','btbaks2'); zadel(v,47,4,59,20,G+17,10,'btbaks','btbaks2','pan','pan2',axis='y')
  for z in(G+5,G+11,G+16): v.box(47,19,z,59,20,z+1,'bsband')
  for z in(G+3,G+10): rij(v,'v',19,49,58,z,2,4,4,'win','bsband'); rij(v,'r',58,6,18,z,2,4,4,'win','bsband')
  vlak(v,'v',19,52,G+20,2,3,'win'); v.box(52,8,G+24,54,10,G+30,'btbaks'); v.box(52,8,G+30,54,10,G+31,'bsband')
  # links een hek met bomen, en op straat een groene eend
  for x,y,h in((4,9,13),(3,20,11),(6,3,10)): bol(v,x,y,h-4,4)
  v.box(0,27,G,9,28,G+3,'btwit'); 
  for x in range(0,9,2): v.box(x,27,G+3,x+1,28,G+6,'dark')
  v.box(13,32,G,22,35,G+2,'#6FB05A'); v.box(15,32,G+2,20,35,G+4,'win'); v.box(15,32,G+4,20,35,G+5,'#5E9C4B'); v.p(22,33,G+1,'lit'); v.p(14,34,G,'dark'); v.p(20,34,G,'dark')
  bank(v,33,29,5); lantaarn(v,42,30,10); mens(v,48,30,'white'); mens(v,29,33,'red'); return v

def wijsbegeerte():
  """Het Hoger Instituut voor Wijsbegeerte op het Kardinaal Mercierplein: het huis met de houten gevel, de poort met
  zijn bakstenen pijlers, de oude boom, en erachter het neogotische instituut."""
  v=V(60,36,50); ground(v,'rklinker','rklinker2'); v.box(30,4,1,60,27,2,'grass','grass2'); v.box(42,4,1,47,27,2,'path')
  # het instituut achteraan, met trapgevels
  v.box(32,2,G,59,11,G+19,'btbaks','btbaks2'); v.gable(32,2,59,11,G+19,9,'btlei','btlei2')
  for z in(G+3,G+9,G+15): rij(v,'v',10,34,57,z,2,4,4,'win','bsband')
  for z in(G+7,G+13,G+18): v.box(32,10,z,59,11,z+1,'bsband')
  for k in range(6): v.box(43+k,10,G+19+k*2,51-k,12,G+21+k*2,'btbaks','btbaks2'); v.p(43+k,11,G+20+k*2,'bsband'); v.p(50-k,11,G+20+k*2,'bsband')
  vlak(v,'v',11,46,G+20,2,5,'win')
  for k in range(5): v.box(58,2+k,G+19+k*2,60,11-k,G+21+k*2,'btbaks','btbaks2')
  rij(v,'r',59,4,10,G+4,2,4,4,'win','bsband'); rij(v,'r',59,4,10,G+11,2,4,4,'win','bsband')
  # het houten huis: beneden baksteen, daarboven steekt elke verdieping wat uit
  a,b,c,d=4,5,26,27; m=(a+c)//2
  v.box(a,b,G,c,d,G+10,'btbaks','btbaks2'); v.box(a,b,G,c,d,G+2,'btwit2','btwit')
  rij(v,'v',d-1,a+3,c-3,G+3,4,5,6,'btschiet','btrand'); rij(v,'r',c-1,b+2,d-3,G+3,3,5,5,'win','bsband')
  v.box(a,b,G+10,c,d,G+21,'btbaks','btbaks2')
  for z in(G+13,G+19): v.box(c-1,b,z,c,d,z+1,'bsband')
  rij(v,'r',c-1,b+2,d-3,G+14,3,4,5,'win','bsband')
  def hout(x0,x1,z0,z1,at):
    for x in range(x0,x1):
      for z in range(z0,z1): v.p(x,at,z,('bthout','bthout2','bthout','bthout3')[(x-a)%4])
  for y in(d,d+1): hout(a-1,c+1,G+11,G+21,y)
  for x in range(a-1,c+1): v.p(x,d+1,G+10,'btsier' if x%2 else 'btrand'); v.p(x,d+1,G+21,'btsier' if x%2 else 'btrand'); v.p(x,d,G+10,'btrand')
  h=22; v.gable(a-1,b,c+1,d+2,G+21,h,'btlei','btlei2',axis='y')
  n=c-a+2
  for k in range(h):                                                       # de puntgevel in hout, met donkere windveren
    o=int(k*(n/2)/h); x0,x1=a-1+o,c+1-o; hout(x0,x1,G+21+k,G+22+k,d+1)
    for x in(x0-1,x0,x1-1,x1): v.box(x,d+1,G+21+k,x+1,d+3,G+22+k,'btrand')
    v.box(x0,b,G+21+k,x1,b+1,G+22+k,'btbaks')
  for x in range(a+3,c-3): v.p(x,d+1,G+30,'btsier' if x%2 else 'btrand')
  for x in(a+1,m-2,c-6): vlak(v,'v',d+1,x,G+13,5,6,'btrand'); vlak(v,'v',d+1,x+1,G+13,3,5,'win'); vlak(v,'v',d+1,x+2,G+13,1,5,'glasd')
  vlak(v,'v',d+1,m-2,G+24,5,5,'btrand'); vlak(v,'v',d+1,m-1,G+24,3,4,'win'); vlak(v,'v',d+1,m-1,G+33,3,4,'btrand'); vlak(v,'v',d+1,m,G+33,1,3,'win')
  for x,k in((a+4,'btblauw'),(c-7,'btsier')): vlak(v,'v',d+1,x,G+24,3,3,k); v.p(x+1,d+1,G+23,k); vlak(v,'v',d+1,x-1,G+22,5,1,'white')
  v.box(m,d+1,G+43,m+1,d+2,G+47,'dark'); v.p(m+1,d+1,G+46,'gold')
  v.box(c-4,b+4,G+30,c-2,b+7,G+39,'btbaks'); v.box(c-4,b+4,G+39,c-2,b+7,G+40,'bsband')
  # de poort: pijlers met witte banden, hekwerk en een bordje
  for x in(27,34,41,48,55):
    v.box(x,26,G,x+2,28,G+9,'btbaks','btbaks2')
    for z in(G+2,G+5,G+8): v.box(x,26,z,x+2,28,z+1,'bsband')
    v.box(x,26,G+9,x+2,28,G+10,'bskalk'); v.p(x,26,G+10,'bskalk3')
  for x in range(29,60):
    if 43<=x<48 or v.a[x,27,G+3,3]: continue
    v.box(x,27,G,x+1,28,G+2,'btwit2'); v.box(x,27,G+2,x+1,28,G+7 if x%2 else G+3,'dark'); v.p(x,27,G+6,'dark')
  v.box(43,27,G+10,48,28,G+12,'dark'); v.box(43,27,G+11,48,28,G+12,'btsier')
  v.box(36,20,G,38,22,G+15,'wood'); bol(v,36,20,16,7,'#7FA848','#6C953B')
  for x in range(29,41,3): v.box(x,23,G,x+3,26,G+4,'leaf2','leaf')
  # de stenen pomp op het plein, met een vaas bovenop, en natuurlijk fietsen
  v.box(43,31,G,48,35,G+1,'btgrijs'); v.box(44,32,G+1,47,35,G+5,'btsteen3','btwit2'); v.box(45,33,G+5,46,34,G+14,'btsteen3'); v.box(44,32,G+5,46,34,G+14,'btsteen3','btwit2'); v.box(43,31,G+14,47,35,G+15,'btsteen'); v.box(44,32,G+15,46,34,G+18,'btsteen3'); v.p(45,33,G+18,'btsteen')
  fietsen(v,(5,11,17,23,31,37,51),31); fietsen(v,(34,),29); mens(v,28,33,'red'); mens(v,54,33,'white'); mens(v,14,34,'green'); return v

def schouwburg():
  """De Stadsschouwburg in de Bondgenotenlaan: rondbogen beneden, hoge vensters met vlaggen erboven, slingers van
  steen onder de kroonlijst, en langs heel het dak een balustrade met bronzen vazen."""
  v=V(60,36,56); ground(v,'cobble','cobble2'); v.box(0,31,1,60,36,2,'asfalt','asfalt2'); H=G+30
  def lagen(x0,y0,x1,y1,z0,z1):
    v.box(x0,y0,z0,x1,y1,z1,'btsteen','btsteen2')
    for z in range(z0+2,min(z1,G+12),3):
      for x in range(x0,x1): v.p(x,y1-1,z,'btsteen3')
      for y in range(y0,y1): v.p(x1-1,y,z,'btsteen3')
  def lijst(x0,y0,x1,y1,z,k='btsteen3'): v.box(x0-1,y0-1,z,x1+1,y1+1,z+1,k,'btsteen2')
  def balustrade(x0,y0,x1,y1,z):
    for x in range(x0,x1):
      for y in(y0,y1-1): v.p(x,y,z,'btsteen2' if x%2 else 'btsteen3'); v.p(x,y,z+1,'btsteen')
    for y in range(y0,y1):
      for x in(x0,x1-1): v.p(x,y,z,'btsteen2' if y%2 else 'btsteen3'); v.p(x,y,z+1,'btsteen')
  def vaas(x,y,z): v.box(x,y,z,x+2,y+2,z+3,'btsteen','btsteen2'); v.box(x,y,z+3,x+2,y+2,z+5,'bturn')
  X0,Y0,X1,Y1=3,5,43,27
  lagen(X0,Y0,X1,Y1,G,H); v.box(X0,Y0,G,X1,Y1,G+2,'btsteen3','btwit2')
  for x0,x1 in((X0,X0+6),(X1-6,X1)): lagen(x0,Y1,x1,Y1+2,G,H)              # de hoeken springen naar voren
  lagen(X1,Y1-5,X1+2,Y1+1,G,H); lagen(X1,Y0,X1+2,Y0+5,G,H)
  for z in range(G+14,H-7,3):
    for x0 in(X0,X1-6): v.box(x0,Y1+1,z,x0+6,Y1+2,z+1,'btsteen3')
    v.box(X1+1,Y1-5,z,X1+2,Y1+1,z+1,'btsteen3')
  def rond(f,at,u,z,w,h,k='win'):
    vlak(v,f,at,u-1,z,w+2,h-1,'btsteen3'); vlak(v,f,at,u,z+h-1,w,1,'btsteen3')
    vlak(v,f,at,u,z,w,h-2,k); vlak(v,f,at,u+1,z+h-2,w-2,1,k); vlak(v,f,at,u+w//2,z,1,h-3,'glasd'); vlak(v,f,at,u,z+h-5,w,1,'btsteen')
  for x in(11,18,25,32): rond('v',Y1-1,x,G,5,11)
  rond('r',X1-1,Y0+8,G,5,11)
  for z in(G+12,G+13): v.box(X0,Y1-1,z,X1,Y1+(2 if z==G+12 else 1),z+1,'btsteen2'); v.box(X1-1,Y0,z,X1+(2 if z==G+12 else 1),Y1,z+1,'btsteen2')
  for x0 in(X0,X1-6): v.box(x0-1,Y1,G+12,x0+7,Y1+3,G+13,'btsteen3')
  for x in(11,18,25,32): vlak(v,'v',Y1-1,x-1,G+14,7,9,'btsteen3'); vlak(v,'v',Y1-1,x,G+14,5,8,'btraam'); vlak(v,'v',Y1-1,x+2,G+14,1,8,'white'); vlak(v,'v',Y1-1,x,G+19,5,1,'white')
  for x in range(10,38): v.p(x,Y1,G+14,'btsteen' if x%2 else 'btsteen3'); v.p(x,Y1,G+15,'btsteen')
  vlak(v,'r',X1-1,Y0+7,G+14,7,9,'btsteen3'); vlak(v,'r',X1-1,Y0+8,G+14,5,8,'btraam'); vlak(v,'r',X1-1,Y0+10,G+14,1,8,'white')
  # een beeld in een nis, en de slingers onder de kroonlijst
  vlak(v,'r',X1+1,Y1-3,G+15,2,6,'btsteen3'); v.box(X1+2,Y1-3,G+15,X1+3,Y1-2,G+19,'bturn'); 
  for x0 in(X0+2,X1-4): vlak(v,'v',Y1+1,x0,G+15,2,6,'btsteen3'); v.box(x0,Y1+2,G+15,x0+1,Y1+3,G+19,'bturn')
  for x in range(10,37): v.p(x,Y1-1,G+25+(1 if x%6 in(0,1) else 0),'btsteen3'); 
  for x in range(13,37,6): v.p(x,Y1-1,G+27,'btsteen3'); v.p(x+1,Y1-1,G+27,'btsteen3')
  lijst(X0,Y0,X1,Y1,H); v.box(X0-1,Y1,H,X0+7,Y1+3,H+1,'btsteen3'); v.box(X1-7,Y1,H,X1+3,Y1+3,H+1,'btsteen3'); v.box(X1,Y0-1,H,X1+3,Y1+1,H+1,'btsteen3')
  v.box(X0,Y0,H+1,X1,Y1,H+2,'platdak','platdak2'); balustrade(X0,Y0,X1+2,Y1+2,H+1)
  for x in(X0,X0+5,14,21,28,X1-6,X1): vaas(x,Y1,H+1)
  for y in(Y0,Y0+7,Y0+14): vaas(X1,y,H+1)
  v.pyr(X0+5,Y0+2,X1-5,Y1-3,H+2,12,'btlei','btlei2')
  # de vlaggen tussen de vensters
  for x,ks in((17,('gold','gold','dark')),(24,('dark','gold','red')),(31,('btblauw','busblauw','busblauw'))):
    v.box(x,Y1,G+15,x+1,Y1+1,G+16,'dark')
    for q in range(4): v.p(x,Y1+q,G+16+q,'dark')
    for i,k in enumerate(ks): v.box(x,Y1+1+i,G+13+i,x+1,Y1+2+i,G+17+i,k)
  # de lage vleugel rechts met de witte poort, en affiches bij de inkom
  lagen(X1+2,8,59,Y1-2,G,G+15); v.box(X1+2,8,G+15,60,Y1-1,G+16,'btsteen3'); v.box(X1+2,9,G+16,58,Y1-3,G+17,'platdak','platdak2')
  rond('v',Y1-3,49,G,6,11,'white'); vlak(v,'v',Y1-3,52,G,1,8,'btgrijs'); vlak(v,'v',Y1-3,49,G+6,6,1,'btgrijs')
  for x in range(X1+2,60): v.p(x,Y1-2,G+16,'btsteen2' if x%2 else 'btsteen3'); v.p(x,Y1-2,G+17,'btsteen')
  for y in range(8,Y1-1): v.p(59,y,G+16,'btsteen2' if y%2 else 'btsteen3'); v.p(59,y,G+17,'btsteen')
  v.box(58,Y1-3,G+18,60,Y1-1,G+20,'btsteen'); v.box(58,Y1-3,G+20,60,Y1-1,G+24,'copper2'); rij(v,'r',58,10,22,G+4,3,6,5,'win','btsteen3')
  for x,k in((8,'red'),(39,'geel')): v.box(x-1,Y1+2,G+3,x+2,Y1+3,G+7,'dark'); v.box(x,Y1+2,G+4,x+1,Y1+3,G+6,k)
  for x,k in((12,'red'),(20,'white'),(22,'green'),(30,'gold'),(47,'red'),(54,'white')): mens(v,x,30 if x%4 else 29,k)
  fietsen(v,(26,),33); mens(v,28,33,'green'); lantaarn(v,1,30,11); wagen(v,38,32,'white2',8); return v

def kwinten():
  """De Sint-Kwintenskerk in de Naamsestraat, op haar heuveltje: rechts het hoge koor met vensters bijna tot aan het
  dak, links het dwarsschip met zijn puntgevel, en op de kruising een spits van leien."""
  v=V(60,36,72); ground(v,'cobble','cobble2'); cy=13
  for k,(y,x) in enumerate(((31,0),(29,1))): v.box(x,0,G+k-0,60-x,y,G+k+1,'grass','grass2')
  z0=G+2; H=z0+25; K,K2='btkerk','btkerk2'
  # het schip en het koor, dat rechts eindigt op een veelhoek
  def half(x): return 7 if x<48 else max(2,7-int((x-47)*.95))
  for x in range(2,54): m=half(x); v.box(x,cy-m,z0,x+1,cy+m+1,H,K,K2); v.box(x,cy-m-1,H-1,x+1,cy+m+2,H,'btkerk3')
  for x in range(2,54):
    for z in(z0+4,z0+5): 
      if z==z0+4: op(v,'v',x,z,'btkerk3',0,36)
  h=17
  for k in range(h):
    m=8*(1-k/h)
    for x in range(2,55):
      w=m if x<47 else m-(x-47)*1.05
      if w>=0: v.box(x,int(cy+.5-w),H+k,x+1,int(cy+.5+w)+1,H+k+1,'bsdak','bsdak2')
  # het koor: hoge vensters met steunberen ertussen
  for x in(30,37,43): v.box(x-3,cy+8,z0,x-1,cy+10,H-7,K,K2); v.box(x-3,cy+8,H-7,x-1,cy+9,H-3,K); v.box(x-3,cy+8,H-3,x-1,cy+9,H-2,'btkerk3')
  v.box(47,cy+7,z0,49,cy+9,H-6,K,K2); v.box(47,cy+7,H-6,49,cy+8,H-2,K)
  for x in(29,36,42): spitsraam(v,'v',cy+7,x,z0+6,4 if x!=42 else 4,17)
  for u,f,lim in((50,'v',36),):
    for i in(0,1):
      for z in range(z0+6,z0+21): op(v,f,u+i,z,'btglas' if i==0 or z%2 else 'glasd',0,lim)
  for y in(cy-1,cy+2):
    for z in range(z0+6,z0+22): op(v,'r',y,z,'btglas',30,60); op(v,'r',y+1,z,'glasd' if z<z0+21 else K,30,60) if y==cy-1 else None
  for z in range(z0,H-3): op(v,'r',cy+1,z,'btkerk3',30,60); op(v,'v',52,z,'btkerk3',0,36)
  # het dwarsschip links, met de puntgevel naar de straat
  a,b=6,19; f=cy+15; v.box(a,cy-7,z0,b,f,H,K,K2); zadel(v,a,cy-7,b,f,H,15,K,K2,'bsdak','bsdak2',axis='y')
  for k in range(15): o=int(k*6.5/15); v.p(a+o,f,H+k,'bskalk'); v.p(b-1-o,f,H+k,'bskalk')
  for x in(a-1,b-1): v.box(x,f-1,z0,x+2,f+1,H-5,K,K2); v.box(x,f-1,H-5,x+2,f,H,K); v.box(x,f-1,H-6,x+2,f+1,H-5,'btkerk3')
  spitsraam(v,'v',f-1,a+4,z0+8,5,19); vlak(v,'v',f-1,a+5,H+6,2,3,'btglas'); v.box(a+6,f-1,H+15,a+7,f,H+18,'bskalk')
  # de sacristie in de hoek, met een steil dak, en het bakstenen aanbouwtje
  v.box(b,cy+7,z0,29,f-4,z0+11,K,K2)
  for k in range(9): v.box(b,cy+7,z0+11+k,29,f-3-k*0-int(k*.9),z0+12+k,'bsdak','bsdak2')
  rij(v,'v',f-5,b+2,28,z0+7,2,3,4,'win','bskalk'); rij(v,'v',f-5,b+2,28,z0+1,2,4,4,'win','btkerk3',True)
  # het torentje op de kruising
  cx=22; acht(v,cx,cy,2,H+12,H+20,'btlei','btlei2'); 
  for z in range(H+15,H+20): op(v,'v',cx,z,'dark',0,36); op(v,'r',cy,z,'dark',0,30); op(v,'v',cx+1,z,'btnok',0,36)
  acht(v,cx,cy,3,H+20,H+21,'btnok')
  for k in range(16): r=2.2*(1-k/16); cil(v,cx,cy,r,H+21+k,H+22+k,'btlei','btlei2')
  v.box(cx,cy,H+36,cx+1,cy+1,H+41,'gold'); v.box(cx-1,cy,H+39,cx+2,cy+1,H+40,'gold')
  cil(v,b+1,cy+8,1.7,z0+16,H+4,K,K2)                                      # het traptorentje
  for k,r in enumerate((2.1,1.7,1.4,1,1,.4,0,0)): cil(v,b+1,cy+8,r,H+4+k,H+5+k,'btlei','btlei2')
  v.box(47,cy,H+17,48,cy+1,H+20,'gold')
  # de haag, het hek langs de straat, taxussen en de bushalte
  for x in range(0,60):
    v.box(x,32,G,x+1,33,G+1,'btgrijs'); v.p(x,32,G+1,'dark') if x%2 else None; v.p(x,32,G+2,'dark'); 
    if x%8==0: v.box(x,32,G,x+1,33,G+4,'btgrijs')
  def kegeltje(x,y,h):
    for k in range(h): cil(v,x,y,(2.6 if k<h*.55 else 2.6*(1-(k-h*.55)/(h*.5))),z0-1+k,z0+k,'taxus','taxus2')
  kegeltje(54,26,11); kegeltje(49,28,9); kegeltje(31,28,8)
  v.box(37,34,G,38,35,G+7,'dark'); v.box(37,34,G+5,39,35,G+8,'geel'); mens(v,40,34,'red'); mens(v,20,34,'white'); mens(v,35,34,'green'); return v

def jacob():
  """De Sint-Jacobskerk: links de oude toren met zijn spits van leien, en de klok die er buiten aan hangt; dan het schip
  met de lage zijbeuk en het portaal, en rechts de hoge puntgevel van het dwarsschip."""
  v=V(60,36,78); ground(v,'grass','grass2'); v.box(0,32,1,60,36,2,'cobble','cobble2'); cy=12; K,K2='btkerk','btkerk2'; H=G+21
  # het schip met de vensters boven de zijbeuk
  v.box(16,cy-6,G,48,cy+7,H,K,K2); v.gable(16,cy-7,48,cy+8,H,11,'btlei','btlei2'); v.box(13,cy+7,H-1,42,cy+8,H,'btkerk3')
  for x in(19,25,31): vlak(v,'v',cy+6,x-1,G+12,5,7,'btkerk3'); vlak(v,'v',cy+6,x,G+12,3,6,'btglas'); vlak(v,'v',cy+6,x+1,G+12,1,5,'glasd')
  for x in(27,): v.box(x,cy+3,H+3,x+2,cy+6,H+5,'btnok'); v.p(x,cy+5,H+3,'win'); v.p(x+1,cy+5,H+3,'win')
  # de zijbeuk en het portaal met zijn puntgevel
  v.box(3,cy+7,G,34,cy+13,G+8,K,K2)
  for k in range(4): v.box(3,cy+7,G+8+k,34,cy+14-int(k*1.8),G+9+k,'bsdak','bsdak2')
  def dicht(x,w,h,k1='btblind',k2='btblind2'):
    vlak(v,'v',cy+12,x-1,G+1,w+2,h-1,'btkerk3'); vlak(v,'v',cy+12,x,G+1,w,h-1,k1); vlak(v,'v',cy+12,x+1,G+h,w-2,1,k1)
    if k2: vlak(v,'v',cy+12,x,G+1,w,(h-1)//2,k2)
  dicht(5,5,6,'btkerk2',None); dicht(24,3,6); dicht(30,3,6)
  v.box(12,cy+13,G,22,cy+16,G+7,K,K2)
  for k in range(7): v.box(12+int(k*.75),cy+8,G+7+k,22-int(k*.75),cy+16,G+8+k,'btlei','btlei2'); v.box(13+int(k*.75),cy+15,G+7+k,21-int(k*.75),cy+16,G+8+k,K,K2)
  for k in range(7): v.p(12+int(k*.75),cy+16,G+7+k,'bskalk'); v.p(21-int(k*.75),cy+16,G+7+k,'bskalk')
  vlak(v,'v',cy+15,14,G,6,6,'btkerk3'); vlak(v,'v',cy+15,15,G,4,5,'btdeur'); vlak(v,'v',cy+15,17,G,1,5,'btblind2')
  # de toren, met de galmgaten en de ingesnoerde spits
  a,b,w=2,cy-7,14; T=G+23; v.box(a,b,G,a+w,b+w,T,K,K2); v.box(a-1,b-1,T-1,a+w+1,b+w+1,T,'btkerk3'); v.box(a,b,G+13,a+w,b+w,G+14,'btkerk3')
  for f,at,m in(('v',b+w-1,a+w//2),('r',a+w-1,b+w//2)):
    for u in(-4,2): vlak(v,f,at,m+u,G+15,3,5,'btschiet'); vlak(v,f,at,m+u+1,G+20,1,1,'btschiet')
  tx,ty=a+w//2,b+w//2
  prof=[8,8,7,7,6,6,6,5,5,5,5,5,4,4,4,4,4,4,4,4,3,3,3,3]
  for k,r in enumerate(prof): acht(v,tx,ty,r,T+k,T+k+1,'btlei','btlei2')
  t=T+len(prof); acht(v,tx,ty,4,t-6,t-5,'btnok')
  for f in 'vr':                                                           # de galmkapjes, en de klok die buiten hangt
    if f=='v': v.box(tx-1,ty+3,t-5,tx+2,ty+5,t-1,'btnok'); vlak(v,'v',ty+4,tx,t-5,1,3,'btschiet')
    else: v.box(tx+3,ty-1,t-5,tx+5,ty+2,t-1,'btnok'); vlak(v,'r',tx+4,ty,t-5,1,3,'btschiet')
  for k in range(17):
    r=int(round(2.9*(1-k/17))); acht(v,tx,ty,r,t+k,t+k+1,'btlei','btlei2')
  v.box(tx,ty+2,t+7,tx+1,ty+6,t+8,'btnok'); v.box(tx-1,ty+4,t+6,tx+2,ty+6,t+7,'btsier'); v.box(tx-1,ty+4,t+4,tx+2,ty+7,t+6,'btsier'); v.p(tx,ty+6,t+3,'bturn'); v.box(tx-2,ty+3,t+8,tx+3,ty+7,t+9,'btnok')
  v.box(tx,ty,t+17,tx+1,ty+1,t+23,'gold'); v.box(tx-1,ty,t+20,tx+2,ty+1,t+21,'gold')
  # het lagere koorkapelletje en het dwarsschip met zijn hoge venster
  v.box(33,cy+7,G,42,cy+14,G+13,K,K2); v.gable(33,cy+5,43,cy+15,G+13,8,'btlei','btlei2')
  for k in range(8): o=int(k*5/8); v.box(33,cy+5+o,G+13+k,34,cy+15-o,G+14+k,K,K2)
  spitsraam(v,'v',cy+13,35,G+3,3,9,'#5C8B86'); spitsraam(v,'v',cy+13,39,G+3,3,9,'#5C8B86')
  a,b=43,57; f=cy+17; v.box(a,cy-7,G,b,f,H,K,K2); zadel(v,a,cy-7,b,f,H,17,K,K2,'btlei','btlei2',axis='y')
  for x in(a-1,b-1): v.box(x,f-1,G,x+2,f+1,H-3,K,K2); v.box(x,f-1,H-3,x+2,f,H+1,K); v.box(x,f-1,H-4,x+2,f+1,H-3,'btkerk3')
  for k in range(17): o=int(k*7/17); v.p(a+o,f,H+k,'btkerk3'); v.p(b-1-o,f,H+k,'btkerk3')
  for k in range(9): cil(v,b,f-1,2*(1-k/9),H+1+k,H+2+k,'btlei','btlei2')
  spitsraam(v,'v',f-1,a+4,G+8,6,18); vlak(v,'v',f-1,a+6,H+8,2,3,'btglas'); vlak(v,'v',f-1,a+5,G+1,4,4,'btkerk3'); vlak(v,'v',f-1,a+6,G+1,2,3,'btbaks')
  v.box(a+6,f-1,H+17,a+8,f,H+19,'bskalk')
  for y in(cy-3,cy+5,cy+11): spitsraam(v,'r',b-1,y-1,G+7,3,12)
  for y in(cy+2,cy+9): v.box(b,y-1,G,b+2,y+1,H-4,K,K2)
  # de haag, het hek en de straat
  for x in range(0,58,1): v.box(x,31,G,x+1,32,G+1,'btwit2'); v.p(x,31,G+1,'dark') if x%2 else None; v.p(x,31,G+2,'dark')
  for x in range(2,11,3): v.box(x,27,G,x+3,30,G+3,'leaf2','leaf')
  for x in range(24,40,4): v.box(x,28,G,x+3,30,G+2,'leaf','leaf2')
  wagen(v,5,33,'#3B6FB8',8); wagen(v,27,33,'white2',8); lantaarn(v,41,33,10); mens(v,17,30,'red'); mens(v,47,34,'white'); tree(v,1,4,10); return v

# ── De derde vier, met hun eigen kleuren achteraan (`bu...`) ─────────────────
C.update(bubaks='#B0583F',bubaks2='#A24E37',buwit='#D9D4C6',buwit2='#CBC5B5',buwit3='#B9B3A3',buglas='#7F93A3',buglas2='#92A6B5',buzink='#9BA3AB',buzink2='#8B939B',
  buletter='#1F2126',buletter2='#2B2E35',bubalk='#A9ACA8',bumuur='#8E8B84',bumuur2='#807D76',burots='#CFC6AE',burots2='#BDB398',burots3='#8F8570',buijzer='#5B4A3E',
  bupleister='#EFEBDF',bupleister2='#E3DECF',busteen='#C6C4BD',bupoort='#4A3428',bupoort2='#3E2B21',bubruin='#9C6650',bubruin2='#8E5B46',buband='#CDB48A',bukruis='#C9803F',
  bugrijs='#8F8B86',bugrijs2='#827E79',buzij='#B4AFA8',buzij2='#A7A29B',buruit='#7FA3C4',buruit2='#6C90B2',bugoud='#D9A83C',bubrons='#5C6E64',bubrons2='#4D5E55',butreur='#B9A648',butreur2='#A29039')

def stuk():
  """STUK in de Naamsestraat: beneden witte steen, daarboven rode baksteen met witte blokken rond de vensters, zagen
  van zink op het dak, en ervoor de zwarte letters op hun muurtje, onder een schuine stalen balk."""
  v=V(60,36,56); ground(v,'cobble','cobble2'); v.box(0,31,1,60,36,2,'asfalt','asfalt2'); v.box(0,30,1,60,31,2,'stone2')
  a,b,c,d=2,5,58,22; H=G+34
  v.box(a,b,G,c,d,G+11,'buwit','buwit2'); v.box(a,b,G+11,c,d,H,'bubaks','bubaks2')
  for z in(G+2,G+11,G+19,G+27): v.box(a,d-1,z,c,d+(z>G+2),z+1,'buwit2','buwit3'); v.box(c-1,b,z,c+(z>G+2),d,z+1,'buwit2','buwit3')
  def raam(f,at,u,z,w,h,rood):                                             # een segmentboog met een witte latei en dorpel
    vlak(v,f,at,u-(rood),z+h,w+2*rood,1,'buwit'); vlak(v,f,at,u-(rood),z-1,w+2*rood,1,'buwit' if rood else 'buwit3')
    vlak(v,f,at,u,z,w,h,'buglas'); vlak(v,f,at,u+w//2,z,1,h,'buglas2')
  for k in range(9):
    x=a+2+k*6
    for z,h,r in((G+4,6,0),(G+13,5,1),(G+21,5,1)): raam('v',d-1,x,z,3,h,r)
    vlak(v,'v',d-1,x,G+29,3,3,'buglas'); vlak(v,'v',d-1,x+1,G+29,1,3,'buwit3')
  for k in range(3):
    y=b+1+k*5
    for z,h,r in((G+4,6,0),(G+13,5,1),(G+21,5,1)): raam('r',c-1,y+1,z,3,h,r)
    vlak(v,'r',c-1,y+1,G+29,3,3,'buglas')
  v.box(a-1,b-1,H,c+1,d+1,H+1,'buwit2','buwit3')
  for k in range(9):                                                        # de zagen: steil glas en een schuin vlak van zink
    x=a+1+k*6
    for i in range(6): v.box(x+i,b+1,H+1,x+i+1,d-2,H+2+i,'buzink','buzink2')
    v.box(x+5,b+2,H+2,x+6,d-3,H+6,'buglas2')
  v.box(a,d-3,H+1,a+8,d,H+4,'bubaks','bubaks2')                            # de topgevel links
  for k in range(4): v.box(a+k,d-3,H+4+k,a+8-k,d,H+5+k,'bubaks','bubaks2'); v.p(a+k,d-1,H+4+k,'buwit'); v.p(a+7-k,d-1,H+4+k,'buwit')
  vlak(v,'v',d-1,a+3,H+2,2,3,'buglas')
  vlak(v,'v',d-1,51,G,5,8,'buwit3'); vlak(v,'v',d-1,52,G,3,7,'dark'); vlak(v,'v',d-1,52,G+5,3,1,'buglas'); v.box(50,d,G,57,d+2,G+1,'buwit3')
  for x,k in((49,'red'),(57,'green')): vlak(v,'v',d,x,G+4,1,5,k)
  # het muurtje met de letters, zes breed en met strepen van twee
  y=27; v.box(4,y-1,G,50,y+2,G+3,'bumuur','bumuur2'); v.box(4,y-1,G+3,50,y+2,G+4,'buwit3')
  L=dict(S=('.####.','######','##..##','##....','###...','.####.','...###','....##','##..##','######','.####.'),T=('######','######')+('..##..',)*9,
    U=('##..##',)*9+('######','.####.'),K=('##..##','##..##','##.##.','##.##.','####..','###...','####..','##.##.','##.##.','##..##','##..##'))
  for n,t_ in enumerate('STUK'):
    for r,row in enumerate(L[t_]):
      for i,q in enumerate(row):
        if q=='#': v.box(9+n*9+i,y,G+14-r,10+n*9+i,y+1,G+15-r,'buletter')
  for x in range(4,58):                                                      # de balk, van laag links naar hoog rechts
    z=G+16+(x-4)*8//53; v.box(x,y-1,z,x+1,y+1,z+2,'bubalk'); v.p(x,y,z,'steel2')
  v.box(5,y,G+4,6,y+1,G+16,'bubalk'); v.box(56,y,G,57,y+1,G+24,'bubalk')
  fietsen(v,(7,13,51),33); mens(v,24,32,'red'); mens(v,40,33,'geel'); mens(v,46,32,'white'); return v

def donatus():
  """De Sint-Donatustoren in het stadspark: een halfronde ruïne van witte zandsteen met donkere banden, op een heuveltje,
  met de nissen van de weergang aan de open kant, een stuk van de stadsmuur en een treurbeuk ernaast."""
  v=V(60,36,44); ground(v,'grass','grass2'); cx,cy=33,15
  for x in range(60):                                                       # het pad en het heuveltje
    m=30+int(round(1.6*math.sin(x/9))); v.box(x,m,1,x+1,m+3,2,'path','cobble2')
  for k,r in enumerate((15,14,13)): cil(v,cx,cy-1,r,G+k-0,G+k+1,'grass' if k%2 else 'grass2','grass2')
  B=G+3; R=10; top=B+26
  for x in range(cx-R,cx+R+1):
    for y in range(cy-R,cy+R+1):
      q=(x-cx)**2+(y-cy)**2
      if q>R*R+2: continue
      i=q>(R-3)**2                                                          # de dikke muur, en binnenin de vulling
      open_=x<cx+7 and y>cy-2                                              # links vooraan is de toren open
      h=(top if not open_ else B+8+(x-cx)//3)-((x*5+y*3)%3 if open_ else (x+2*y)%3==0)
      if not i: h=min(h,B+5) if open_ else h
      for z in range(B-2,h):
        k='burots3' if z in(B+5,B+12,B+13) or (z==B+19 and x%4) else ('burots','burots','burots2','burots','burots','burots2','burots3')[(x*x+y*3+z*z*5+x*z)%7]
        v.p(x,y,z,k)
  # de binnenmuur met de twee nissen en de poort eronder, naar voren gekeerd
  for x in range(cx-R+2,cx+1): v.box(x,cy-3,B,x+1,cy-1,top-1-(x*3)%2,'burots','burots2')
  def nis(x,z,w,h):
    vlak(v,'v',cy-2,x-1,z,w+2,h+1,'burots3'); vlak(v,'v',cy-2,x,z,w,h-1,'btschiet'); vlak(v,'v',cy-2,x+1,z+h-1,w-2,1,'btschiet')
  nis(cx-7,B+12,4,9); nis(cx-1,B+12,4,9); nis(cx-4,B+3,5,6)
  for u,z in((cx+4,B+2),(cx-4,B+2)):
    for j in range(4): op(v,'v',u,z+j,'btschiet',0,36)
  for j in range(4): op(v,'r',cy+2,B+16+j,'btschiet',0,60); op(v,'r',cy+2,B+7+j,'btschiet',0,60)
  # een stuk stadsmuur dat naar achteren wegloopt
  for x in range(cx+R-1,58):
    h=G+15-(x-cx-R)//3-(x*7)%3; v.box(x,9,1,x+1,13,h,'burots','burots2'); v.p(x,12,G+5,'burots3')
  for x in(46,52): vlak(v,'v',12,x,G+1,3,5,'btschiet'); vlak(v,'v',12,x,G+6,3,1,'burots3')
  # klimop, de treurbeuk, en wie er op een bank zit
  for z in range(B-1,B+12):
    for x in range(cx-R,cx-R+7):
      if (x*7+z*5+x*z)%9>3+(z-B)//3: op(v,'v',x,z,'btklim' if (x+z)%3 else 'btklim2',0,36)
  for x in range(cx+2,cx+R): v.box(x,cy-7,top-1,x+1,cy-5+(x%3),top+1+(x*5)%3//2,'btklim','btklim2')
  tx,ty=11,16; v.box(tx,ty,G,tx+2,ty+2,G+20,'wood')
  for x in range(tx-9,tx+10):                                               # takken als gordijnen, met gaten ertussen
    for y in range(ty-9,ty+10):
      q=math.hypot(x-tx-.5,y-ty-.5); n=(x*7+y*13+x*y)%5
      if q>8.4+n*.25: continue
      bo=G+22+n//2-int(q*q/8); on=bo-4 if q<5.5 else G+1+(x*5+y*11+x*y)%9
      if q<5.5 or n:
        for z in range(on,bo): v.p(x,y,z,('butreur','butreur','butreur2','#8F9E45')[(x*3+y*5+z//4)%4])
  for x,y,h in((50,4,9),(57,6,8),(56,20,9),(4,4,8)): tree(v,x,y,h)
  bank(v,44,27); mens(v,46,28,'red'); v.box(39,27,G,41,29,G+3,'green','green'); mens(v,20,31,'geel'); mens(v,30,33,'white'); lantaarn(v,52,28,8); return v

def iers():
  """Het Iers College op het Pater Damiaanplein: een witte muur met de blauwstenen poort en Sint-Antonius in zijn nis,
  en erachter het klooster in bruine baksteen met lichte banden, rond een tuin met hagen."""
  v=V(60,36,46); ground(v,'grass','grass2'); v.box(0,30,1,60,36,2,'cobble','cobble2')
  def vleugel(x0,y0,x1,y1,h,axis):
    v.box(x0,y0,G,x1,y1,G+h,'bubruin','bubruin2'); v.box(x0,y0,G,x1,y1,G+2,'busteen')
    for z in(G+9,G+h-1): v.box(x0,y0,z,x1,y1,z+1,'buband')
    n=(y1-y0) if axis=='x' else (x1-x0); zadel(v,x0,y0,x1,y1,G+h,n//2+1,'bubruin','bubruin2','bslei','bslei2',axis)
  def ramen(f,at,p,q):
    for z in(G+3,G+11):
      for u in range(p,q-2,5):
        vlak(v,f,at,u,z,3,5,'white'); vlak(v,f,at,u,z,1,4,'win'); vlak(v,f,at,u+2,z,1,4,'win'); vlak(v,f,at,u,z+5,3,1,'bukruis')
  vleugel(2,3,50,13,18,'x'); vleugel(48,3,58,27,18,'y'); ramen('v',12,6,46); ramen('r',57,5,26); ramen('v',26,50,58)
  v.box(24,12,G,30,16,G+9,'steel2'); vlak(v,'v',15,25,G,4,8,'glas'); vlak(v,'v',15,27,G,1,8,'steel')      # de glazen inkom
  v.box(2,11,G,12,21,G+24,'bubruin','bubruin2'); v.box(1,10,G+24,13,22,G+25,'buband'); v.pyr(1,10,13,22,G+25,12,'bslei','bslei2'); v.box(7,16,G+37,8,17,G+42,'dark'); v.box(6,16,G+40,9,17,G+41,'dark')
  for z in(G+4,G+11,G+18): rij(v,'v',20,4,11,z,2,4,4,'win','buband')
  for x in(18,34,42): v.box(x,7,G+22,x+2,9,G+28,'bubruin2'); v.box(x,7,G+28,x+2,9,G+29,'buband')
  # de tuin
  v.box(24,16,1,30,28,2,'path'); v.box(14,21,1,48,23,2,'path')
  for x0,x1 in((14,23),(31,46)): v.box(x0,18,G,x1,20,G+3,'taxus','taxus2'); v.box(x0,24,G,x1,26,G+3,'taxus','taxus2')
  tree(v,19,16,11,'#8DAA4C','#7B983F'); tree(v,40,17,12,'#8DAA4C','#7B983F')
  # de witte muur aan het plein, en de poort die erbovenuit steekt
  v.box(0,28,G,60,30,G+7,'bupleister','bupleister2'); v.box(0,28,G+7,60,31,G+8,'bslei','bslei2')
  v.box(17,27,G,37,30,G+20,'bupleister','bupleister2'); v.box(16,27,G+20,38,31,G+21,'bslei','bslei2')
  at=30
  for i in range(-6,7):                                                       # de rondboog in blauwe steen, met de donkere poort
    t=abs(i)/6.5; h=6+int(round(6*math.sqrt(max(0,1-t*t)))); v.box(27+i,at,G,28+i,at+1,G+h+1,'busteen')
    if abs(i)<5:
      hh=5+int(round(5*math.sqrt(max(0,1-(abs(i)/5.2)**2)))); v.box(27+i,at,G,28+i,at+1,G+hh,'bupoort2' if i%2 else 'bupoort')
  v.box(27,at,G,28,at+1,G+9,'bupoort2'); v.box(26,at,G+4,27,at+1,G+5,'gold')
  v.box(25,at,G+13,30,at+1,G+15,'busteen'); v.box(25,at,G+15,30,at+1,G+19,'busteen'); v.box(26,at,G+15,29,at+1,G+18,'bumuur2'); v.box(27,at,G+15,28,at+1,G+17,'white'); v.p(27,at,G+17,'huid')
  v.box(34,30,G+9,37,31,G+10,'busblauw'); v.box(35,30,G+4,36,31,G+5,'dark')
  v.box(43,30,G,44,31,G+16,'steel')                                         # de vlag van Ierland
  for k,q in enumerate(('green','white','oranjerood')): v.box(44+k*2,30,G+12,46+k*2,31,G+16,q)
  mens(v,12,33,'green'); mens(v,31,33,'red'); mens(v,40,34,'white'); fietsen(v,(3,50),32); lantaarn(v,20,33,10); return v

def provincie():
  """Het Provinciehuis van Vlaams-Brabant, boven de sporen aan het station: een plaat van grijze natuursteen met een lint
  van vensters op elke verdieping, een gouden erker op de blinde zijgevel, en op het plein Europa op de stier."""
  v=V(60,36,74); ground(v,'natsteen','natsteen2'); a,b,c,d=13,6,45,20; n=11; H=G+4+n*5
  v.box(0,29,1,60,36,2,'grass','grass2')
  v.box(a+1,b+1,G,c-1,d-1,G+5,'buruit2','buruit'); v.box(a,b,G+4,c,d,H+4,'bugrijs','bugrijs2')
  for x in range(a,c,6): v.box(x,d-1,G,x+1,d,G+5,'bugrijs2')
  v.box(c-1,b,G,c,d,H+4,'buzij','buzij2')
  for z in range(G+7,H+4,4): vlak(v,'r',c-1,b,z,d-b,1,'buzij2')
  for k in range(n):
    z=G+6+k*5
    for x in range(a+1,c-2): v.box(x,d-1,z,x+1,d,z+2,'white2' if (x-a)%4==0 else 'buruit2' if (x*3+k*5)%7==0 else 'buruit')
  v.box(a,b,H+4,c,d,H+5,'buzij2'); v.box(a+4,b+3,H+5,a+20,d-4,H+8,'bugrijs2','bugrijs')
  v.box(c,b+4,H-9,c+3,b+9,H-4,'bugoud'); v.box(c+2,b+5,H-8,c+3,b+8,H-5,'buruit2')                   # de gouden erker
  x0,z0=c-7,H                                                                # het sterretje van de provincie
  for i,j in((0,0),(0,1),(0,-1),(0,2),(0,-2),(1,1),(-1,-1),(1,-1),(-1,1),(2,1),(-2,-1),(2,-1),(-2,1)): v.p(x0+i,d-1,z0+j+0,'white')
  v.box(a-9,b+3,G,a,d-2,G+9,'buzij','buzij2'); rij(v,'v',d-3,a-8,a-1,G+3,2,4,3,'buruit')                 # de lage vleugels
  v.box(c,b+1,G,58,d-3,G+7,'buruit','buruit2'); v.box(c,b,G+7,59,d-2,G+8,'bugrijs2','bugrijs')
  for x in range(c+2,58,4): v.box(x,d-4,G,x+1,d-3,G+7,'white2')
  v.box(26,d,G+5,34,d+3,G+6,'white2'); vlak(v,'v',d-1,27,G,6,5,'glas')
  for k,(p,q,r) in enumerate((('geel','geel','geel'),('zwart2','geel','red'),('busblauw','geel','busblauw'),('white','white','busblauw'))):   # de vlaggen
    x=5+k*6; v.box(x,27,G,x+1,28,G+17,'steel'); v.box(x+1,27,G+12,x+2,28,G+16,p); v.box(x+2,27,G+12,x+3,28,G+16,q); v.box(x+3,27,G+12,x+4,28,G+16,r)
  # de stier met Europa op zijn rug
  v.box(39,25,G,53,31,G+1,'white2'); v.box(44,27,G+5,51,30,G+9,'bubrons','bubrons2'); v.box(42,27,G+7,45,30,G+11,'bubrons')
  for x in(44,49):
    for y in(27,29): v.box(x,y,G+1,x+1,y+1,G+5,'bubrons2')
  v.box(39,27,G+9,43,30,G+12,'bubrons2'); v.box(40,29,G+12,41,30,G+14,'white2'); v.box(40,27,G+12,41,28,G+14,'white2'); v.box(51,28,G+4,52,29,G+9,'bubrons2')
  v.box(46,28,G+9,49,30,G+10,'btgrijs'); v.box(46,28,G+10,47,29,G+13,'btgrijs'); v.p(46,28,G+13,'btgrijs'); v.box(44,28,G+11,46,29,G+12,'btgrijs')
  for x in range(0,60,3): v.box(x,33,G,x+3,36,G+2+(x//3)%2,'leaf2','leaf')
  for x,y in((54,24),(3,20)): tree(v,x,y,9)
  mens(v,22,24,'red'); mens(v,31,25,'white'); mens(v,35,30,'geel'); return v

N=dict(jansenius=jansenius,tweebronnen=tweebronnen,tafelrond=tafelrond,museumm=museumm,vlierbeek=vlierbeek,geertrui=geertrui,
  spui=spui,anatomie=anatomie,wijsbegeerte=wijsbegeerte,schouwburg=schouwburg,kwinten=kwinten,jacob=jacob,stuk=stuk,donatus=donatus,iers=iers,provincie=provincie)
