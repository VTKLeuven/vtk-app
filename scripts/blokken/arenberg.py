import math
from vox import *
C.update(beton='#A9A79E',beton2='#98968D',glas='#4C6E96',glas2='#6C93BC',zwart='#3A4552',zwart2='#303A46',hout='#B98A55',almablauw='#3F8FCB',w1='#FFFFFF',w2='#EEF1F6',w3='#DDE3EC',w4='#C9D1DE',zand='#D9C08C')
def cba():
  v=V(60,36,34); ground(v,'cobble','cobble2')
  # oude vleugel achteraan rechts
  v.box(40,2,G,60,9,G+12,'brick','brick2'); v.gable(40,1,60,10,G+12,8,'slate','slate2')
  for x in(45,52): v.box(x,7,G+13,x+3,10,G+16,'white2'); v.p(x+1,9,G+14,'win')
  # kloostervleugel links, kopgevel naar voren
  v.box(1,3,G,14,30,G+11,'brick','brick2'); v.gable(0,3,15,30,G+11,9,'slate','slate2','y')
  for k in range(9): o=int((k//2*2)*7.5/9); v.box(1+o,29,G+11+k,14-o,30,G+12+k,'brick','brick2'); v.p(1+o,29,G+11+k,'stone'); v.p(13-o,29,G+11+k,'stone')
  for z in(G+1,G+6):
    for q in(3,7,10): v.front(q-0,z,2,4,'stone',29); v.front(q,z+1,2,2,'win',29)
  v.front(7,G+12,2,3,'win',29)
  for y in(8,14,20,26): v.side(y,G+6,2,3,'win',13)
  # laag wit volume, middendeel springt naar voren
  def laag(x0,x1,y1,h):
    v.box(x0,9,G,x1,y1,G+h,'w1'); v.box(x0+1,9,G+h-1,x1-1,y1-1,G+h,'#B4BDCC')
    v.front(x0+1,G+1,x1-x0-2,h-5,'win',y1-1)
    for x in range(x0+1,x1,4): v.front(x,G+1,1,h-5,'white2',y1-1)
  laag(15,27,24,9); laag(45,59,24,9); laag(26,46,27,10)
  v.box(14,9,G,15,24,G+9,'w2')
  v.front(27,G+3,18,1,'white2',26); v.front(16,G+3,10,1,'white2',23); v.front(46,G+3,12,1,'white2',23)
  v.box(32,26,G+6,41,29,G+7,'steel2'); v.front(34,G,5,6,'dark',26); v.front(36,G,1,6,'steel',26)
  v.side(11,G+1,11,4,'win',58); 
  for y in(14,18): v.side(y,G+1,1,4,'white2',58)
  # vier holle witte schalen met scherpe randen ertussen, elk een andere hoogte
  for x0,x1,h,yb in((17,29,16,20),(29,42,19,22),(42,55,17,20)):
    n=x1-x0
    for x in range(x0,x1):
      t=(x-x0)/(n-1); d=int(round(3*np.sin(np.pi*t))); ye=yb-d
      c='w4' if t<.2 else 'w3' if t<.45 else 'w2' if t<.7 else 'w1'
      v.box(x,8,G+9,x+1,ye-1,G+11,'win'); v.box(x,8,G+11,x+1,ye,G+h,'w2')
      for z in range(G+11,G+h): v.p(x,ye-1,z,c); v.p(x,ye-2,z,c)
      v.box(x,8,G+h-1,x+1,ye-1,G+h,'#B4BDCC'); v.p(x,ye-1,G+h-1,'w1')
    v.box(x1-1,8,G+11,x1,yb,G+h,'w1')
  tree(v,5,33,6,'#D98B2B','#C4741D'); tree(v,54,31,8,'#D98B2B','#C4741D'); v.box(22,31,G,27,32,G+1,'wood'); return v
def boom(v,x,y,h):
  v.box(x,y,G,x+1,y+1,G+h,'wood')
  for a in range(-4,5):
    for b in range(-4,5):
      for k in range(-5,6):
        if a*a+b*b+k*k*.7<=15: v.p(x+a,y+b,G+h+k,'leaf2' if (a*2+b+k)%4==0 else 'leaf')
def alma3():
  v=V(60,36,34); ground(v,'grass','grass2')
  for i,x in enumerate(range(3,60,7)): boom(v,x,3+(i%2)*2,17+(i*5)%6)
  v.box(10,10,G,52,18,G+6,'#4A4F58','#3F444C')             # terugspringend gelijkvloers
  v.front(24,G+1,12,4,'lit',17); 
  for x in(27,31): v.front(x,G+1,1,4,'dark',17)
  def bak(x0,x1,y1,z0,h):
    v.box(x0,8,z0,x1,y1,z0+1,'beton'); v.box(x0,8,z0+1,x1,y1,z0+h,'glas'); v.box(x0,8,z0+h,x1,y1,z0+h+2,'beton','beton2')
    for x in range(x0,x1):
      for z in range(z0+1,z0+h):
        v.p(x,y1-1,z,'white2' if (x-x0)%4==0 or x==x1-1 else 'beton2' if z==z0+h-3 else 'glas2' if z>=z0+h-2 else ('lit' if z==z0+h-4 and (x-x0)%4==2 else 'glas'))
    for y in range(8,y1):
      for z in range(z0+1,z0+h): v.p(x1-1,y,z,'white2' if (y1-1-y)%4==0 else 'beton2' if z==z0+h-3 else 'glas')
    for x in range(x0+2,x1,8): v.box(x,y1-2,z0-2,x+1,y1,z0,'beton2')
  bak(1,11,17,G+4,6); bak(49,59,17,G+4,6); bak(9,20,20,G+5,8); bak(40,51,20,G+5,8); bak(18,42,24,G+7,11)
  for x in(11,20,28,36,48): v.box(x,20,G,x+1,21,G+7,'beton')
  for x in(20,39): v.box(x,23,G,x+1,24,G+7,'beton')
  v.box(32,24,G+6,42,25,G+9,'almablauw'); 
  for x in range(33,41,2): v.p(x,24,G+7,'white')
  v.box(34,12,G+20,37,15,G+23,'beton2'); v.box(27,14,G+20,28,15,G+22,'steel')
  for a in range(-2,3):
    for b in range(-2,3):
      if a*a+b*b<=5: v.p(27+a,15,G+23+b,'white')
  for x,y in((8,29),(26,31),(45,29)): v.box(x,y,G+1,x+6,y+2,G+2,'hout'); v.box(x,y+3,G,x+6,y+4,G+1,'wood'); v.p(x+1,y,G,'wood'); v.p(x+4,y,G,'wood')
  return v
def mtm():
  v=V(60,36,46); ground(v,'grass','grass2'); v.box(0,32,1,60,36,2,'cobble','cobble2')
  def vl(x0,y0,x1,y1):
    v.box(x0,y0,G,x1,y1,G+18,'brick','brick2')
    for z in(G+5,G+11,G+17):
      for x in range(x0,x1): v.p(x,y1-1,z,'stone')
      for y in range(y0,y1): v.p(x1-1,y,z,'stone')
    for z in(G+1,G+7,G+13):
      for x in range(x0+2,x1-2,4): v.front(x,z,2,3,'white' if z>G+1 else 'win',y1-1); v.p(x,y1-1,z+1,'win'); v.p(x+1,y1-1,z,'win'); v.p(x+1,y1-1,z+1,'win')
      for y in range(y0+2,y1-2,4): v.side(y,z,2,3,'white',x1-1); v.p(x1-1,y,z+1,'win'); v.p(x1-1,y+1,z,'win')
  vl(3,8,48,24); v.gable(3,8,48,24,G+18,10,'slate','slate2')
  for x in range(25,42,6): v.box(x,17,G+18,x+4,24,G+23,'stone'); v.front(x+1,G+19,2,3,'win',23); v.box(x,17,G+23,x+4,25,G+24,'slate2')
  v.box(5,17,G+18,9,24,G+23,'stone'); v.front(6,G+19,2,3,'win',23); v.box(5,17,G+23,9,25,G+24,'slate2')
  # trapgevel met krul en pinakel
  for x0 in(12,):
    for k,(a,b) in enumerate(((0,10),(0,10),(1,9),(1,9),(2,8),(2,8),(3,7),(3,7),(4,6),(4,6))): v.box(x0+a,22,G+18+k,x0+b,25,G+19+k,'brick','brick2'); v.p(x0+a,24,G+18+k,'stone'); v.p(x0+b-1,24,G+18+k,'stone')
    v.front(x0+4,G+20,2,4,'win',24); v.box(x0+4,23,G+28,x0+6,25,G+31,'stone'); v.box(x0,22,G+6,x0+10,25,G+18,'brick','brick2')
    for z in(G+7,G+13): 
      for q in(2,6): v.front(x0+q,z,2,4,'win',24)
    for z in(G+11,G+17): v.front(x0,z,10,1,'stone',24)
    v.box(x0,22,G,x0+10,25,G+6,'stone','stone2'); v.front(x0+3,G,4,5,'dark',24,True)
  # hoekpaviljoen met schilddak
  vl(42,5,57,28); v.pyr(41,8,58,28,G+18,13,'slate','slate2'); v.box(49,17,G+30,51,19,G+34,'stone')
  for q in(45,51): v.box(q,24,G+18,q+3,28,G+22,'white','stone'); v.p(q+1,27,G+19,'win'); v.p(q+1,27,G+20,'win'); v.box(q,24,G+22,q+3,28,G+23,'slate2')
  for y in(12,19): v.box(54,y,G+18,58,y+3,G+22,'white','stone'); v.p(57,y+1,G+20,'win'); v.box(54,y,G+22,58,y+3,G+23,'slate2')
  v.box(0,30,G,38,31,G+3,'brick2','brick'); v.box(0,30,G+3,38,31,G+4,'stone')
  for x in(5,28,35): tree(v,x,27,8,'#9DB84A','#87A33D')
  return v
def imec():
  v=V(60,36,70); ground(v,'grass','grass2'); v.box(0,31,1,60,36,2,'cobble','cobble2')
  def band(x0,y0,x1,y1,z0,z1):
    for z in range(z0,z1):
      g=(z-z0)%3==1; v.box(x0,y0,z,x1,y1,z+1,'zwart')
      if g:
        for x in range(x0,x1): v.p(x,y1-1,z,'glas2' if (x*7+z*3)%5 else '#A9CBE3')
        for y in range(y0,y1): v.p(x1-1,y,z,'glas2' if (y*5+z*3)%4 else '#A9CBE3')
  v.box(30,6,G,58,26,G+9,'#D8D5CB','#CBC8BD'); band(28,5,59,28,G+8,G+18)
  v.front(33,G,12,8,'dark',25)
  # toren: smalle voet, schuine overgang, brede top
  for z in range(G,G+18): v.box(10,8,z,28,24,z+1,'zwart','zwart2')
  band(11,8,28,24,G,G+16)
  for k in range(8): o=int(k*.9); z=G+16+k; v.box(11-o,8-min(o,5),z,28+min(o,6),24+min(o,5),z+1,'zwart2' if k%3 else 'glas2')
  band(4,3,34,29,G+24,G+60); v.box(9,8,G+60,29,24,G+63,'zwart2'); v.box(14,12,G+63,16,14,G+66,'steel')
  for x,y in((40,31),(48,30),(55,31)): tree(v,x,y,7,'#9DB84A','#87A33D')
  return v
def molen():
  v=V(60,36,40); ground(v,'grass','grass2'); v.box(26,24,1,60,34,2,'water'); v.box(26,28,1,60,29,2,'#A9D3EC')
  v.box(2,8,G,24,24,G+15,'orange','orange2'); v.gable(2,8,24,24,G+15,9,'slate','slate2')
  for z in(G+2,G+9):
    for x in(4,11,18): v.front(x,z,4,5,'stone',23); v.front(x+1,z+1,2,3,'win',23)
  v.front(9,G,1,1,'stone',23)
  for x in(7,15): v.box(x,17,G+15,x+4,24,G+20,'white2'); v.front(x+1,G+16,2,3,'win',23); v.box(x,17,G+20,x+4,25,G+21,'slate2')
  # molenvleugel met het hoge, uitwaaierende dak
  v.box(24,6,G,56,21,G+13,'orange','orange2'); v.box(24,20,G+4,56,21,G+13,'zand','stone2'); v.box(23,5,G+13,57,22,G+14,'white')
  for k in range(15): o=int(1+8*(k/15)**.8); v.box(24,5+o,G+14+k,56-k//4,22-o,G+15+k,'slate','slate2')
  for x,r_,z in((28,1,0),(37,1,0),(46,1,0),(33,5,6),(42,5,6)):
    y=22-r_; v.box(x,y-5,G+14+z,x+4,y,G+18+z,'white2'); v.front(x+1,G+15+z,2,2,'win',y-1); v.box(x,y-5,G+18+z,x+4,y+1,G+19+z,'slate2')
  for x in(27,31): v.front(x,G+8,2,3,'win',20)
  v.box(24,33,G,60,34,G+1,'stone2'); 
  for x in range(26,60,4): v.box(x,33,G+1,x+1,34,G+4,'dark')
  v.box(26,33,G+4,60,34,G+5,'dark')
  tree(v,57,4,12); tree(v,5,31,7); tree(v,16,32,6); return v
def tti():
  v=V(60,36,66); ground(v,'cobble','cobble2'); v.box(0,0,1,60,8,2,'grass','grass2')
  # machinehal: grijze plint, witte banden, hoge ramen met kleine ruiten
  def hal(x0,y0,x1,y1,h,hoog):
    v.box(x0,y0,G,x1,y1,G+h,'brick','brick2'); v.box(x0,y0,G,x1,y1,G+2,'#8E939C'); v.box(x0,y0,G+h,x1,y1,G+h+1,'white'); v.box(x0+1,y0+1,G+h,x1-1,y1-1,G+h+1,'#7C828E')
    for x in range(x0,x1):
      for z in hoog: v.p(x,y1-1,G+z,'white')
    for y in range(y0,y1):
      for z in hoog: v.p(x1-1,y,G+z,'white')
  def raam(x,z,w,h,y):
    for i in range(w):
      for j in range(h): v.p(x+i,y,z+j,'white' if i%3==0 and w>4 or j%4==3 else 'glas2' if (i+j)%5==0 else 'glas')
  def zraam(y,z,w,h,x):
    for i in range(w):
      for j in range(h): v.p(x,y+i,z+j,'white' if i%3==0 and w>4 or j%4==3 else 'glas')
  hal(4,9,40,23,15,(7,))
  for x in range(6,38,8): raam(x,G+8,7,6,22); raam(x,G+2,7,4,22)
  for x in range(5,40,8): v.box(x,22,G+2,x+1,24,G+15,'brick2')
  hal(38,6,57,27,21,(8,18))
  for x in(40,49): raam(x,G+9,7,9,26); v.front(x,G,7,6,'white',26); v.front(x+1,G+2,2,3,'glas',26); v.front(x+4,G+2,2,3,'glas',26)
  for y in(9,18): zraam(y,G+9,7,9,56); zraam(y,G+2,7,5,56)
  # lichtstraat op het lage dak
  v.box(8,13,G+16,36,18,G+18,'glas2','glas'); v.box(8,15,G+18,36,16,G+19,'white')
  # ronde schouw, naar boven smaller, met een witte voet
  cx,cy=17,28
  v.box(cx-4,cy-4,G,cx+5,cy+5,G+8,'brick','brick2'); v.box(cx-5,cy-5,G+8,cx+6,cy+6,G+9,'white')
  for z in range(G+9,G+60):
    R=3.3-1.5*(z-G-9)/51
    for a in range(-4,5):
      for b in range(-4,5):
        if a*a+b*b<=R*R+.4: v.p(cx+a,cy+b,z,'dark' if z>=G+58 else '#D9B79B' if (z-G)%6==0 else ('brick' if (a+b+z)%4 else 'brick2'))
  # het vliegwiel uit de hal, op het plein
  v.box(35,31,G,46,34,G+1,'almablauw')
  for a in range(-5,6):
    for b in range(-5,6):
      q=(a*a+b*b)**.5
      if 3.8<=q<=5.2 or (q<3.8 and (a==0 or b==0)): v.p(40+a,32,G+6+b,'zwart2')
  tree(v,55,32,7,'#9DB84A','#87A33D'); tree(v,5,32,6); return v
C.update(wtkbeton='#D3CFC3',wtkbeton2='#C4C0B3',ijzer='#47564E',ijzer2='#627269',biels='#6B6045',biels2='#5A5039')
def wiel(v,cx,y,cz,r,tanden,spaken=0):
  """Een tandwiel rechtop langs x: velg, tanden, naaf en spaken."""
  for a in range(-r-1,r+2):
    for b in range(-r-1,r+2):
      q=(a*a+b*b)**.5; t=math.atan2(b,a); m=t-round(t/(math.pi/3))*(math.pi/3)
      if r-1<=q<=r or (r<q<=r+1 and int((t+math.pi)/(2*math.pi)*tanden*2)%2==0): v.p(cx+a,y,cz+b,'ijzer')
      elif q<=1.5: v.p(cx+a,y,cz+b,'ijzer2')
      elif spaken and q<r-1 and q*abs(math.sin(m))<=.7: v.p(cx+a,y,cz+b,'ijzer')
def wtk():
  """Werktuigkunde, Celestijnenlaan 300: een betonnen blok van vijf verdiepingen met dubbele ramen
  tussen betonnen stijlen en banden, de kop met het FabLab op het gelijkvloers, een bakstenen
  trappentoren die erboven uitsteekt, ervoor de lage aula's in baksteen met een lint donkere ramen,
  achteraan de witte uitbreiding met haar grijze toren, en op het gras voor de kop het tandwiel op
  twee stapels dwarsliggers."""
  C.update(wtkbr='#B9705A',wtkbr2='#AA634E')
  v=V(60,36,42); ground(v,'grass','grass2')
  # de Celestijnenlaan vooraan, met een fietspad, en het pad naar de kop
  v.box(0,33,1,60,36,2,'cobble','cobble2'); v.box(0,31,1,60,33,2,'#C5694F')
  v.box(46,26,1,60,31,2,'path'); v.box(44,14,1,48,31,2,'path')

  # ── achteraan links: de witte uitbreiding met de grijze toren
  v.box(0,1,G,7,13,G+22,'w2','w3')
  for z in range(G+3,G+21,5):
    for y in range(2,12): v.p(6,y,z,'glas' if y%3 else 'zwart'); v.p(6,y,z+1,'glas2' if y%3 else 'zwart')
  v.box(0,1,G+22,7,13,G+23,'w3')
  v.box(1,2,G,5,7,G+30,'#5B6475','#535C6C'); v.box(1,2,G+30,5,7,G+31,'#7C828E')

  # ── het betonnen blok: vijf verdiepingen op een terugwijkend gelijkvloers
  X0,Y0,X1,Y1=6,2,47,13; T=G+5+5*5
  v.box(X0,Y0,G,X1,Y1,T,'wtkbeton','wtkbeton2'); v.box(X0,Y0,T,X1,Y1,T+1,'wtkbeton2'); v.box(X0+1,Y0+1,T,X1-1,Y1-1,T+1,'#7C828E')
  def gevel(langs,at,u0,u1,z0):
    """Een verdieping: een betonnen band van 2 en daarboven ramen van 3, per travee van 5 twee ramen."""
    for u in range(u0,u1):
      k=(u-u0)%5
      for j in range(3):
        c='wtkbeton2' if k==0 else ('zwart' if k==3 else ('glas2' if j==2 else 'glas'))
        if langs=='x': v.p(u,at,z0+2+j,c)
        else: v.p(at,u,z0+2+j,c)
  for k in range(5):
    z=G+5+5*k; gevel('x',Y1-1,X0+1,X1-1,z); gevel('y',X1-1,Y0+1,Y1-1,z)
    v.box(X0,Y1-1,z,X1,Y1+1,z+1,'wtkbeton')                                  # de lijst steekt een blokje uit
    v.box(X1-1,Y0,z,X1+1,Y1+1,z+1,'wtkbeton')
  # het gelijkvloers wijkt terug achter kolommen; aan de kop het FabLab achter donker glas
  v.a[X0+1:X1-1,Y1-2:Y1,G:G+5]=0; v.a[X1-2:X1,Y0+1:Y1-1,G:G+5]=0
  for x in range(X0+1,X1-2):
    for z in range(G,G+5): v.p(x,Y1-3,z,'wtkbeton2' if (x-X0)%5==0 or z==G+4 else 'glas')
  for y in range(Y0+1,Y1-2):
    for z in range(G,G+5): v.p(X1-3,y,z,'zwart' if (y-Y0)%3==0 or z==G+4 else 'glasd')
  for x in range(X0,X1,10): v.box(x,Y1-1,G,x+1,Y1,G+5,'wtkbeton2')
  for y in (Y0,Y0+5,Y1-1): v.box(X1-1,y,G,X1,y+1,G+5,'wtkbeton2')
  v.box(X1-1,Y1-1,G+3,X1,Y1,G+4,'almablauw')                                  # het blauwe bordje "300"
  for x,y in ((14,5),(26,5)): v.box(x,y,T+1,x+5,y+4,T+3,'steel','steel2')
  for x in range(31,45,3): v.box(x,4,T+1,x+2,11,T+2,'#5B6475')                 # zonnepanelen

  # ── de trappentoren in baksteen, hoger dan het blok, met een smalle strook ramen
  tx0,ty0,tx1,ty1,TT=36,10,42,17,T+5
  v.box(tx0,ty0,G,tx1,ty1,TT,'wtkbr','wtkbr2'); v.box(tx0,ty0,TT,tx1,ty1,TT+1,'wtkbeton')
  for z in range(G+6,TT-2,5):
    v.box(tx1-1,ty0+1,z,tx1,ty0+4,z+3,'zwart'); v.box(tx1-1,ty0+2,z+1,tx1,ty0+4,z+3,'glas')
    v.box(tx1-1,ty0+1,z+3,tx1,ty0+4,z+5,'wtkbeton')
  v.box(tx1-1,ty1-3,G,tx1,ty1-1,G+4,'dark')                                    # de deur

  # ── de aula's: laag, in baksteen, met een lint donkere ramen en een betonnen rand
  ax0,ay0,ax1,ay1,AT=2,13,36,28,G+12
  v.box(ax0,ay0,G,ax1,ay1,AT,'wtkbr','wtkbr2'); v.box(ax0,ay0,AT-1,ax1,ay1+1,AT+1,'wtkbeton')
  v.box(ax0+1,ay0+1,AT,ax1-1,ay1-1,AT+1,'#7C828E')
  for x in range(ax0+1,ax1-1):
    for z in range(G+6,G+10):
      if (x-ax0)%9: v.p(x,ay1-1,z,'zwart' if (x-ax0)%3==0 else 'glasd')
  for y in range(ay0+1,ay1-1):
    for z in range(G+6,G+10):
      if (y-ay0)%7: v.p(ax1-1,y,z,'zwart' if (y-ay0)%3==0 else 'glasd')
  # de ingangen van auditorium A, B en C: glas onder een wit bord
  for x in (9,20):
    v.box(x,ay1-1,G,x+4,ay1,G+5,'glas'); v.box(x+1,ay1-1,G,x+2,ay1,G+4,'zwart')
    v.box(x,ay1-1,G+6,x+4,ay1,G+10,'w1'); v.box(x+1,ay1-1,G+7,x+3,ay1,G+9,'zwart')
  v.box(12,17,AT,20,23,AT+2,'steel','steel2')

  # ── op het gras voor de kop: het tandwiel, rechtop naar de straat gekeerd
  def wiel(x,cy,cz,r,tanden,spaken=0):
    for a in range(-r-1,r+2):
      for b in range(-r-1,r+2):
        q=(a*a+b*b)**.5; t=math.atan2(b,a); m=t-round(t/(math.pi/3))*(math.pi/3)
        if r-1<=q<=r or (r<q<=r+1 and int((t+math.pi)/(2*math.pi)*tanden*2)%2==0): v.p(x,cy+a,cz+b,'ijzer')
        elif q<=1.5: v.p(x,cy+a,cz+b,'ijzer2')
        elif spaken and q<r-1 and q*abs(math.sin(m))<=.7: v.p(x,cy+a,cz+b,'ijzer')
  for y0 in (16,27):
    for k in range(5):
      if k%2: v.box(51,y0,G+k,55,y0+3,G+k+1,'biels')
      else: v.box(51,y0,G+k,52,y0+3,G+k+1,'biels2'); v.box(54,y0,G+k,55,y0+3,G+k+1,'biels2')
  v.box(51,16,G+5,55,30,G+6,'ijzer','ijzer2')
  wiel(54,24,G+12,6,14,6); wiel(53,19,G+9,2,6)
  v.box(52,18,G+8,55,22,G+11,'ijzer2'); v.box(51,24,G+12,55,25,G+13,'steel2')

  # ── fietsen aan een rek, jonge bomen en een lantaarn
  v.box(4,29,G,36,30,G+1,'steel2')
  for i,x in enumerate(range(5,36,3)):
    k=('red','almablauw','dark','gold','white2','red','almablauw','dark','gold','white2','red')[i]
    v.p(x,29,G,'dark'); v.p(x,31,G,'dark'); v.p(x,30,G+1,k); v.p(x,29,G+1,k); v.p(x,31,G+1,'dark')
  tree(v,49,8,9,'#9DB84A','#87A33D'); tree(v,57,5,8); tree(v,41,25,7,'#9DB84A','#87A33D'); tree(v,58,32,7,'#9DB84A','#87A33D')
  v.box(47,22,G,48,23,G+11,'steel2'); v.box(46,22,G+11,49,23,G+12,'steel')
  return v
NW=dict(tti=tti,cba=cba,alma3=alma3,mtm=mtm,imec=imec,molen=molen,wtk=wtk); M.update(NW)
if __name__=='__main__':
  sc=6; s=Image.new('RGB',(2400,1400),'#FFD23F')
  for k,(n,f) in enumerate(NW.items()):
    i=iso(f()); i=i.crop(i.getbbox()); i=i.resize((i.width*sc,i.height*sc),0); s.paste(i,(k%4*600,k//4*700+(690-i.height)),i)
  s.save('sheet4.png')
