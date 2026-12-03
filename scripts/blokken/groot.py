"""De vier grote bouwwerken: het stadhuis, de bib, het kasteel en imec, op 120 bij 72 blokjes.

Dat zijn twee bij twee gewone percelen. Eigen modellen en geen vergroting, zodat een
blokje overal op het eiland even groot is.
"""
from leuven import *

class W(V):
  """Zoals `V`, maar snel genoeg voor een miljoen blokjes."""
  def box(s,x0,y0,z0,x1,y1,z1,c,c2=None,pat=2):
    x0,y0,z0=max(0,x0),max(0,y0),max(0,z0); x1,y1,z1=min(s.X,x1),min(s.Y,y1),min(s.Z,z1)
    if x0>=x1 or y0>=y1 or z0>=z1: return
    s.a[x0:x1,y0:y1,z0:z1]=(*rgb(c),255)
    if c2:
      x,y,z=np.ogrid[x0:x1,y0:y1,z0:z1]; s.a[x0:x1,y0:y1,z0:z1][(x+y+z*pat)%5==0]=(*rgb(c2),255)

def vlak(v,f,at,u,z,w,h,c):
  """Een rechthoek op een gevel: `f` is de voorkant ('v') of de rechterkant ('r')."""
  if f=='v': v.box(u,at,z,u+w,at+1,z+h,c)
  else: v.box(at,u,z,at+1,u+w,z+h,c)

