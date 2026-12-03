import numpy as np
from PIL import Image
C=dict(brick='#B5533A',brick2='#A0452F',orange='#C9653C',orange2='#B5552F',stone='#E3D3AE',stone2='#CDBB92',cream='#F0E6CC',cream2='#DCCFAE',
 slate='#46506A',slate2='#394259',dark='#1D2742',win='#2B3B62',lit='#FFD23F',white='#F4F5F7',white2='#D9DDE6',gold='#EDBD22',green='#2F9E6B',green2='#1E7A50',
 copper='#6FA59A',copper2='#568A80',grass='#7DB35A',grass2='#6FA44E',cobble='#B9BDC9',cobble2='#A9AEBC',steel='#AEB7C6',steel2='#919BAE',wood='#7A5236',leaf='#4E8F4A',leaf2='#3E7A3D',red='#C8372D',path='#D8CBA6',water='#7FB7DA')
def rgb(c): c=C.get(c,c); return tuple(int(c[i:i+2],16) for i in (1,3,5))
class V:
  def __init__(s,X,Y,Z): s.a=np.zeros((X,Y,Z,4),np.uint8); s.X,s.Y,s.Z=X,Y,Z
  def box(s,x0,y0,z0,x1,y1,z1,c,c2=None,pat=2):
    for x in range(max(0,x0),min(s.X,x1)):
      for y in range(max(0,y0),min(s.Y,y1)):
        for z in range(max(0,z0),min(s.Z,z1)):
          k=c2 if c2 and (x+y+z*pat)%5==0 else c
          s.a[x,y,z]=(*rgb(k),255)
  def p(s,x,y,z,c):
    if 0<=x<s.X and 0<=y<s.Y and 0<=z<s.Z: s.a[x,y,z]=(*rgb(c),255)
  def front(s,x0,z0,w,h,c,y,arch=False):
    for i in range(w):
      for j in range(h):
        if arch and j==h-1 and w>2 and i in(0,w-1): continue
        s.p(x0+i,y,z0+j,c)
  def side(s,y0,z0,w,h,c,x):
    for i in range(w):
      for j in range(h): s.p(x,y0+i,z0+j,c)
  def gable(s,x0,y0,x1,y1,z,h,c,c2=None,axis='x'):
    n=(y1-y0) if axis=='x' else (x1-x0)
    for k in range(h):
      o=int(k*(n/2)/h)
      b=(x0,y0+o,z+k,x1,y1-o,z+k+1) if axis=='x' else (x0+o,y0,z+k,x1-o,y1,z+k+1)
      s.box(*b,c,c2)
  def pyr(s,x0,y0,x1,y1,z,h,c,c2=None):
    n=min(x1-x0,y1-y0)
    for k in range(h):
      o=min(int(k*(n/2)/h),(n-1)//2); s.box(x0+o,y0+o,z+k,x1-o,y1-o,z+k+1,c,c2)
  def onion(s,cx,cy,z,r,c,c2):
    for k,q in enumerate(r):
      for x in range(cx-4,cx+5):
        for y in range(cy-4,cy+5):
          if (x-cx)**2+(y-cy)**2<=q*q: s.p(x,y,z+k,c2 if (x+y)%3==0 else c)
def sh(c,f): return tuple(int(min(255,max(0,v*f))) for v in c)
def iso(v,upto=None,scaffold=False):
  a=v.a; Z=v.Z if upto is None else upto
  W=v.X+v.Y+2; H=(v.X+v.Y)//2+v.Z+3
  im=Image.new('RGBA',(W,H)); P=im.load(); oy=v.Z
  occ=a[...,3]>0
  for x in range(v.X):
    for y in range(v.Y):
      for z in range(Z):
        if not occ[x,y,z]: continue
        c=tuple(int(q) for q in a[x,y,z,:3]); sx=x-y+v.Y; sy=(x+y)//2-z+oy
        if z+1>=Z or not occ[x,y,z+1]:
          P[sx,sy]=(*sh(c,1.13),255); P[sx+1,sy]=(*sh(c,1.13),255)
        else: P[sx,sy]=(*sh(c,1),255);P[sx+1,sy]=(*sh(c,.78),255)
        P[sx,sy+1]=(*sh(c,1.0),255); P[sx+1,sy+1]=(*sh(c,.76),255)
  return im
def front(v,upto=None,base=0):
  Z=v.Z if upto is None else upto
  im=Image.new('RGBA',(v.X,v.Z-base)); P=im.load()
  for x in range(v.X):
    for z in range(base,Z):
      ys=np.nonzero(v.a[x,:,z,3])[0]
      if len(ys):
        y=ys[-1]; c=tuple(int(q) for q in v.a[x,y,z,:3]); f=.82+.18*(y/v.Y)
        P[x,v.Z-1-z]=(*sh(c,f*1.06),255)
  return im
G=2
def ground(v,c,c2): v.box(0,0,0,v.X,v.Y,1,'#8A6B4B','#7A5D40'); v.box(0,0,1,v.X,v.Y,2,c,c2,1)
def tree(v,x,y,h=7,c='leaf',c2='leaf2'):
  v.box(x,y,G,x+1,y+1,G+3,'wood')
  for dx in range(-2,3):
    for dy in range(-2,3):
      for k in range(h-2):
        if dx*dx+dy*dy+(k-2)**2*0.8<=5.2: v.p(x+dx,y+dy,G+2+k,c2 if (dx+dy+k)%3==0 else c)
def bib():
  v=V(56,36,70); ground(v,'cobble','cobble2')
  v.box(4,8,G,52,26,G+16,'brick','brick2'); 
  for x in range(4,52): v.p(x,25,G+6,'stone'); v.p(x,25,G+15,'stone')
  for y in range(8,26): v.p(51,y,G+6,'stone'); v.p(51,y,G+15,'stone')
  v.box(4,25,G,52,26,G+6,'stone','stone2')
  for x in range(5,51,4): v.front(x+1,G,3,5,'dark',25,True)
  for x in range(5,51,3): v.front(x+1,G+8,2,6,'win',25); v.p(x+1,25,G+11,'stone'); v.p(x+2,25,G+11,'stone')
  for y in range(10,25,4): v.side(y,G+8,2,6,'win',51); v.side(y,G,2,5,'dark',51)
  v.gable(4,8,52,26,G+16,9,'slate','slate2')
  for x in range(8,50,6):
    v.box(x,22,G+17,x+2,25,G+20,'stone'); v.p(x,24,G+18,'win')
  for k in range(9): v.box(4,8+k,G+16+k,5,26-k,G+17+k,'stone'); v.box(51,8+k,G+16+k,52,26-k,G+17+k,'stone')
  v.box(24,24,G+6,33,27,G+20,'stone','gold'); v.box(26,24,G+20,31,27,G+24,'stone','gold'); v.box(28,25,G+24,29,26,G+27,'gold')
  v.front(26,G+8,2,7,'win',26); v.front(29,G+8,2,7,'win',26); v.front(27,G+17,3,3,'win',26)
  tx=22;ty=10
  v.box(tx,ty,G+16,tx+9,ty+9,G+40,'brick','brick2')
  for z in range(G+26,G+38,6):
    for q in(2,5): v.front(tx+q,z,2,4,'dark',ty+8); v.side(ty+q,z,2,4,'dark',tx+8)
  v.box(tx-1,ty-1,G+40,tx+10,ty+10,G+42,'stone'); 
  v.box(tx+1,ty+1,G+42,tx+8,ty+8,G+49,'stone','stone2'); v.front(tx+3,G+43,3,5,'dark',ty+7,True); v.side(ty+3,G+43,3,5,'dark',tx+7)
  v.box(tx,ty,G+49,tx+9,ty+9,G+50,'stone2'); v.box(tx+2,ty+2,G+50,tx+7,ty+7,G+55,'stone','stone2'); v.front(tx+4,G+51,1,3,'dark',ty+6); v.side(ty+4,G+51,1,3,'dark',tx+6)
  v.pyr(tx+2,ty+2,tx+7,ty+7,G+55,7,'slate','slate2'); v.box(tx+4,ty+4,G+61,tx+5,ty+5,G+66,'gold')
  return v
def kasteel():
  v=V(60,36,56); ground(v,'grass','grass2'); v.box(27,26,1,33,36,2,'path')
  v.box(8,10,G,52,24,G+15,'orange','orange2')
  for x in range(8,52): v.p(x,23,G+7,'stone')
  for x in range(10,51,4): v.front(x,G+2,2,4,'win',23); v.front(x,G+9,2,4,'win',23); v.p(x,23,G+6,'stone');v.p(x+1,23,G+6,'stone');v.p(x,23,G+13,'stone');v.p(x+1,23,G+13,'stone')
  v.gable(8,10,52,24,G+15,9,'slate','slate2')
  for x in range(12,50,5): v.box(x,20,G+15,x+3,24,G+19,'orange','stone'); v.p(x+1,23,G+17,'win'); v.p(x+1,23,G+19,'stone')
  for x0 in(2,48):
    v.box(x0,14,G,x0+10,27,G+26,'orange','orange2')
    for z in range(G+3,G+24,7):
      for q in(2,6): v.front(x0+q,z,2,4,'win',26); v.side(16+q,z,2,4,'win',x0+9)
      for i in range(10): v.p(x0+i,26,z+5,'stone')
      for i in range(14,27): v.p(x0+9,i,z+5,'stone')
    for z in range(G,G+26,2): v.p(x0,26,z,'stone'); v.p(x0+9,26,z,'stone')
    v.pyr(x0-1,14,x0+11,26,G+26,10,'slate','slate2')
    cx,cy=x0+5,20
    v.onion(cx,cy,G+35,[1,1,2,3,3.4,3,2.2,1.2,.5],'slate','copper2'); v.box(cx,cy,G+44,cx+1,cy+1,G+50,'gold')
  v.box(25,23,G,35,26,G+18,'stone','orange'); v.box(27,23,G+18,33,26,G+22,'stone','orange'); v.front(28,G,4,6,'dark',25,True); v.front(28,G+9,4,6,'win',25,True); v.box(29,24,G+22,31,25,G+25,'stone')
  v.box(28,15,G+23,32,19,G+28,'stone','stone2'); v.pyr(28,15,32,19,G+28,6,'slate'); 
  tree(v,4,32); tree(v,55,32); tree(v,18,32,6); return v
def stadhuis():
  v=V(48,32,66); ground(v,'cobble','cobble2'); a,b,c,d=8,8,40,24
  v.box(a,b,G,c,d,G+30,'cream','cream2')
  for z in(G+2,G+12,G+21):
    for x in range(a+2,c-2,4): v.front(x+1,z,2,6,'win',d-1); v.p(x,d,z+1,'stone2'); v.p(x,d,z+4,'cream'); v.p(x+1,d-1,z+6,'stone2'); v.p(x+2,d-1,z+6,'stone2')
    for y in range(b+2,d-2,4): v.side(y+1,z,2,6,'win',c-1)
    for x in range(a,c): v.p(x,d,z+8,'cream')
    for y in range(b,d): v.p(c,y,z+8,'cream')
  for x in range(a,c,2): v.p(x,d,G+30,'cream')
  for y in range(b,d,2): v.p(c,y,G+30,'cream')
  v.gable(a+1,b,c-1,d,G+30,15,'slate','slate2')
  for r,q in((0,0),(5,3)):
    for x in range(a+5+q//2,c-5,7): v.box(x,d-3-r//2,G+31+r,x+2,d-1-r//2,G+35+r,'cream'); v.p(x,d-2-r//2,G+33+r,'dark'); v.p(x,d-2-r//2,G+35+r,'gold')
  for k in range(15): o=int(k*8/15); v.box(a,b+o,G+30+k,a+1,d-o,G+31+k,'cream'); v.box(c-1,b+o,G+30+k,c,d-o,G+31+k,'cream')
  def t(x,y,top):
    v.box(x-1,y-1,G,x+3,y+3,top,'cream','stone2')
    for z in range(G+4,top-2,5): v.p(x,y+2,z,'win');v.p(x+1,y+2,z,'win');v.p(x+2,y+1,z,'win')
    v.box(x-2,y-2,top,x+4,y+4,top+1,'cream'); v.box(x,y,top+1,x+2,y+2,top+10,'cream2'); v.p(x,y+1,top+4,'stone2'); v.box(x,y,top+10,x+1,y+1,top+13,'gold')
  for x in(a-1,c-1): t(x,b-1,G+38); t(x,d-1,G+38)
  t(a-1,(b+d)//2-1,G+49); t(c-1,(b+d)//2-1,G+49)
  for x,k in((15,'red'),(23,'gold'),(31,'green')): v.box(x,d+1,G+18,x+1,d+2,G+20,'wood'); v.box(x,d+2,G+14,x+2,d+3,G+20,k)
  v.front(22,G,4,7,'dark',d-1,True); return v
def pieter():
  v=V(54,36,68); ground(v,'cobble','cobble2')
  v.box(4,12,G,44,26,G+20,'cream','cream2'); v.box(4,9,G,44,29,G+11,'cream','cream2')
  for x in range(6,44,5):
    v.front(x,G+3,3,6,'win',28,True); v.front(x,G+12,3,6,'win',25,True); v.box(x-1,28,G,x,31,G+9,'cream2'); v.box(x-1,28,G+9,x,30,G+14,'cream2'); v.box(x-1,26,G+14,x,28,G+17,'cream2')
  v.gable(4,12,44,26,G+20,11,'slate','slate2')
  v.box(22,5,G,32,32,G+21,'cream','cream2'); v.gable(22,5,32,32,G+21,10,'slate','slate2','y'); v.front(25,G+5,4,13,'win',31,True); v.front(26,G,2,4,'dark',31)
  for k in range(10): o=int(k*.5); v.box(22+o,31,G+21+k,32-o,32,G+22+k,'cream')
  for x in range(43,51):
    r=8-((x-43)//2); v.box(x,19-r,G,x+1,19+r,G+19,'cream','cream2')
  for y in range(14,24,4): v.side(y,G+4,2,12,'win',50)
  v.side(23,G+4,1,12,'win',48); v.pyr(41,12,51,26,G+19,11,'slate','slate2')
  v.box(26,18,G+31,29,21,G+37,'slate2'); v.pyr(26,18,29,21,G+37,22,'slate'); v.box(27,19,G+57,28,20,G+64,'gold'); v.box(26,19,G+61,29,20,G+62,'gold'); return v
def cba():
  v=V(60,36,34); ground(v,'cobble','cobble2')
  v.box(2,5,G,15,30,G+11,'brick','brick2'); v.gable(2,5,15,30,G+11,8,'slate','slate2','y')
  for y in range(8,29,5): v.side(y,G+2,2,3,'win',14); v.side(y,G+7,2,3,'win',14)
  for q in(4,7,10): v.front(q,G+2,2,3,'win',29); v.front(q,G+7,2,3,'win',29)
  for k in range(8): o=int(k*6.5/8); v.box(2+o,29,G+11+k,15-o,30,G+12+k,'brick','stone')
  v.box(15,6,G,57,26,G+10,'white','white2'); 
  v.front(17,G+1,39,5,'win',25); 
  for x in range(17,56,4): v.front(x,G+1,1,5,'steel',25)
  v.front(17,G+3,39,1,'steel',25); v.front(32,G,6,6,'dark',25); v.front(34,G,1,6,'steel',25); v.front(31,G+6,8,1,'steel2',26)
  v.side(8,G+1,16,5,'win',56)
  for x in range(19,54): 
    d=int(3.2*np.sin(((x-19)%12)/12*np.pi)); v.box(x,9,G+10,x+1,22-d,G+12,'win'); v.box(x,8,G+12,x+1,23-d,G+19,'white','white')
  for x in(19,31,43): v.box(x,8,G+12,x+1,24,G+20,'white2')
  tree(v,50,32,8,'#D98B2B','#C4741D'); tree(v,21,32,6); return v
def begijnhof():
  v=V(52,36,34); ground(v,'cobble','cobble2')
  def huis(x,y,w,d,h,step=True):
    v.box(x,y,G,x+w,y+d,G+h,'brick','brick2'); v.gable(x,y,x+w,y+d,G+h,w//2+2,'slate','#5B4038','y')
    for k in range(w//2+2):
      o=int((k//2*2)*(w/2)/(w//2+2)); v.box(x+o,y+d-1,G+h+k,x+w-o,y+d,G+h+k+1,'brick','stone')
    for z in range(G+2,G+h-2,6):
      for q in range(2,w-2,4): v.front(x+q,z,2,3,'white',y+d-1); v.p(x+q,y+d-1,z+1,'win'); v.p(x+q+1,y+d-1,z+2,'win')
      for q in range(2,d-2,5): v.side(y+q,z,2,3,'white',x+w-1); v.p(x+w-1,y+q,z+1,'win')
    v.front(x+w//2-1,G,2,4,'green2',y+d-1); v.box(x+w//2,y+2,G+h+4,x+w//2+2,y+4,G+h+w//2+4,'brick2')
  huis(3,3,14,14,16); huis(18,5,12,16,12); huis(32,3,16,14,15); huis(37,17,11,13,10); v.box(4,27,G,26,28,G+4,'brick','stone'); tree(v,9,23,8,'#9DB84A','#87A33D'); tree(v,24,30,7); v.box(0,31,1,52,34,2,'water'); return v
def totem():
  v=V(40,32,68); ground(v,'cobble','cobble2'); v.box(19,15,G,21,17,G+58,'steel','steel2')
  z=G+48
  for x in range(11,30):
    for y in range(11,22):
      for k in range(0,6):
        if ((x-20)/9)**2+((y-16)/5)**2+((k-2)/3.2)**2<=1: v.p(x,y,z+k,'green2' if (x+y)%4==0 else 'green')
  for x in(13,17,23,27): 
    for q in range(3): v.p(x+q%2,9-q+1,z+2+q,'dark'); v.p(x+q%2,22+q-1,z+2-q,'dark')
  v.box(20,15,z+6,21,16,z+16,'steel'); v.box(8,13,z+3,12,14,z+4,'dark'); v.box(8,19,z+3,12,20,z+4,'dark')
  v.box(3,22,G,15,28,G+5,'white'); v.box(2,21,G+5,16,30,G+6,'red','gold'); v.front(5,G+2,8,2,'dark',27); tree(v,33,8,8); tree(v,34,24,7); v.box(20,25,G,27,26,G+2,'wood'); return v
def park():
  v=V(52,36,56); ground(v,'grass','grass2'); v.box(0,30,1,52,36,2,'water')
  v.box(12,10,G,46,22,G+13,'stone','stone2'); v.gable(12,10,46,22,G+13,8,'slate','slate2')
  for x in range(18,45,5): v.front(x,G+3,2,7,'win',21)
  v.box(4,9,G,15,23,G+30,'stone','stone2')
  for z in(G+10,G+20): v.box(3,8,z,16,24,z+1,'cream')
  v.front(8,G+22,3,6,'dark',22,True); v.side(14,G+22,3,6,'dark',14); v.front(8,G+12,3,5,'win',22); v.front(8,G,3,6,'dark',22,True)
  v.pyr(3,9,16,22,G+30,5,'slate','slate2'); v.box(7,13,G+34,12,18,G+40,'slate','cream'); v.pyr(7,13,12,18,G+40,8,'slate'); v.box(9,15,G+47,10,16,G+52,'gold')
  for x,y in((24,27),(34,26)): v.box(x,y,G+1,x+5,y+2,G+4,'white','dark'); v.box(x+5,y,G+3,x+7,y+2,G+5,'white'); v.p(x,y,G,'dark'); v.p(x+4,y,G,'dark')
  tree(v,48,26,7); return v
M=dict(bib=bib,kasteel=kasteel,stadhuis=stadhuis,pieter=pieter,cba=cba,begijnhof=begijnhof,totem=totem,park=park)
if __name__=='__main__':
  ims=[]
  for n,f in M.items():
    v=f(); i=iso(v); fr=front(v,base=G); i.save(n+'_iso.png'); fr.save(n+'_front.png'); ims.append((i,fr))
    for k,q in enumerate((.12,.35,.65)): iso(v,max(G,int(v.Z*q))).save(f'{n}_iso{k}.png'); front(v,max(G+1,int(v.Z*q)),G).save(f'{n}_front{k}.png')
  sc=4; W=4*104*sc; sheet=Image.new('RGB',(W,4*112*sc//1),'#BFD9EE')
  for k,(i,fr) in enumerate(ims):
    I=i.resize((i.width*sc,i.height*sc),0); F=fr.resize((fr.width*sc,fr.height*sc),0); cx=(k%4)*104*sc; cy=(k//4)*112*sc
    sheet.paste(I,(cx,cy+(112*sc-I.height)),I); sheet.paste(F,(cx+40,2*112*sc+cy+(112*sc-F.height)),F)
  sheet.save('sheet.png')
