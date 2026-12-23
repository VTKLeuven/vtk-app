"""Het Triflexkot (Minderbroedersstraat 27), het verborgen gebouw van Blokken (23 december 2026, een easter egg):
enkel het huidige praesidium en wie het bestuur aanduidt, ziet het (`STUDY_SECRET_BUILDINGS` in het contract).
Gekozen uit https://claude.ai/artifact/2SzzvuQnXguT9FpEJHCZgz, met de hand uit voorstel 1 op de kopgevel.
Een kleur heet hier `tk...`, want `C` is gedeeld."""
from stad import *

C.update(tkbaks='#AE5840',tkbaks2='#A04C36',tkboog='#C9795A',tkluik='#4F2C26',tkluik2='#6B3E34',tkluik3='#3E211D',
  tkzand='#DDD0B4',tkzand2='#C9BB9C',tkplint='#CDBE9F',tkplint2='#BEAF90',tkpan='#A85A45',tkpan2='#964D3A',tkpand='#8E6455',tkpand2='#83594B',
  tklei='#7E8794',tklei2='#6C7582',tkwit='#F5F3EC',tkwit2='#E3E0D6',tkdeur='#472720',tkgoot='#30343A',tkstoep='#B4B6BC',tkstoep2='#A6A8AF',
  tkbel='#F2B21B',tkgeel='#FFCB38',tkgeelh='#FFE68C',tkgeels='#B8741A')

# Duim, wijsvinger en pink omhoog: h is licht, y het geel zelf, s de schaduw tussen de vingers.
HAND=["..........hyy...","..........hyy...","..........hyy...","hyy.......hyy...","hyy.......hyy...",
  "hyy.......hyy...","hyy.......hyy...","hyy.......hyy...","hyy.......hyy...","hyy.......hyy...",
  "hyy.......hyy...","hyy.hy.hy.hyy...","hyyshyshyshyy...","hyyshyshyshyy..h","hyyshyshyshyy.hy",
  "hyyshyshyshyyhyy","hyyyssyssyyyyyy.","hyyyyyyyyyyyyyy.","hyyyyyyyyyyyyy..",".hyyyyyyyyyyy...",
  "..yyyyyyyyys....","...sssssss......"]

def hand(v,x,links,z0):
  """De hand op de kopgevel, die naar rechts kijkt: links in beeld is vooraan, dus een kolom verder is een blokje naar achteren."""
  for i,rij in enumerate(HAND):
    for c,k in enumerate(rij):
      if k!='.': v.p(x,links-c,z0+len(HAND)-1-i,dict(h='tkgeelh',y='tkgeel',s='tkgeels')[k])

