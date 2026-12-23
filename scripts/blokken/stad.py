"""Vijfentwintig Leuvense gebouwen erbij (december 2026), uit de schetsen op
https://claude.ai/artifact/TQVPq7Kgc3N9Sqjj5D4foK, en op 20 december 2026 Thomas Morus.

Nagetekend naar foto's, luchtfoto's, Street View en plannen, elk op het gewone perceel van
60 bij 36. Ze staan los van de andere modellen, met hun eigen kleuren: `nzwart` is dieper dan
het `zwart` van het verkeer, en dat laatste blijft wat het was.
"""
import math
from campus import *
from groot import W, vlak, bol

C.update(nzwart='#1A1C22',nzwart2='#2A2A2E',asfalt='#7C8393',asfalt2='#757C8C',huid='#E9B58F',huid2='#8A5A3C',
  haar='#5A3B26',been='#33415F',kade='#B7A98A',klinker='#CFC3A4',klinker2='#C3B696',
  piste='#C4523B',piste2='#B84A34',geel='#FFD400',turkoois='#2BB3B1',donkerglas='#2F4466',pan='#AE5F48',
  pan2='#9F5641',grijsraam='#4A5260',bbrown='#8A5A3E',bbrown2='#7C4F35',witgevel='#F2F1EC',witgevel2='#E2E0D8',
  leien='#4B5266',leien2='#3F4659',schoorsteen='#C98E7A',schoorsteen2='#B97E6A',raamgrijs='#5E6B80',
  raamkader='#D9D5CA',deurgroen='#3FA59A',tartan='#C9473A',tartan2='#BB3F33',kunstgras='#4FA04A',kunstgras2='#479443',
  schort='#A9AAA6',schort2='#9E9F9B',roest='#7B4A2E',hhbaks='#A4553C',hhbaks2='#954B34',bhgrijs='#C6CACF',
  bhgrijs2='#B5BAC0',bhdak='#4E535C',bhdak2='#454A52',wig='#545A66',wig2='#4A505B',roze='#C9A097',roze2='#BC938A',
  leipris='#55585E',leipris2='#4B4E54',gtsteen='#B3B7BF',gtsteen2='#A7ABB4',valksteen='#E6DCC3',valksteen2='#D8CDB1',
  agbaks='#B0613F',agbaks2='#A15739',agband='#D9CDB0',lijnbaks='#C2502F',lijnbaks2='#B4472A',tegel='#7F8AA0',
  tegel2='#6F7A90',tegel3='#9099AE',busblauw='#3B7DD8',mdoranje='#D8955E',mdoranje2='#CB8752',mdgrijs='#C7CCD4',
  mdgrijs2='#B6BCC6',lmbaks='#A9503A',lmbaks2='#9B4733',hvbaks='#B4503A',hvbaks2='#A44732',hvblauw='#2E5DA8',
  ruwbeton='#BBB3A6',ruwbeton2='#9C9487',silo='#DCDDD8',silo2='#C9CAC5',glaswand='#8FB5AE',glaswand2='#7BA39C',
  hal5baks='#8A4733',hal5baks2='#7C3F2D',hal5dak='#6E6A6A',ctdonker='#4E4440',ctdonker2='#463C38',lamel='#D5DADF',
  spbaks='#B5462F',spbaks2='#A63F2A',waaidak='#2F3445',waaidak2='#282C3B',taxus='#2F6B3A',taxus2='#285C32',
  rklinker='#A8604C',rklinker2='#9B5745',mmsteen='#D9D6CE',mmsteen2='#C8C4BA',mpsteen='#DCD3BE',mpsteen2='#CEC4AD',
  beeld='#C9CCCF',beeld2='#B5B9BD',valkbaks='#8C4636',valkbaks2='#7E3F30',platdak='#A3A7AD',platdak2='#979BA1',
  ijsglas='#BFD9E2',ijsglas2='#A9C8D3',creme='#E6D7B0',hvdak='#6E5F5A',hvdak2='#62544F',lamel2='#BCC3CB',
  pausdak='#7D838C',pausdak2='#737981',valkrand='#BFAE8E',kapdonker='#8A9099',kapdonker2='#7E848D',silo3='#B4B5B0',
  galerij='#5A4033',galerij2='#4E372C',shed='#8E949C',shed2='#7E848C',lamel3='#D8DDE2',lpan='#B4604C',lpan2='#A3563F',
  eraam='#69717A',latje='#B4BAC1',latje2='#A3A9B0',latraam='#6C7480',graniet='#7E4A42',graniet2='#6F4039',
  natsteen='#C9C9C4',natsteen2='#BBBBB6',blauwglas='#3E6FA8',cilinder='#5F666F',cilinder2='#4D535B',
  lichtcil='#C3C8CE',lichtcil2='#B3B8BE',etiket='#C8322E',goud='#D9A43A',oranjerood='#D2603F',oranjerood2='#BE5536',
  redkader='#C23B3B',waaibruin='#6B4A3A',deurhout='#7A5C48',glasreling='#C9DCE3',lichtkoper='#9FCBB8',
  lichtkoper2='#86B5A1',ruwbeton3='#B0A89B',eraam2='#4C5157',ruwbeton4='#C9C2B6',koperrand='#B86F45',ebgr='#A2998A',
  ebgr2='#958C7E',ebgr3='#8A8173',leidonker='#3E434C',lintglas='#647E97')

def zadel(v,x0,y0,x1,y1,z,h,muur,muur2=None,dak='slate',dak2='slate2',axis='x'):
  """Een zadeldak met de topgevels dicht."""
  v.gable(x0,y0,x1,y1,z,h,dak,dak2,axis); n=(y1-y0) if axis=='x' else (x1-x0)
  for k in range(h):
    o=int(k*(n/2)/h)
    if axis=='x':
      for x in(x0,x1-1): v.box(x,y0+o+1,z+k,x+1,y1-o-1,z+k+1,muur,muur2)
    else:
      for y in(y0,y1-1): v.box(x0+o+1,y,z+k,x1-o-1,y+1,z+k+1,muur,muur2)

def wagen(v,x,y,c,lang=7,as_='x'):
  if as_=='x': v.box(x,y,G,x+lang,y+3,G+2,c); v.box(x+2,y,G+2,x+lang-2,y+3,G+3,'win')
  else: v.box(x,y,G,x+3,y+lang,G+2,c); v.box(x,y+2,G+2,x+3,y+lang-2,G+3,'win')

def mens(v,x,y,c,haar='haar'):
  v.p(x,y,G,'been'); v.p(x,y,G+1,c); v.p(x,y,G+2,'huid'); v.p(x,y,G+3,haar)

