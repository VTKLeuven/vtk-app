"""Maakt de tekeningen van Samen blokken: `python3 scripts/blokken/maak.py`.

De gebouwen zijn blokjesmodellen (`vox.py`, `arenberg.py`, `leuven.py`), hier
isometrisch getekend. Elke tekening is een PNG met een palet. `src/blokken/sprites.json`
bewaart het beeld een keer, met per kleur een nummer in een gedeelde tabel; de app
(`src/blokken/sprites.ts`) zet er het palet van het thema en van dag of nacht in. Zo
zijn vier thema's bij dag en nacht geen acht keer zoveel bestanden.

Een beeldje van 1 pixel per blokje wordt hier viermaal vergroot, want React Native
kan een beeld niet vergroten zonder het wazig te maken.

Nodig: numpy en pillow. De avatars (`avatars/*.png`) en het muntje zijn met de hand
gemaakte beeldjes van 20 en 17 pixels; die worden enkel vergroot.
"""
import base64, glob, json, os, struct, sys, zlib
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
from leuven import *

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SCALE = 4
STAGES = (.1, .35, .6, .85)

# ── De twee kleinste gebouwen ────────────────────────────────────────────────
def kot():
  v=V(60,36,40); ground(v,'cobble','cobble2')
  for x,c,c2,h in((8,'#E7B04B','#DBA13A',17),(22,'brick','brick2',20),(36,'#8FB6D9','#7FA7CC',15)):
    v.box(x,8,G,x+13,24,G+h,c,c2); v.gable(x,8,x+13,24,G+h,8,'slate','slate2','y')
    for z in range(G+6,G+h-2,5):
      for q in(2,6,9): v.front(x+q,z,2,3,'win',23)
      for y in range(10,23,4): v.side(y,z,2,3,'win',x+12)
    v.front(x+3,G,3,4,'dark',23)
  for q in(10,20,30,40): v.box(q,30,G,q+5,31,G+1,'dark'); v.p(q+2,30,G+2,'red'); v.p(q+1,30,G+1,'red'); v.p(q+3,30,G+2,'red')
  return v
def bos():
  v=V(60,36,18); ground(v,'grass','grass2')
  for x,y,h in((8,8,9),(20,14,8),(34,7,9),(48,12,8),(12,27,7),(28,25,9),(44,27,8)): tree(v,x,y,h)
  v.box(22,32,G,32,33,G+2,'wood'); return v

def pad(v):
  """Elk gebouw op een perceel van 60 bij 36, zodat ze op het eiland passen."""
  if (v.X,v.Y)==(60,36): return v
  w=V(60,36,v.Z); top=tuple(v.a[0,0,1,:3]); w.box(0,0,0,60,36,1,'#8A6B4B')
  grass=top[1]>top[0]+15; w.box(0,0,1,60,36,2,'grass' if grass else 'cobble','grass2' if grass else 'cobble2',1)
  ox,oy=(60-v.X)//2,(36-v.Y)//2; occ=v.a[...,3]>0; w.a[ox:ox+v.X,oy:oy+v.Y][occ]=v.a[occ]; return w

ORDER=['bos','kot','alma3','cba','begijnhof','totem','molen','oudemarkt','mtm','park','station','tti','kasteel','pieter','gerechtshof','hal','bib','imec','stadhuis']
ALL={n:pad({**M,'kot':kot,'bos':bos}[n]()) for n in ORDER}

def werf(v,q):
  """Het gebouw tot op `q` van zijn hoogte, met een steiger. De kraan is een eigen beeld."""
  w=V(60,36,78); cut=max(G+1,int((v.Z-G)*q)+G); w.a[:,:,:cut]=v.a[:,:,:cut]
  occ=w.a[:,:,cut-1,3]>0
  for x in range(60):
    for y in range(36):
      if occ[x,y] and cut-1>=G and (x%6==0 or y%6==0): w.p(x,y,cut,'#E0A957')
  if occ.any():
    yf=min(35,max(y for y in range(36) if occ[:,y].any())+1); xs=[x for x in range(60) if occ[x].any()]
    for x in xs[::8]: w.box(x,yf,G,x+1,yf+1,cut+2,'#C98F3E')
    for z in range(G+7,cut+2,8): w.box(xs[0],yf,z,xs[-1],yf+1,z+1,'#E0A957')
  return w

KRAAN,KRAAN2='#FFD23E','#C99A13'                                          # enkel van de kraan, zodat een thema ze kan kleuren
def kraan():
  """Achteraan het perceel, zodat ze onder het gebouw getekend kan worden."""
  v=V(60,36,78); top=70
  v.box(50,0,0,52,2,top,KRAAN,KRAAN2); v.box(18,0,top,58,2,top+2,KRAAN,KRAAN2); v.box(50,0,top+2,52,2,top+6,KRAAN)
  v.box(54,0,top-3,58,3,top,'#5C667F'); v.box(24,0,top-9,25,1,top,'dark'); v.box(22,0,top-12,27,3,top-9,'wood'); return v

# ── Tekenen met (kleur, kant) in plaats van met een vaste tint ───────────────
SHADE=dict(T=1.13,L=1.0,R=.78,r=.76)
KEYS=[]; INDEX={}
def key(c,s):
  k=(c,s)
  if k not in INDEX: INDEX[k]=len(KEYS); KEYS.append(k)
  return INDEX[k]
def iso_index(v):
  a=v.a; occ=a[...,3]>0; W=v.X+v.Y+2; H=(v.X+v.Y)//2+v.Z+3; im=np.full((H,W),-1,np.int32); oy=v.Z
  for x in range(v.X):
    for y in range(v.Y):
      for z in range(v.Z):
        if not occ[x,y,z]: continue
        c=tuple(int(q) for q in a[x,y,z,:3]); sx=x-y+v.Y; sy=(x+y)//2-z+oy
        if z+1>=v.Z or not occ[x,y,z+1]: im[sy,sx]=im[sy,sx+1]=key(c,'T')
        else: im[sy,sx]=key(c,'L'); im[sy,sx+1]=key(c,'R')
        im[sy+1,sx]=key(c,'L'); im[sy+1,sx+1]=key(c,'r')
  rows=np.nonzero((im>=0).any(axis=1))[0]
  return im[rows[0]:v.Z+(v.X+v.Y-2)//2+2]                                 # onderaan altijd de voorste hoek van het perceel

def chunk(t,d): return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d))
def encode(im):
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
def themed(theme,c,s):
  m={}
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
  crane=encode(iso_index(kraan()))
  palettes={f'{t}-{"nacht" if k else "dag"}':''.join('%02x%02x%02x'%color(t,k,c,s) for c,s in KEYS) for t in('gewoon','herfst','lente','winter') for k in(0,1)}
  out=os.path.join(ROOT,'src','blokken','sprites.json'); os.makedirs(os.path.dirname(out),exist_ok=True)
  json.dump(dict(stages=STAGES,palettes=palettes,crane=crane,buildings=sprites),open(out,'w'),separators=(',',':'))
  print('sprites.json',os.path.getsize(out)//1024,'kB,',len(KEYS),'kleuren')
  os.makedirs(os.path.join(ROOT,'assets','blokken'),exist_ok=True)
  for f in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)),'avatars','*.png')):
    a=Image.open(f).convert('RGB'); a.resize((a.width*8,a.height*8),0).quantize(64).save(os.path.join(ROOT,'assets','blokken','avatar-'+os.path.basename(f)),optimize=True)
  a=Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'munt.png')).convert('RGBA'); a.resize((a.width*8,a.height*8),0).save(os.path.join(ROOT,'assets','blokken','munt.png'),optimize=True)