def triflexkot():
  """Minderbroedersstraat 27, naar Street View, de foto van de verhuurder en de luchtfoto: vijf traveeen over twee lagen,
  bruine luiken (boven lamellen, onder dicht met lamellen bovenaan), een deur in zandsteen, zes rozetten onder de lijst,
  een goot die voor de smalle dakkapel doorloopt, en een pannendak met dakvensters. Het staat alleen, in het midden van zijn perceel."""
  v=V(60,36,38); ground(v,'grass','grass2')
  Y0,Y1=7,25; F=Y1-1; H=23; T=G+H; D=(Y1-Y0)//2
  X0,X1,stap=6,53,9
  # stoep, boordsteen en straat
  v.box(0,Y1,1,60,30,2,'tkstoep','tkstoep2'); v.box(0,30,1,60,31,2,'steel'); v.box(0,31,1,60,36,2,'asfalt','asfalt2')

  def huis(x0,x1,h,muur,muur2,dak,dak2,plint='tkplint',plint2='tkplint2'):
    v.box(x0,Y0,G,x1,Y1,G+h,muur,muur2); v.box(x0,Y0,G,x1,Y1,G+2,plint,plint2)
    for k in range(D):
      v.box(x0,Y0+k,G+h+k,x1,Y1-k,G+h+k+1,dak,dak2)
      for x in(x0,x1-1): v.box(x,Y0+k+1,G+h+k,x+1,Y1-k-1,G+h+k+1,muur,muur2)
  def venster(x,z,h,luik,luik2,luik3,open_,sill='tkzand',bov=2):
    """Glas-stijl-glas met een wit kalf, een dorpel, en aan elke kant een luik van twee."""
    for j in range(h):
      for i in range(3): v.p(x+i,F,z+j,'tkwit' if i==1 or j==h-1-bov else 'raamgrijs')
      if luik:
        lam=open_ or j>=h-3
        for i,k in((-2,0),(-1,1),(3,0),(4,1)):
          c=(luik2 if j%2 else luik) if lam else (luik3 if j==2 else luik)
          v.p(x+i,F,z+j,c)
    v.box(x-1,F,z-1,x+4,F+1,z,sill)
  huis(X0,X1,H,'tkbaks','tkbaks2','tkpan','tkpan2')
  bays=[X0+4+stap*i for i in range(5)]
  Z1,Z2=G+3,G+14
  for i,x in enumerate(bays):
    venster(x,Z2,7,'tkluik','tkluik2','tkluik3',True)
    if i==2: continue
    venster(x,Z1,8,'tkluik','tkluik2','tkluik3',False)
    v.box(x-1,F,Z1+8,x+4,F+1,Z1+9,'stone2')                               # de latei, en de boog erboven
    for q in(0,1,2): v.p(x+q,F,Z1+9,'tkboog')
  # de deur in haar omlijsting
  d=bays[2]; 
  for z in range(G,G+10):
    for i in(-1,3): v.p(d+i,F+1,z,'tkzand' if z%2 else 'tkzand2')
    for i in range(3): v.p(d+i,F,z,'tkdeur')
  for i in(0,2): v.p(d+i,F,G+8,'raamgrijs'); v.p(d+i,F,G+9,'raamgrijs')
  for z in(G+2,G+6): v.p(d+1,F,z,'tkluik2')
  v.p(d,F,G+4,'gold'); v.box(d,F+1,G,d+3,F+2,G+1,'steel')
  v.box(d-1,F+1,G+10,d+4,F+2,G+11,'tkzand'); v.box(d-2,F+1,G+11,d+5,F+2,G+12,'stone')
  v.p(d+5,F,G+5,'tkbel')                                                   # het gele bordje
  for z in range(G+9,G+13): v.p(d-4,F,z,'nzwart')                           # het muuranker naast de deur
  hand(v,X1-1,Y1-2,G+4)
  # rozetten, de witte lijst en de goot
  for x in(X0+1,*[b+6 for b in bays[:-1]],X1-2): v.p(x,F,T-1,'stone')
  v.box(X0,Y1,T-1,X1,Y1+1,T,'tkwit'); 
  for x in(X0+1,*[b+6 for b in bays[:-1]],X1-2): v.p(x,Y1,T-1,'stone2')
  v.box(X0,Y1,T,X1,Y1+1,T+1,'tkgoot')
  # het dak achteraan met de oudere pannen
  for k in range(3): v.box(X0+1,Y0+k,T+k,X1-1,Y0+k+1,T+k+1,'tkpand','tkpand2')
  def dakraam(x,k):
    for j in range(2):
      for i in range(3): v.p(x+i,F-k-j,T+k+j,'raamgrijs')
  for b in(bays[0],bays[1]-2,bays[3]+1,bays[4]): dakraam(b,3)
  for x in(X0+1,X1-3):                                                      # de schouwen op de nok
    v.box(x,Y0+D-1,T+D-3,x+2,Y0+D+2,T+D+3,'tkbaks','tkbaks2'); v.box(x,Y0+D-1,T+D+3,x+2,Y0+D+2,T+D+4,'stone2')
  # de dakkapel: een smal wit venster dat onder de goot begint, leien wangen en een schilddakje dat naar voren steekt
  a,b,top=d-1,d+4,T+8
  v.box(a,F-8,T,b,F,top,'tklei','tklei2'); v.box(a,F,T-2,b,Y1+1,top,'tkwit')
  for z in(T+1,T+2,T+4,T+5,T+6):
    for i in(0,2): v.p(d+i,Y1,z,'raamgrijs')
  for i in(0,2): v.p(d+i,Y1,T-1,'raamgrijs')
  v.box(a-1,Y1+1,T,b+1,Y1+2,T+1,'tkgoot')                                   # de goot loopt ervoor door
  v.box(a-1,F-8,top,b+1,Y1+3,top+1,'tkwit2')
  v.box(a-1,F-9,top+1,b+1,Y1+3,top+2,'tklei2'); v.box(a,F-9,top+2,b,Y1+2,top+3,'tklei'); v.box(a+2,F-9,top+3,b-2,Y1,top+4,'tklei2')
  for z in range(G,T): v.p(X1-1,Y1,z,'steel' if z>G+3 else 'tkgoot')         # de regenpijp
  # straatleven: fietsen tegen de gevel, iemand aan de deur, een fietser op straat zoals op de foto
  def fiets(x,y,c,wie=None):
    v.p(x,y,G,'nzwart'); v.p(x+3,y,G,'nzwart'); v.box(x+1,y,G,x+3,y+1,G+1,c); v.p(x+1,y,G+1,c); v.p(x+3,y,G+1,'steel')
    if wie: v.p(x+1,y,G+2,wie); v.p(x+1,y,G+3,wie); v.p(x+2,y,G+3,wie); v.p(x+1,y,G+4,'huid'); v.p(x+1,y,G+5,'haar')
  fiets(bays[1]-1,26,'red'); fiets(10,33,'nzwart2','geel')
  for x,c in((d+7,'#3B7DD8'),): mens(v,x,28,c)
  wagen(v,bays[4]-4,32,'white',8)
  v.gevel=Y1                                                                # de steiger komt tegen de gevel, niet op straat
  return v
