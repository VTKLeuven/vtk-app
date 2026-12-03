"""Wie er op straat rondloopt: auto's, fietsers, wandelaars en de easter eggs."""
from vox import *
C.update(asfalt='#7C8393',asfalt2='#757C8C',streep='#E9ECF2',stoep='#A4A9B7',stoep2='#979DAC',aarde='#8A6B4B',aarde2='#7A5D40',huid='#E9B58F',huid2='#8A5A3C',zwart='#23262F',haar='#5A3B26',blond='#E6C36A',been='#33415F')

# ── Verkeer. Elk model kijkt naar +x ─────────────────────────────────────────
def richtingen(v):
  def maak(a): w=V(*a.shape[:3]); w.a=a.copy(); return w
  return {'x+':v,'x-':maak(v.a[::-1]),'y+':maak(v.a.transpose(1,0,2,3)),'y-':maak(v.a[::-1].transpose(1,0,2,3))}
def schuin(v):
  """Dezelfde wagen een achtste gedraaid, naar +x+y: op een kromme weg staat hij anders dwars."""
  n=int(np.ceil((v.X+v.Y)*.7072))+1; w=V(n,n,v.Z); x,y=np.mgrid[:n,:n]+.5-n/2
  a,b=np.floor((x+y)*.7071+v.X/2).astype(int),np.floor((y-x)*.7071+v.Y/2).astype(int); ok=(a>=0)&(a<v.X)&(b>=0)&(b<v.Y); w.a[ok]=v.a[a[ok],b[ok]]; return w
def acht(v):
  r=richtingen(v); s=schuin(v).a
  def maak(a): w=V(*a.shape[:3]); w.a=a.copy(); return w
  return {**r,'x+y+':maak(s),'x-y+':maak(s[::-1]),'x-y-':maak(s[::-1,::-1]),'x+y-':maak(s[:,::-1])}
def auto(c,c2):
  v=V(11,5,6); v.box(0,0,1,11,5,3,c,c2)
  v.box(2,0,3,8,5,5,'glasraam'); v.box(3,0,5,8,5,6,c)
  for x in(1,8): v.box(x,0,0,x+2,5,2,'zwart')
  for y in(0,4): v.p(10,y,2,'lit'); v.p(0,y,2,'red')
  return v
C['glasraam']='#3A4C72'
def bus():
  v=V(20,5,9); v.box(0,0,1,20,5,8,'white','white2'); v.box(0,0,2,20,5,3,'#1F5FAE')
  for x in range(1,19,3): v.front(x,4,2,3,'win',4)
  v.side(1,4,3,3,'win',19); v.box(0,0,8,20,5,9,'white2')
  for x in(3,14): v.box(x,0,0,x+3,5,2,'zwart')
  return v
def mens(hemd,broek='been',haar='haar',huid='huid',rugzak=None):
  v=V(3,3,10); v.box(0,0,0,2,2,3,broek); v.box(0,0,3,2,2,7,hemd); v.box(0,0,7,2,2,9,huid); v.box(0,0,9,2,2,10,haar)
  if rugzak:
    v.a[1:]=v.a[:-1].copy(); v.a[0]=0; v.box(0,0,4,1,2,7,rugzak)          # op de rug, dus achter
  return v
def wielen(v):
  for x in(1,7):
    v.box(x,1,0,x+3,2,3,'zwart'); v.p(x+1,1,1,'steel')
def fiets(hemd,haar='haar',kader='red'):
  v=V(11,3,13); wielen(v); v.box(3,1,3,9,2,4,kader); v.p(8,1,4,'zwart'); v.p(8,0,5,'zwart'); v.p(8,2,5,'zwart')
  v.box(4,0,3,6,3,5,'been'); v.box(4,0,5,6,3,9,hemd); v.box(6,0,6,8,3,7,hemd); v.box(5,0,9,7,2,11,'huid'); v.box(5,0,11,7,2,12,haar); return v

