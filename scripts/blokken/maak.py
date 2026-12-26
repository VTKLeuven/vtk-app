"""Maakt de tekeningen van Samen blokken: `python3 scripts/blokken/maak.py`.

De gebouwen zijn blokjesmodellen (`vox.py`, `arenberg.py`, `leuven.py`, en
`campus.py`, `stad.py`, `binnenstad.py`, `triflexkot.py`, `theokot.py`, `groot.py` voor de grote bouwwerken en `straat.py` voor wie op straat loopt, `kaart.py` voor de stadsplannen en `kraan.py` voor de kraan die op de werf bouwt),
hier isometrisch getekend. Een werf die niet af raakte, wordt een ruïne (`ruine.py`). Elke tekening is een PNG met een palet. `src/blokken/sprites.json`
bewaart het beeld een keer, met per kleur een nummer in een gedeelde tabel; de app
(`src/blokken/sprites.ts`) zet er het palet van het thema en van dag of nacht in. Zo
zijn vier thema's bij dag en nacht geen acht keer zoveel bestanden.

Een beeldje van 1 pixel per blokje wordt hier viermaal vergroot, want React Native
kan een beeld niet vergroten zonder het wazig te maken.

Nodig: numpy en pillow. De avatars (`avatars/*.png`) zijn met de hand gemaakte beeldjes van 20 pixels,
en de baksteen komt uit `munt.py`; die worden hier enkel vergroot.
"""
import base64, glob, json, os, struct, sys, zlib
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
from groot import *
from groot import bol
from straat import *
import maten, kaart, campus, angela, kerst, bezoek, ruine, stad, nijl, binnenstad, triflexkot, theokot
import kraan as kraanwerk                                                 # niet `kraan`: zo heet hieronder de vaste kraan

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SCALE = 4
STAGES = (.1, .35, .6, .85)
# Een groot bouwwerk groeit over weken of maanden, dus daar zie je kleinere stappen.
GROOT_STAGES = (.03, .12, .25, .38, .5, .62, .75, .88)

# ── Het kleinste perceel ────────────────────────────────────────────────
def bos():
  """Een hoek van het park rond het kasteel: een kronkelpad, een vijver, oude bomen en een bank."""
  import math
  v=V(60,36,24); ground(v,'grass','grass2')
  pad_=set()
  for x in range(60):
    y=int(round(19+6*math.sin(x/8.5+.6)))
    for d in(-1,0,1): v.p(x,y+d,1,'path'); pad_.add((x,y+d))
  for a in range(-9,10):
    for b in range(-5,6):
      q=(a/9)**2+(b/4.6)**2
      if q<=1: v.p(42+a,8+b,1,'water' if q<.8 else 'path')
  v.p(39,7,1,'#A9D3EC'); v.p(44,9,1,'#A9D3EC'); v.p(40,9,1,'#A9D3EC')
  for x,y,h,r,c in((8,6,12,4,0),(22,8,10,4,1),(55,24,11,4,0),(14,30,9,3,2),(32,31,10,4,0)):
    bol(v,x,y,h,r,*(('leaf','leaf2'),('#9DB84A','#87A33D'),('#D98B2B','#C4741D'))[c])
  for x,y,h in((4,24,8),(26,25,7),(46,30,8),(57,6,9),(31,4,7),(51,16,7)): tree(v,x,y,h)
  # een bank aan het pad, een lantaarn en wat bloemen
  bx=36; by=int(round(19+6*math.sin(bx/8.5+.6)))+3
  v.box(bx,by,G,bx+5,by+1,G+1,'wood'); v.box(bx,by+1,G,bx+5,by+2,G+2,'wood')
  lx=18; ly=int(round(19+6*math.sin(lx/8.5+.6)))-3
  v.box(lx,ly,G,lx+1,ly+1,G+7,'dark'); v.box(lx,ly,G+7,lx+1,ly+1,G+8,'lit')
  for x,y in((6,15),(7,16),(9,14),(48,20),(50,21),(24,16)):
    v.p(x,y,G,('#E86FA0','gold','white')[(x+y)%3])
  return v

