"""De stadsplannen voor Heel Leuven (2 januari 2027): iedereen die vandaag blokt op een eiland.

`python3 scripts/blokken/heel_leuven.py [aantal percelen ...]` schrijft `src/blokken/plans-groot.json`.
Los van `maak.py`, want dit duurt minuten en verandert niets aan de rest: de plannen hebben hun eigen
bestand, dat de app pas inlaadt als ze zo groot moet tekenen. De bodem is in stukken (`tiles`) geknipt,
want een beeld van meer dan 4096 breed tekent niet elke telefoon.
"""
import json, os, sys, time
import numpy as np
import kaart
from maak import KEYS, ROOT, color, encode, iso_raw

ZAAD={800:4,1600:4}
STUK=1400
OVER=2                                                                    # zoveel overlapt een stuk met het volgende: anders zie je bij het inzoomen een naad
BLOK=os.path.join(ROOT,'src','blokken'); UIT=os.path.join(BLOK,'plans-groot.json')
THEMAS=[(f'{t}-{"nacht" if k else "dag"}',t,k) for t in('gewoon','herfst','lente','winter') for k in(0,1)]

def nummers():
  """De kleurnummers van `sprites.json`: herkend aan hun kleur in elk thema, overdag en 's nachts."""
  p=json.load(open(os.path.join(BLOK,'sprites.json')))['palettes']; k=len(p['gewoon-dag'])//6; waar={}
  for i in range(k): waar.setdefault(tuple(p[n][i*6:i*6+6] for n,_,_ in THEMAS),i)
  return np.array([waar[tuple('%02x%02x%02x'%color(t,d,c,s) for _,t,d in THEMAS)] for c,s in KEYS])

def maak(n):
  t=time.time(); zeg=lambda w: print(n,w,round(time.time()-t),'s',flush=True)
  m=kaart.plan(n,0,ZAAD[n]); zeg('plan'); v=kaart.bodem(m); zeg('bodem')
  raw,y0,z0=iso_raw(v),v.Y,v.Z; del v; im,r,c=kaart.snij(raw); del raw; im=np.where(im<0,-1,nummers()[im]); zeg('beeld'); h,w=im.shape; tiles=[]
  for y in range(0,h,STUK):
    for x in range(0,w,STUK):
      q=im[y:y+STUK+OVER,x:x+STUK+OVER]
      if (q>=0).any(): tiles.append(dict(x=x,y=y,**encode(q,1)))
  b=kaart.banen(m); zeg(f'banen, {w} x {h}, {len(tiles)} stukken, {sum(len(q["tail"]) for q in tiles)//1024} kB')
  # Acht rijbanen en twaalf paden zijn genoeg voor het verkeer dat de app laat rijden.
  return dict(plots=n,big=0,left=y0-c,top=z0-r,w=w,h=h,tiles=tiles,slots=b['slots'],drives=b['drives'][:8],walks=b['walks'][:12],guests=[])

if __name__=='__main__':
  maten=[int(q) for q in sys.argv[1:]] or list(ZAAD)
  nieuw=[maak(n) for n in maten]                                          # na elkaar: 1600 percelen vragen een paar GB
  oud=[q for q in json.load(open(UIT)) if q['plots'] not in maten] if os.path.exists(UIT) else []
  json.dump(sorted(oud+nieuw,key=lambda q:q['plots']),open(UIT,'w'),separators=(',',':')); print('plans-groot.json',os.path.getsize(UIT)//1024,'kB')