# ── De easter eggs ───────────────────────────────────────────────────────────
def toga(c,c2,h=8):
  v=V(8,6,18); v.box(0,0,0,4,4,h-4,c,c2); v.box(0,0,h-4,4,3,h,c,c2); v.box(1,0,h,3,2,h+3,'huid'); return v
def rector():
  v=toga('zwart','#2E323D'); v.box(1,3,5,3,4,8,'white'); v.box(0,0,7,4,3,8,'red'); v.box(0,0,8,1,2,11,'blond'); v.box(3,0,8,4,1,11,'blond'); v.box(0,0,11,4,2,12,'zwart'); v.box(1,0,12,3,2,13,'zwart'); v.p(3,1,11,'gold'); return v
def merckx():
  v=fiets('gold','haar','orange'); v.box(4,2,6,6,3,7,'white'); return v
def selahsue():
  v=V(8,6,16); v.box(0,0,0,3,2,4,'zwart'); v.box(0,0,4,3,2,8,'#7B3F6B'); v.box(1,0,8,3,2,10,'huid'); v.box(0,0,9,3,2,10,'blond'); v.p(1,1,9,'huid'); v.p(2,1,9,'huid'); v.box(0,0,10,3,3,14,'blond','#CFA94E')
  v.box(0,2,4,3,3,7,'#B5703A'); v.p(1,2,5,'zwart'); v.box(3,2,6,7,3,7,'wood'); return v
def erasmus():
  v=toga('#3B2E2A','#4A3A34'); v.box(0,3,3,4,4,8,'#6B4A35'); v.box(1,3,3,3,4,8,'zwart'); v.box(0,0,8,1,2,11,'steel'); v.box(0,0,11,4,2,13,'zwart'); v.box(1,3,5,4,5,7,'red'); v.box(1,4,6,4,5,7,'white'); return v
def vesalius():
  v=V(10,6,14); v.box(0,0,0,3,2,4,'zwart'); v.box(0,0,4,3,3,8,'#6B2F2F','#7A3838'); v.box(0,0,8,2,2,10,'huid'); v.p(1,1,8,'haar'); v.box(0,0,10,2,2,11,'haar'); v.box(3,1,6,6,2,7,'#6B2F2F')
  b='white'; v.box(6,1,0,7,2,4,b); v.box(8,1,0,9,2,4,b); v.box(6,1,4,9,2,5,b)                                # het geraamte
  for z in(6,8): v.box(6,1,z-1,9,2,z,b)
  v.box(7,1,5,8,2,9,b); v.box(6,0,9,9,2,12,b); v.p(6,1,10,'zwart'); v.p(8,1,10,'zwart'); return v
def lemaitre():
  v=toga('zwart','#2E323D'); v.box(1,2,7,3,3,8,'white'); v.box(1,0,11,3,2,12,'steel'); v.p(1,1,9,'zwart'); v.box(4,1,6,6,2,7,'zwart')
  for x,y,z in((6,1,8),(5,1,8),(7,1,8),(6,0,8),(6,2,8),(6,1,9),(6,1,7),(6,1,11),(4,1,10),(7,1,10)): v.p(x,y,z,'gold')
  v.p(6,1,8,'white'); return v
def damiaan():
  v=toga('zwart','#2E323D'); v.box(1,3,5,2,4,7,'gold'); v.p(0,3,6,'gold'); v.p(2,3,6,'gold'); v.box(0,0,11,4,2,12,'zwart'); v.box(1,0,12,3,2,13,'zwart'); v.p(1,1,8,'steel'); v.p(2,1,8,'steel'); return v
def margriet():
  v=toga('#2F6DA8','#285E92'); v.box(0,3,0,4,4,5,'white'); v.box(0,0,8,3,1,12,'orange'); v.box(1,0,11,3,2,12,'orange'); v.box(4,1,4,6,3,7,'steel'); v.p(4,1,7,'steel2'); return v