def pad(v):
  """Elk gebouw op een perceel van 60 bij 36, zodat ze op het eiland passen."""
  if (v.X,v.Y)==(60,36): return v
  w=V(60,36,v.Z); top=tuple(v.a[0,0,1,:3]); w.box(0,0,0,60,36,1,'#A4A9B7','#979DAC')
  grass=top[1]>top[0]+15; w.box(0,0,1,60,36,2,'grass' if grass else 'cobble','grass2' if grass else 'cobble2',1)
  ox,oy=(60-v.X)//2,(36-v.Y)//2; occ=v.a[...,3]>0; w.a[ox:ox+v.X,oy:oy+v.Y][occ]=v.a[occ]; return w

ORDER=['bos','fonske','kot','alma3','cba','begijnhof','totem','molen','oudemarkt','mtm','station','park','tti','michiel','gerechtshof','pieter','hal',*campus.N,
  'imec','bib','kasteel','stadhuis']                                      # de kleine versie: wat iemand bouwde voor het grote bouwwerken werden, en de prestaties
MODELS=maten.maak({**M,**campus.N,'bos':bos}); ALL={n:pad(MODELS[n]()) for n in ORDER}

def werf(v,q):
  """Het gebouw tot op `q` van zijn hoogte, met een steiger. De kraan is een eigen beeld."""
  X,Y=v.X,v.Y; w=W(X,Y,v.Z+2 if X>60 else max(78,v.Z+2)); cut=max(G+1,int((v.Z-G)*q)+G); w.a[:,:,:cut]=v.a[:,:,:cut]
  occ=w.a[:,:,cut-1,3]>0
  for x in range(X):
    for y in range(Y):
      if occ[x,y] and cut-1>=G and (x%6==0 or y%6==0): w.p(x,y,cut,'#E0A957')
  if occ.any():
    gevel=getattr(v,'gevel',None)                                          # waar de gevel eindigt, als er lager op het perceel nog iets staat (`triflexkot.py`)
    if gevel: occ=occ[:,:gevel]
    yf=gevel or min(Y-1,max(y for y in range(Y) if occ[:,y].any())+1); xs=[x for x in range(X) if occ[x].any()]
    for x in xs[::8]: w.box(x,yf,G,x+1,yf+1,cut+2,'#C98F3E')
    for z in range(G+7,cut+2,8): w.box(xs[0],yf,z,xs[-1],yf+1,z+1,'#E0A957')
  return w

KRAAN,KRAAN2='#FFD23E','#C99A13'                                          # enkel van de kraan, zodat een thema ze kan kleuren
def kraan():
  """Achteraan het perceel, zodat ze onder het gebouw getekend kan worden."""
  v=V(60,36,78); top=70
  v.box(50,0,0,52,2,top,KRAAN,KRAAN2); v.box(18,0,top,58,2,top+2,KRAAN,KRAAN2); v.box(50,0,top+2,52,2,top+6,KRAAN)
  v.box(54,0,top-3,58,3,top,'#5C667F'); v.box(24,0,top-9,25,1,top,'dark'); v.box(22,0,top-12,27,3,top-9,'wood'); return v