def lerkeveld():
  """Het Jezuïetenhuis op Lerkeveld, uitgemeten op een luchtfoto en zo gedraaid dat de lange rug langs
  x loopt en de Waversebaan met het rondpunt vooraan ligt. Links twee L-vormen: helemaal links de lange vleugel met
  het stuk dat naar de rug loopt, en in het midden de collegevleugel die naar de straat loopt en daar naar het
  rondpunt draait. Rechts drie rechte stukken naast elkaar: de vleugel achteraan, de dikke vleugel met twee daken in
  het midden, en het korte blok vooraan. Achter de rug de vierkante Jezuïetenkerk, en op de knik het torentje met
  zijn lichtgroene koperen dak."""
  v=V(60,36,40); ground(v,'grass','grass2')
  def vl(x0,y0,x1,y1,h,axis,c='brick',c2='brick2'):
    v.box(x0,y0,G,x1,y1,G+h,c,c2); v.box(x0,y0,G,x1,y1,G+1,'bbrown2')
    n=(y1-y0) if axis=='x' else (x1-x0)
    zadel(v,x0,y0,x1,y1,G+h,max(2,(n+1)//2),c,c2,'lpan','lpan2',axis)
    for z in range(G+2,G+h-1,3):
      rij(v,'v',y1-1,x0+1,x1-1,z,1,2,2,'win','stone'); rij(v,'r',x1-1,y0+1,y1-1,z,1,2,2,'win','stone')
  # de straat met het rondpunt, paden en het tennisveld
  v.box(0,34,1,60,36,2,'asfalt','asfalt2')
  for x in range(34,46):
    for y in range(29,36):
      d=math.hypot(x+.5-40,y+.5-33)
      if d<=3.8: v.p(x,y,1,'path' if d>1.6 else 'grass2')
  v.box(25,19,1,42,30,2,'grass','grass2')
  for k in range(16): v.box(25+k,20+k*10//16,1,26+k,21+k*10//16,2,'path')
  v.box(7,7,1,17,13,2,'piste2')
  for x in range(7,17): v.p(x,10,1,'white')
  for y in range(7,13): v.p(7,y,1,'white'); v.p(16,y,1,'white')
  # achteraan: de kerk en de vleugel rechtsachter
  v.box(27,3,G,36,13,G+13,'brick','brick2'); v.box(27,3,G,36,13,G+1,'bbrown2')
  zadel(v,27,3,36,13,G+13,5,'brick','brick2','lpan','lpan2','y')
  for x in(29,31,33): v.front(x,G+3,1,8,'glasd',12)
  v.box(30,13,G,33,14,G+8,'brick','brick2')
  vl(44,0,49,14,10,'y')
  # de lange rug
  vl(20,14,58,18,11,'x')
  # links: de twee L-vormen
  vl(1,5,5,26,10,'y'); vl(5,15,20,19,8,'x')
  vl(20,18,24,32,10,'y'); vl(17,31,35,34,9,'x')
  # rechts: de dikke vleugel met twee daken en het korte blok ervoor
  vl(43,18,47,29,10,'y'); vl(47,18,51,29,10,'y')
  vl(47,28,56,32,9,'x')
  # het torentje op de knik
  tx,ty=23,17
  v.box(tx,ty,G,tx+4,ty+4,G+17,'brick','brick2'); v.box(tx-1,ty-1,G+17,tx+5,ty+5,G+18,'stone')
  for q in(1,2): v.front(tx+q,G+13,1,3,'dark',ty+3); v.side(ty+q,G+13,1,3,'dark',tx+3)
  v.pyr(tx,ty,tx+4,ty+4,G+18,4,'lichtkoper','lichtkoper2'); v.box(tx+1,ty+1,G+22,tx+3,ty+3,G+24,'lichtkoper2')
  for x,y,h in((10,27,8),(3,31,7),(38,8,9),(54,7,9),(57,24,8),(14,30,7)): tree(v,x,y,h)
  for x,c in((50,'white'),(53,'red')): wagen(v,x,34,c,5,'x')
  for x,y,c in((30,26,'red'),(35,24,'#1F5FAE'),(39,29,'gold')): mens(v,x,y,c)
  return v

def bioscience():
  """Het Leuven BioScience Centre op Arenberg, naar de foto's: twee dikke witte vleugels even hoog, in een stompe hoek,
  met de binnenkant van de knik naar de kijker. Rechts de lange vleugel, links de kortere die schuin naar voren komt.
  Op beide vleugels hetzelfde raster van staande ramen, een deel met bruine luiken; in de knik vlakken glas op enkele
  lagen, en ervoor het plein met de afrit, de zwarte relingen en de trap."""
  v=V(60,36,52); ground(v,'grass','grass2')
  kx,ky,D,Dw=23,15,12,12
  top=G+38
  v.box(kx-10,ky,1,60,36,2,'tegel','tegel2')
  occ=set()
  for x in range(60):
    for y in range(36):
      xf=kx-(y-ky)/2
      if x>=kx and ky-D<=y<ky: occ.add((x,y))
      elif y>=ky-D and xf-Dw<=x+.5<xf: occ.add((x,y))
  for (x,y) in occ: v.box(x,y,G,x+1,y+1,top,'w1','w2'); v.p(x,y,top,'platdak')
  import random as _r; rr=_r.Random(7)
  luik={}
  def raam(key,z):
    if key not in luik: luik[key]=rr.random()<0.35
    return '#8A6E58' if luik[key] and (z-G)%3==1 else 'grijsraam'
  for (x,y) in occ:
    fy=(x,y+1) not in occ; fx=(x+1,y) not in occ
    rechts=x>=kx and y<ky
    for z in range(G+2,top-1):
      if (z-G)%3==0: continue
      if rechts:
        if fy and not fx and x%2==0: v.p(x,y,z,raam(('r',x,(z-G)//3),z))
        if fx and not fy and y%2==0: v.p(x,y,z,raam(('e',y,(z-G)//3),z))
      elif fx and not fy: v.p(x,y,z,raam(('l',y,(z-G)//3),z))
      elif fy and not fx and y==35 and x%2==0: v.p(x,y,z,raam(('k',x,(z-G)//3),z))
  v.box(48,6,top+1,54,10,top+3,'w4','w3')
  for z0,h,w in((G,6,4),(G+12,5,3),(G+21,4,3),(G+29,5,2)):
    for x in range(kx-w-2,kx+w):
      for y in range(ky-2,ky+w+1):
        if (x,y) in occ and ((x,y+1) not in occ or (x+1,y) not in occ):
          for z in range(z0,min(z0+h,top)): v.p(x,y,z,'steel2' if (z-z0)%3==2 else 'glas')
  ax=kx+1
  for k in range(9): v.box(ax,ky+1+k,0,ax+5,ky+2+k,1,'beton2')
  for y in range(ky+1,ky+10):
    for x in(ax-1,ax+5):
      v.p(x,y,1,'stone2'); v.p(x,y,G-1+(y%2),'dark'); v.p(x,y,G+(y%2),'dark')
  for k in range(5): v.box(ax+7,ky+1+k*2,1,ax+12,ky+3+k*2,G+1-(k%2),'stone2')
  for x,y in((50,28),(56,22),(44,32),(57,33)): tree(v,x,y,8)
  for x,y,c in((ax+2,ky+6,'red'),(ax+9,ky+9,'#1F5FAE')): mens(v,x,y,c)
  return v

def chemtech():
  """Leuven Chem&Tech op Arenberg (SVR-Architects), naar de foto's: één lang volume van vijf lagen in donkere
  grijsbruine baksteen met rijen ramen en een lichtgrijs plat dak. De kopgevel zit achter een scherm van
  horizontale latjes in een dunne witte kader die opzij en boven uitsteekt: tussen de latjes zie je de stroken ramen
  erachter. Eronder een teruggezet glazen gelijkvloers op slanke kolommen."""
  v=V(60,36,40); ground(v,'grass','grass2'); v.box(0,31,1,60,36,2,'asfalt','asfalt2')
  X0,X1,Y0,Y1,H=2,50,8,24,24
  v.box(X0,Y0,G,X1,Y1,G+H,'ctdonker','ctdonker2'); v.box(X0,Y0,G+H,X1,Y1,G+H+1,'platdak','platdak2')
  for z in range(G+3,G+H-2,4):
    for x in range(X0+2,X1-3,5): v.box(x,Y1-1,z,x+3,Y1,z+2,'raamgrijs')
  # gelijkvloers onder het scherm: teruggezet glas op kolommen
  for y in range(Y0,Y1):
    for z in range(G,G+5):
      for xx in(X1-1,X1-2): v.a[xx,y,z]=0
  v.box(X1-3,Y0+1,G,X1-2,Y1-1,G+5,'donkerglas')
  for y in range(Y0+1,Y1-1,4): v.box(X1-1,y,G,X1,y+1,G+5,'white')
  # het scherm: een witte kader, en daarin latjes met de ramen erachter
  for y in range(Y0-1,Y1+1):
    for z in range(G+5,G+H+2):
      kader=y in(Y0-1,Y1) or z in(G+H+1,G+5)
      if kader: v.p(X1,y,z,'white'); continue
      r=(z-G-6)%4
      c='latraam' if r in(1,2) else ('latje' if r==0 else 'latje2')
      v.p(X1,y,z,c)
  for x,y in((6,29),(30,30),(56,30),(57,10)): tree(v,x,y,9)
  return v

def kunstveld(v,x0,y0,x1,y1):
  v.box(x0,y0,1,x1,y1,2,'kunstgras','kunstgras2',1)
  for x in range(x0,x1): v.p(x,y0,1,'white'); v.p(x,y1-1,1,'white')
  for y in range(y0,y1): v.p(x0,y,1,'white'); v.p(x1-1,y,1,'white'); v.p((x0+x1)//2,y,1,'white')
  cx,cy=(x0+x1)//2,(y0+y1)//2
  for x in range(cx-4,cx+5):
    for y in range(cy-4,cy+5):
      if 3.2<=math.hypot(x-cx,y-cy)<=4.1: v.p(x,y,1,'white')

def atletiek():
  """De atletiekpiste van Sportkot (Universitair Sportcentrum, Heverlee), naar de luchtfoto's: een ovale piste in
  rode tartan met witte banen rond een kunstgrasveld, aan de ene kant een klein voetbalveldje, aan de andere de rode
  D met de zandbak. Lichtmasten, en errond enkel bomen; geen tribune."""
  v=V(60,36,34); ground(v,'grass','grass2')
  cx,cy,R,L=30,17.5,16.8,12                                                       # rechte stukken van cx-L tot cx+L
  def d(x,y):
    dx=max(0,abs(x+.5-cx)-L); return math.hypot(dx,y+.5-cy)
  for x in range(60):
    for y in range(36):
      r=d(x,y)
      if r<=R-5.2: v.p(x,y,1,'schort')
      elif r<=R: v.p(x,y,1,'white' if abs(r-(R-5.2))<.5 else ('tartan2' if (x+y)%5==0 else 'tartan'))
  kunstveld(v,15,7,44,28)
  kunstveld(v,8,13,15,23)
  for x in range(44,54):
    for y in range(7,29):
      if d(x,y)<=R-5.2: v.p(x,y,1,'tartan')
  v.box(47,9,1,52,12,2,'zand' if 'zand' in C else 'path')
  v.box(48,17,G,51,20,G+2,'white','white2'); v.box(49,18,G+2,50,19,G+3,'white')
  for x in(15,43): v.box(x,16,G,x+1,19,G+3,'white')
  for x in range(16,44,2): v.p(x,8,1,'kunstgras2'); v.p(x,26,1,'kunstgras2')                    # doelen
  for (x,y) in((2,1),(57,1),(2,34),(57,34)): 
    v.box(x,y,G,x+1,y+1,G+24,'steel','steel2'); v.box(x-1,y,G+24,x+2,y+1,G+26,'white','white2')
  for x,y,h in((1,10,10),(1,25,9),(58,11,10),(58,24,9),(9,1,9),(50,1,10),(9,34,9),(50,34,10)): tree(v,x,y,h)
  for x,y,c in((24,32,'red'),(36,2,'#1F5FAE'),(28,17,'gold'),(33,18,'white')): mens(v,x,y,c)
  return v

def spoor(v,x0,x1,y):
  v.box(x0,y,1,x1,y+4,2,'#8A7F6E'); v.box(x0,y,G,x1,y+1,G+1,'rail'); v.box(x0,y+3,G,x1,y+4,G+1,'rail')
  for x in range(x0,x1,2): v.box(x,y,1,x+1,y+4,2,'wood')

def heverlee():
  """Station Heverlee, naar de foto's: één gebouw evenwijdig aan het spoor in rode baksteen met dunne crème banden en
  een rij ruitjes onder de dakrand. Links een huis van twee lagen, drie ramen breed, met een zadeldak langs het spoor en
  een kleine dwarse topgevel; rechts de hogere wachtzaal van één laag met een eigen topgevel met een oculus. Witte
  boeiboorden, hoge blauwe deuren en ramen met een rondboog, en langs het perron een doorlopende luifel op dunne
  gietijzeren kolommen. Ervoor het perron, de sporen en de bovenleiding."""
  v=V(60,36,40); ground(v,'grass','grass2')
  v.box(0,21,1,60,26,2,'perron' if 'perron' in C else 'cobble'); v.box(0,25,G-1,60,26,G,'white')
  spoor(v,0,60,27); spoor(v,0,60,31)
  def banden(x0,y0,x1,y1,zs):
    for z in zs: v.box(x0,y1-1,z,x1,y1,z+1,'creme'); v.box(x1-1,y0,z,x1,y1,z+1,'creme')
  def ruitjes(x0,y0,x1,y1,z):
    for x in range(x0,x1): v.p(x,y1-1,z,'creme' if x%2 else 'hvbaks2')
    for y in range(y0,y1): v.p(x1-1,y,z,'creme' if y%2 else 'hvbaks2')
  # het huis van twee lagen
  A0,A1=6,22
  v.box(A0,7,G,A1,19,G+16,'hvbaks','hvbaks2'); v.box(A0,7,G,A1,19,G+1,'stone2'); banden(A0,7,A1,19,(G+4,G+8,G+14)); ruitjes(A0,7,A1,19,G+15)
  for x in(A0+2,A0+7,A0+12): v.front(x,G+1,2,5,'hvblauw' if x==A0+7 else 'raamgrijs',18,True); v.front(x,G+9,2,5,'raamgrijs',18,True)
  zadel(v,A0,7,A1,19,G+16,6,'hvbaks','hvbaks2','hvdak','hvdak2','x')
  for k in range(6): v.p(A1-1,7+k,G+16+k,'white'); v.p(A1-1,18-k,G+16+k,'white')
  m=(A0+A1)//2
  for k in range(4):
    v.box(m-3+k,17,G+16+k,m+3-k,19,G+17+k,'hvbaks','hvbaks2'); v.p(m-3+k,18,G+16+k,'white'); v.p(m+2-k,18,G+16+k,'white')
  v.box(m-1,18,G+17,m+1,19,G+19,'raamgrijs')
  for x in(A0+3,A1-4): v.box(x,9,G+19,x+2,11,G+25,'hvbaks2')
  # de wachtzaal van één hoge laag
  B0,B1=22,52
  v.box(B0,8,G,B1,18,G+10,'hvbaks','hvbaks2'); v.box(B0,8,G,B1,18,G+1,'stone2'); banden(B0,8,B1,18,(G+5,)); ruitjes(B0,8,B1,18,G+9)
  for x in range(B0+2,B1-2,4): v.front(x,G+1,2,6,'hvblauw' if (x//4)%2 else 'raamgrijs',17,True)
  zadel(v,B0,8,B1,18,G+10,5,'hvbaks','hvbaks2','hvdak','hvdak2','x')
  for k in range(5): v.p(B1-1,8+k,G+10+k,'white'); v.p(B1-1,17-k,G+10+k,'white')
  for y in range(9,17):
    for z in range(G+9,G+16):
      dd=math.hypot(y+.5-13,z+.5-(G+12.5))
      if dd<=2.6: v.p(B1-1,y,z,'creme' if dd>1.5 else 'dark')
  for y in range(10,17,3): v.side(y,G+2,1,5,'raamgrijs',B1-1)
  # een laag aanbouwtje links
  v.box(1,10,G,A0,18,G+6,'hvbaks','hvbaks2'); v.box(1,10,G+6,A0,18,G+7,'leien2')
  # de luifel langs het perron
  for x in range(A0+2,B1):
    if x>=B0:
      for k,y in enumerate((18,19,20,21,22)): v.p(x,y,G+7-k//2,'platdak2' if k%2 else 'platdak')
  for x in range(B0+1,B1,4):
    v.box(x,22,G,x+1,23,G+5,'dark'); v.p(x,21,G+5,'dark')
  for x in(2,57): v.box(x,26,G,x+1,27,G+16,'steel2'); v.box(x,26,G+15,x+1,32,G+16,'steel2')
  for x,y,c in((16,23,'red'),(34,24,'#1F5FAE'),(44,23,'gold')): mens(v,x,y,c)
  return v

def lantaarn(v,x,y,h=8): v.box(x,y,G,x+1,y+1,G+h,'dark'); v.p(x,y,G+h,'lit')

def dakkapel(v,f,at,u,z):
  """Een witte dakkapel met een venster en een puntje lei, op de voorkant ('v', y=at) of de rechterkant ('r', x=at)."""
  if f=='v':
    v.box(u,at-2,z,u+3,at+1,z+3,'witgevel','witgevel2'); v.box(u+1,at,z,u+2,at+1,z+2,'raamgrijs')
    v.box(u,at-2,z+3,u+3,at+1,z+4,'witgevel2'); v.box(u+1,at-2,z+4,u+2,at+1,z+5,'witgevel2')
  else:
    v.box(at-2,u,z,at+1,u+3,z+3,'witgevel','witgevel2'); v.box(at,u+1,z,at+1,u+2,z+2,'raamgrijs')
    v.box(at-2,u,z+3,at+1,u+3,z+4,'witgevel2'); v.box(at-2,u+1,z+4,at+1,u+2,z+5,'witgevel2')

def heilighart():
  """Het Heilig Hartinstituut in Heverlee (neogotiek, rond 1900), naar de foto vanuit de tuin: een lange vleugel van drie
  lagen in rode baksteen met witte stenen banden, een leien dak met witte dakkapellen en schouwen, en twee
  puntgevels die naar voren komen: links de hoge met het grote spitsboogvenster, een beeld in een nis, een kruis
  en de inkom eronder, rechts een kleinere. Ervoor de tuin met kegelvormig gesnoeide taxussen."""
  v=V(60,36,46); ground(v,'grass','grass2')
  X0,X1,Y0,Y1,H=2,58,6,17,15
  v.box(X0,Y0,G,X1,Y1,G+H,'hhbaks','hhbaks2')
  for z in(G+1,G+5,G+10): v.box(X0,Y1-1,z,X1,Y1,z+1,'stone'); v.box(X1-1,Y0,z,X1,Y1,z+1,'stone')
  for z in(G+2,G+6,G+11):
    for x in range(X0+2,X1-2,4): v.front(x,z,1,3,'raamgrijs',Y1-1); v.front(x+1,z,1,3,'raamgrijs',Y1-1); v.front(x,z+3,2,1,'stone',Y1-1)
    for y in range(Y0+2,Y1-2,4): v.side(y,z,2,3,'raamgrijs',X1-1)
  zadel(v,X0,Y0,X1,Y1,G+H,6,'hhbaks','hhbaks2','leien','leien2','x')
  for x in range(X0+4,X1-4,6): dakkapel(v,'v',Y1-1,x,G+H)
  for x in(8,24,40,52): v.box(x,Y0+4,G+H+2,x+2,Y0+6,G+H+9,'hhbaks2')
  def puntgevel(x0,x1,y1,h,groot):
    w=x1-x0; v.box(x0,Y1,G,x1,y1,G+h,'hhbaks','hhbaks2')
    for k in range(w//2):
      v.box(x0+k,Y1-2,G+h+k,x1-k,y1,G+h+k+1,'hhbaks','hhbaks2')
      v.box(x0+k,Y1-2,G+h+k,x0+k+1,y1,G+h+k+1,'stone'); v.box(x1-k-1,Y1-2,G+h+k,x1-k,y1,G+h+k+1,'stone')
    v.gable(x0,Y1-6,x1,y1,G+h,w//2,'leien','leien2','y')
    for k in range(w//2):
      v.box(x0+k,y1-1,G+h+k,x1-k,y1,G+h+k+1,'hhbaks','hhbaks2'); v.p(x0+k,y1-1,G+h+k,'stone'); v.p(x1-k-1,y1-1,G+h+k,'stone')
    for z in(G+1,G+5,G+10): v.box(x0,y1-1,z,x1,y1,z+1,'stone')
    m=(x0+x1)//2
    if groot:
      v.front(m-3,G+7,6,13,'stone',y1-1,True); v.front(m-2,G+7,4,12,'glasd',y1-1,True); v.front(m-2,G+12,4,1,'stone',y1-1)
      for z in range(G+7,G+18): v.p(m-1,y1-1,z,'stone') if z%2 else None
      v.box(m-1,y1-1,G+h+w//2-1,m+1,y1,G+h+w//2+5,'stone'); v.box(m-2,y1-1,G+h+w//2+2,m+2,y1,G+h+w//2+3,'stone')
      v.front(m-2,G,4,5,'dark',y1-1); v.front(m-2,G+5,4,1,'stone',y1-1)
    else:
      v.front(m-1,G+6,2,8,'raamgrijs',y1-1); v.front(m-1,G+2,2,3,'raamgrijs',y1-1)
  puntgevel(14,28,21,H+6,True); puntgevel(46,54,19,H,False)
  # de tuin: een pad, gesnoeide kegels, lantaarns en een grote boom
  v.box(20,21,1,22,36,2,'stone2')
  for x,y in((8,25),(16,30),(26,27),(32,33),(40,24),(50,29),(56,25)):
    for k in range(9):
      r=max(0,(9-k)//3); v.box(x-r,y-r,G+k,x+1+r,y+1+r,G+k+1,'taxus2' if (k+x)%3==0 else 'taxus')
  tree(v,44,31,14); lantaarn(v,24,25,9); lantaarn(v,34,29,9)
  return v

def rand(v,x0,y0,x1,y1,z,c):
  v.box(x0,y0,z,x1,y0+1,z+1,c); v.box(x0,y1-1,z,x1,y1,z+1,c); v.box(x0,y0,z,x0+1,y1,z+1,c); v.box(x1-1,y0,z,x1,y1,z+1,c)

def blok(v,x0,y0,x1,y1,h,c,c2=None,dak='beton',dak2='beton2',rc='stone2',z0=None):
  z0=G if z0 is None else z0
  v.box(x0,y0,z0,x1,y1,z0+h,c,c2); v.box(x0,y0,z0+h,x1,y1,z0+h+1,dak,dak2); rand(v,x0,y0,x1,y1,z0+h+1,rc)

def ramen(v,x0,y0,x1,y1,zs,w,h,stap,c='win',rc=None,boog=False,voor=True,rechts=True,mx=1):
  for z in zs:
    if voor: rij(v,'v',y1-1,x0+mx,x1-mx,z,w,h,stap,c,rc,boog)
    if rechts: rij(v,'r',x1-1,y0+mx,y1-mx,z,w,h,stap,c,rc,boog)

def brabanthal():
  """De Brabanthal in Heverlee, naar de foto's: een grote hal in lichtgrijze golfplaten met een plat donker dak en
  lichtkoepeltjes, links ervan een donkere wig die schuin oploopt, daarvoor de ronde glazen inkomhal met een plat dak
  en een koepeltje, lage vleugels in roze baksteen met stroken ramen, de vijver die rond de inkom buigt, en vlaggen."""
  v=V(60,36,40); ground(v,'grass','grass2')
  blok(v,18,1,58,22,26,'bhgrijs','bhgrijs2','platdak','platdak2','white')
  for x in range(18,58,2): v.box(x,21,G,x+1,22,G+26,'bhgrijs2')
  for y in range(1,22,2): v.box(57,y,G,58,y+1,G+26,'bhgrijs2')
  for x in range(23,56,6):
    for y in range(5,20,6): v.box(x,y,G+27,x+1,y+1,G+28,'white')
  # het logo op de hal

  # de wig

  # lage vleugels in roze baksteen
  blok(v,2,10,12,24,9,'roze','roze2','bhdak','bhdak2','roze2'); ramen(v,2,10,12,24,(G+2,G+6),1,2,1,'raamgrijs',mx=1)
  blok(v,30,22,56,28,9,'roze','roze2','bhdak','bhdak2','roze2'); ramen(v,30,22,56,28,(G+2,G+6),1,2,1,'raamgrijs',mx=1)
  # de ronde inkomhal
  cx,cy,r=28,26,10
  for x in range(cx-r,cx+r+1):
    for y in range(cy-r,cy+r+1):
      dd=math.hypot(x-cx,y-cy)
      if dd<=r:
        v.box(x,y,G,x+1,y+1,G+12,'donkerglas')
        if dd>r-1.2:
          for z in range(G,G+12): v.p(x,y,z,'wig' if z%3==0 else 'glas')
        v.box(x,y,G+12,x+1,y+1,G+13,'bhdak')
        if dd<2.2: v.box(x,y,G+13,x+1,y+1,G+14,'glas2')
  # de wig: groot, vooraan tussen de bakstenen vleugel en de rotonde, met de punt hoger dan de hal
  for x in range(4,21):
    top=G+3+int((x-4)*2.4)
    v.box(x,20,G,x+1,22,top,'wig','wig2'); v.box(x,20,top-1,x+1,22,top,'steel2')
  for z in range(G,G+41): v.p(20,21,z,'wig2')
  # de vijver, gebogen rond de inkom
  for x in range(0,16):
    for y in range(24,36):
      dd=math.hypot(x-cx,y-cy)
      if r+2<dd<r+11 and x<cx-1: v.p(x,y,1,'kade' if dd>r+9.8 or dd<r+3 else 'water')
  v.box(24,31,1,28,36,2,'cobble','cobble2')
  for x,c in((32,'#2F6EA8'),(36,'red'),(40,'geel'),(44,'#2F6EA8'),(48,'white')):
    v.box(x,33,G,x+1,34,G+18,'steel'); v.box(x+1,33,G+14,x+4,34,G+17,c)
  for x,y,h in((54,31,8),(58,30,9),(4,3,9)): tree(v,x,y,h)
  return v

def sportoase():
  """Sportoase op de Philipssite, naar de foto's: een gebogen gebouw in rode baksteen, met een raster vierkante ramen
  op twee hoogtes en in het midden een diepe donkere inkom over twee lagen met SPORTOASE erboven. Ervoor een rond
  plantenbed met een palmboom en fietsen."""
  v=V(60,36,30); ground(v,'cobble','cobble2')
  cx,cy,R=30,-14,40
  for x in range(60):
    for y in range(0,36):
      d=math.hypot(x+.5-cx,y+.5-cy)
      if d<=R: v.box(x,y,G,x+1,y+1,G+16,'spbaks','spbaks2'); v.p(x,y,G+16,'beton')
  # vensters en inkom op de buitenste blokjes
  for x in range(60):
    for y in range(0,36):
      d=math.hypot(x+.5-cx,y+.5-cy)
      if R-1.2<d<=R:
        ang=math.atan2(y+.5-cy,x+.5-cx); u=int(ang*R)
        if abs(x-30)<=4:
          for z in range(G,G+14): v.p(x,y,z,'nzwart')
          continue
        for z in(G+3,G+4,G+5,G+9,G+10,G+11):
          if u%5 in(0,1,2): v.p(x,y,z,'win')                                  # 'win' brandt 's nachts
        v.p(x,y,G+16,'spbaks2')

  # het ronde plantenbed met de palm
  for x in range(10,24):
    for y in range(26,36):
      d=math.hypot(x+.5-17,y+.5-31)
      if d<=5: v.box(x,y,1,x+1,y+1,G+1,'stone2' if d>4.2 else 'leaf')
  v.box(17,31,G+1,18,32,G+11,'wood')
  for dx,dy in((-3,0),(3,0),(0,-3),(0,3),(-2,-2),(2,2),(-2,2),(2,-2)):
    for k in range(1,4): v.p(17+dx*k//3,31+dy*k//3,G+11-(k==3),'leaf2' if k==3 else 'leaf')
  fietsen(v,(38,43,48),31)
  for x,y,c in((34,30,'red'),(8,24,'#1F5FAE'),(44,27,'gold')): mens(v,x,y,c)
  return v

def ebib():
  """De Economische Bibliotheek aan de Naamsestraat 69, naar Street View, met de inkom aan de korte zijde onderaan: een
  blok van vijf lagen in lichte grijsbruine baksteen met lintramen, waarvan de kop en de lange zijde op een hoge
  glazen benedenverdieping achter ronde stalen zuilen staan, met een brede trap die om de hoek loopt. Rechts van de kop
  het steile prisma in donkere leien met de glazen strook van onder tot in de punt, de lage muur met het ronde
  medaillon, en erachter de bakstenen vleugel met lintramen boven een lager gelegen koer met reling."""
  v=V(60,36,46); ground(v,'cobble','cobble2')
  def lint(x0,y0,x1,y1,z0,z1,stap=5,voor=True,rechts=True,c='glas'):
    for z in range(z0,z1,stap):
      if voor: v.box(x0,y1-1,z,x1,y1,z+2,c)
      if rechts: v.box(x1-1,y0,z,x1,y1,z+2,c)
      if voor:
        for x in range(x0,x1,7): v.p(x,y1-1,z,'ebgr2'); v.p(x,y1-1,z+1,'ebgr2')
      if rechts:
        for y in range(y0,y1,7): v.p(x1-1,y,z,'ebgr2'); v.p(x1-1,y,z+1,'ebgr2')
  # erachter: de bakstenen vleugel rechts, boven de lagere koer met reling
  v.box(14,0,G,30,20,G+18,'ebgr2','ebgr2'); v.box(14,0,G+18,30,20,G+19,'platdak','platdak2')
  lint(14,0,30,20,G+3,G+17,5,voor=False)
  v.box(30,0,0,58,10,1,'cobble2')
  for x in range(30,58):
    v.p(x,10,G,'steel2'); v.p(x,10,G+1,'steel2') if x%4==0 else v.p(x,10,G+1,'steel2')
  for y in range(0,10): v.p(58,y,G,'steel2')
  # het blok: lang naar achter, met de kop naar rechtsonder
  X0,X1,Y0,Y1,H=4,46,20,31,27
  v.box(X0,Y0,G,X1,Y1,G+H,'ebgr','ebgr2'); v.box(X0,Y0,G+H,X1,Y1,G+H+1,'koperrand')
  v.box(X0,Y0,G+H+1,X1,Y1,G+H+2,'platdak','platdak2')
  lint(X0,Y0,X1,Y1,G+11,G+H-1,5,c='lintglas')
  for z in range(G+10,G+H,5):
    v.box(X0,Y1-1,z,X1,Y1,z+1,'ebgr3'); v.box(X1-1,Y0,z,X1,Y1,z+1,'ebgr3')
  # de kop: bakstenen penanten aan weerszijden
  v.box(X1-1,Y0,G,X1,Y0+2,G+H,'ebgr'); v.box(X1-2,Y1-2,G,X1,Y1,G+H,'ebgr')
  # de hoge benedenverdieping achter de zuilen
  for x in range(X0,X1-2):
    for y in range(Y1-2,Y1):
      for z in range(G,G+9): v.a[x,y,z]=0
  for y in range(Y0+2,Y1-2):
    for x in range(X1-3,X1):
      for z in range(G,G+9): v.a[x,y,z]=0
  v.box(X0,Y1-3,G,X1-3,Y1-2,G+9,'donkerglas'); v.box(X1-4,Y0+2,G,X1-3,Y1-2,G+9,'donkerglas')
  for x in range(X0,X1-3,3): v.p(x,Y1-3,G+4,'steel2')
  for x in range(X0+2,X1-2,5): v.box(x,Y1-1,G,x+1,Y1,G+9,'steel','steel2')
  for y in(Y0+3,Y0+7): v.box(X1-1,y,G,X1,y+1,G+9,'steel','steel2')
  # de brede trap om de hoek
  for k in range(8):
    z=G+1-k//4
    v.box(X1+k,Y0-1,1,X1+k+1,36,z,'beton2' if k%2 else 'beton')
    v.box(X0+20,Y1+k//2,1,X1+k,Y1+k//2+1,z,'beton2' if k%2 else 'beton')
  # de lage muur met het medaillon
  v.box(X1-2,16,G,X1+1,Y0,G+6,'ebgr2','ebgr2')
  for y in range(16,Y0):
    for z in range(G+1,G+5):
      if (y-17.5)**2+(z-G-3)**2<=2.3: v.p(X1,y,z,'koperrand')
  # het prisma: steil, de driehoek naar de kijker, de glazen strook in het midden
  cy=11; P0,P1=36,50
  for z in range(G,G+21):
    w=(21-(z-G))*0.36
    for y in range(cy-8,cy+10):
      if abs(y+.5-cy-.5)<=w:
        for x in range(P0,P1): v.p(x,y,z,'leidonker')
        v.p(P1-1,y,z,'leipris')
        if abs(y+.5-cy-.5)>w-1: v.p(P1-1,y,z,'steel2')
        if abs(y+.5-cy-.5)<=1.6: v.p(P1-1,y,z,'glas' if z%5 else 'steel2')
  lantaarn(v,55,12,12)
  for x,y,c,z in((55,26,'red',G),(56,29,'gold',G-1),(50,33,'#1F5FAE',G),(57,22,'white',G-1),(53,24,'green',G)):
    v.p(x,y,z,'been'); v.p(x,y,z+1,c); v.p(x,y,z+2,'huid'); v.p(x,y,z+3,'haar')
  for x,y in((2,33),(8,34)): tree(v,x,y,10)
  return v

def groept():
  """Groep T aan de Andreas Vesaliusstraat, naar de foto's: een blok van vijf lagen in grijze natuursteen met een
  afgeschuinde hoek: een zware stenen pijler op de hoek, aan elke kant een diepe nis met een gebogen glazen wand die
  's avonds geel oplicht, stroken ramen op de gevels, vlaggen, en op het dak een ronde glazen trommel met een
  vlakke koepel."""
  v=V(60,36,46); ground(v,'cobble','cobble2'); v.box(0,33,1,60,36,2,'asfalt','asfalt2')
  X0,X1,Y0,Y1,H=4,54,3,30,28
  v.box(X0,Y0,G,X1,Y1,G+H,'gtsteen','gtsteen2'); v.box(X0,Y0,G+H,X1,Y1,G+H+1,'platdak','platdak2'); rand(v,X0,Y0,X1,Y1,G+H+1,'gtsteen')
  for z in range(G+3,G+H,5): v.box(X0,Y1-1,z,X1,Y1,z+1,'gtsteen2'); v.box(X1-1,Y0,z,X1,Y1,z+1,'gtsteen2')
  for z in range(G+2,G+H-2,5):
    for x in range(X0+2,X1-20,5): v.front(x,z,2,3,'donkerglas',Y1-1)
    for y in range(Y0+2,Y1-20,5): v.side(y,z,2,3,'donkerglas',X1-1)
  # de twee nissen met een gebogen glazen wand, en de pijler op de hoek
  def nis(f):
    for u in range(0,10):
      for d in range(0,6):
        for z in range(G,G+H):
          x,y=(X1-15+u,Y1-1-d) if f=='v' else (X1-1-d,Y1-15+u)
          v.a[x,y,z]=0
      bol_=int(round(math.sqrt(max(0,25-(u-4.5)**2))*.8))
      for z in range(G,G+H-2):
        d=5-bol_
        x,y=(X1-15+u,Y1-1-d) if f=='v' else (X1-1-d,Y1-15+u)
        c='ijsglas' if (z-G)%5 and u%3 else 'steel'
        if z<G+5: c='donkerglas' if u%3 else 'dark'
        v.p(x,y,z,c)
      for z in range(G+H-3,G+H): pass
    for u in range(10):
      for d in range(6):
        x,y=(X1-15+u,Y1-1-d) if f=='v' else (X1-1-d,Y1-15+u)
        v.p(x,y,G+H-1,'dark'); v.p(x,y,G+H-2,'dark'); v.p(x,y,G+H,'dark')
    for u in range(-1,11):
      x,y=(X1-15+u,Y1) if f=='v' else (X1,Y1-15+u)
      v.p(x,y,G+H-1,'dark'); v.p(x,y,G+H,'dark')
  nis('v'); nis('r')
  # de ronde glazen trommel op het dak
  cx,cy,r=24,13,10
  for x in range(cx-r,cx+r+1):
    for y in range(cy-r,cy+r+1):
      dd=math.hypot(x-cx,y-cy)
      if dd<=r:
        for z in range(G+H+1,G+H+6): v.p(x,y,z,('steel' if (x+y)%2==0 or z==G+H+5 else 'ijsglas') if dd>r-1.2 else 'ijsglas2')
        if dd<r-1: v.p(x,y,G+H+6,'ijsglas' if (x+y)%3 else 'steel')
        if dd<r-4: v.p(x,y,G+H+7,'ijsglas2')
  for x in(X0+2,X0+5,X0+8): v.box(x,31,G,x+1,32,G+14,'steel'); v.box(x+1,31,G+10,x+3,32,G+13,'#1F5FAE' if x%2 else 'red')
  fietsen(v,(16,21),31)
  return v

def mansarde(v,buiten,binnen,z,h,c='leien',c2='leien2'):
  """Een mansardedak rond een binnenhof: steil onderaan, vlakker bovenaan. buiten/binnen zijn (x0,y0,x1,y1)."""
  ox0,oy0,ox1,oy1=buiten; ix0,iy0,ix1,iy1=binnen if binnen else (0,0,0,0)
  ins=[0,0,1,1,2,3,4][:h]
  for k,o in enumerate(ins):
    for x in range(ox0+o,ox1-o):
      for y in range(oy0+o,oy1-o):
        if binnen and ix0-o<=x<ix1+o and iy0-o<=y<iy1+o: continue
        v.p(x,y,z+k,c2 if (x+y+k)%5==0 else c)

def pauscollege():
  """Het Pauscollege aan het Hogeschoolplein (1776-78), naar de foto's, gezien vanuit de binnenhof: drie witte vleugels
  van drie lagen met hoge vensters, een mansardedak in grijze lei met een rij witte dakkapellen en schouwen in roze
  baksteen. Achteraan het middenrisaliet met een fronton en de groene deur, aan de uiteinden paviljoenen met een
  gebogen fronton. In de hof het gras, een kasseipad naar de deur, houten banken en de geknotte platanen."""
  v=V(60,36,40); ground(v,'grass','grass2')
  H=13; z0=G; D=8
  wings=((2,1,58,1+D),(2,1+D,2+D,34),(58-D,1+D,58,34))
  for x0,y0,x1,y1 in wings:
    v.box(x0,y0,z0,x1,y1,z0+H,'witgevel','witgevel2'); v.box(x0,y0,z0,x1,y1,z0+1,'raamkader'); v.box(x0,y0,z0+H,x1,y1,z0+H+1,'raamkader')
  def rijen(f,at,a,b):
    for z in(z0+2,z0+6,z0+10): rij(v,f,at,a,b,z,1,3,3,'raamgrijs')
  rijen('v',D,2+D+1,58-D-1)                       # binnengevel achteraan
  rijen('r',1+D,1+D+2,34-1)                         # binnengevel links (naar rechts gekeerd)
  rijen('r',57,3,33)                                # buitengevel rechts
  for x0 in(2,58-D): rijen('v',33,x0+1,x0+D-1)       # kopgevels vooraan
  # het dak: mansarde per vleugel, dakkapellen, schouwen
  mansarde(v,(2,1,58,1+D),None,z0+H+1,6,'pausdak','pausdak2'); mansarde(v,(2,1,2+D,34),None,z0+H+1,6,'pausdak','pausdak2'); mansarde(v,(58-D,1,58,34),None,z0+H+1,6,'pausdak','pausdak2')
  for u in range(13,47,5): dakkapel(v,'v',D,u,z0+H+1)
  for u in range(12,31,5): dakkapel(v,'r',1+D,u,z0+H+1); dakkapel(v,'r',57,u,z0+H+1)
  for x,y in((6,3),(18,3),(41,3),(53,3),(5,20),(54,20)): v.box(x,y,z0+H+1,x+2,y+2,z0+H+9,'schoorsteen','schoorsteen2')
  # het middenrisaliet met fronton en groene deur
  cx0,cx1=21,39; F=D+3
  v.box(cx0,D,z0,cx1,F,z0+H+1,'witgevel','witgevel2')
  for z in(z0+6,z0+10): rij(v,'v',F-1,cx0+3,cx1-3,z,1,3,3,'raamgrijs')
  v.box(28,F-1,z0,32,F,z0+6,'deurgroen'); v.box(27,F-1,z0+6,33,F,z0+7,'raamkader')
  for x in(cx0,cx0+1,cx1-2,cx1-1): v.box(x,F-1,z0,x+1,F,z0+H+1,'raamkader')
  v.box(cx0,F-1,z0+H,cx1,F,z0+H+1,'raamkader')
  # het fronton: een driehoek met een grijze rand, groot boven het dak uit
  hh=8
  for k in range(hh):
    a=cx0+round(k*(cx1-cx0)/2/hh); b=cx1-round(k*(cx1-cx0)/2/hh)
    if b<=a: break
    v.box(a,D,z0+H+1+k,b,F,z0+H+2+k,'witgevel','witgevel2')
    v.p(a,F-1,z0+H+1+k,'raamkader'); v.p(b-1,F-1,z0+H+1+k,'raamkader')
    if a+1<b-1: v.p(a+1,F-1,z0+H+1+k,'raamkader'); v.p(b-2,F-1,z0+H+1+k,'raamkader')
  v.box(cx0,F-1,z0+H+1,cx1,F,z0+H+2,'raamkader')
  for x in range(28,32):
    for z in range(z0+H+3,z0+H+6):
      if (x-29.5)**2+(z-z0-H-4)**2<=2.3: v.p(x,F-1,z,'raamgrijs')
  # paviljoenen vooraan aan de kop van de zijvleugels, met een gebogen fronton
  for px in(2,58-D):
    for k,(a,b) in enumerate(((0,D),(1,D-1),(2,D-2))):
      v.box(px+a,33,z0+H+1+k,px+b,34,z0+H+2+k,'witgevel','witgevel2')
    v.box(px+3,33,z0+H+2,px+5,34,z0+H+3,'raamgrijs')
  # de hof: gras, kasseipad, banken en geknotte platanen
  v.box(2+D,1+D+2,1,58-D,36,2,'grass','grass2'); v.box(27,1+D+2,1,33,36,2,'cobble','cobble2')
  for x in(14,20,40,46):
    for y in(14,24):
      v.box(x,y,G,x+1,y+1,G+8,'wood'); v.box(x-1,y-1,G+8,x+2,y+2,G+9,'wood'); v.p(x,y,G+9,'wood')
      for dx,dy in((-1,-1),(1,1),(-1,1),(1,-1),(0,0)): v.p(x+dx,y+dy,G+10,'leaf2')
  for x,y in((19,19),(36,29)): v.box(x,y,G,x+6,y+1,G+1,'wood')
  for k,(x,y) in enumerate(((22,28),(23,26),(24,24))): v.box(x,y,1,x+2,y+1,2,'stone2')
  for x,y,c in((16,30,'red'),(22,20,'#1F5FAE'),(39,22,'gold'),(44,30,'green'),(30,16,'white')): mens(v,x,y,c)
  return v

def bank(v,x,y,w=5): v.box(x,y,G,x+w,y+1,G+1,'wood'); v.box(x,y+1,G,x+w,y+2,G+2,'wood')

def devalk():
  """College De Valk aan de Tiensestraat, naar de foto's: een U rond een binnenhof met rijen geknotte linden, een
  kasseipad en banken. Achteraan de middenvleugel in lichte steen met een fronton met een rond venster, ronde
  dakkapellen en arcaden met rondbogen op het gelijkvloers; de zijvleugels in donkerrode baksteen met hoge
  vensters in stenen kaders. Aan de straat het stenen poortgebouw met een fronton en een grote rondboog."""
  v=V(60,36,42); ground(v,'cobble','cobble2')
  H=16
  def vleugel(x0,y0,x1,y1):
    v.box(x0,y0,G,x1,y1,G+H,'valkbaks','valkbaks2'); v.box(x0,y0,G+H,x1,y1,G+H+1,'valksteen2'); v.box(x0,y0,G,x1,y1,G+1,'valksteen2')
    for z in(G+2,G+7,G+12):
      for x in range(x0+2,x1-2,4): v.box(x,y1-1,z,x+2,y1,z+3,'raamgrijs'); v.box(x,y1-1,z+3,x+2,y1,z+4,'valksteen')
      for y in range(y0+2,y1-2,4): v.box(x1-1,y,z,x1,y+2,z+3,'raamgrijs'); v.box(x1-1,y,z+3,x1,y+2,z+4,'valksteen')
  vleugel(4,2,56,10); vleugel(4,10,13,28); vleugel(47,10,56,28)
  m0,m1=20,40
  v.box(m0,2,G,m1,11,G+H+1,'valksteen','valksteen2')
  for z in(G+7,G+12):
    for x in range(m0+2,m1-2,4): v.box(x,10,z,x+2,11,z+4,'raamgrijs'); v.p(x,10,z+4,'valksteen2'); v.p(x+1,10,z+4,'valksteen2')
  v.box(m0,10,G+6,m1,11,G+7,'valksteen2')
  for x in range(m0+1,m1-2,4): v.front(x,G,3,5,'dark',10,True)
  hh=7
  for k in range(hh):
    a=m0+round(k*(m1-m0)/2/hh); b=m1-round(k*(m1-m0)/2/hh)
    if b<=a: break
    v.box(a,8,G+H+1+k,b,12,G+H+2+k,'valksteen','valksteen2')
    for xx in(a,a+1,b-2,b-1): v.p(xx,11,G+H+1+k,'valkrand')
  v.box(m0,11,G+H+1,m1,12,G+H+2,'valkrand')
  v.box(m0,10,G,m1,12,G+H+1,'valksteen','valksteen2')
  for z in(G+7,G+12):
    for x in range(m0+2,m1-2,4): v.box(x,11,z,x+2,12,z+4,'raamgrijs')
  v.box(m0,11,G+6,m1,12,G+7,'valkrand')
  for x in range(m0+1,m1-2,4): v.front(x,G,3,5,'dark',11,True)
  for x in range(28,32):
    for z in range(G+H+2,G+H+6):
      if (x-29.5)**2+(z-G-H-3.5)**2<=2.5: v.p(x,11,z,'raamgrijs')
  for x0,y0,x1,y1 in((4,2,56,10),(4,2,13,28),(47,2,56,28)): v.pyr(x0,y0,x1,y1,G+H+1,5,'leien','leien2')
  for x in(15,24,35,44): v.box(x,9,G+H+1,x+2,11,G+H+3,'white'); v.p(x,10,G+H+1,'raamgrijs'); v.p(x+1,10,G+H+1,'raamgrijs')
  # de hof
  v.box(13,10,1,47,30,2,'cobble','cobble2'); v.box(15,14,1,27,29,2,'leaf2'); v.box(33,14,1,45,29,2,'leaf2')
  for x in(17,24,36,43):
    for y in(17,25):
      v.box(x,y,G,x+1,y+1,G+7,'wood')
      v.box(x-1,y-1,G+6,x+2,y+2,G+8,'leaf','leaf2'); v.p(x,y,G+8,'leaf2')
  for y in(17,23): bank(v,26,y,2); bank(v,33,y,2)
  # de lage muur en het poortgebouw aan de straat
  v.box(0,31,G,60,32,G+3,'valksteen2','valksteen')
  v.box(3,28,G,14,35,G+13,'valksteen','valksteen2')
  v.front(6,G,5,9,'dark',34,True)
  for x in(3,13): v.box(x,34,G,x+1,35,G+13,'valksteen2')
  zadel(v,3,28,14,34,G+13,5,'valksteen','valksteen2','leien','leien2','y')
  for k in range(6):
    a=2+k; b=15-k
    if b<=a: break
    v.box(a,34,G+13+k,b,35,G+14+k,'valksteen','valksteen2'); v.p(a,34,G+13+k,'valkrand'); v.p(b-1,34,G+13+k,'valkrand')
  v.box(2,34,G+13,15,35,G+14,'valkrand')
  v.box(0,33,1,60,36,2,'klinker','klinker2'); v.box(17,33,G,18,34,G+12,'steel'); v.box(18,33,G+8,20,34,G+11,'#1F5FAE')
  return v

def agora():
  """De Agora, het leercentrum in het oude Farmaceutisch Instituut aan de Van Evenstraat, naar de foto's: een lange gevel
  in rode baksteen met witte stenen banden en een kroonlijst met kantelen en een rij witte ruitjes, een rij
  uitkragende torentjes met grijze puntige leien kapjes boven de kantelen, rondbogen met zuiltjes op het gelijkvloers,
  links een hogere hoek met een opengewerkte balustrade en een erker op consoles, en een zee van fietsen."""
  v=V(60,36,46); ground(v,'klinker','klinker2')
  X0,X1,Y0,Y1,H=2,58,6,24,22
  v.box(X0,Y0,G,X1,Y1,G+H,'agbaks','agbaks2')
  for z in(G+4,G+9,G+14,G+19): v.box(X0,Y1-1,z,X1,Y1,z+1,'agband'); v.box(X1-1,Y0,z,X1,Y1,z+1,'agband')
  v.box(X0,Y0,G,X1,Y1,G+1,'agband')
  for x in range(X0+1,X1-1,4): v.p(x,Y1-1,G+20,'agband'); v.p(x+1,Y1-1,G+21,'agband')
  for x in range(X0,X1,4): v.box(x,Y1-1,G+H,x+2,Y1,G+H+2,'agbaks','agband')
  for y in range(Y0,Y1,4): v.box(X1-1,y,G+H,X1,y+2,G+H+2,'agbaks','agband')
  v.box(X0+1,Y0+1,G+H,X1-1,Y1-1,G+H+1,'platdak','platdak2')
  for x in range(X0+21,X1-2,2):
    for z in(G+5,G+10,G+15): v.front(x,z,1,3,'raamgrijs',Y1-1)
  for y in range(Y0+2,Y1-2,3):
    for z in(G+5,G+10,G+15): v.side(y,z,1,3,'raamgrijs',X1-1)
  # de hogere hoek links met de balustrade en de erker
  v.box(X0,Y0,G,X0+18,Y1+1,G+H+4,'agbaks','agbaks2'); v.box(X0+1,Y0+1,G+H+4,X0+17,Y1,G+H+5,'platdak','platdak2')
  for z in(G+4,G+9,G+14,G+19): v.box(X0,Y1,z,X0+18,Y1+1,z+1,'agband')
  for x in range(X0+2,X0+17,5):
    for z in(G+1,G+5,G+10,G+15): v.front(x,z,3,3,'raamgrijs',Y1)
  for x in range(X0,X0+18):
    v.p(x,Y1,G+H+4,'agband'); v.p(x,Y1,G+H+5,'agband' if x%2 else 'agbaks'); v.p(x,Y1,G+H+6,'agband')
  v.box(X0+15,Y1+1,G+6,X0+19,Y1+3,G+12,'agbaks','agbaks2'); v.box(X0+15,Y1+1,G+5,X0+19,Y1+2,G+6,'agband'); v.box(X0+16,Y1+2,G+7,X0+18,Y1+3,G+10,'raamgrijs')
  v.box(X0+16,Y1+1,G+12,X0+18,Y1+3,G+13,'leien')
  # de rij torentjes met puntkapjes, en de rondbogen ertussen
  for i,x in enumerate(range(X0+21,X1-3,7)):
    v.box(x,Y1,G+4,x+4,Y1+3,G+H+2,'agbaks','agbaks2'); v.box(x,Y1,G+3,x+4,Y1+3,G+4,'agband'); v.box(x,Y1,G+H+1,x+4,Y1+3,G+H+2,'agband')
    for z in(G+9,G+14,G+19): v.box(x,Y1+2,z,x+4,Y1+3,z+1,'agband')
    for z in(G+5,G+10,G+15): v.front(x+1,z,2,3,'raamgrijs',Y1+2)
    v.box(x,Y1,G+4,x+4,Y1+3,G+5,'agband')
    v.pyr(x,Y1-1,x+4,Y1+3,G+H+2,3,'kapdonker','kapdonker2'); v.box(x+1,Y1,G+H+5,x+3,Y1+2,G+H+7,'kapdonker2'); v.box(x+2,Y1+1,G+H+7,x+3,Y1+2,G+H+9,'kapdonker2')
    v.front(x+4 if x+6<X1 else x-2,G,2,4,'dark',Y1-1,False)
    v.front(x+1,G,2,4,'dark',Y1+2); v.p(x,Y1+2,G+4,'agband'); v.p(x+3,Y1+2,G+4,'agband')
  # de fietsen
  for y in(28,31):
    for x in range(4,58,4):
      if (x+y)%7: v.box(x,y,G,x+3,y+1,G+1,'dark'); v.p(x+1,y,G+1,['red','steel','#1F5FAE','white'][(x//4+y)%4])
  return v

def fsw():
  """De Faculteit Sociale Wetenschappen aan de Parkstraat 45, naar de foto's: twee hoge blokken in rode baksteen (B en C, de
  letter in een wit vlak bovenaan) met stroken witte ramen, en ertussen het zilveren, geperforeerde scherm met het
  Gevelgedicht over de glazen inkom. Ervoor het plein in rode klinkers met het witte gestapelde beeld, groene
  heuveltjes, witte banken en lantaarns."""
  v=V(60,36,46); ground(v,'rklinker','rklinker2')
  def toren(x0,y0,x1,y1,h,letter):
    blok(v,x0,y0,x1,y1,h,'brick','brick2','beton','beton2','brick2')
    for z in range(G+2,G+h-3,5): v.box(x1-1,y0+1,z,x1,y1-1,z+3,'white'); 
    for z in range(G+2,G+h-3,5):
      for y in range(y0+2,y1-1,3): v.side(y,z,2,3,'raamgrijs',x1-1)
    for z in range(G+6,G+h-6,5): v.front((x0+x1)//2,z,1,3,'raamgrijs',y1-1)
    v.front((x0+x1)//2-1,G+h-4,3,3,'white',y1-1); v.p((x0+x1)//2,y1-1,G+h-3,'dark')
  blok(v,2,2,14,14,16,'brick','brick2','beton','beton2','brick2'); ramen(v,2,2,14,14,(G+2,G+7,G+12),1,2,2,'raamgrijs')
  toren(10,6,24,22,26,'B'); toren(36,4,50,20,28,'C')
  # het scherm met het gedicht, en de inkom
  v.box(24,8,G,36,18,G+30,'donkerglas'); v.box(24,8,G+29,36,18,G+30,'platdak','platdak2')
  for x in range(24,36):
    for z in range(G+5,G+30): v.p(x,19,z,'lamel')
  for z in range(G+8,G+28,3):
    n=5+(z*7)%6
    for x in range(25,25+n): v.p(x,19,z,'dark')
  v.box(25,18,G,35,19,G+5,'glas'); for_x=None
  for x in range(26,35,3): v.box(x,18,G,x+1,19,G+5,'dark')
  # het plein: heuveltjes, banken, lantaarns en het beeld
  for cx,cy,r in((8,26,6),(52,27,6)):
    for x in range(cx-r,cx+r+1):
      for y in range(cy-r,cy+r+1):
        d=math.hypot(x-cx,y-cy)
        if d<=r and 0<=y<36: v.box(x,y,1,x+1,y+1,G+(2 if d<r-3 else 1),'leaf','leaf2')
  tree(v,8,25,11); tree(v,53,26,10)
  for x,y in((16,29),(38,31)): v.box(x,y,G,x+6,y+2,G+2,'white','white2')
  for x,y in((20,24),(44,24),(30,34)): lantaarn(v,x,y,11)
  prof=(2.2,2.8,3.0,2.8,2.2,1.4,1.9,2.4,2.4,1.9,1.1,1.6,2.0,2.0,1.6,.9,1.3,1.7,1.7,1.3,.8,1.1,1.4,1.4,1.0,.8,1.2,1.2,.8)
  for k,r in enumerate(prof):
    for x in range(26,35):
      for y in range(24,33):
        if (x-30)**2+(y-28)**2<=r*r: v.p(x,y,G+k,'beeld' if (x+y+k)%3 else 'beeld2')
  return v

def erasmushuis():
  """Het Erasmushuis aan de Blijde-Inkomststraat (Marc Dessauvage, jaren zeventig), uitgemeten op het inplantingsplan,
  met het noorden achteraan: een kruis met een smalle lange noordarm, een westarm naar links, een smallere
  oostarm naar rechts en vooraan het brede zuidelijke blok met de inkom. De noordarm is de hoge schijf, de westarm
  iets lager, de oostarm loopt in terrassen af en het zuidblok trapt naar voren af. Ruw beton met per laag een strook
  ramen onder een brede band, ronde blinde trappentorens tegen de armen, en de hoge ronde toren met zijn vierkante kop
  in de hoek tussen de westarm en het zuidblok."""
  v=V(60,36,50); ground(v,'grass','grass2')
  wing=set()
  def blokje(x0,y0,x1,y1,h):
    for x in range(x0,x1):
      for y in range(y0,y1):
        for z in range(G,G+h): v.p(x,y,z,'ruwbeton'); wing.add((x,y,z))
        v.p(x,y,G+h,'ruwbeton2')
  for y in range(0,15):                          # noordarm, met kleine sprongen
    d=(y//3)%2
    blokje(28-d,y,35+d,y+1,27)
  blokje(23,14,37,21,24)                         # de kern
  for x in range(9,24):                          # westarm
    d=((x-9)//3)%2
    blokje(x,18-d,x+1,26+d,21)
  blokje(37,14,42,20,15); blokje(42,14,47,20,12); blokje(47,14,51,20,9)   # oostarm in terrassen
  blokje(24,21,37,29,12); blokje(25,29,37,36,9)                           # het zuidblok, naar voren aflopend
  solid=lambda x,y,z: (x,y,z) in wing
  for (x,y,z) in list(wing):
    r=(z-G)%4
    if z<G+2: continue
    fx=x+1<60 and not solid(x+1,y,z); fy=y+1<36 and not solid(x,y+1,z)
    if not(fx or fy): continue
    if r in(2,3):
      if fx: v.p(x,y,z,'ruwbeton' if y%6==5 else 'eraam2')
      if fy: v.p(x,y,z,'ruwbeton' if x%6==5 else 'eraam2')
    elif r==0: v.p(x,y,z,'ruwbeton4')
  v.box(28,35,G,34,36,G+4,'donkerglas'); v.box(27,35,G+4,35,36,G+5,'ruwbeton2')
  def rond(cx,cy,r,h,kop=False):
    for x in range(int(cx-r)-1,int(cx+r)+2):
      for y in range(int(cy-r)-1,int(cy+r)+2):
        if 0<=x<60 and 0<=y<36 and math.hypot(x+.5-cx,y+.5-cy)<=r:
          v.box(x,y,G,x+1,y+1,G+h,'ruwbeton3','ruwbeton2')
    if kop:
      v.box(int(cx)-2,int(cy)-2,G+h,int(cx)+2,int(cy)+2,G+h+6,'ruwbeton3','ruwbeton2')
      v.box(int(cx)-2,int(cy)-2,G+h+6,int(cx)+2,int(cy)+2,G+h+7,'ruwbeton2')
  rond(21,28,3.4,31,True)            # de hoge toren tussen de westarm en het zuidblok
  rond(39,22,2.4,17)                 # oost, onder de arm
  rond(37.5,34,2.2,11)               # zuid, aan de hoek
  rond(27,1.5,2.2,29)                # noord, aan het uiteinde
  for x,y,h in((4,31,12),(12,32,11),(50,28,12),(56,8,10),(45,4,9),(8,6,11),(16,8,10)): tree(v,x,y,h)
  v.box(30,35,1,32,36,2,'path')
  return v

def stadskantoor():
  """Het Stadskantoor aan het Professor Van Overstraetenplein (2018), naar de foto's: twee kubussen van zeven lagen in
  terracotta graniet met smalle, hoge blauwe ramen die per verdieping verspringen, een glazen tussenstuk, een glazen
  gelijkvloers met een band gekleurde driehoeken en het woord Stadskantoor in witte letters, zuilen, en ervoor een
  grasberm met vlaggen."""
  v=V(60,36,46); ground(v,'cobble','cobble2'); v.box(0,30,1,60,36,2,'grass','grass2')
  TOP=G+33
  def kubus(x0,y0,x1,y1):
    v.box(x0+1,y0+1,G,x1-1,y1-1,G+5,'donkerglas'); v.box(x0,y0,G+5,x1,y1,TOP,'#B56E55')
    for x in range(x0,x1,2): v.box(x,y1-1,G+5,x+1,y1,TOP,'#9E5E48')
    for y in range(y0,y1,2): v.box(x1-1,y,G+5,x1,y+1,TOP,'#9E5E48')
    for x in range(x0+1,x1-1,3): v.box(x,y1-2,G,x+1,y1-1,G+5,'dark')
    for y in range(y0+1,y1-1,3): v.box(x1-2,y,G,x1-1,y+1,G+5,'dark')
    for f in range(7):
      z=G+5+f*4
      for x in range(x0,x1):
        if (x+2*(f%2))%4==0: v.box(x,y1-1,z,x+1,y1,z+4,'#2F5FB0')
      for y in range(y0,y1):
        if (y+2*(f%2))%4==0: v.box(x1-1,y,z,x1,y+1,z+4,'#2F5FB0')
    v.box(x0,y0,TOP,x1,y1,TOP+1,'platdak','platdak2')
    kl=['red','orange','green','#1F5FAE','geel','#E0457B']
    for x in range(x0,x1):
      for z in(G+5,G+6,G+7): v.p(x,y1-1,z,kl[(x//3)%6] if (x%3)>=(z-G-5) else kl[(x//3+2)%6])
    for y in range(y0,y1):
      for z in(G+5,G+6,G+7): v.p(x1-1,y,z,kl[(y//3)%6] if (y%3)>=(z-G-5) else kl[(y//3+2)%6])
  kubus(2,6,26,28); kubus(34,4,58,26)
  v.box(26,8,G,34,24,TOP-1,'ijsglas'); 
  for z in range(G+5,TOP,4): v.box(26,8,z,34,24,z+1,'#2F5FB0')
  for x in range(26,34,2): v.box(x,23,G,x+1,24,TOP-1,'dark')
  # het woord op het glas, als witte letterblokjes
  for i,x in enumerate(range(4,24,2)):
    h=2 if i in(0,2,3,5,8,9) else 1
    v.box(x,27,G+1,x+1,28,G+1+h,'white')
  for x in(40,52): v.box(x,25,G,x+1,26,G+5,'white2')
  for x,c in((8,'red'),(11,'geel'),(14,'#1F5FAE')): v.box(x,32,G,x+1,33,G+16,'steel'); v.box(x+1,32,G+12,x+3,33,G+15,c)
  for x,y in((30,32),(48,33)): tree(v,x,y,9)
  return v

def bus(v,x,y,lang=16):
  """Een bus van De Lijn: wit met geel, kijkt naar +x."""
  v.box(x,y,G,x+lang,y+4,G+6,'white','white2'); v.box(x,y,G,x+lang,y+4,G+1,'nzwart')
  v.box(x+1,y+3,G+2,x+lang-1,y+4,G+5,'win'); v.box(x+lang-1,y,G+1,x+lang,y+4,G+6,'geel'); v.box(x+lang-1,y+1,G+3,x+lang,y+3,G+5,'win')
  v.box(x,y,G+6,x+lang,y+4,G+7,'white2'); v.box(x+3,y+3,G+1,x+lang-2,y+4,G+2,'geel')

def martelaren():
  """Het Martelarenplein, naar de foto's: een groot plein in blauwgrijze stenen tegels met in het midden het
  Gedenkteken van de Martelaren: de witte zuil met gouden beelden bovenaan op een brede voet met reliëfs, ernaast de
  trap naar beneden, en achteraan de gevels met koepels aan het begin van de Bondgenotenlaan. Witte paaltjes, jonge
  bomen en fietsen."""
  v=V(60,36,58); ground(v,'tegel','tegel2')
  for x in range(60):
    for y in range(36):
      if (x//3+y//2)%3==0: v.p(x,y,1,'tegel3')
  v.box(0,8,1,60,12,2,'asfalt','asfalt2'); v.box(24,0,1,32,12,2,'asfalt','asfalt2')
  # de gevels achteraan, met de Bondgenotenlaan ertussen
  def gevel(x0,x1,h,c,c2,koepel):
    v.box(x0,1,G,x1,7,G+h,c,c2); v.box(x0,1,G+h,x1,7,G+h+1,'stone')
    for z in range(G+3,G+h-2,4): rij(v,'v',6,x0+1,x1-1,z,1,3,2,'raamgrijs')
    v.box(x0,6,G,x1,7,G+3,'dark'); v.box(x0,7,G+3,x1,8,G+4,'red' if x0%2 else 'dark')
    v.gable(x0,1,x1,7,G+h+1,3,'leien','leien2','x')
    if koepel:
      cx=x1-3; v.box(cx-2,3,G+h,cx+3,8-1,G+h+5,c,c2); v.pyr(cx-2,3,cx+3,7,G+h+5,3,'leien','leien2'); v.box(cx,5,G+h+8,cx+1,6,G+h+10,'leien2')
  gevel(1,12,16,'mpsteen','mpsteen2',False); gevel(12,24,17,'mpsteen','mpsteen2',True)
  gevel(32,44,17,'mpsteen','mpsteen2',False); gevel(44,59,16,'mpsteen','mpsteen2',True)
  for x0 in(12,32):
    cx=(x0+3) if x0==32 else x0+9
    v.box(cx-2,2,G+17,cx+3,7,G+21,'mpsteen','mpsteen2'); v.box(cx-2,2,G+21,cx+3,7,G+23,'leien','leien2'); v.pyr(cx-2,2,cx+3,7,G+23,4,'leien','leien2')
    v.box(cx,4,G+27,cx+1,5,G+30,'leien2')
  bus(v,36,8,15)
  # het gedenkteken
  v.box(19,16,G,35,26,G+4,'mmsteen','mmsteen2')
  for x in range(19,35,3): v.front(x,G+1,2,3,'mmsteen2',26)
  for y in range(16,26,3): v.side(y,G+1,2,3,'mmsteen2',35)
  v.box(22,17,G+4,32,25,G+9,'mmsteen','mmsteen2')
  v.box(23,18,G+9,31,24,G+13,'mmsteen','mmsteen2')
  v.box(25,19,G+13,29,23,G+50,'white','white2')
  for z in range(G+16,G+48,4): v.box(26,22,z,28,23,z+2,'mmsteen2'); v.box(28,20,z,29,22,z+2,'mmsteen2')
  for z in range(G+16,G+50,8): v.box(25,22,z,29,23,z+1,'white2'); v.box(28,19,z,29,23,z+1,'white2')
  v.box(26,22,G+42,28,23,G+47,'gold'); v.box(28,20,G+42,29,22,G+47,'gold')
  v.box(24,18,G+50,30,24,G+52,'white','white2')
  # de trap naar beneden
  v.box(37,20,1,47,29,2,'piste2'); v.box(37,20,G,47,21,G+2,'mmsteen'); v.box(46,20,G,47,29,G+2,'mmsteen')
  for k in range(5): v.box(38,22+k,1,45,23+k,2,'stone2' if k%2 else 'stone')
  # paaltjes, bomen, fietsen, mensen
  for x in range(4,58,5): v.box(x,31,G,x+1,32,G+4,'white')
  for x in(8,14,50): 
    v.box(x,33,G,x+1,34,G+6,'wood'); v.box(x-1,32,G+5,x+2,35,G+12,'leaf','leaf2')
  fietsen(v,(40,45),33)
  for x,y,c in((10,24,'red'),(16,29,'#1F5FAE'),(40,15,'gold'),(52,26,'green'),(6,18,'white')): mens(v,x,y,c)
  return v

def busstation():
  """Het busstation van De Lijn naast het station, naar de foto's: een lang gebouw in rode baksteen dat op betonnen
  pijlers met nummers over de perrons hangt, twee stroken ramen met grijze vinnen, een grijs leien dak met scherpe
  zinken punten, De Lijn in grijze letters, bussen eronder, de blauwe strook voor voetgangers, en ervoor de
  luchtballon op zijn roestige zuil in een bloemenperk."""
  v=V(60,36,42); ground(v,'asfalt','asfalt2')
  X0,X1,Y0,Y1=2,58,3,19
  # de perrons onder het gebouw
  v.box(X0,Y0,1,X1,Y1,2,'asfalt2')
  for x in range(X0+2,X1-1,8):
    v.box(x,Y1-2,G,x+2,Y1,G+9,'beton','beton2'); v.box(x,Y0+2,G,x+2,Y0+4,G+9,'beton','beton2')
    v.p(x,Y1-1,G+7,'white'); v.p(x+1,Y1-1,G+7,'white')
  for x in range(X0+4,X1-14,8): v.box(x,Y1-6,G,x+4,Y1-5,G+4,'glas2')
  bus(v,6,Y1-5,15); bus(v,26,Y0+5,15)
  # het gebouw erboven
  v.box(X0,Y0,G+9,X1,Y1,G+25,'lijnbaks','lijnbaks2'); v.box(X0,Y0,G+8,X1,Y1,G+9,'beton2')
  v.box(X1-2,Y0,G,X1,Y1,G+9,'beton','beton2')
  for z in(G+12,G+18):
    v.box(X0+1,Y1-1,z,X1-14,Y1,z+3,'raamgrijs'); v.box(X1-1,Y0+1,z,X1,Y1-1,z+3,'raamgrijs')
    for x in range(X0+2,X1-14,2): v.p(x,Y1-1,z+1,'steel2')
    v.box(X0+1,Y1-1,z+3,X1-14,Y1,z+4,'beton2')
  for x in range(X1-13,X1-1,3):
    for z in(G+12,G+18): v.front(x,z,2,3,'raamgrijs',Y1-1)
  v.box(X0,Y0,G+25,X1,Y1,G+26,'beton2')
  # het dak: lei met scherpe zinken punten
  v.box(X0+1,Y0+1,G+26,X1-1,Y1-1,G+27,'platdak','platdak2')
  for x0 in range(X0+1,X1-12,14):
    for k in range(6):
      for x in range(x0+k//1*0+k//2, x0+7-k//2-(0)):
        pass
    for k in range(7):
      a=x0+k; b=x0+13-k
      if b<=a: break
      v.box(a,Y0+2,G+27+k,b,Y1-2,G+28+k,'shed','shed2')
      v.p(a,Y1-3,G+27+k,'white'); v.p(b-1,Y1-3,G+27+k,'white')
    v.box(x0,Y1-3,G+27,x0+13,Y1-2,G+28,'white')
  # De Lijn op de kopgevel

  # de straat, de blauwe strook, het plein met de ballon
  v.box(0,Y1,1,60,Y1+2,2,'busblauw'); v.box(0,Y1+2,1,60,28,2,'asfalt','asfalt2')
  for x in range(2,60,6): v.box(x,24,1,x+3,25,2,'white')
  v.box(0,28,1,60,36,2,'tegel','tegel2')

  for x in(30,46): lantaarn(v,x,30,12)
  for x,y,c in((26,30,'red'),(36,32,'#1F5FAE'),(40,29,'gold'),(52,31,'white')): mens(v,x,y,c)
  return v

def rdsplein():
  """Het Rector De Somerplein, naar de foto's: een lange, licht gebogen wand van groen glas met onderaan de donkere
  tunnelmond naar de ondergrondse fietsenstalling. Ervoor zakt een brede helling in kasseien onder het plein naar die
  mond, met treden langs de kant. Bovenop het plein de glazen luifel van de bushaltes en Fonske, vooraan de straat."""
  v=V(60,36,34); ground(v,'asfalt','asfalt2')
  P=G+7
  def yw(x): return 13+int(round(6*(1-((x-30)/31)**2)))           # de wand buigt naar de kijker
  for x in range(60):
    w=yw(x)
    v.box(x,0,1,x+1,w,P,'cobble','cobble2')                          # het plein achter de wand
    for z in range(1,P+2): v.p(x,w,z,'glaswand' if (x+z//4)%6 else 'glaswand2')
    v.p(x,w,P+1,'glaswand2')
    # de helling ervoor: zakt van pleinhoogte links tot de straat aan de mond, onder het plein
    top=max(1,P-1-int(x*(P-1)/34)) if x<42 else 1
    for y in range(w+1,31):
      v.box(x,y,1,x+1,y+1,top+1,'cobble' if (x+y)%4 else 'cobble2')
    v.box(x,30,1,x+1,31,P-1,'beton','beton2')                       # de keermuur vooraan, op pleinhoogte
  for x in range(42,52):
    w=yw(x)
    for z in range(1,G+6): v.p(x,w,z,'nzwart')
    v.p(x,w,G+6,'beton'); v.p(x,w,G+7,'beton')
  # treden van de straat naar de helling, rechts
  for k in range(4): v.box(52+k*2,20,1,54+k*2,30,G+1+k,'beton2' if k%2 else 'beton')
  # bovenop het plein: de glazen luifel van de bushaltes en Fonske
  for x in(8,18,28,38): v.box(x,6,P,x+1,7,P+8,'steel2')
  v.box(4,2,P+8,44,10,P+9,'ijsglas','ijsglas2')
  v.box(48,4,P,52,8,P+3,'stone2'); v.box(49,5,P+3,51,7,P+7,'beeld'); v.p(50,6,P+7,'beeld'); v.p(51,5,P+7,'water')
  for x,y,c in((20,11,'red'),(30,4,'#1F5FAE'),(46,11,'gold'),(12,12,'white')):
    v.p(x,y,P,'been'); v.p(x,y,P+1,c); v.p(x,y,P+2,'huid'); v.p(x,y,P+3,'haar')
  bus(v,8,32,16)
  return v

def lemmens():
  """Het Lemmensinstituut aan de Lemmensberg, naar de foto's: een lange vleugel van twee lagen in rode baksteen met een
  leien mansardedak vol dakramen en een spits torentje, en ernaast de neoromaanse kerk, nu concertzaal, met een groot
  roosvenster in de gevel, rondboogvensters en een klokkentoren met een witte wijzerplaat. Ervoor de ronde
  bloemenperk op het pleintje, en auto's."""
  v=V(60,36,52); ground(v,'asfalt','asfalt2')
  # de lange vleugel en de korte haaks erop
  for x0,y0,x1,y1 in((2,3,40,12),(2,12,11,26)):
    v.box(x0,y0,G,x1,y1,G+11,'lmbaks','lmbaks2'); v.box(x0,y0,G+5,x1,y1,G+6,'stone2')
    ramen(v,x0,y0,x1,y1,(G+1,G+7),1,3,3,'raamgrijs',mx=2)
    v.box(x0,y0,G+11,x1,y1,G+12,'stone2')
  mansarde(v,(2,3,40,12),None,G+12,5)
  mansarde(v,(2,12,11,26),None,G+12,5)
  for x in range(6,38,5): v.box(x,9,G+13,x+3,10,G+14,'glas2')
  v.pyr(24,9,30,13,G+12,9,'leien','leien2'); v.box(25,11,G+11,29,13,G+12,'lmbaks')
  v.box(25,12,G,29,13,G+11,'lmbaks2'); v.front(26,G+1,2,5,'dark',12,True)
  # de kerk met het roosvenster
  K0,K1,Y0,Y1=40,56,3,27
  v.box(K0,Y0,G,K1,Y1,G+20,'lmbaks','lmbaks2')
  zadel(v,K0,Y0,K1,Y1,G+20,8,'lmbaks','lmbaks2','leien','leien2','y')
  for k in range(8):
    for x in range(K0+k,K1-k,2): v.p(x,Y1-1,G+20+k,'lmbaks2')
  cx,cz=48,G+16
  for x in range(K0,K1):
    for z in range(G+9,G+24):
      dd=math.hypot(x+.5-cx,z+.5-cz)
      if dd<=5.6:
        ring=dd>4.0; spaak=abs(round(math.degrees(math.atan2(z+.5-cz,x+.5-cx))/45)*45-math.degrees(math.atan2(z+.5-cz,x+.5-cx)))<12
        v.p(x,Y1-1,z,'white' if ring else ('white2' if dd<1.2 or (spaak and dd>2) else 'dark'))
  for x in(K0+2,K0+5,K1-7,K1-4): v.front(x,G+2,2,5,'raamgrijs',Y1-1,True)
  v.front(46,G,4,7,'dark',Y1-1,True)
  for y in range(Y0+2,Y1-3,5):
    for z0 in(G+2,G+10):
      v.side(y,z0,3,6,'raamgrijs',K1-1); v.p(K1-1,y,z0+5,'lmbaks'); v.p(K1-1,y+2,z0+5,'lmbaks')
  # de klokkentoren op de hoek
  # het klokkentorentje bovenop de gevel
  v.box(45,Y1-6,G+24,51,Y1,G+36,'lmbaks','lmbaks2'); v.box(45,Y1-1,G+30,51,Y1,G+31,'stone2')
  v.box(46,Y1-1,G+31,50,Y1,G+35,'dark'); v.box(50,Y1-5,G+31,51,Y1-1,G+35,'dark')
  v.box(47,Y1-1,G+26,49,Y1,G+29,'white')
  v.pyr(44,Y1-7,52,Y1+1,G+36,6,'leien','leien2'); v.box(48,Y1-4,G+42,49,Y1-3,G+46,'steel2')
  # het ronde perk en de auto's
  for x in range(12,32):
    for y in range(20,36):
      dd=math.hypot(x+.5-22,y+.5-28)
      if dd<=6.5: v.p(x,y,1,'roest' if dd<5.6 else 'stone2')
  for x,y in((19,26),(24,29),(21,31),(25,25)): v.box(x,y,G,x+1,y+1,G+3,'leaf')
  wagen(v,34,30,'white'); wagen(v,44,31,'#1F5FAE'); wagen(v,2,30,'red')
  for x,y in((14,15),(36,15)):
    for k in range(9):
      r=max(0,(8-k)//3); v.box(x-r,y-r,G+k,x+1+r,y+1+r,G+k+1,'leaf2' if k%2 else 'leaf')
  return v

def maartensdal():
  """Sint-Maartensdal (Renaat Braem, 1958-70), naar de foto's: drie torens met afgeschuinde hoeken, oranje lisenen over de volle
  hoogte en grijze en witte borstweringen ertussen, bovenaan een kroon van witte betonblokken; de hoogste draagt op een
  witte bok de naald met een schijf. Ertussen lange oranje blokken van tien lagen met grijze balkons, en groen."""
  v=V(60,36,112); ground(v,'grass','grass2')
  def toren(x0,y0,n,top):
    x1,y1=x0+n,y0+n
    for x in range(x0,x1):
      for y in range(y0,y1):
        v.box(x,y,G,x+1,y+1,top,'mdgrijs','mdgrijs2')
    m=n//2
    for u in range(n):
      for z in range(G,top):
        for (px,py,face) in ((x0+u,y1-1,'v'),(x1-1,y0+u,'r')):
          if u in(1,2,n-3,n-2): c='mdoranje'
          elif u==m: c='mdgrijs2'
          elif (z-G)%3==1: c='raamgrijs'
          elif (z-G)%3==2: c='white'
          else: c=None
          if c: v.p(px,py,z,c)
    # de kroon: witte blokken die op en neer gaan rond de rand
    for x in range(x0,x1):
      for y in range(y0,y1):
        rand_=x in(x0,x1-1) or y in(y0,y1-1)
        if rand_: v.box(x,y,top,x+1,y+1,top+(10 if (x+y)%3==0 else 2),'white','white2')
        else: v.box(x,y,top,x+1,y+1,top+3,'white','white2')
  def blokje(x0,y0,x1,y1,top):
    v.box(x0,y0,G,x1,y1,top,'mdoranje','mdoranje2')
    for z in range(G+2,top,3):
      for x in range(x0+2,x1-2,3): v.box(x,y1-1,z,x+2,y1,z+2,'raamgrijs')
      for y in range(y0+1,y1-1,3): v.box(x1-1,y,z,x1,y+2,z+2,'raamgrijs')
    m=(x0+x1)//2; v.box(m-1,y1-1,G,m+2,y1,top,'mdgrijs','mdgrijs2')
    v.box(x0,y0,top,x1,y1,top+1,'beton')
  blokje(14,25,33,32,G+24); blokje(46,11,58,18,G+24)
  toren(2,11,10,G+55); toren(30,1,9,G+48); toren(37,21,11,G+74)
  # de bok en de naald op de hoogste
  bx,by,bz=42,26,G+84
  for k in range(10):
    for sx,sy in((-5,-5),(5,-5),(-5,5),(5,5)):
      v.box(bx+int(sx*(1-k/10)*.8),by+int(sy*(1-k/10)*.8),bz+k,bx+int(sx*(1-k/10)*.8)+1,by+int(sy*(1-k/10)*.8)+1,bz+k+1,'white','white2')
  v.box(bx,by,bz,bx+1,by+1,bz+32,'steel','steel2'); v.box(bx-1,by-1,bz+18,bx+2,by+2,bz+19,'steel2')
  for x,y,h in((35,34,9),(8,30,9),(53,30,10),(3,33,8),(20,12,9)): tree(v,x,y,h)
  return v

def devaart():
  """De Vaartkom, naar de foto's: de silo's van de Molens Van Orshoven, een rij witte betonnen cilinders met een
  rand bovenop, ernaast de hoge toren in bruine baksteen met een glazen strook en een mast, ervoor het oude pakhuis
  met een rood pannendak en dakkapellen, de kade met de blauwe reling en het water van de vaart."""
  v=V(60,36,72); ground(v,'cobble','cobble2')
  v.box(0,26,0,60,36,2,'water'); v.box(0,24,1,60,26,G+1,'kade','kade')
  for x in range(0,60,2): v.p(x,25,G+1,'hvblauw'); v.p(x,25,G+2,'hvblauw')
  v.box(0,25,G+2,60,26,G+3,'hvblauw')
  # de silo's
  for i in range(9):
    cx=8+i*5
    for x in range(cx-3,cx+3):
      for y in range(5,13):
        dd=math.hypot(x+.5-cx,y+.5-9)
        if dd<=2.5:
          a=math.atan2(y+.5-9,x+.5-cx)
          c='silo' if -0.4<a<1.9 else ('silo2' if a>=1.9 else 'silo3')
          v.box(x,y,G,x+1,y+1,G+44,c)
  v.box(4,4,G+44,52,14,G+49,'galerij','galerij2')
  for x in range(5,52,3): v.box(x,13,G+45,x+2,14,G+48,'raamgrijs'); v.box(51,x-1 if x<14 else 5,G+45,52,(x+1) if x<14 else 6,G+48,'raamgrijs')
  v.box(4,4,G+49,52,14,G+50,'platdak','platdak2')
  # de toren
  v.box(51,3,G,59,15,G+54,'bbrown' if 'bbrown' in C else 'brick','bbrown2' if 'bbrown2' in C else 'brick2')
  for z in range(G+4,G+52):
    v.p(55,14,z,'raamgrijs' if z%3 else 'dark')
  v.box(52,4,G+50,58,14,G+53,'raamgrijs'); v.box(51,3,G+54,59,15,G+55,'beton')
  for z in range(G+55,G+68):
    w=max(0,(G+68-z)//5); v.box(55-w,8-w,z,56+w,9+w,z+1,'steel2') if z%2 else v.box(55,8,z,56,9,z+1,'steel')
  # het pakhuis ervoor
  X0,X1,Y0,Y1=12,40,14,23
  v.box(X0,Y0,G,X1,Y1,G+12,'bbrown' if 'bbrown' in C else 'brick','bbrown2' if 'bbrown2' in C else 'brick2')
  v.box(X0,Y1-1,G,X0+7,Y1,G+6,'white','white2')
  ramen(v,X0,Y0,X1,Y1,(G+1,G+5,G+9),1,2,2,'raamgrijs',mx=1)
  zadel(v,X0,Y0,X1,Y1,G+12,6,'bbrown' if 'bbrown' in C else 'brick','bbrown2' if 'bbrown2' in C else 'brick2','pan','pan2','x')
  for x in range(X0+3,X1-3,4): v.box(x,Y1-3,G+13,x+2,Y1-1,G+15,'white'); v.p(x,Y1-2,G+13,'raamgrijs')
  # een lager stuk links
  blok(v,2,12,12,23,9,'bbrown' if 'bbrown' in C else 'brick','bbrown2' if 'bbrown2' in C else 'brick2','beton','beton2','stone2'); ramen(v,2,12,12,23,(G+2,G+6),1,2,2,'raamgrijs')
  v.box(3,24,G+1,4,25,G+12,'steel'); lantaarn(v,30,24,10)
  # een binnenschip op de vaart
  v.box(8,29,1,34,33,G+1,'dark'); v.box(8,29,G+1,34,33,G+2,'red'); v.box(28,29,G+2,33,33,G+6,'white','white2'); v.box(29,32,G+4,32,33,G+5,'win')
  return v

def abinbev():
  """De Stella Artois-brouwerij van AB InBev aan de Vaartkom, naar de foto's: een grote cilinder in donkergrijs
  geperforeerd metaal op een voet in lichte natuursteen, geklemd tussen twee hoge torens in bruinrood graniet;
  bovenop, in het midden, een kleinere lichte cilinder met het rode etiket rechtop naar voren. Rechts het oranjerode
  blok met de ronde ramen en de hoge ramen met rode kaders, en ervoor een laag gebouw in baksteen."""
  v=V(60,36,64); ground(v,'grass','grass2'); v.box(0,32,1,60,36,2,'asfalt','asfalt2')
  def toren(x0,y0,x1,y1,h):
    v.box(x0,y0,G,x1,y1,G+h,'graniet','graniet2')
    for z in range(G+4,G+h,4): v.box(x0,y1-1,z,x1,y1,z+1,'graniet2'); v.box(x1-1,y0,z,x1,y1,z+1,'graniet2')
    v.box(x0,y0,G+h,x1,y1,G+h+1,'platdak','platdak2')
  v.box(6,2,G,32,10,G+40,'graniet','graniet2'); v.box(6,2,G+40,32,10,G+41,'platdak','platdak2')
  toren(1,5,8,23,46); toren(30,5,37,20,46)
  cx,cy,r=19,17,10
  for x in range(cx-r-1,cx+r+2):
    for y in range(cy-r-1,cy+r+2):
      d=math.hypot(x+.5-cx,y+.5-cy)
      if d<=r:
        for z in range(G,G+44):
          if d>r-1.3:
            if z<G+9: c='natsteen' if (z+x)%4 else 'natsteen2'
            else: c='cilinder2' if (x*3+y*5+z*7)%11==0 else 'cilinder'
          else: c='cilinder'
          v.p(x,y,z,c)
        v.p(x,y,G+44,'platdak')
  r2=5.5
  for x in range(cx-6,cx+7):
    for y in range(cy-6,cy+7):
      if math.hypot(x+.5-cx,y+.5-cy)<=r2:
        for z in range(G+45,G+57): v.p(x,y,z,'lichtcil' if z%3 else 'lichtcil2')
        v.p(x,y,G+57,'platdak')
  # het etiket rechtop op de voorkant van de kleine cilinder, naar de kijker
  for x in range(cx-7,cx+8):
    for y in range(cy-7,cy+8):
      d=math.hypot(x+.5-cx,y+.5-cy)
      if not (r2-1.2<d<=r2): continue
      if (x+.5-cx)+(y+.5-cy)<1: continue
      s=abs((x+.5-cx)-(y+.5-cy))
      for z in range(G+46,G+56):
        dz=abs(z+.5-G-51)
        if s<=5.2 and dz<=4.5 and not (s>4 and dz>3.5):
          rimm=s>4.1 or dz>3.6
          v.p(x,y,z,'goud' if rimm or (s<1 and dz<1.5) else 'etiket')
  # het oranjerode blok rechts
  X0,X1,Y0,Y1=39,59,5,26
  v.box(X0,Y0,G,X1,Y1,G+26,'oranjerood','oranjerood2'); v.box(X0,Y0,G+26,X1,Y1,G+27,'platdak','platdak2')
  for x in(41,46,51,56):
    v.box(x,Y1-1,G+19,x+2,Y1,G+21,'blauwglas')
    v.box(x-1,Y1-1,G+6,x+2,Y1,G+16,'redkader'); v.box(x,Y1-1,G+7,x+1,Y1,G+15,'blauwglas')
  for x in range(X0+3,X1-3,3): v.p(x,Y1-1,G+23,'white')
  for y in range(Y0+2,Y1-2,4): v.side(y,G+6,2,10,'blauwglas',X1-1)
  v.box(X0+2,Y1,G,X1-1,Y1+5,G+8,'brick','brick2'); v.box(X0+2,Y1,G+8,X1-1,Y1+5,G+9,'beton2')
  v.box(X0+4,Y1+4,G+5,X1-3,Y1+5,G+6,'dark')
  for x,y in((2,30),(31,30),(58,31)): tree(v,x,y,9)
  lantaarn(v,34,30,14)
  return v

def hal5():
  """HAL 5 in Kessel-Lo, naar de foto's: oude spoorweghallen in rode baksteen naast elkaar, elk met een puntgevel en een
  dak in leien en rode pannen, grote segmentboogvensters met veel ruitjes, drie rondbogen in een gevel, kleurige
  muurschilderingen onder de vensters, en een terras met rode olievaten als bloembakken en rode parasols."""
  v=V(60,36,40); ground(v,'cobble','cobble2')
  def hal(x0,x1,y0,y1,h,dak,dak2,boog):
    v.box(x0,y0,G,x1,y1,G+h,'hal5baks','hal5baks2'); v.box(x0,y0,G,x1,y1,G+1,'stone2')
    w=x1-x0; zadel(v,x0,y0,x1,y1,G+h,w//2,'hal5baks','hal5baks2',dak,dak2,'y')
    m=(x0+x1)//2
    if boog:
      for x in(x0+1,m-2,x1-5): v.front(x,G,4,7,'win',y1-1,True)
    else:
      for x in(x0+2,x1-6):
        v.front(x-1,G,6,10,'stone2',y1-1,True); v.front(x,G,4,9,'win',y1-1,True)
    v.front(m-1,G+h+2,2,3,'raamgrijs',y1-1)
  hal(2,16,3,24,12,'hal5dak','leien2',False); hal(16,30,3,24,12,'pan','pan2',True); hal(30,44,3,24,12,'hal5dak','leien2',False)
  # de lange zijgevel rechts met segmentbogen en muurschilderingen
  v.box(44,6,G,58,24,G+10,'hal5baks','hal5baks2'); v.gable(44,6,58,24,G+10,5,'hal5dak','leien2','x')
  for y in range(8,23,5):
    v.side(y,G+4,3,5,'raamgrijs',57); v.box(57,y,G+8,58,y+3,G+9,'hal5baks2')
    for z in range(G+5,G+9,2): v.box(57,y,z,58,y+3,z+1,'white')
    v.side(y,G+1,3,3,['turkoois','#E0457B','geel'][y%3],57)
  for x in range(46,58,4): v.box(x,23,G,x+2,24,G+5,'raamgrijs')
  # het terras
  for x,y in((6,28),(14,31),(24,28),(34,31),(44,28),(52,32)):
    v.box(x,y,G,x+2,y+2,G+3,'red'); v.box(x,y,G+3,x+2,y+2,G+4,'leaf')
  for x,y in((10,30),(30,29),(48,30)): v.box(x,y,G,x+1,y+1,G+9,'red'); v.box(x,y,G+9,x+1,y+1,G+10,'dark')
  for x,y in((18,29),(38,32)): bank(v,x,y,4)
  for x,y,c in((12,27,'red'),(20,32,'#1F5FAE'),(27,30,'gold'),(41,27,'white'),(50,27,'green')): mens(v,x,y,c)
  return v

def waaiberg():
  """De Waaiberg aan de Tervuursevest, met 't Elixir, naar Street View: een wit huis met de topgevel naar de straat
  onder een steil donker dak met bruine windveren. Van boven naar onder: drie kleine ramen in de punt, een rij van drie
  grote ramen in bruine kaders met links het rode paneel, een donkere band met het opschrift, en een teruggezet
  gelijkvloers op bruine kolommen achter het terras met zijn glazen reling en zwarte parasols. Rechts een lage witte
  aanbouw met de bruine houten deur van 't Elixir."""
  v=V(60,36,52); ground(v,'grass','grass2'); v.box(0,31,1,60,36,2,'klinker','klinker2')
  X0,X1,Y0,Y1=12,32,4,22; W=13; RH=14
  v.box(X0,Y0,G,X1,Y1,G+W,'white','white')
  zadel(v,X0,Y0,X1,Y1,G+W,RH,'white','white','waaidak','waaidak2','y')
  half=(X1-X0)/2
  for k in range(RH+1):
    o=int(round(k*half/RH))
    for x in(X0+o-1,X1-o):
      if X0-1<=x<=X1: v.p(x,Y1,G+W+k,'waaibruin')
  m=(X0+X1)//2
  for x in(m-5,m-1,m+3): v.box(x,Y1-1,G+W+2,x+2,Y1,G+W+5,'donkerglas'); v.box(x,Y1-1,G+W+1,x+2,Y1,G+W+2,'waaibruin')
  # de rij van drie grote ramen en het rode paneel
  v.box(X0+1,Y1-1,G+7,X0+4,Y1,G+13,'red')
  v.box(X0+5,Y1-1,G+8,X1-1,Y1,G+13,'waaibruin')
  for x in(X0+6,X0+11,X0+16): v.box(x,Y1-1,G+9,x+4,Y1,G+12,'donkerglas')
  # de band met het opschrift
  v.box(X0+1,Y1-1,G+6,X1-1,Y1,G+7,'white')
  for x in range(X0+5,X1-2):
    if x%2==0 or x%5==0: v.p(x,Y1-1,G+6,'dark')
  # gelijkvloers teruggezet op bruine kolommen
  for y in range(Y1-3,Y1):
    for z in range(G,G+6):
      for x in range(X0+1,X1-1): v.a[x,y,z]=0
  v.box(X0+1,Y1-4,G,X1-1,Y1-3,G+6,'donkerglas')
  for x in(X0+1,X0+7,X0+13,X1-2): v.box(x,Y1-3,G,x+1,Y1,G+6,'waaibruin')
  v.box(X0+1,Y1-1,G+5,X1-1,Y1,G+6,'waaibruin')
  # de dakkapel op de rechterhelling
  for y in range(Y0+2,Y1-3):
    for x in range(X1-3,X1+1):
      for z in range(G+W,G+W+8): v.a[x,y,z]=0
    for z in range(G+W,G+W+5):
      for x in range(X0+10,X1-3): v.p(x,y,z,'waaidak2')
      v.p(X1-4,y,z,'waaidak2')
    v.box(X0+10,y,G+W+5,X1-2,y+1,G+W+6,'waaidak')
  for y in range(Y0+3,Y1-4,3): v.box(X1-4,y,G+W+1,X1-3,y+2,G+W+4,'glas')
  v.box(X1-4,Y0+2,G+W,X1-3,Y1-3,G+W+1,'white')
  # de lage aanbouw rechts met 't Elixir
  A0,A1=X1,52
  v.box(A0,Y0+5,G,A1,Y1,G+9,'white','white'); v.box(A0,Y0+5,G+9,A1,Y1,G+10,'platdak','platdak2')
  for x in range(A0+2,A1-5): v.p(x,Y1-1,G+7,'dark' if x%2 else 'white')
  v.box(A0+9,Y1-1,G,A0+15,Y1,G+6,'deurhout'); v.box(A0+12,Y1-1,G,A0+13,Y1,G+6,'waaibruin')
  v.box(A1-4,Y1-1,G+2,A1-1,Y1,G+6,'red')
  for y in range(Y0+5,Y1):
    v.p(X1,y,G+12,'steel2'); v.p(X1,y,G+11,'glasreling')
  for y in range(Y0+5,Y1,3): v.box(X1,y,G+10,X1+1,y+1,G+12,'steel2')
  # het terras met de glazen reling en de zwarte parasols
  v.box(X0-8,Y1,1,X1+1,30,G+1,'tegel','tegel2')
  for x in range(X0-8,X1+1):
    v.p(x,29,G+1,'glasreling'); v.p(x,29,G+2,'glasreling'); v.p(x,29,G+3,'steel2')
    if x%4==0: v.box(x,29,G+1,x+1,30,G+3,'steel2')
  for y in range(Y1,30):
    v.p(X0-8,y,G+1,'glasreling'); v.p(X0-8,y,G+2,'glasreling'); v.p(X0-8,y,G+3,'steel2')
  for x,y in((X0-5,25),(X0+3,26),(X0+11,26),(X1-4,25)):
    v.box(x,y,G+1,x+1,y+1,G+9,'nzwart'); v.box(x,y,G+3,x+1,y+1,G+7,'nzwart2')
    v.p(x,y,G+9,'steel2')
  # de bundel latten op het terras
  tree(v,3,8,12); tree(v,4,22,10); tree(v,57,27,9)
  for x,y,c in((18,27,'red'),(26,26,'#1F5FAE'),(44,26,'gold')): mens(v,x,y,c)
  return v

# ── Thomas Morus (20 december 2026) ─────────────────────────────────────────
# Het kotcomplex aan de Tervuursevest, uit de schetsen op https://claude.ai/artifact/Df4TJAqGMnaQCGLYH1XeGY:
# drie lange blokken A, B en C van vier lagen, uitgemeten op de plattegrond, met de treurwilg, de oprit en
# de fietsenstalling uit de foto's.
C.update(tmwit='#E2DCCB',tmwit2='#D8D1BE',tmband='#F7F5EF',tmbaks='#A9553C',tmbaks2='#954A33',tmbaks3='#87412D',
  tmdak='#8A6E5C',tmdak2='#7C6151',tmrand='#A8A296',tmrand2='#9C968A',wilg='#9DB84A',wilg2='#87A33D')
TM_FIETS=('red','#1F5FAE','nzwart2','steel','#2F9E6B','gold','white','#C9A097')
# De blokken en de bijgebouwtjes op de plattegrond, in pixels: s langs de blokken naar het zuiden, p naar het oosten.
TM_GEB=dict(C=(-154,265,841,921),B=(155,551,691,768),A=(432,818,549,625),hok=(449,530,640,687),bij=(583,668,679,710))
TM_K,TM_F,TM_WB=0.0575,2,5.6       # blokjes per pixel, hoeveel verder de blokken uit elkaar staan, hoe dik een blok is

def tm_naar(s,p,ox=0,oy=0):
  """Van de plattegrond naar het perceel: zo gedraaid dat de zuidkoppen op de achterste lange zijde (de
  Tervuursevest) liggen, en twee keer zo diep, zodat de blokken op 45 graden staan en het perceel vullen."""
  X,Y=TM_K*s,-TM_K*p; R5=math.sqrt(5)
  return (2*X+Y)/R5+ox,TM_F*(-X+2*Y)/R5+oy
_tm=[tm_naar(s,p) for s0,s1,p0,p1 in TM_GEB.values() for s in(s0,s1) for p in(p0,p1)]
TM_O=(.4-min(a for a,_ in _tm),3.4-min(b for _,b in _tm))

def tm_wilg(v,cx,cy,rx,ry,top):
  """De treurwilg: een dikke stam die zich splitst, een koepel en lange twijgen die als een gordijn hangen."""
  x,y=int(cx)-1,int(cy)-1
  v.box(x,y,G,x+2,y+2,G+6,'wood')
  for k in range(5): v.p(x-1-k//2,y+k//3,G+6+k,'wood'); v.p(x+2+k//2,y+1,G+6+k,'wood'); v.p(x+1,y+2+k//3,G+6+k,'wood')
  for X in range(int(cx-rx)-1,int(cx+rx)+2):
    for Y in range(int(cy-ry)-1,int(cy+ry)+2):
      i,j=X+.5-cx,Y+.5-cy; t=math.hypot(i/rx,j/ry)
      if t>1: continue
      hi=top-int(t**1.6*7)
      if t<.5: lo=hi-4
      else:
        q=(X*7+Y*13)%5
        lo=G+1+q if (X+Y)%2==0 else G+5+q
        if abs(i-j)<=1.6 and i+j>1.5: lo=G+7+q%2             # vooraan hangen ze korter: daar zie je de stam
      for z in range(lo,hi):
        if v.a[X,Y,z,3]: continue
        hang=z<hi-3
        v.p(X,Y,z,'wilg2' if (hang and (X+Y)%4==0) or (not hang and (X+2*Y+z)%3==0) else 'wilg')

def tm_fiets(v,x,y,c):
  """Een fiets: twee wielen en een kader in kleur."""
  v.p(x,y,G,'nzwart'); v.p(x,y+2,G,'nzwart'); v.p(x,y+1,G,c); v.p(x,y+1,G+1,c); v.p(x,y,G+1,'nzwart2'); v.p(x,y+2,G+1,'steel')

def thomasmorus():
  """Thomas Morus. De Tervuursevest is de achterste lange zijde, met de zuidkoppen van A, B en C op één lijn
  ernaast. De blokken staan twee keer zo ver uit elkaar als op de plattegrond (onderling even ver) en op 45 graden,
  zodat ze in de isometrie horizontaal liggen en je op de drie westgevels kijkt: een raster in gebroken wit, met
  baksteen aan de koppen. Vooraan het weggetje voor de noordkoppen, de fietsenstalling als driehoek voor C, de
  oprit langs B, de treurwilg voor de kop van A en het fietsenhok tussen B en A."""
  v=V(60,36,26); ground(v,'grass','grass2')
  top=G+12; R2=math.sqrt(2); WB=TM_WB
  def as_(n):
    s0,s1,p0,p1=TM_GEB[n]; pc=(p0+p1)/2
    return tm_naar(s0,pc,*TM_O),tm_naar(s1,pc,*TM_O),s0,s1
  def waar(n,x,y):
    """Hoe ver langs blok n (0 aan de noordkop, 1 aan de zuidkop), hoe ver ervan (+ naar het westen), en s."""
    (ax,ay),(bx,by),s0,s1=as_(n); dx,dy=bx-ax,by-ay; L2=dx*dx+dy*dy
    t=((x+.5-ax)*dx+(y+.5-ay)*dy)/L2; d=((y+.5-ay)*dx-(x+.5-ax)*dy)/math.sqrt(L2)
    return t,d,s0+t*(s1-s0)
  def tt(n,s): s0,s1,_,_=TM_GEB[n]; return (s-s0)/(s1-s0)
  cel={}
  for x in range(60):
    for y in range(36):
      for n in('C','B','A'):
        t,d,s=waar(n,x,y)
        if 0<=t<=1 and abs(d)<=WB/2: cel[(x,y)]=(n,s,d)
  def bij(n,t0,t1,d0,d1):
    """De blokjes naast blok n, tussen t0 en t1 langs het blok en d0 tot d1 ervan."""
    return [(x,y) for x in range(60) for y in range(36) if (x,y) not in cel
            for t,d,_ in [waar(n,x,y)] if t0<=t<=t1 and d0<=d<d1]
  # de Tervuursevest langs de achterkant
  v.box(0,0,1,60,3,2,'asfalt','asfalt2')
  for x in range(0,60,4): v.p(x,1,1,'white')
  # het weggetje voor de noordkoppen langs, wat schuin: vlak voor de kop van C en verder van die van A
  for x in range(60):
    for y in range(36):
      if abs(y+.5-(31.3+0.082*(x-.9)))<=.9: v.p(x,y,1,'asfalt2' if (x+y)%5==0 else 'asfalt')
  # de oprit langs de westgevel van B en de plaats voor zijn noordkop
  for x,y in bij('B',-.12,.72,WB/2,WB/2+2.2): v.p(x,y,1,'asfalt2' if (x+y)%5==0 else 'asfalt')
  # de drie blokken: baksteen aan de koppen met een donkere strook tegen het wit, de westgevel met ramen
  for (x,y),(n,s,d) in cel.items():
    s0,s1,_,_=TM_GEB[n]; E=1.9/TM_K
    kop=s<s0+E or s>s1-E
    rand=not kop and (s<s0+E+.9/TM_K or s>s1-E-.9/TM_K)
    buiten=(x,y+1) not in cel or (x+1,y) not in cel
    for z in range(G,top):
      r=(z-G)%3
      if kop: c='tmbaks2' if (x+y+z)%5==0 else 'tmbaks'
      elif rand and buiten: c='tmbaks3'
      elif buiten and d>0: c='tmband' if r==0 or x%3==2 else 'raamgrijs'
      elif buiten: c='tmband' if r==0 else 'tmwit'
      else: c='tmwit'
      v.p(x,y,z,c)
    if kop and buiten and (s<s0+E*.6 or s>s1-E*.6):               # de raampjes van de trap
      for z in range(G+2,top-1,3):
        if (x+y)%2==0: v.p(x,y,z+(x%2),'raamgrijs')
    v.p(x,y,top,'tmdak2' if (x*3+y)%5==0 else 'tmdak')
  for (x,y) in list(cel):                                           # de grijze dakrand
    for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
      q=(x+dx,y+dy)
      if q not in cel and 0<=q[0]<60 and 0<=q[1]<36: v.p(*q,top,'tmrand2' if (q[0]+q[1])%5==0 else 'tmrand')
  # de schouw op de noordkop, en een wit kastje op elke kop
  for n in('C','B','A'):
    (ax,ay),(bx,by),_,_=as_(n)
    for t,c,h,o in((.04,'tmbaks',2,0),(.12,'white',1,-1),(.95,'white',1,0)):
      x,y=int(ax+t*(bx-ax))+o,int(ay+t*(by-ay))
      v.box(x,y,top+1,x+2,y+2,top+1+h,c,'tmbaks2' if c=='tmbaks' else None)
  # het fietsenhok tussen B en A, tegen B, en verder naar het zuiden het lage bijgebouwtje
  for x,y in bij('B',tt('B',449),tt('B',530),WB/2,WB/2+3.2):
    v.p(x,y,G+4,'steel2' if (x+y)%3 else 'steel')
    if (x+y)%5==0: v.box(x,y,G,x+1,y+1,G+4,'white')
    elif (x+y)%2: k=(x*3+y)%len(TM_FIETS); v.p(x,y,G,TM_FIETS[k]); v.p(x,y,G+1,TM_FIETS[k])
  for x,y in bij('B',tt('B',583),tt('B',668),WB/2,WB/2+2.2):
    v.box(x,y,G,x+1,y+1,G+4,'tmbaks','tmbaks2'); v.p(x,y,G+4,'tmrand')
  # de fietsenstalling: een driehoek voor de westgevel van C, met de basis op de lijn van de noordkop van B
  # (van de gevel van C tot de westhoek van B) en de punt verder naar het noorden tegen C
  def uw(x,y): return (x-y)/R2,(x+y)/R2
  (cx,cy),_,_,_=as_('C'); (bx0,by0),_,_,_=as_('B')
  wc=uw(cx,cy)[1]+WB/2; ub,wb=uw(bx0,by0); wb+=WB/2; H=.85*(wb-wc)
  def binnen(px,py):
    u,w=uw(px,py)
    return wc<=w<=wb and ub-H*(wb-w)/(wb-wc)<=u<=ub
  for x in range(60):
    for y in range(36):
      if (x,y) not in cel and binnen(x+.5,y+.5): v.p(x,y,1,'asfalt2' if (x+y)%4==0 else 'asfalt')
  for x in range(0,60,2):                                           # in rijen, met een gangetje ertussen
    for y in range(0,36,3):
      yy=y+(x//2)%2
      if sum((x,yy+k) not in cel and binnen(x+.5,yy+k+.5) for k in range(3))>=2 and binnen(x+.5,yy+1.5):
        tm_fiets(v,x,yy,TM_FIETS[(x*3+yy)%len(TM_FIETS)])
  # een haag langs de westgevel van A
  for x,y in bij('A',.12,.88,WB/2,WB/2+1):
    if (x*7+y)%11<8: v.p(x,y,G,'taxus' if (x+y)%3 else 'taxus2')
  # de treurwilg naast de oprit, net voor de kop van A
  t,d=tt('B',285),WB/2+4.2
  (ax,ay),(bx,by),_,_=as_('B'); L=math.hypot(bx-ax,by-ay)
  tm_wilg(v,ax+t*(bx-ax)-d*(by-ay)/L,ay+t*(by-ay)+d*(bx-ax)/L,3.9,3.9,G+18)
  return v

# In de volgorde waarin ze bijkwamen; maak.py tekent ze als laatste, zodat de rest zijn kleurnummers houdt.
N=dict(lerkeveld=lerkeveld,bioscience=bioscience,chemtech=chemtech,atletiek=atletiek,heverlee=heverlee,heilighart=heilighart,brabanthal=brabanthal,sportoase=sportoase,ebib=ebib,groept=groept,pauscollege=pauscollege,devalk=devalk,agora=agora,fsw=fsw,erasmushuis=erasmushuis,stadskantoor=stadskantoor,martelaren=martelaren,busstation=busstation,rdsplein=rdsplein,lemmens=lemmens,maartensdal=maartensdal,devaart=devaart,abinbev=abinbev,hal5=hal5,waaiberg=waaiberg,thomasmorus=thomasmorus)