def paepthoon():
  v=V(8,6,16)
  for x in range(4):
    for z in range(8): v.box(x,0,z,x+1,3,z+1,'red' if (x//2+z//4)%2 else 'gold')
  v.box(1,0,8,3,2,10,'huid'); v.box(0,0,10,2,2,12,'red'); v.box(2,0,10,4,2,12,'gold'); v.p(0,0,12,'red'); v.p(3,0,12,'gold'); v.p(0,2,11,'gold'); v.p(3,2,11,'red'); v.box(5,1,3,6,2,8,'wood'); v.box(5,1,8,6,2,10,'red'); v.box(4,1,5,5,2,6,'huid'); return v
def duif():
  v=V(8,4,8); g,g2='#8D97AB','#7D879B'; v.box(2,1,0,3,2,1,'orange'); v.box(4,1,0,5,2,1,'orange'); v.box(1,0,1,6,3,4,g,g2); v.box(0,1,2,1,2,4,'steel2'); v.box(2,2,2,5,3,3,'#4E586E')
  v.box(5,0,4,7,2,6,'#5F8A86'); v.p(7,1,4,'orange'); v.p(6,1,5,'white'); v.p(5,1,4,'#8A5F8A'); return v
def frietkot():
  v=V(16,8,15); v.box(0,0,1,15,6,10,'gold','#DDAE1C'); v.box(0,0,1,15,6,3,'red'); v.front(3,5,9,3,'dark',5); v.box(3,5,4,12,7,5,'white')
  for x in range(2,13): v.box(x,5,9,x+1,8,10,'red' if x%2 else 'white')
  for x in(2,10): v.box(x,0,0,x+3,6,2,'zwart')
  v.box(5,2,10,9,5,12,'red'); 
  for x,h in((5,3),(6,2),(7,3),(8,2)): v.box(x,3,12,x+1,4,12+h,'#FFE08A')
  v.p(5,5,6,'huid'); v.p(5,5,7,'haar'); return v
def rosbeiaard():
  v=V(18,6,20); z2='#2E323D'
  for x in(1,10): v.box(x,0,0,x+2,1,5,'zwart'); v.box(x,3,0,x+2,4,5,'zwart')
  v.box(0,0,4,13,4,9,'zwart',z2); v.box(0,0,4,12,4,6,'red','gold'); v.box(11,1,8,14,3,14,'zwart',z2); v.box(12,1,12,17,3,15,'zwart',z2); v.p(14,2,14,'white'); v.box(10,1,9,11,3,15,'steel'); v.box(13,1,15,14,3,17,'gold')
  for k,x in enumerate((1,3,5,7)):                                        # de vier Heemskinderen
    v.box(x,1,9,x+2,3,13,('red','white','gold','white')[k]); v.box(x,1,13,x+2,3,15,'huid'); v.box(x,1,15,x+2,3,16,'steel')
  return v

WAGENS=dict(rood=auto('red','#B93026'),blauw=auto('#2F6DA8','#285E92'),wit=auto('white','white2'),groen=auto('green','green2'),bus=bus(),fiets1=fiets('#2F6DA8'),fiets2=fiets('white','blond','green'))
MENSEN=[mens('red',rugzak='#33415F'),mens('#2F6DA8','zwart','zwart','huid2'),mens('green','been','blond'),mens('gold','#33415F',rugzak='red'),mens('white','#5A6A8C','zwart'),mens('#7B3F6B','zwart','orange',rugzak='green')]
BEZOEKERS=dict(rector=rector,merckx=merckx,selahsue=selahsue,erasmus=erasmus,vesalius=vesalius,lemaitre=lemaitre,damiaan=damiaan,margriet=margriet,paepthoon=paepthoon,duif=duif,frietkot=frietkot,rosbeiaard=rosbeiaard)