def kraan_groot():
  v=W(120,72,150); top=138
  for z in range(0,top,6):                                                # een mast van vakwerk
    v.box(100,0,z,104,4,z+1,KRAAN); 
    for x in(100,103):
      for y in(0,3): v.box(x,y,z,x+1,y+1,z+6,KRAAN2 if x==100 else KRAAN)
    for k in range(6): v.p(100+min(3,k*4//6),3,z+k,KRAAN); v.p(103,min(3,k*4//6),z+k,KRAAN)
  v.box(34,1,top,118,3,top+1,KRAAN2); v.box(34,1,top+4,104,3,top+5,KRAAN)
  for x in range(34,104): v.p(x,2,top+[1,2,3,3,2,1][x%6],KRAAN)
  v.box(100,0,top+5,104,4,top+12,KRAAN,KRAAN2); v.box(104,0,top-5,109,5,top,'white'); v.box(105,4,top-4,108,5,top-1,'win'); v.box(111,0,top-6,118,4,top,'#5C667F')
  v.box(46,1,top-22,47,2,top,'dark'); v.box(40,0,top-25,54,4,top-22,'wood'); return v

# ── Tekenen met (kleur, kant) in plaats van met een vaste tint ───────────────
SHADE=dict(T=1.13,L=1.0,R=.78,r=.76)
KEYS=[]; INDEX={}
def key(c,s):
  k=(c,s)
  if k not in INDEX: INDEX[k]=len(KEYS); KEYS.append(k)
  return INDEX[k]
def iso_raw(v):
  a=v.a; occ=a[...,3]>0; im=np.full(((v.X+v.Y)//2+v.Z+3,v.X+v.Y+2),-1,np.int32)
  x,y,z=np.argwhere(occ).T                                             # van achter naar voren: wat later komt, dekt wat er stond
  top=~np.pad(occ,((0,0),(0,0),(0,1)))[x,y,z+1]; sx=x-y+v.Y; sy=(x+y)//2-z+v.Z
  colors,which=np.unique(a[x,y,z,:3],axis=0,return_inverse=True); which=which.reshape(-1)
  T,L,R,r=(np.array([key(tuple(int(q) for q in c),s) for c in colors])[which] for s in 'TLRr')
  pixels=np.stack([np.where(top,T,L),np.where(top,T,R),L,r],1)
  im[np.stack([sy,sy,sy+1,sy+1],1).ravel(),np.stack([sx,sx+1,sx,sx+1],1).ravel()]=pixels.ravel()
  return im
def iso_index(v):
  im=iso_raw(v); rows=np.nonzero((im>=0).any(axis=1))[0]
  return im[rows[0]:v.Z+(v.X+v.Y-2)//2+2]                                 # onderaan altijd de voorste hoek van het perceel

def dak(v):
  """Waar een vogel op het dak staat, in de blokjes van het beeld: het hoogste stuk dak waar minstens
  zes kolommen even hoog zijn, de kolom die het dichtst bij het midden daarvan ligt. Zo landt de haan
  op een plat dak en niet op de punt van een toren (`AppStudyBirds`, `BlokEiland.tsx`)."""
  occ=v.a[...,3]>0; cols=occ.any(axis=2)
  if not cols.any(): return [0,0]
  top=np.where(cols,v.Z-1-np.argmax(occ[...,::-1],axis=2),-1)
  hoogtes,aantal=np.unique(top[cols],return_counts=True)
  plat=[h for h,n in zip(hoogtes,aantal) if n>=6]
  h=max(plat) if plat else top.max()
  xs,ys=np.nonzero(top==h); mx,my=xs.mean(),ys.mean(); i=int(np.argmin((xs-mx)**2+(ys-my)**2)); x,y=int(xs[i]),int(ys[i])
  rows=np.nonzero((iso_raw(v)>=0).any(axis=1))[0]
  return [int(x-y+v.Y+1),int((x+y)//2-h+v.Z-rows[0])]                    # het midden van het bovenvlak, na het bijsnijden van iso_index

def chunk(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
def encode(im,SCALE=SCALE):
  used=sorted(set(im.flatten())-{-1}); assert len(used)<256,len(used)
  lut=np.zeros(max(used)+2,np.uint8); 
  for i,k in enumerate(used): lut[k]=i+1
  ix=np.where(im<0,0,lut[im]).astype(np.uint8); big=ix.repeat(SCALE,0).repeat(SCALE,1); h,w=big.shape
  raw=b''.join(b'\x00'+big[y].tobytes() if y%SCALE==0 else b'\x02'+bytes(w) for y in range(h))
  head=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,3,0,0,0))
  tail=chunk(b'tRNS',b'\x00')+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'')
  assert len(head)%3==0                                                   # zo plakt de app base64 gewoon achter elkaar
  return dict(w=int(im.shape[1]),h=int(im.shape[0]),head=base64.b64encode(head).decode(),colors=[int(k) for k in used],tail=base64.b64encode(tail).decode())

# ── Thema's en de nacht ──────────────────────────────────────────────────────
def n(c): return rgb(c)
LEAF=[n('leaf'),n('#9DB84A'),n('#D98B2B')]; LEAF2=[n('leaf2'),n('#87A33D'),n('#C4741D')]
ROOF={n(c) for c in('slate','slate2','cobble','cobble2','#B4BDCC','#7C828E','steel2','zwart2','#5B4038','beton','beton2','path','copper','copper2','#8A6B4B','#7A5D40')}
ROOF|={n(c) for c in('wtkbeton','wtkbeton2')}                              # sneeuw op de vensterbanken van Werktuigkunde
ROOF|={n(c) for c in('#4B5468','#3F4759')}                                  # en op de leien daken van de Oude Markt
ROOF|={n(c) for c in('tmdak','tmdak2','tmrand','tmrand2')}                 # en op de platte daken van Thomas Morus
ROOF|={n(c) for c in('bslei','bslei2','bsdak','bsdak2','bsbeton','bsbeton2','btlei','btlei2','buzink','buzink2','bugrijs','bugrijs2','buzij2')}      # en op de daken van `binnenstad.py`
ROOF|={n(c) for c in('tkpan','tkpan2','tkpand','tkpand2','tklei','tklei2')}   # en op het pannendak van het Triflexkot
ROOF|={n(c) for c in theokot.DAK}                                          # en op de leien van het Theokot
BLAD,BLAD2=n('#4F8E49'),n('#3F7A3C')                                       # de geschoren boompjes van de Oude Markt
def themed(theme,c,s):
  m={}
  if c in (BLAD,BLAD2):                                                     # kaal in de winter, geel in de herfst
    if theme=='winter': return (n('#E4EAF1') if c==BLAD else n('#C9D2DD')) if s=='T' else (n('#8C7F74') if c==BLAD else n('#685C52'))
    if theme=='herfst': return n('#D9A23A') if c==BLAD else n('#C07A2A')
    return c
  if theme=='herfst':
    m={n('grass'):n('#A9A552'),n('grass2'):n('#9C9747'),KR:n('#E2622F'),KR2:n('#B3461C')}
    for a in LEAF: m[a]=n('#D9702B')
    for a in LEAF2: m[a]=n('#B9501E')
    m[LEAF[1]]=n('#E0A52F'); m[LEAF2[1]]=n('#C98A1F')
  if theme=='lente':
    m={n('grass'):n('#8FCB63'),n('grass2'):n('#82BE57'),KR:n('#EE86AE'),KR2:n('#C75F88')}
    for a in LEAF: m[a]=n('#F5B5CD')
    for a in LEAF2: m[a]=n('#E994B5')
    m[LEAF[1]]=n('#FFE3EC'); m[LEAF2[1]]=n('#F3C4D5')
  if theme=='winter':
    m={n('grass'):n('#D6E0EB'),n('grass2'):n('#CBD7E4'),n('water'):n('#C6DDEB'),KR:n('#3F8FCB'),KR2:n('#2C6C9D')}
    for a in LEAF: m[a]=n('#7E9C8B')
    for a in LEAF2: m[a]=n('#6B8A79')
    if s=='T' and (c in ROOF or c in LEAF or c in LEAF2): return n('#D6E0EB')
    m.update({n('slate'):n('#7C8AA6'),n('slate2'):n('#71809C')})
  return m.get(c,c)
KR,KR2=n(KRAAN),n(KRAAN2)
LIT={n('win'):n('#F2BE4C'),n('glas'):n('#D8A648'),n('glas2'):n('#EBC46A'),n('glasd'):n('#E5AE45'),n('#A9CBE3'):n('#FFE39A'),n('lit'):n('#FFE08A')}
# De ramen van de gebouwen die later kwamen (`stad.py`, `campus.py`) hebben elk hun eigen glas. Tot
# 19 december 2026 bleven die 's nachts donker; nu branden ze mee, een groot glasvlak wat zachter.
LIT.update({n(c):n(l) for c,l in(('raamgrijs','#F0BC50'),('donkerglas','#E4AA48'),('latraam','#F2C25A'),('eraam','#EDB850'),
  ('eraam2','#E2A845'),('blauwglas','#E9B657'),('lintglas','#EBB955'),('ijsglas','#EFCF84'),('ijsglas2','#E2BE72'),
  ('groenglas','#E2BC72'),('groenglas2','#EDCB84'),('glaswand','#E0B868'),('glaswand2','#D2A656'),('#2F5FB0','#EDB552'),
  ('grijsraam','#F0BC50'))})   # grijsraam (het Bioscience Centre) viel er op 19 december naast: het is een andere kleur dan raamgrijs
LIT.update({n(c):n(l) for c,l in theokot.GLOED.items()})                    # de ramen en het naambord van het Theokot
LIT[n('nlgloed')]=n('#FF7A3C')                                               # de grill van De Nijl gloeit 's nachts
LIT.update({n('bsglas'):n('#EFC066'),n('bsglas2'):n('#E2B056'),n('bsraam'):n('#F0BC50'),n('btraam'):n('#F0BC50'),n('btraam2'):n('#E2B056'),n('btglas'):n('#EFC066'),n('buglas'):n('#EDBA58'),n('buglas2'):n('#F6CD74'),n('buruit'):n('#EFC066'),n('buruit2'):n('#E2B056'),n('#5C8B86'):n('#E7B558')})     # de zestien van `binnenstad.py`
def color(theme,night,c,s):
  if night and c in LIT and s!='T': return tuple(int(v*(1 if s=='L' else .86)) for v in LIT[c])
  b=themed(theme,c,s); b=tuple(min(255,v*SHADE[s]) for v in b)
  if night: b=(b[0]*.36+8,b[1]*.40+14,b[2]*.55+34)
  return tuple(int(v) for v in b)

if __name__=='__main__':
  sprites={}
  for name,v in ALL.items():
    sprites[name]=[encode(iso_index(werf(v,q))) for q in STAGES]+[encode(iso_index(v))]
  leeg=V(60,36,4); ground(leeg,'grass','grass2'); sprites['leeg']=[encode(iso_index(leeg))]   # een perceel waar nog niets staat
  groot={name:[encode(iso_index(werf(v,q))) for q in GROOT_STAGES]+[encode(iso_index(v))] for name,v in((n,f()) for n,f in GROOT.items())}
  vol=lambda v: dict(encode(iso_index(v)),x=v.X,y=v.Y)                     # met de maat in blokjes, want die verschilt per figuur
  straat=dict(walkers=[{k:vol(w) for k,w in richtingen(v).items()} for v in MENSEN],cars=[{k:vol(w) for k,w in acht(v).items()} for v in WAGENS.values()],visitors={k:vol(f()) for k,f in BEZOEKERS.items()})
  plannen=[]
  for (a,b),zaad in kaart.ZAAD.items():
    m=kaart.plan(a,b,zaad); v=kaart.bodem(m); im,r,c=kaart.snij(iso_raw(v)); px=4 if im.shape[1]<450 else 3 if im.shape[1]<620 else 2
    e=encode(im,px); plannen.append(dict(plots=a,big=b,left=v.Y-c,top=v.Z-r,**e,**kaart.banen(m))); print(a,b,im.shape[::-1],len(e['tail'])//1024,'kB',len(plannen[-1]['drives']),len(plannen[-1]['walks']),len(plannen[-1]['guests']))
  crane,big=encode(iso_index(kraan())),encode(iso_index(kraan_groot()))
  # Wat later bijkwam, als laatste getekend: zo houdt de rest zijn kleurnummers, en blijft plans.json byte voor byte gelijk.
  v=pad(MODELS['wtk']()); sprites['wtk']=[encode(iso_index(werf(v,q))) for q in STAGES]+[encode(iso_index(v))]     # Werktuigkunde
  straat['van']={k:vol(w) for k,w in acht(angela.angela()).items()}                                          # Angela, de camionette van VTK
  straat['slee']=[{k:vol(w) for k,w in richtingen(kerst.slee(f%2,f//2)).items()} for f in range(4)]          # de kerstman, op kerstdag
  straat['cadeaus']=[vol(c) for c in kerst.cadeaus()]
  straat['bezoek']={k:vol(f()) for k,f in bezoek.FIGUREN.items()}
  straat['bloemen']=[vol(f()) for f in bezoek.BLOEMEN]                                                       # zestien bloemen om achter te laten
  daken={name:[dak(werf(v,q)) for q in STAGES]+[dak(v)] for name,v in list(ALL.items())+[('wtk',pad(MODELS['wtk']()))]}   # waar de haan en de uil staan                                # haan, uil, en wat een vriend achterlaat
  # Een werf die niet af raakte, als ruïne (`ruine.py`): twee hoogtes per gebouw, met waar een vogel staat.
  puin={name:[ruine.ruine(v,q,name,LIT) for q in ruine.RUINE_STAGES] for name,v in list(ALL.items())+[('wtk',pad(MODELS['wtk']()))]}
  ruines={name:[encode(iso_index(w)) for w in ws] for name,ws in puin.items()}
  ruinedaken={name:[dak(w) for w in ws] for name,ws in puin.items()}
  # De vijfentwintig van december 2026 en Thomas Morus (`stad.py`), na al de rest: zo houdt elk ander beeld zijn kleurnummers.
  for name,f in stad.N.items():
    v=f(); sprites[name]=[encode(iso_index(werf(v,q))) for q in STAGES]+[encode(iso_index(v))]
    daken[name]=[dak(werf(v,q)) for q in STAGES]+[dak(v)]
    ws=[ruine.ruine(v,q,name,LIT) for q in ruine.RUINE_STAGES]; ruines[name]=[encode(iso_index(w)) for w in ws]; ruinedaken[name]=[dak(w) for w in ws]
  # De kraan die bouwt op de werf van Blokken (`kraan.py`, 20 december 2026), als allerlaatste getekend:
  # zo houdt al de rest zijn kleurnummers. Elk stuk draagt waar zijn ankerblokje in het beeld ligt.
  def anker(v,at):
    raw=iso_raw(v); r=np.nonzero((raw>=0).any(1))[0]; c=np.nonzero((raw>=0).any(0))[0]
    return dict(encode(raw[r[0]:r[-1]+1,c[0]:c[-1]+1]),ax=int(at[0]-at[1]+v.Y-c[0]),ay=int((at[0]+at[1])//2-at[2]+v.Z-r[0]))
  K=kraanwerk; werk=dict(hoeken=K.HOEKEN,rust=[K.HOEKEN.index(K.RUST),K.RUST_R],midden=[K.MX,K.MY],
    mast=anker(*K.mast()),draai=[anker(*K.draai(h)) for h in K.HOEKEN],kat=anker(*K.kat()),kabel=anker(*K.kabel()),
    haak=[anker(*K.haak(k)) for k in range(4)],pallet=[anker(*K.pallet(k)) for k in range(4)],gebouwen={})
  for name,v in list(ALL.items())+[('wtk',pad(MODELS['wtk']()))]+[(k,f()) for k,f in stad.N.items()]:
    ws=[werf(v,q) for q in STAGES]; werk['gebouwen'][name]=dict(z=K.hoogte(ws),stops=[K.landing(w) for w in ws])
  # De Nijl (`nijl.py`, 21 december 2026), het standbeeld van Fathi, en Fathi zelf op straat, na de kraan:
  # zo houdt al de rest zijn kleurnummers.
  v=nijl.nijl(); sprites['nijl']=[encode(iso_index(werf(v,q))) for q in STAGES]+[encode(iso_index(v))]
  daken['nijl']=[dak(werf(v,q)) for q in STAGES]+[dak(v)]
  ws=[ruine.ruine(v,q,'nijl',LIT) for q in ruine.RUINE_STAGES]; ruines['nijl']=[encode(iso_index(w)) for w in ws]; ruinedaken['nijl']=[dak(w) for w in ws]
  ws=[werf(v,q) for q in STAGES]; werk['gebouwen']['nijl']=dict(z=K.hoogte(ws),stops=[K.landing(w) for w in ws])
  straat['visitors']['fathi']=vol(nijl.wandelaar())
  # De grote steden van een groep (`kaart.GROOT_ZAAD`, 21 december 2026), op ware grootte, na al de rest:
  # zo blijft elk ander plan en beeld byte voor byte gelijk.
  for (a,b),zaad in kaart.GROOT_ZAAD.items():
    m=kaart.plan(a,b,zaad); v=kaart.bodem(m); im,r,c=kaart.snij(iso_raw(v))
    e=encode(im,1); plannen.append(dict(plots=a,big=b,left=v.Y-c,top=v.Z-r,**e,**kaart.banen(m))); print(a,b,im.shape[::-1],len(e['tail'])//1024,'kB')
  # De zestien uit de binnenstad (`binnenstad.py`, eind december 2026), als allerlaatste, om dezelfde reden.
  for name,f in binnenstad.N.items():
    v=f(); bouw=[werf(v,q) for q in STAGES]; sprites[name]=[encode(iso_index(w)) for w in bouw]+[encode(iso_index(v))]
    daken[name]=[dak(w) for w in bouw]+[dak(v)]; werk['gebouwen'][name]=dict(z=K.hoogte(bouw),stops=[K.landing(w) for w in bouw])
    ws=[ruine.ruine(v,q,name,LIT) for q in ruine.RUINE_STAGES]; ruines[name]=[encode(iso_index(w)) for w in ws]; ruinedaken[name]=[dak(w) for w in ws]
  # Het Triflexkot (`triflexkot.py`), het verborgen gebouw, na de binnenstad.
  v=triflexkot.triflexkot(); bouw=[werf(v,q) for q in STAGES]; sprites['triflexkot']=[encode(iso_index(w)) for w in bouw]+[encode(iso_index(v))]
  daken['triflexkot']=[dak(w) for w in bouw]+[dak(v)]; werk['gebouwen']['triflexkot']=dict(z=K.hoogte(bouw),stops=[K.landing(w) for w in bouw])
  ws=[ruine.ruine(v,q,'triflexkot',LIT) for q in ruine.RUINE_STAGES]; ruines['triflexkot']=[encode(iso_index(w)) for w in ws]; ruinedaken['triflexkot']=[dak(w) for w in ws]
  # Het Theokot (`theokot.py`, 26 december 2026), als allerlaatste: zo houdt elk ouder beeld zijn kleurnummers.
  v=theokot.theokot(); bouw=[werf(v,q) for q in STAGES]; sprites['theokot']=[encode(iso_index(w)) for w in bouw]+[encode(iso_index(v))]
  daken['theokot']=[dak(w) for w in bouw]+[dak(v)]; werk['gebouwen']['theokot']=dict(z=K.hoogte(bouw),stops=[K.landing(w) for w in bouw])
  ws=[ruine.ruine(v,q,'theokot',LIT) for q in ruine.RUINE_STAGES]; ruines['theokot']=[encode(iso_index(w)) for w in ws]; ruinedaken['theokot']=[dak(w) for w in ws]
  palettes={f'{t}-{"nacht" if k else "dag"}':''.join('%02x%02x%02x'%color(t,k,c,s) for c,s in KEYS) for t in('gewoon','herfst','lente','winter') for k in(0,1)}
  out=os.path.join(ROOT,'src','blokken','sprites.json'); os.makedirs(os.path.dirname(out),exist_ok=True)
  json.dump(dict(stages=STAGES,bigStages=GROOT_STAGES,palettes=palettes,crane=crane,bigCrane=big,buildings=sprites,landmarks=groot,street=straat,roofs=daken,ruinStages=ruine.RUINE_STAGES,ruins=ruines,ruinRoofs=ruinedaken,craneWork=werk),open(out,'w'),separators=(',',':'))
  kaartje=os.path.join(ROOT,'src','blokken','plans.json'); json.dump(plannen,open(kaartje,'w'),separators=(',',':')); print('plans.json',os.path.getsize(kaartje)//1024,'kB')
  print('sprites.json',os.path.getsize(out)//1024,'kB,',len(KEYS),'kleuren')
  os.makedirs(os.path.join(ROOT,'assets','blokken'),exist_ok=True)
  for f in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)),'avatars','*.png')):
    a=Image.open(f).convert('RGB'); a.resize((a.width*8,a.height*8),0).quantize(64).save(os.path.join(ROOT,'assets','blokken','avatar-'+os.path.basename(f)),optimize=True)
  a=Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'munt.png')).convert('RGBA'); a.resize((a.width*8,a.height*8),0).save(os.path.join(ROOT,'assets','blokken','munt.png'),optimize=True)