def gotisch(v,f,at,u,z,h):
  """Spitsboogvenster van 4 breed, met een stijl, een dwarsbalk en maaswerk."""
  vlak(v,f,at,u,z,4,h-2,'win'); vlak(v,f,at,u+1,z+h-2,2,1,'win')
  vlak(v,f,at,u,z+h//2,4,1,'kalk'); vlak(v,f,at,u+1,z,1,h-3,'glasd'); vlak(v,f,at,u+1,z+h-4,2,1,'kalk2')
  vlak(v,f,at+1,u-1,z-1,6,1,'kalk2')
  for q,o in((-1,h-3),(0,h-2),(1,h-1),(2,h-1),(3,h-2),(4,h-3)): vlak(v,f,at+1,u+q,z+o,1,1,'kalk')

def stadhuis():
  v=W(120,72,178); ground(v,'cobble','cobble2'); a,b,c,d=15,19,106,54; H=G+72
  v.box(a-4,b-4,G,c+6,d+7,G+1,'stone2','zand2'); v.box(a-3,b-3,G+1,c+5,d+5,G+2,'stone','stone2')
  v.box(a,b,G,c,d,H,'cream','cream2')
  def gevel(f,at,u0,n,pas):
    for i,z in enumerate((G+6,G+28,G+50)):
      for k in range(n):
        u=u0+k*pas+(pas-4)//2; gotisch(v,f,at-1,u,z,16)
      # de beelden in hun nissen, met een baldakijn erboven
      for k in range(n+1):
        u=u0+k*pas-1
        vlak(v,f,at,u,z-2,2,21,'cream2'); vlak(v,f,at+1,u,z+1,2,1,'stone2'); vlak(v,f,at+1,u,z+2,1,5,'zand2'); vlak(v,f,at+1,u,z+7,1,1,'kalk')
        vlak(v,f,at+1,u,z+10,2,1,'kalk'); vlak(v,f,at+1,u,z+11,1,3,'kalk2'); vlak(v,f,at+1,u+1,z+14,1,1,'kalk')
      vlak(v,f,at,u0,z+18,n*pas,2,'stone'); vlak(v,f,at+1,u0,z+19,n*pas,1,'kalk')
  gevel('v',d,a,13,7); gevel('r',c,b,5,7)
  for x in range(a,c): v.box(x,d-1,H,x+1,d+1,H+(4 if x%7==4 else 2 if x%2 else 3),'cream' if x%7!=4 else 'kalk2')
  # het steile dak met drie rijen dakkapellen
  h=48; v.gable(a,b,c,d,H,h,'slate','slate2')
  for x in range(a+1,c,2): v.p(x,(b+d)//2,H+h,'gold' if x%4==0 else 'slate2')
  for r,q,n in((5,0,12),(16,4,11),(27,8,10),(37,12,9)):
    y=d-int(r*(d-b)/2/h)
    for k in range(n):
      x=a+5+q+k*7
      v.box(x,y-6,H+r-1,x+4,y,H+r+5,'kalk','cream2'); v.box(x+1,y-1,H+r,x+3,y,H+r+4,'win'); v.box(x,y-6,H+r+5,x+4,y,H+r+6,'slate2'); v.box(x+1,y-6,H+r+6,x+3,y,H+r+7,'slate2'); v.p(x+1,y-1,H+r+8,'gold'); v.p(x+1,y-1,H+r+7,'gold')
  # topgevels, met trapjes en vensters
  for k in range(h):
    o=int(k*(d-b)/2/h)
    for x in(a-1,c): v.box(x,b+o,H+k,x+1,d-o,H+k+1,'cream','cream2'); v.p(x,b+o,H+k+1,'kalk'); v.p(x,d-o-1,H+k+1,'kalk')
    if k%5==0: v.box(c,d-o-1,H+k,c+1,d-o,H+k+4,'kalk2'); v.box(c,b+o,H+k,c+1,b+o+1,H+k+4,'kalk2')
  for y in(b+6,b+16,b+26): gotisch(v,'r',c,y,H+4,14)
  # zes torentjes: op de hoeken en op de nok van elke topgevel
  def toren(x,y,top,spits_):
    def ring(z0,z1,R,k1,k2=None):
      for i in range(-R,R+1):
        m=max(0,R-1) if abs(i)==R else R
        v.box(x+i,y-m,z0,x+i+1,y+m+1,z1,k1,k2)
    ring(G,top,4,'cream','cream2')
    for z in range(G+5,top-8,13):
      v.box(x-1,y+4,z,x+1,y+5,z+8,'win'); v.box(x+4,y-1,z,x+5,y+1,z+8,'win'); v.p(x-1,y+4,z+8,'kalk2'); v.p(x+4,y,z+8,'kalk2')
      v.box(x-3,y+3,z,x-2,y+5,z+6,'zand2'); v.box(x+3,y+3,z,x+4,y+4,z+6,'zand2')
      ring(z+10,z+11,5,'stone','kalk')
    for z in(top-1,top+12): ring(z,z+2,5,'kalk','stone')
    for i in range(-5,6,2):
      for z in(top+1,top+14): v.p(x+i,y+4,z,'kalk'); v.p(x+4,y+i,z,'kalk')
    ring(top+1,top+12,3,'cream','cream2'); v.box(x-1,y+3,top+3,x+1,y+4,top+10,'dark'); v.box(x+3,y-1,top+3,x+4,y+1,top+10,'dark')
    for k in range(spits_):
      R=int(3.4*(1-k/spits_)); ring(top+14+k,top+15+k,R,'cream2','stone2')
      if k%4==2 and R: v.p(x,y+R+1,top+14+k,'kalk'); v.p(x+R+1,y,top+14+k,'kalk')
    t=top+14+spits_; v.box(x,y,t,x+1,y+1,t+5,'gold'); v.p(x+1,y,t+1,'gold'); v.p(x,y+1,t+1,'gold')
  m=(b+d)//2
  toren(a-1,m,H+42,26); toren(a-1,b,H+16,22); toren(c,b,H+16,22); toren(c,m,H+42,26); toren(a-1,d,H+16,22); toren(c,d,H+16,22)
  # het bordes met de trap en de vlaggen
  for k in range(5): v.box(51+k,d,G+k,69-k,d+10-k*2,G+k+1,'stone2' if k%2 else 'stone')
  v.box(57,d-1,G+5,63,d+1,G+16,'stone2'); v.box(58,d,G+5,62,d+1,G+14,'dark'); v.box(59,d,G+14,61,d+1,G+15,'dark')
  for x,k in((33,'red'),(45,'gold'),(74,'green'),(86,'red')):
    v.box(x,d+1,G+39,x+1,d+6,G+40,'wood'); v.box(x,d+5,G+25,x+4,d+6,G+39,k); v.box(x,d+5,G+30,x+4,d+6,G+34,'white')
  for x in(8,20,100,112): v.box(x,66,G,x+1,67,G+9,'dark'); v.box(x-1,65,G+9,x+2,68,G+12,'lit'); v.box(x-1,65,G+12,x+2,68,G+13,'dark')
  for x in(34,80): v.box(x,63,G,x+9,67,G+3,'wood'); v.box(x,63,G+3,x+9,67,G+5,'leaf','red')
  return v

def bib():
  v=W(120,72,146); ground(v,'cobble','cobble2'); a,b,c,d=8,16,110,48; H=G+34
  v.box(a-2,b-2,G,c+3,d+4,G+1,'stone2','zand2')
  v.box(a,b,G,c,d,H,'brick','brick2')
  def band(f,at,u0,n,z,k='stone'): vlak(v,f,at,u0,z,n,1,k)
  # de galerij met bogen, en de hoge vensters van de leeszaal
  def gevel(f,at,u0,u1):
    n=u1-u0
    vlak(v,f,at-1,u0,G,n,14,'stone')
    for u in range(u0+2,u1-5,8):
      vlak(v,f,at-1,u,G+1,5,9,'dark'); vlak(v,f,at-1,u+1,G+10,3,1,'dark'); vlak(v,f,at,u-1,G+1,1,9,'kalk'); vlak(v,f,at,u+2,G+12,1,2,'stone2')
      vlak(v,f,at-1,u,G+17,5,13,'kalk'); vlak(v,f,at-1,u+1,G+18,1,11,'win'); vlak(v,f,at-1,u+3,G+18,1,11,'win'); vlak(v,f,at-1,u+1,G+24,3,1,'stone')
      vlak(v,f,at,u-2,G+17,1,15,'brick2'); vlak(v,f,at,u-2,G+22,1,1,'kalk'); vlak(v,f,at,u-2,G+28,1,1,'kalk')
    band(f,at,u0,n,G+14,'kalk'); band(f,at,u0,n,G+15,'stone2'); band(f,at,u0,n,G+32,'kalk')
    for u in range(u0,u1): vlak(v,f,at,u,G+33,1,4 if u%8==0 else 2+u%2,'stone')
  gevel('v',d,a,c); gevel('r',c,b,d)
  h=22; v.gable(a,b,c,d,H,h,'slate','slate2')
  for r,q in((3,0),(11,4)):
    y=d-int(r*16/h)
    for x in range(a+7+q,c-8,12):
      if 44<x<70: continue
      v.box(x,y-7,H+r,x+5,y,H+r+6,'brick','stone'); v.box(x+1,y-1,H+r+1,x+4,y,H+r+5,'win'); v.box(x+2,y-1,H+r+1,x+3,y,H+r+5,'kalk'); v.box(x-1,y-7,H+r+6,x+6,y,H+r+7,'slate2'); v.box(x+1,y-7,H+r+7,x+4,y,H+r+9,'slate2'); v.p(x+2,y-1,H+r+9,'gold')
  # trapgevels op de koppen
  for k in range(h+1):
    o=(k//3*3)*16//h
    for x in(a,c-1): v.box(x,b+o,H+k,x+1,d-o,H+k+1,'brick','brick2')
    v.box(c-1,d-o-2,H+k,c,d-o,H+k+1,'kalk'); v.box(c-1,b+o,H+k,c,b+o+2,H+k+1,'kalk')
  for y in(26,32): v.box(c-1,y,H+3,c,y+4,H+12,'kalk'); v.box(c-1,y+1,H+4,c,y+3,H+11,'win')
  v.box(c-1,31,H+h,c,33,H+h+5,'gold')
  # middengevel: drie bogen, een beeld en een krulgevel
  x0,x1=46,74; v.box(x0,d-2,G,x1,d+4,H+4,'stone','stone2'); v.box(x0,d-2,G+16,x1,d+4,H+3,'brick','brick2')
  for z in(G+15,G+25,H+3): v.box(x0-1,d+3,z,x1+1,d+5,z+1,'kalk')
  for x in range(49,70,8):
    v.box(x,d+3,G,x+6,d+4,G+11,'dark'); v.box(x+1,d+3,G+11,x+5,d+4,G+12,'dark'); v.box(x+1,d+2,G,x+5,d+3,G+7,'hout')
    v.box(x,d+3,G+17,x+6,d+4,G+33,'kalk'); v.box(x+1,d+3,G+18,x+3,d+4,G+32,'win'); v.box(x+4,d+3,G+18,x+5,d+4,G+32,'win'); v.box(x,d+3,G+25,x+6,d+4,G+26,'stone')
  for k in range(26):
    o=(k//5*5)*14//28; v.box(x0+o,d-2,H+4+k,x1-o,d+3,H+5+k,'brick','brick2'); v.box(x0+o,d+2,H+4+k,x0+o+2,d+3,H+5+k,'kalk'); v.box(x1-o-2,d+2,H+4+k,x1-o,d+3,H+5+k,'kalk')
    if k%5==0: v.box(x0+o,d+2,H+4+k,x0+o+2,d+4,H+8+k,'stone'); v.box(x1-o-2,d+2,H+4+k,x1-o,d+4,H+8+k,'stone')
  v.box(57,d+2,H+8,63,d+3,H+20,'stone'); v.box(58,d+2,H+9,62,d+3,H+18,'dark'); v.box(59,d+2,H+9,61,d+4,H+15,'zand2'); v.p(59,d+3,H+15,'kalk'); v.p(60,d+3,H+15,'gold'); v.box(59,d+1,H+30,61,d+2,H+35,'gold')
  # de toren, met de klok, de beiaard en de kroon
  tx,ty,w=49,18,20; T=G+86
  v.box(tx,ty,G,tx+w,ty+w,T,'brick','brick2')
  for z in range(G+58,T,7):
    v.box(tx,ty+w,z,tx+w,ty+w+1,z+1,'stone'); v.box(tx+w,ty,z,tx+w+1,ty+w,z+1,'stone')
  for z in range(G+40,T,2):
    for x in(tx,tx+w-1): v.box(x,ty+w-1,z,x+1,ty+w,z+1,'stone')
    v.p(tx+w-1,ty,z,'stone')
  for q in(3,9,15):
    v.box(tx+q,ty+w-1,G+62,tx+q+2,ty+w,G+76,'dark'); v.box(tx+w-1,ty+q,G+62,tx+w,ty+q+2,G+76,'dark'); v.p(tx+q,ty+w-1,G+76,'kalk'); v.p(tx+w-1,ty+q,G+76,'kalk')
  v.box(tx-2,ty-2,T,tx+w+2,ty+w+2,T+2,'kalk','stone')
  for i in range(-2,w+2):
    if i%3!=1: v.box(tx+i,ty+w+1,T+2,tx+i+1,ty+w+2,T+5,'stone'); v.box(tx+w+1,ty+i,T+2,tx+w+2,ty+i+1,T+5,'stone')
  for x in(tx-2,tx+w): 
    for y in(ty-2,ty+w): v.box(x,y,T+2,x+2,y+2,T+9,'stone2'); v.p(x+1,y+1,T+9,'gold'); v.p(x+1,y+1,T+10,'gold')
  v.box(tx+2,ty+2,T+2,tx+w-2,ty+w-2,T+20,'stone','stone2')
  def klok(f,at,u,z):
    for i in range(-4,5):
      for j in range(-4,5):
        q=i*i+j*j
        if q<=18: vlak(v,f,at,u+i,z+j,1,1,'gold' if q>11 else 'dark' if (i==0 and 0<=j<=3) or (j==0 and 0<=i<=2) else 'white')
  klok('v',ty+w-2,tx+w//2,T+11); klok('r',tx+w-2,ty+w//2,T+11)
  for q in(3,15): v.box(tx+q,ty+w-3,T+5,tx+q+2,ty+w-2,T+16,'dark'); v.box(tx+w-3,ty+q,T+5,tx+w-2,ty+q+2,T+16,'dark')
  v.box(tx+1,ty+1,T+20,tx+w-1,ty+w-1,T+22,'kalk','stone')
  def acht(z0,z1,R,k1,k2=None):
    x,y=tx+w//2,ty+w//2
    for i in range(-R,R+1):
      m=min(R,R+R//2-abs(i)) ; v.box(x+i,y-m,z0,x+i+1,y+m+1,z1,k1,k2)
  acht(T+22,T+33,6,'stone','stone2'); x,y=tx+w//2,ty+w//2
  for q in(-3,2): v.box(x+q,y+6,T+24,x+q+2,y+7,T+31,'dark'); v.box(x+6,y+q,T+24,x+7,y+q+2,T+31,'dark')
  acht(T+33,T+34,7,'kalk')
  for k,R in enumerate((6,6,6,5,5,4,4,3,3,2)): acht(T+34+k,T+35+k,R,'slate','slate2')
  acht(T+44,T+49,2,'kalk','stone'); v.box(x-1,y+2,T+45,x+1,y+3,T+48,'dark'); acht(T+49,T+51,1,'slate'); v.box(x,y,T+51,x+1,y+1,G+146,'gold')
  # het plein, met de kever op zijn naald
  nx,ny=96,62; v.box(nx,ny,G,nx+1,ny+1,G+48,'steel','steel2')
  for i in range(-6,7):
    for j in range(-3,4):
      for k in range(-3,4):
        if (i/6)**2+(j/3.2)**2+(k/2.6)**2<=1: v.p(nx+i,ny+j,G+50+k,'green2' if (i+j)%4==0 else 'green')
  for i in(-4,0,4): v.box(nx+i,ny+3,G+53,nx+i+1,ny+4,G+56,'dark')
  for x in(10,24): v.box(x,60,G,x+8,62,G+2,'wood'); tree(v,x+4,66,8,'#9DB84A','#87A33D')
  for x in(84,104): v.box(x,66,G,x+1,67,G+9,'dark'); v.box(x-1,65,G+9,x+2,68,G+12,'lit')
  return v

def bol(v,x,y,h,r=5,c='leaf',c2='leaf2'):
  """Een grote boom met een ronde kruin."""
  v.box(x,y,G,x+2,y+2,G+h,'wood')
  for i in range(-r,r+2):
    for j in range(-r,r+2):
      for k in range(-r,r+1):
        if (i-.5)**2+(j-.5)**2+k*k*.8<=r*r: v.p(x+i,y+j,G+h+k,c2 if (i*2+j+k*3)%5<2 else c)

def kasteel():
  v=W(120,72,112); ground(v,'grass','grass2'); a,b,c,d=16,18,104,46; H=G+32
  v.box(50,d,1,70,72,2,'path','zand'); v.box(6,56,1,114,60,2,'path','zand')
  v.box(a,b,G,c,d,H,'orange','orange2'); v.box(a,d-1,G,c,d,G+3,'stone2')
  def raam(f,at,u,z,h=9):
    """Een kruisvenster in een zandstenen lijst."""
    vlak(v,f,at,u,z,5,h,'stone'); vlak(v,f,at,u+1,z+1,1,h-2,'win'); vlak(v,f,at,u+3,z+1,1,h-2,'win'); vlak(v,f,at,u+1,z+h-4,3,1,'stone'); vlak(v,f,at+1,u,z+h,5,1,'stone2')
  for z in(G+15,G+30): v.box(a,d,z,c,d+1,z+1,'stone')
  for x in range(a+6,c-6,8): raam('v',d-1,x,G+4); raam('v',d-1,x,G+18)
  for x in range(a,c): v.box(x,d-1,H,x+1,d,H+1+x%2,'stone')
  h=20; v.gable(a,b,c,d,H,h,'slate','slate2')
  for x in range(a+14,c-12,10):
    if 48<x<68: continue
    v.box(x,d-9,H,x+7,d,H+9,'orange','orange2'); raam('v',d-1,x+1,H+1,7)
    for k in range(6): o=k//2; v.box(x+o,d-8,H+9+k,x+7-o,d,H+10+k,'orange','stone')
    v.p(x+3,d-1,H+15,'stone'); v.p(x+3,d-1,H+16,'gold')
  for x in range(a+18,c-14,12): v.box(x,28,H+12,x+3,31,H+h+7,'orange2','stone'); v.box(x-1,27,H+h+7,x+4,32,H+h+8,'stone2')
  # de middenpartij met de poort en de trapgevel
  v.box(50,d-4,G,70,d+5,G+38,'orange','orange2')
  for z in(G+15,G+30,G+38): v.box(49,d+4,z,71,d+6,z+1,'stone'); v.box(70,d-4,z,71,d+5,z+1,'stone')
  for z in range(G,G+38,3): v.box(50,d+4,z,52,d+5,z+2,'stone'); v.box(68,d+4,z,70,d+5,z+2,'stone')
  v.box(55,d+4,G,65,d+5,G+13,'stone'); v.box(57,d+4,G,63,d+5,G+10,'dark'); v.box(58,d+4,G+10,62,d+5,G+11,'dark')
  raam('v',d+4,54,G+18,10); raam('v',d+4,61,G+18,10)
  for k in range(20): o=k//4*2; v.box(50+o,d-3,G+39+k,70-o,d+4,G+40+k,'orange','orange2'); v.box(50+o,d+3,G+39+k,52+o,d+4,G+40+k,'stone'); v.box(68-o,d+3,G+39+k,70-o,d+4,G+40+k,'stone')
  raam('v',d+3,57,G+41,9); v.box(59,d+3,G+53,61,d+4,G+56,'gold'); v.box(59,d+1,G+59,61,d+3,G+64,'stone')
  # de slanke dakruiter in het midden
  v.box(56,28,H+18,64,36,H+30,'stone','stone2'); v.box(58,35,H+21,62,36,H+28,'dark'); v.box(63,30,H+21,64,34,H+28,'dark'); v.pyr(55,27,65,37,H+30,14,'slate','slate2'); v.box(60,32,H+43,61,33,H+50,'gold')
  # twee hoektorens met een peervormige spits
  for x0 in(4,94):
    y0,w=28,22; T=G+56
    v.box(x0,y0,G,x0+w,y0+w+4,T,'orange','orange2'); y1=y0+w+4
    for z in(G+15,G+30,G+44,T-1): v.box(x0,y1,z,x0+w,y1+1,z+1,'stone'); v.box(x0+w,y0,z,x0+w+1,y1,z+1,'stone')
    for z in range(G,T,3):
      v.box(x0,y1-1,z,x0+2,y1,z+2,'stone'); v.box(x0+w-2,y1-1,z,x0+w,y1,z+2,'stone'); v.box(x0+w-1,y1-2,z,x0+w,y1,z+2,'stone'); v.box(x0+w-1,y0,z,x0+w,y0+2,z+2,'stone')
    for z in(G+4,G+19,G+34):
      for q in(4,13): raam('v',y1-1,x0+q,z); raam('r',x0+w-1,y0+q+1,z)
    v.box(x0-1,y0-1,T,x0+w+1,y1+1,T+2,'stone','stone2')
    cx,cy=x0+w//2,(y0+y1)//2
    for k in range(18):
      o=int(k*8/18); v.box(x0+o,y0+o+1,T+2+k,x0+w-o,y1-o-1,T+3+k,'slate','slate2')
    v.box(cx-3,y1-6,T+2,cx+3,y1,T+9,'orange','stone'); v.box(cx-1,y1-1,T+3,cx+1,y1,T+7,'win'); v.box(cx-4,y1-6,T+9,cx+4,y1+1,T+10,'slate2')
    v.box(x0+w-6,cy-3,T+2,x0+w,cy+3,T+9,'orange','stone'); v.box(x0+w-1,cy-1,T+3,x0+w,cy+1,T+7,'win'); v.box(x0+w-6,cy-4,T+9,x0+w+1,cy+4,T+10,'slate2')
    for k,R in enumerate((2,2,2.4,3.4,4.6,5.4,5.9,6,5.8,5.2,4.3,3.4,2.6,2,1.6,1.2,1)):
      for i in range(-6,7):
        for j in range(-6,7):
          if i*i+j*j<=R*R: v.p(cx+i,cy+j,T+18+k,'copper2' if (i+j)%3==0 else 'slate')
    v.box(cx,cy,T+35,cx+1,cy+1,T+47,'gold'); v.box(cx-1,cy,T+42,cx+2,cy+1,T+43,'gold')
  # het park: hagen, bloemen, bomen en een vijver
  for x in(34,78): v.box(x,63,G,x+9,64,G+2,'leaf2'); v.box(x,69,G,x+9,70,G+2,'leaf2'); v.box(x+1,65,G,x+8,68,G+1,'red','gold')
  bol(v,8,10,16); bol(v,110,10,15); bol(v,20,65,11,4); bol(v,104,65,11,4,'#9DB84A','#87A33D'); bol(v,6,66,9,3)
  return v

def imec():
  v=W(120,72,142); ground(v,'grass','grass2'); v.box(0,62,1,120,72,2,'cobble','cobble2'); v.box(70,50,1,92,62,2,'cobble','cobble2')
  def glas(x0,y0,x1,y1,z0,z1,pas=5):
    """Donkere banden met glas ertussen; hier en daar brandt er licht."""
    v.box(x0,y0,z0,x1,y1,z1,'zwart')
    for z in range(z0+1,z1-2,pas):
      for x in range(x0+1,x1-1):
        if x%6: v.box(x,y1-1,z,x+1,y1,z+3,'#A9CBE3' if (x//6*37+z*z*5+x//6*z)%13==0 else 'glas2' if (x+z)%4 else 'glas')
      for y in range(y0+1,y1-1):
        if y%6: v.box(x1-1,y,z,x1,y+1,z+3,'#A9CBE3' if (y//6*31+z*z*7+y//6*z)%13==0 else 'glas2' if (y+z)%4 else 'glas')
  # laagbouw met de cleanroom: lichte panelen onder, glas erboven
  v.box(58,12,G,116,52,G+18,'#D8D5CB','#CBC8BD')
  for x in range(58,116,7): v.box(x,51,G,x+1,52,G+18,'white2')
  for y in range(12,52,7): v.box(115,y,G,116,y+1,G+18,'white2')
  for x in range(97,113,4): v.box(x,51,G+4,x+3,52,G+13,'glas')
  v.box(66,52,G,96,55,G+15,'dark'); v.box(68,54,G,94,55,G+13,'glas2','glas'); v.box(80,54,G,82,55,G+11,'steel'); v.box(64,52,G+15,98,60,G+17,'white','white2'); v.box(66,58,G,67,59,G+15,'steel'); v.box(95,58,G,96,59,G+15,'steel')
  glas(54,9,118,55,G+18,G+37,6); v.box(54,9,G+37,118,55,G+38,'#7C828E','beton2')
  for x,y,w,q,h in((66,16,14,10,6),(86,14,10,14,8),(102,20,10,12,5),(70,34,18,8,4)): v.box(x,y,G+38,x+w,y+q,G+38+h,'steel','steel2'); v.box(x+1,y+q-1,G+39,x+w-1,y+q,G+36+h,'steel2')
  for x in(90,94): v.box(x,40,G+38,x+2,42,G+52,'white2','steel')
  # de toren: een smalle voet, een schuine overgang en de brede top
  glas(20,16,56,48,G,G+32); v.box(19,47,G,57,49,G+3,'zwart2'); v.box(32,47,G,44,49,G+9,'lit'); v.box(37,48,G,38,49,G+9,'dark')
  for k in range(16):
    o=int(k*.8)+1; v.box(20-o,16-min(o,10),G+32+k,56+o,48+min(o,10),G+33+k,'zwart2' if k%4 else 'glas2')
  glas(8,6,68,58,G+48,G+122,6); v.box(8,6,G+122,68,58,G+123,'zwart2')
  for x in(8,67): v.box(x,57,G+48,x+1,58,G+123,'zwart2')
  v.box(16,14,G+123,60,50,G+130,'zwart2','zwart'); v.box(18,49,G+125,58,50,G+128,'steel2')
  v.box(28,24,G+130,30,26,G+139,'steel'); v.box(29,25,G+139,30,26,G+140,'red'); v.box(42,28,G+130,52,38,G+134,'steel2','steel')
  # de letters op de toren
  L_={'i':('1','0','1','1','1'),'m':('00000','11110','10101','10101','10101'),'e':('0000','1111','1011','1100','1111'),'c':('0000','1111','1000','1000','1111')}
  u=24; v.box(21,58,G+106,55,59,G+118,'zwart2')
  for ch in'imec':
    rows=L_[ch]
    for r,row in enumerate(rows):
      for q,bit in enumerate(row):
        if bit=='1': v.box(u+q*2,58,G+115-r*2,u+q*2+2,59,G+117-r*2,'white')
    u+=len(rows[0])*2+1
  # fietsen, banken en bomen langs de Kapeldreef
  for x in range(62,66): v.box(x,66,G,x+1,67,G+1,'dark')
  for x in range(72,100,7): v.box(x,66,G,x+5,67,G+1,'dark'); v.box(x+1,66,G+1,x+4,67,G+3,'red' if x%2 else 'almablauw')
  for x in(8,24,42): bol(v,x,64,10,4,'#9DB84A','#87A33D')
  bol(v,110,62,10,4); bol(v,108,4,12,4)
  return v

def oudemarkt():
  """De Oude Markt: een lang plein in kasseien, aan twee kanten dicht met huizen in rode
  baksteen met witte steenranden, trapgevels en een paar barokke gevels in zandsteen, onderaan
  elk een café met een witte luifel. Ervoor rijen bolle, geschoren boompjes, witte parasols,
  rieten stoelen, en de Kotmadam op haar bank."""
  C.update(om_br='#B65A3C',om_br2='#A54E33',om_st='#EDE4D0',om_st2='#DCD0B6',om_gr='#C9C6BE',om_gr2='#BAB7AF',
           om_dak='#4B5468',om_dak2='#3F4759',om_riet='#B98A55',om_riet2='#9E7444',om_or='#E07A2E',om_kas='#9AA0AE',om_kas2='#8D93A2',om_blad='#4F8E49',om_blad2='#3F7A3C')
  v=W(120,72,67); ground(v,'om_kas','om_kas2'); rnd=np.random.default_rng(7)
  for x in range(0,120):
    for y in range(0,72):
      if (x*3+y*5)%7==0: v.p(x,y,1,'cobble2')
  def fb(f,at,u0,u1,d0,d1,z0,z1,c,c2=None):
    """Een blok tegen een gevel: `u` loopt langs de gevel, `d` naar het plein (0 is de gevel zelf)."""
    if f=='v': v.box(u0,at+d0,z0,u1,at+d1,z1,c,c2)
    else: v.box(at+d0,u0,z0,at+d1,u1,z1,c,c2)
  def dak(f,at,u,w,diep,z,h):
    """Het leien dak achter een topgevel: de nok loopt van de straat naar achter."""
    for k in range(h):
      o=int(k*(w/2)/h)
      if o>=w-o: break
      fb(f,at,u+o,u+w-o,-diep+1,0,z+k,z+k+1,'om_dak','om_dak2')
  def raam(f,at,u,z,w=2,h=4,kader='om_st',boog=False):
    """Een hoog venster, met een latei en een dorpel in steen, gelijk met de gevel."""
    fb(f,at,u,u+w,0,1,z,z+h,'win'); fb(f,at,u-1,u+w+1,0,1,z+h,z+h+1,kader); fb(f,at,u,u+w,0,2,z-1,z,kader)
    if boog: fb(f,at,u,u+w,0,1,z+h+1,z+h+2,kader)
  def huis(f,at,u,w,h,soort,diep=15):
    steen=soort in('barok','klassiek')
    kl,kl2=('om_st','om_st2') if soort=='barok' else ('om_gr','om_gr2') if soort=='klassiek' else ('om_br','om_br2')
    rand='om_st2' if steen else 'om_st'
    fb(f,at,u,u+w,-diep+1,1,G,G+h,kl,kl2)
    # hoekstenen en een lijst per verdieping
    if not steen:
      for z in range(G+8,G+h,3): fb(f,at,u,u+1,0,1,z,z+1,'om_st'); fb(f,at,u+w-1,u+w,0,1,z+1,z+2,'om_st')
    for z in range(G+15,G+h-3,7): fb(f,at,u,u+w,0,1,z,z+1,rand)
    fb(f,at,u,u+w,0,1,G+8,G+9,rand); fb(f,at,u,u+w,0,2,G+h-1,G+h,rand)
    # vensters: twee of drie traveeën
    n=max(2,(w-2)//4); pas=(w-2)//n
    for z in range(G+10,G+h-5,7):
      for i in range(n):
        raam(f,at,u+1+i*pas+(pas-2)//2,z,2,4 if z<G+h-9 else 3,rand,boog=(soort=='barok' and z>G+20))
    if rnd.random()<.45 and h>26: fb(f,at,u+1,u+w-1,0,3,G+16,G+17,rand); fb(f,at,u+1,u+w-1,2,3,G+17,G+19,rand)   # een balkon
    # het café: donker kozijn, warm licht, een deur en een witte luifel
    fb(f,at,u,u+w,0,1,G,G+7,'dark'); fb(f,at,u+1,u+w-1,0,1,G+1,G+6,'lit'); fb(f,at,u+w//2,u+w//2+1,0,1,G,G+6,'#3B2A1E')
    fb(f,at,u,u+w,0,1,G+7,G+8,'gold' if rnd.random()<.4 else 'dark')
    for k in range(3): fb(f,at,u,u+w,1+k,2+k,G+8-k,G+9-k,'white' if k<2 else 'white2')
    top=G+h
    if soort=='trap':
      n=w//2; trede=3
      dak(f,at,u,w,diep,top,n*trede)
      for k in range(n):
        o=k
        if o>=w-o: break
        fb(f,at,u+o,u+w-o,0,1,top+k*trede,top+(k+1)*trede,kl,kl2)
        fb(f,at,u+o,u+o+1,0,2,top+(k+1)*trede-1,top+(k+1)*trede,'om_st'); fb(f,at,u+w-o-1,u+w-o,0,2,top+(k+1)*trede-1,top+(k+1)*trede,'om_st')
      fb(f,at,u+w//2-1,u+w//2+1,0,1,top+3,top+7,'win'); fb(f,at,u+w//2-1,u+w//2+1,0,1,top+7,top+8,'om_st')
      fb(f,at,u+w//2-1,u+w//2+1,0,1,top+n*trede-1,top+n*trede+2,'om_st')
    elif soort=='barok':
      # zandsteen met een gebogen gevel, een rond venster en een beeld erop
      hh=int(w*1.1); dak(f,at,u,w,diep,top,hh)
      for k in range(hh):
        t=k/hh; o=int(w/2*(t**1.7)) if t<.75 else int(w/2*(.62+.5*(t-.75)))
        if o>=w-o: break
        fb(f,at,u+o,u+w-o,0,1,top+k,top+k+1,kl,kl2)
        fb(f,at,u+o,u+o+1,0,2,top+k,top+k+1,'om_st2'); fb(f,at,u+w-o-1,u+w-o,0,2,top+k,top+k+1,'om_st2')
      c=u+w//2
      fb(f,at,c-2,c+2,0,1,top+3,top+7,'om_st2'); fb(f,at,c-1,c+1,0,1,top+4,top+6,'win')
      fb(f,at,c-1,c+1,0,2,top+hh,top+hh+2,'om_st2'); fb(f,at,c-1,c+1,0,1,top+hh+2,top+hh+6,'#8A8F8C'); fb(f,at,c-2,c+2,0,1,top+hh+5,top+hh+7,'#8A8F8C')
      fb(f,at,c-1,c+1,0,1,top+hh+7,top+hh+9,'#8A8F8C')
    elif soort=='klassiek':
      # grijze steen met een mansardedak en dakkapellen
      for k in range(10):
        o=k//2 if k<6 else 3+(k-6)*2
        fb(f,at,u,u+w,-diep+1+o,1-o,top+k,top+k+1,'om_dak','om_dak2')
      for i in range(1,w-3,5): fb(f,at,u+i,u+i+3,-1,2,top+1,top+6,'om_gr'); fb(f,at,u+i+1,u+i+2,1,2,top+2,top+5,'win'); fb(f,at,u+i,u+i+3,-1,2,top+6,top+7,'om_dak2')
      fb(f,at,u,u+w,1,2,top-1,top,'om_gr2')
    else:
      # rechte kroonlijst, dak evenwijdig aan het plein, en een dakkapel
      fb(f,at,u,u+w,1,2,top,top+1,'om_st')
      for k in range(7): fb(f,at,u,u+w,-diep+1+k,1-k,top+k,top+k+1,'om_dak','om_dak2')
      fb(f,at,u+w//2-2,u+w//2+2,-2,1,top,top+5,'om_br'); fb(f,at,u+w//2-1,u+w//2+1,0,1,top+1,top+4,'win'); fb(f,at,u+w//2-3,u+w//2+3,-2,1,top+5,top+6,'om_dak2')
  def rij(f,at,u0,u1,soorten):
    u=u0
    for w,h,s in soorten:
      if u>=u1: break
      w=min(w,u1-u); huis(f,at,u,w,h,s); u+=w
  def college(at,u0,u1,diep=15):
    """Het Heilige-Drievuldigheidscollege, dat de korte kant van het plein afsluit: baksteen tussen
    stenen pilasters en banden, hoge vensters in stenen kaders, in het midden een stenen portaal
    met een rondboogdeur, en een leien mansardedak met witte dakkapellen en een middengevel met
    ronde vensters."""
    f='r'; H=40; w=u1-u0; mid=(u0+u1)//2
    fb(f,at,u0,u1,-diep+1,1,G,G+H,'om_br','om_br2')
    fb(f,at,u0,u1,0,1,G,G+3,'om_gr','om_gr2')                                # de sokkel
    for z in (G+12,G+22,G+31): fb(f,at,u0,u1,0,1,z,z+1,'om_st')               # banden per verdieping
    fb(f,at,u0,u1,0,2,G+H-2,G+H,'om_st2'); fb(f,at,u0,u1,0,1,G+H-3,G+H-2,'om_st')   # de kroonlijst
    # pilasters in blokken van steen, en vensters ertussen
    for u in range(u0,u1,4):
      for z in range(G+3,G+H-3): fb(f,at,u,u+1,0,1,z,z+1,'om_st' if (z//2)%2 else 'om_st2')
      if u+3>u1 or abs(u+2-mid)<5: continue
      for z0,h in ((G+4,7),(G+14,6),(G+24,5),(G+33,4)):
        fb(f,at,u+1,u+3,0,1,z0,z0+h,'win'); fb(f,at,u+1,u+3,0,1,z0+h,z0+h+1,'om_st')
        fb(f,at,u+1,u+3,0,2,z0-1,z0,'om_st2'); fb(f,at,u+2,u+3,0,1,z0,z0+h,'om_st2' if h>5 else 'win')
    # het portaal in het midden: steen, een rondboogdeur en een gebogen fronton met ronde vensters
    p0,p1=mid-5,mid+5
    fb(f,at,p0,p1,0,2,G,G+28,'om_st','om_st2')
    fb(f,at,mid-2,mid+2,1,2,G,G+9,'#5B3A22'); fb(f,at,mid-1,mid+1,1,2,G+9,G+10,'#5B3A22')
    fb(f,at,mid-3,mid-2,1,3,G,G+12,'om_st2'); fb(f,at,mid+2,mid+3,1,3,G,G+12,'om_st2')
    fb(f,at,mid-4,mid+4,1,3,G+12,G+14,'om_st2')
    fb(f,at,mid-2,mid+2,1,2,G+15,G+21,'win'); fb(f,at,mid-1,mid+1,1,2,G+21,G+22,'win')
    for k in range(6):
      o=int(5*(k/6)**1.6); fb(f,at,p0+o,p1-o,0,3,G+22+k,G+23+k,'om_st2' if k%2 else 'om_st')
    for c in (p0+2,p1-3): fb(f,at,c,c+1,1,3,G+16,G+19,'om_st2'); fb(f,at,c,c+1,2,3,G+19,G+20,'gold')
    # het mansardedak: eerst steil, dan vlak
    for k in range(14):
      o=k//3 if k<9 else 3+(k-9)*2
      fb(f,at,u0,u1,-diep+1+o,1-o,G+H+k,G+H+k+1,'om_dak','om_dak2')
    # witte dakkapellen met een driehoekig fronton
    for u in range(u0+2,u1-3,6):
      if abs(u+1-mid)<7: continue
      fb(f,at,u,u+3,-2,1,G+H+1,G+H+7,'om_st'); fb(f,at,u+1,u+2,0,1,G+H+2,G+H+6,'win')
      fb(f,at,u,u+3,-2,1,G+H+7,G+H+8,'om_st2'); fb(f,at,u+1,u+2,-2,1,G+H+8,G+H+9,'om_st2')
    # de middengevel in baksteen en steen, met een hoog venster en twee ronde vensters
    fb(f,at,mid-7,mid+7,-4,1,G+H,G+H+12,'om_br','om_br2')
    for k in range(6):
      fb(f,at,mid-7+k,mid+7-k,-4,1,G+H+12+k,G+H+13+k,'om_br','om_br2'); fb(f,at,mid-7+k,mid-6+k,0,1,G+H+12+k,G+H+13+k,'om_st'); fb(f,at,mid+6-k,mid+7-k,0,1,G+H+12+k,G+H+13+k,'om_st')
    fb(f,at,mid-7,mid+7,0,1,G+H,G+H+1,'om_st'); fb(f,at,mid-7,mid-6,0,1,G+H,G+H+12,'om_st'); fb(f,at,mid+6,mid+7,0,1,G+H,G+H+12,'om_st')
    fb(f,at,mid-1,mid+1,0,1,G+H+2,G+H+11,'win'); fb(f,at,mid-2,mid+2,0,1,G+H+11,G+H+12,'om_st')
    for c in (mid-5,mid+3):
      fb(f,at,c,c+2,0,1,G+H+4,G+H+8,'om_st'); fb(f,at,c,c+2,0,1,G+H+5,G+H+7,'win')
    fb(f,at,mid-1,mid+1,0,1,G+H+18,G+H+20,'om_st2')
    # schoorstenen
    for u in (u0+8,u1-10): fb(f,at,u,u+2,-8,-6,G+H+10,G+H+17,'om_br2')
  # de lange kant achteraan, naar het plein gekeerd
  rij('v',16,27,120,[(10,36,'trap'),(9,40,'trap'),(12,42,'barok'),(10,38,'trap'),(13,36,'lijst'),(9,42,'trap'),(10,39,'barok'),(11,36,'trap'),(9,40,'trap'),(12,37,'lijst'),(10,41,'trap'),(9,36,'trap')])
  # de korte kant links, met het grote gebouw in grijze steen vooraan
  college(16,17,71)
  # tussen het college en de lange rij loopt een straat naar achter: kasseien, een stoep en een lantaarn
  v.box(0,0,1,27,17,2,'om_kas2','om_kas'); v.box(16,0,1,18,17,2,'om_st2'); v.box(25,0,1,27,16,2,'om_st2')
  for y in range(1,16,3): v.box(19,y,1,24,y+1,2,'om_kas')
  v.box(17,4,G,18,5,G+13,'dark'); v.box(16,3,G+13,19,6,G+14,'dark'); v.box(17,4,G+12,18,5,G+13,'lit')
  # de zijgevels aan de uiteinden zie je ook: vensters en lijsten
  for z in range(G+10,G+36,7):
    for y in range(4,14,4): v.box(119,y,z,120,y+2,z+4,'win'); v.box(119,y,z+4,120,y+2,z+5,'om_st')
  for z0,h in ((G+4,7),(G+14,6),(G+24,5),(G+33,4)):
    for x in range(4,15,4): v.box(x,70,z0,x+2,71,z0+h,'win'); v.box(x,70,z0+h,x+2,71,z0+h+1,'om_st')
  for z in (G+12,G+22,G+31): v.box(2,70,z,16,71,z+1,'om_st')
  # het plein: twee rijen geschoren boompjes, terrassen ervoor, een gang in het midden
  def boompje(x,y):
    """Een geschoren boompje: een hoge, smalle eivorm op een stam."""
    v.box(x,y,G,x+1,y+1,G+5,'wood')
    for i in range(-3,4):
      for j in range(-3,4):
        for k in range(0,17):
          q=min(1,abs(k-7)/(7.6 if k<7 else 9.2)); r=3.1*max(0,1-q**3)**(1/3)
          if i*i+j*j<=r*r: v.p(x+i,y+j,G+4+k,'om_blad2' if (i+2*j+3*k)%5<2 else 'om_blad')
  def stoel(x,y,c): v.box(x,y,G,x+1,y+1,G+2,c); v.p(x,y,G+2,c)
  def tafel(x,y,c='om_riet'):
    v.box(x,y,G,x+1,y+1,G+2,'steel2'); v.box(x,y,G+2,x+2,y+2,G+3,'steel')
    stoel(x-1,y,c); stoel(x+2,y+1,c); stoel(x,y-1,c); stoel(x+1,y+2,c)
  def parasol(x,y):
    v.box(x,y,G,x+1,y+1,G+11,'wood')
    for k,r in enumerate((4,3,2,1)): v.box(x-r,y-r,G+10+k,x+r+1,y+r+1,G+11+k,'white' if k%2==0 else 'white2')
  ry=27                                     # de rij boompjes langs de lange kant
  for x in range(24,118,10): boompje(x,ry)
  for x in range(24,116,10):
    parasol(x+5,21)
    for dx,dy in ((-2,19),(2,23),(6,19),(-1,24)): tafel(x+5+dx,dy,'om_or' if (x//10)%3==0 else 'om_riet')
  # voor het college: een paar brede treden in blauwsteen en fietsen tegen de gevel
  for k in range(3): v.box(18+k*2,56,G-1+k,30,71,G+k,'steel2' if k%2 else 'steel')
  for y in range(20,40,3):
    if abs(y-44)>6: v.box(17,y,G,20,y+1,G+1,'dark'); v.p(17,y,G+2,'dark'); v.p(19,y,G+2,'dark'); v.p(18,y,G+2,('red','almablauw','dark','gold')[y%4])
  # aan de overkant van de gang nog een rij terrassen, tussen de boompjes
  for x in range(34,110,20):
    parasol(x,38); tafel(x-3,35); tafel(x+2,40); tafel(x-2,41,'om_or')
  # een derde rij boompjes dwars over het plein, met terrassen errond
  for x in (56,80,104):
    boompje(x,65); parasol(x-8,58); tafel(x-11,56); tafel(x-6,60,'om_or'); tafel(x+3,59)
  # de Kotmadam: een bronzen vrouw op een bank
  bx,by=62,43; br,br2='#7A5A32','#5E4426'
  v.box(bx,by,G,bx+10,by+3,G+3,'stone2'); v.box(bx,by,G+3,bx+10,by+1,G+7,br2)
  v.box(bx+3,by+1,G+3,bx+7,by+3,G+5,br); v.box(bx+3,by+3,G,bx+7,by+5,G+5,br)
  v.box(bx+3,by+1,G+5,bx+7,by+3,G+11,br,br2); v.box(bx+4,by+1,G+11,bx+6,by+3,G+14,br)
  v.box(bx+4,by+1,G+14,bx+6,by+2,G+15,br2); v.box(bx+8,by+1,G+3,bx+10,by+3,G+6,br2)
  # volk in de gang en op het plein
  for x,y in ((40,31),(43,32),(58,30),(61,31),(84,32),(100,30),(32,46),(33,58),(50,46),(53,45),(74,62),(90,62),(94,44),(80,66),(46,66),(104,64),(36,52),(110,44)):
    k=('red','#1F5FAE','gold','green2','white','#7A2E3A')[(x+y)%6]
    v.box(x,y,G,x+2,y+1,G+3,'dark'); v.box(x,y,G+3,x+2,y+1,G+6,k); v.box(x,y,G+6,x+2,y+1,G+8,'#E8B48A'); v.box(x,y,G+8,x+2,y+1,G+9,('#3B2A1E','#C9A15A','#1D2742')[x%3])
  # fietsen aan de open kant
  for x in range(96,114,3): v.box(x,68,G,x+1,71,G+1,'dark'); v.p(x,68,G+2,'dark'); v.p(x,70,G+2,'dark'); v.p(x,69,G+3,'steel2')
  return v

def gasthuisberg():
  """Gasthuisberg zoals op de luchtfoto boven de rotonde. Vooraan de nieuwe witte gebouwen met
  verspringende ramen en donkere daken; daarachter het grote blok met vier binnenhoven, licht
  bruin buiten en wit binnen; links het plein, de parking en een rij grote dozen (grijs zonder
  ramen, wit, grijs met een olijfkleurige rand, donkerbruin); achteraan de oude schijven in
  grijsbruin beton met hun balkons; rechts het glazen dak, de rode baksteen en het heliplatform.
  Vooraan de rotonde boven de tunnel, met de oranje strepen."""
  C.update(gb_wit='#F2F2EF',gb_wit2='#E4E4E0',gb_dak='#5D636E',gb_dak2='#555B66',gb_bruin='#C9B79A',gb_bruin2='#BBA98B',
           gb_oud='#9A8D7B',gb_oud2='#8C7F6E',gb_rand='#BDB29F',gb_schaduw='#5A5248',gb_grijs='#7C838F',gb_grijs2='#717884',
           gb_olijf='#A08A4C',gb_donker='#6B5A4E',gb_donker2='#5F5045',gb_rood='#A9553D',gb_rood2='#974A34',
           gb_fiets='#C5694F',gb_strook='#D9844A',gb_strook2='#B8613A',gb_plein='#DAD7CF',gb_plein2='#CFCBC2',
           gb_asf='#7C8393',gb_asf2='#757C8C',gb_streep='#E9ECF2',gb_paneel='#5B6475')
  v=W(120,72,72); ground(v,'grass','grass2'); r=np.random.default_rng(3)

  # ── wegen: vooraan met het rode fietspad, rechts de weg die de heuvel op gaat
  v.box(0,63,1,120,69,2,'gb_asf','gb_asf2'); v.box(0,61,1,120,63,2,'gb_fiets')
  v.box(113,0,1,119,63,2,'gb_asf','gb_asf2'); v.box(111,0,1,113,61,2,'gb_fiets')
  for x in range(30,112,8): v.box(x,66,1,x+4,67,2,'gb_streep')
  for y in range(2,60,8): v.box(116,y,1,117,y+4,2,'gb_streep')
  # de rotonde, met de tunnel eronder: twee oranje schuine wanden en de weg ertussen
  cx,cy=11,60
  for x in range(0,32):
    for y in range(40,72):
      q=((x-cx)/1.15)**2+(y-cy)**2; d=q**.5
      if d>14: continue
      if d>11: v.p(x,y,1,'gb_asf2' if d>13.3 else 'gb_asf'); continue
      if d>9.2: v.box(x,y,1,x+1,y+1,G,'grass','grass2'); continue
      v.a[x,y,1]=0
      w=(x-cx)-(y-cy)*1.15                                  # dwars op de tunnel
      if abs(w)<3.2: v.p(x,y,0,'gb_asf2')
      else: v.p(x,y,0,'gb_strook' if int((x+y)/2)%2 else 'gb_strook2')
  for x in range(0,30):
    for y in range(40,72):
      d=(((x-cx)/1.15)**2+(y-cy)**2)**.5
      if 8.7<d<=9.2: v.box(x,y,1,x+1,y+1,G,'white2')

  # ── de parking links, en het plein
  v.box(1,22,1,22,46,2,'gb_asf','gb_asf2')
  for y in range(23,45,5):
    v.box(2,y+2,1,21,y+3,2,'gb_streep')
    for x in range(2,21,2):
      if r.random()<.8:
        k=('dark','white2','#5B6475','red','steel','#2F5D46','white')[int(r.integers(7))]
        v.box(x,y,G,x+1,y+2,G+1,k); v.p(x,y,G+1,k)
  v.box(22,32,1,50,60,2,'gb_plein','gb_plein2')
  for x in range(24,50,4): v.box(x,32,1,x+1,60,2,'gb_plein2')
  for x,y,w,d,h in ((26,38,4,4,5),(40,52,3,3,4),(32,54,5,2,2),(42,40,3,3,6)):
    v.box(x,y,G,x+w,y+d,G+h,'gb_grijs','gb_grijs2')
  for x in (28,31,34): v.box(x,46,G,x+2,48,G+2,'#3F8FCB'); v.box(x,46,G+2,x+2,48,G+3,'white2')
  # het schuine glazen dak aan de rand van het plein
  for i in range(14):
    for j in range(10):
      z=G+8-i//3; c='gb_dak' if (i%3==0 or j%3==0) else 'glas'
      v.p(38+i,24+j,z,c)
  for x,y in ((39,25),(50,25),(39,33),(50,33)): v.box(x,y,G,x+1,y+1,G+5,'steel2')
  v.box(22,58,G,48,60,G+3,'gb_wit2')                               # de muur langs de straat

  def wit(x0,y0,x1,y1,n,zaad,dak=True,z0=G):
    """Wit met een raster van smalle ramen dat per verdieping verspringt."""
    q=np.random.default_rng(zaad); v.box(x0,y0,z0,x1,y1,z0+n*4,'gb_wit','gb_wit2')
    for k in range(n):
      z=z0+1+k*4
      for (a,b,face) in ((x0+1,x1-1,'v'),(y0+1,y1-1,'r')):
        u=a+int(q.integers(2))
        while u<b-1:
          w=1+int(q.random()<.35); h=2+int(q.random()<.5)
          if q.random()<.62:
            if face=='v': v.box(u,y1-1,z,u+w,y1,z+h,'win')
            else: v.box(x1-1,u,z,x1,u+w,z+h,'win')
          u+=w+1+int(q.random()<.5)
    t=z0+n*4
    if dak: v.box(x0,y0,t,x1,y1,t+1,'gb_wit2'); v.box(x0+1,y0+1,t,x1-1,y1-1,t+1,'gb_dak','gb_dak2')
    return t

  def schijf(x0,y0,x1,y1,n,trap=0):
    """De oude schijven: per verdieping een balkonrand in beton met de schaduw erachter.
    Met `trap` springt elke verdieping erboven een blokje terug."""
    for k in range(n):
      o=min(k,n-1)*trap//3 if trap else 0
      z=G+k*4; a,b=y0,y1-o
      v.box(x0,a,z,x1,b,z+4,'gb_oud','gb_oud2')
      v.box(x0,b-1,z+1,x1,b,z+3,'gb_schaduw'); v.box(x1-1,a,z+1,x1,b,z+3,'gb_schaduw')
      for x in range(x0+1,x1-1,3): v.box(x,b-1,z+1,x+2,b,z+3,'win')
      for y in range(a+1,b-1,3): v.box(x1-1,y,z+1,x1,y+2,z+3,'win')
      for x in range(x0,x1,7): v.box(x,b,z,x+1,b+1,z+4,'gb_oud2')
      v.box(x0,b,z,x1,b+1,z+1,'gb_rand'); v.box(x1,a,z,x1+1,b+1,z+1,'gb_rand')
    t=G+n*4; b=y1-((n-1)*trap//3 if trap else 0)
    v.box(x0,y0,t,x1,b,t+1,'gb_rand'); v.box(x0+1,y0+1,t,x1-1,b-1,t+1,'#7C828E'); return t

  def kast(x,y,z,w=4,d=3,h=2):
    v.box(x,y,z,x+w,y+d,z+h,'steel','steel2'); v.box(x+1,y+d-1,z+1,x+w-1,y+d,z+h,'steel2')

  # ── links achteraan: de rij grote dozen
  v.box(1,2,G,22,21,G+34,'gb_grijs','gb_grijs2')                     # grijs, zonder ramen
  for z in range(G+4,G+34,5): v.box(1,20,z,22,21,z+1,'gb_grijs2'); v.box(21,2,z,22,21,z+1,'gb_grijs2')
  v.box(1,2,G+34,22,21,G+35,'gb_dak'); kast(4,5,G+35,8,6,3)
  wit(22,4,32,20,10,4)                                                # wit, hoog
  # grijze panelen met een olijfkleurige rand bovenaan, en zonnepanelen
  v.box(26,14,G,40,29,G+32,'gb_grijs','#8A919C')
  for z in range(G+2,G+28,4):
    for x in range(27,39,2): v.box(x,28,z,x+1,29,z+3,'win')
    for y in range(15,28,2): v.box(39,y,z,40,y+1,z+3,'win')
  v.box(26,14,G+28,40,29,G+32,'gb_olijf'); v.box(27,15,G+32,39,28,G+33,'gb_dak')
  for x in range(28,38,2): v.box(x,17,G+33,x+1,26,G+34,'gb_paneel')
  # donkerbruin, met rijen ramen
  v.box(40,6,G,52,26,G+30,'gb_donker','gb_donker2')
  for z in range(G+2,G+30,4):
    for x in range(41,51,2): v.box(x,25,z,x+1,26,z+3,'win')
    for y in range(7,25,2): v.box(51,y,z,52,y+1,z+3,'win')
  v.box(40,6,G+30,52,26,G+31,'gb_dak')

  # ── achteraan: de oude schijven, met getrapte balkons en de hoogste toren
  schijf(52,2,74,20,11,trap=6); kast(56,4,G+45)
  schijf(74,1,86,20,16); v.box(76,3,G+65,84,9,G+69,'gb_rand','gb_oud2')
  schijf(86,3,96,20,10); kast(88,5,G+41)

  # ── het blok met vier binnenhoven: lichtbruin buiten, wit in de hoven
  X0,Y0,X1,Y1=56,21,98,48
  achter=G+38; voor=G+30
  v.box(X0,Y0,G,X1,Y1,achter,'gb_bruin','gb_bruin2')
  # de voorste en rechtse vleugel zijn lager, zodat je in de hoven kijkt
  v.a[X0:X1,Y1-6:Y1,voor:achter]=0; v.a[X1-6:X1,Y0:Y1,voor:achter]=0
  def ramen_bruin(x0,y0,x1,y1,z0,z1):
    for z in range(z0+2,z1-1,4):
      for x in range(x0+1,x1-1,3): v.box(x,y1-1,z,x+2,y1,z+3,'win')
      for y in range(y0+1,y1-1,3): v.box(x1-1,y,z,x1,y+2,z+3,'win')
  ramen_bruin(X0,Y0,X1,Y1,G,voor); ramen_bruin(X0,Y0,X1-6,Y1-6,voor,achter)
  for (a,b,c,d,z) in ((X0,Y0,X1,Y1,voor),(X0,Y0,X1-6,Y1-6,achter)): v.box(a,b,z,c,d,z+1,'gb_wit2')
  for x0,y0 in ((60,24),(77,24),(60,34),(77,34)):
    w,d,F=14,9,G+26
    v.box(x0,y0,F,x0+w,y0+d,achter+1,'gb_wit','gb_wit2')
    v.a[x0+1:x0+w-1,y0+1:y0+d-1,F+1:achter+1]=0
    for z in range(F+3,achter-1,4):
      for x in range(x0+2,x0+w-2,4): v.box(x,y0+1,z,x+2,y0+2,z+2,'win')
      for y in range(y0+2,y0+d-2,4): v.box(x0+1,y,z,x0+2,y+2,z+2,'win')
    v.box(x0+1,y0+1,F,x0+w-1,y0+d-1,F+1,'gb_plein','gb_plein2')
    v.box(x0+3,y0+3,F+1,x0+6,y0+5,F+2,'#5FA3B8'); bol(v,x0+9,y0+3,F-G+1,2,'#9DB84A','#87A33D')
  # de daken: donker met een witte rand, zodat je de vier hoven van boven ziet
  for z in (voor,achter):
    sl=v.a[X0:X1,Y0:Y1,z]; m=sl[...,3]>0
    col=np.array([*rgb('gb_dak'),255],np.uint8); sl[m]=col
  v.box(X0,Y1-1,voor,X1,Y1,voor+1,'gb_wit2'); v.box(X1-1,Y0,voor,X1,Y1,voor+1,'gb_wit2')
  v.box(X0,Y1-7,achter,X1-6,Y1-6,achter+1,'gb_wit2'); v.box(X1-7,Y0,achter,X1-6,Y1-6,achter+1,'gb_wit2')
  kast(66,23,achter+1,6,3,3); kast(86,23,achter+1)

  # ── vooraan: de nieuwe witte gebouwen
  wit(48,40,62,58,7,11)                                              # de hoge, links
  t=wit(62,49,98,61,4,12)                                             # de lange, laag, met een binnenplaats
  v.a[68:90,50:55,G+6:t+1]=0; v.box(68,50,G+6,90,55,G+7,'gb_plein','gb_plein2')
  for x in range(70,90,4): bol(v,x,52,4,1)
  # de rechtse kop van de lange: een schuin dak
  for k in range(6): v.box(90,49,t+k,98,61-2*k,t+k+1,'gb_wit','gb_wit2'); v.box(90,61-2*k-1,t+k,98,61-2*k,t+k+1,'gb_dak')
  # de inkom: glas onder een luifel
  v.box(52,57,G,60,58,G+7,'glas2','glas'); v.box(50,58,G+7,62,61,G+8,'gb_wit2')
  for x in range(64,98,3): v.box(x,61,G,x+2,62,G+1,'leaf2')

  # ── rechts: het glazen dak, de rode baksteen en het heliplatform
  wit(98,44,111,60,4,21,dak=False); v.box(98,44,G+16,111,60,G+17,'gb_dak')
  for y in range(46,58,3):
    for x in range(100,109): v.box(x,y,G+17,x+1,y+1,G+19,'glas2'); v.box(x,y+1,G+17,x+1,y+2,G+18,'glas')
  v.box(98,26,G,111,44,G+26,'gb_rood','gb_rood2')
  for z in range(G+2,G+24,4):
    for x in range(99,110,3): v.box(x,43,z,x+2,44,z+3,'win')
    for y in range(27,43,3): v.box(110,y,z,111,y+2,z+3,'win')
  v.box(98,26,G+26,111,44,G+27,'#7C828E')
  # het heliplatform op een laag gebouw, op poten
  wit(96,6,111,26,7,31,dak=False); v.box(96,6,G+28,111,26,G+29,'gb_dak')
  for x,y in ((97,8),(109,8),(97,23),(109,23)): v.box(x,y,G+29,x+1,y+1,G+32,'steel2')
  px0,py0,px1,py1,z=95,7,112,25,G+32
  v.box(px0,py0,z,px1,py1,z+1,'#E6E4DF'); v.box(px0,py1-1,z-1,px1,py1,z,'steel'); v.box(px1-1,py0,z-1,px1,py1,z,'steel')
  mx,my=(px0+px1)/2-.5,(py0+py1)/2-.5
  for x in range(px0,px1):
    for y in range(py0,py1):
      d=((x-mx)**2+(y-my)**2)**.5
      if 5.6<d<=6.8: v.p(x,y,z+1,'red')
  ix,iy=int(mx),int(my)
  for x in (ix-2,ix+2): v.box(x,iy-2,z+1,x+1,iy+3,z+2,'red')
  v.box(ix-2,iy,z+1,ix+3,iy+1,z+2,'red')

  # ── op straat: een bus en een ziekenwagen, lantaarns, bomen
  v.box(40,64,G,56,68,G+6,'white','white2'); v.box(40,67,G+2,56,68,G+4,'win'); v.box(40,64,G+6,56,68,G+7,'white2')
  for q in (2,12): v.box(40+q,64,1,40+q+2,68,G,'dark')
  v.box(84,64,G,96,68,G+5,'#FFE14A'); v.box(84,64,G+2,96,68,G+3,'red'); v.box(94,64,G,96,68,G+4,'win'); v.box(88,65,G+5,90,67,G+6,'#3F8FCB')
  for q in (2,9): v.box(84+q,64,1,84+q+2,68,G,'dark')
  for x in (34,62,104): v.box(x,69,G,x+1,70,G+9,'dark'); v.box(x-1,68,G+9,x+2,71,G+10,'dark'); v.p(x,69,G+9,'lit')
  for x,y,h in ((2,47,8),(116,66,8),(32,70,0),(26,62,7)):
    if h: bol(v,x,y,h,3)
  return v

GROOT=dict(bib=bib,imec=imec,gasthuis=gasthuisberg,kasteel=kasteel,stadhuis=stadhuis,oudemarkt=oudemarkt)
