"""Elf gebouwen erbij (december 2026): de campus, de ring errond, en Gasthuisberg als groot bouwwerk.

Nagetekend van foto's.
"""
from leuven import *
from groot import W, vlak, bol
C.update(bton='#BFC0BE',bton2='#B3B4B2',oranje='#C4603C',oranje2='#B65633',bruin='#A97352',bruin2='#9B6747',grijsb='#D2CEC4',grijsb2='#C5C1B6',wit3='#E9EAEC',gras3='#6FB04B')

def rij(v,f,at,a,b,z,w,h,stap,c='win',rand=None,boog=False):
  """Een rij vensters op een gevel: `f` is 'v' (voor) of 'r' (rechts)."""
  for u in range(a,b-w+1,stap):
    if rand: vlak(v,f,at,*((u-1,z-1,w+2,h+2) if stap>w+2 else (u,z-1,w,h+2)),rand)          # dicht op elkaar enkel een dorpel en een latei
    vlak(v,f,at,u,z,w,h,c)
    if boog: vlak(v,f,at,u,z+h-1,1,1,rand or 'stone'); vlak(v,f,at,u+w-1,z+h-1,1,1,rand or 'stone')
def fietsen(v,xs,y):
  for x in xs: v.box(x,y,G,x+4,y+1,G+1,'dark'); v.p(x+1,y,G+1,'red'); v.p(x+2,y,G+1,'steel')

def cw():
  v=V(60,36,42); ground(v,'grass','grass2'); v.box(0,30,1,60,33,2,'cobble','cobble2')
  for x0,x1,y0,y1,n in((2,26,8,21,4),(26,58,8,21,5)):
    for k in range(n):
      z=G+k*5; v.box(x0,y0,z,x1,y1,z+3,'bton','bton2'); v.box(x0+1,y0+1,z+2,x1-1,y1-1,z+5,'win')
      for x in range(x0+3,x1-1,4): v.front(x,z+3,1,2,'steel',y1-2)
      for y in range(y0+3,y1-1,4): v.side(y,z+3,1,2,'steel',x1-2)
    v.box(x0,y0,G+n*5,x1,y1,G+n*5+2,'bton','bton2')
  v.box(24,7,G,32,25,G+31,'oranje','oranje2'); v.box(32,10,G,35,23,G+29,'#4A4F58','#434851')
  v.front(26,G,4,5,'glasd' if 'glasd' in C else 'win',24); v.box(24,25,G+6,32,28,G+7,'steel2')
  v.box(42,12,G+27,50,18,G+30,'steel','steel2'); v.box(10,12,G+22,15,17,G+24,'steel2')
  v.box(36,24,G,56,25,G+2,'oranje','oranje2'); tree(v,8,26,9); tree(v,18,27,8); tree(v,45,28,8); fietsen(v,(37,43,49),31); return v

def esat():
  v=V(60,36,52); ground(v,'cobble','cobble2'); v.box(0,0,1,60,6,2,'grass','grass2')
  def vleugel(x0,x1,y0,y1,h,k=6):
    v.box(x0,y0,G,x1,y1,G+h,'brick','brick2'); v.box(x0,y0,G,x1,y1,G+2,'steel2','steel')
    for i in range(k): v.box(x0+i//2,y0+i//2,G+h+i,x1-i//2,y1-i//2,G+h+i+1,'slate','slate2')
    v.box(x0-1,y0-1,G+h-1,x1+1,y1+1,G+h,'white')
  vleugel(14,58,8,20,18); vleugel(46,59,6,25,18)
  for z in(G+3,G+8,G+13): rij(v,'v',19,18,27,z,3,3,5,'win','white'); rij(v,'v',19,39,46,z,3,3,5,'win','white'); rij(v,'v',24,48,58,z,3,3,5,'win','white'); rij(v,'r',58,8,24,z,3,3,5,'win','white')
  v.box(25,8,G,38,23,G+20,'brick','brick2'); v.gable(25,8,38,23,G+20,7,'slate','slate2','y')
  for k in range(7): v.box(25+k,22,G+20+k,38-k,23,G+21+k,'brick','brick2')
  for z in(G+8,G+14): rij(v,'v',22,27,38,z,3,3,4,'win','white')
  v.box(25,23,G,38,26,G+6,'brick','brick2'); v.box(24,23,G+6,39,27,G+7,'stone')
  for x in(26,30,34): v.front(x,G,3,4,'dark',25); v.front(x+1,G+4,1,1,'dark',25)
  v.box(4,6,G,15,18,G+33,'brick','brick2'); v.pyr(3,5,16,19,G+33,6,'slate','slate2'); v.box(3,5,G+32,16,19,G+33,'white')
  for z in range(G+4,G+30,6): rij(v,'v',17,6,14,z,2,3,4,'win','white'); rij(v,'r',14,8,17,z,2,3,4,'win','white')
  v.box(3,29,G,22,31,G+3,'leaf','leaf2'); fietsen(v,(4,10,16),32); v.box(45,29,G,54,33,G+2,'dark'); v.box(47,29,G+2,52,33,G+4,'win'); return v

def bouwkunde():
  v=V(60,36,50); ground(v,'grass','grass2'); v.box(20,27,1,40,36,2,'path'); v.box(4,24,1,56,28,2,'path')
  v.box(4,7,G,56,21,G+23,'oranje','oranje2'); v.box(4,7,G,56,21,G+3,'steel2','steel')
  for z in(G+4,G+10,G+16): rij(v,'v',20,7,55,z,4,4,6,'win','cream'); rij(v,'r',55,9,20,z,3,4,5,'win','cream')
  v.box(3,6,G+22,57,22,G+23,'cream')
  for i in range(8): v.box(4+i//2,7+i//2,G+23+i,56-i//2,21-i//2,G+24+i,'slate','slate2')
  for x in(9,18,40,49): v.box(x,16,G+24,x+5,21,G+29,'cream'); v.front(x+1,G+25,3,3,'win',20)
  for x in(14,44): v.box(x,12,G+30,x+3,15,G+35,'brick','brick2')
  for z in range(G,G+31):                                                  # de stalen trap tegen de gevel
    for x,y in((27,21),(34,21),(27,26),(34,26)): v.p(x,y,z,'#6B3F35')
    if z%4==0: v.box(27,21,z,35,27,z+1,'#7D4A3E')
    else: v.p(28+(z*2)%6,26,z,'#8E5A4B')
  v.box(27,21,G+30,35,27,G+31,'#6B3F35')
  for x,y,h in((5,30,11),(13,29,9),(48,30,10),(56,31,9)): tree(v,x,y,h)
  for x in range(16,26): v.p(x,33,G+1+min(3,x-16,25-x),'steel'); v.p(x,33,G,'steel2')
  return v

def quadrivium():
  v=V(60,36,38); ground(v,'cobble','cobble2'); v.box(0,28,1,60,36,2,'grass','grass2')
  v.box(12,9,G,58,21,G+7,'#39424E','#313A45')
  for x in range(13,58,3): v.front(x,G,1,7,'steel2',20)
  for y in range(10,21,3): v.side(y,G,1,7,'steel2',57)
  for x in(26,27,40,41): v.front(x,G,1,6,'gold',20)
  for x in range(3,59):                                                    # de onderkant loopt links omhoog
    z=G+7+max(0,(20-x)//3); v.box(x,6,z,x+1,25,G+23,'grijsb','grijsb2')
  v.box(3,6,G+23,59,25,G+24,'wit3'); v.box(30,9,G+24,58,20,G+27,'grijsb','grijsb2')
  v.box(22,23,G+10,38,25,G+19,'#39424E')
  for x in range(23,38,3): v.front(x,G+10,1,9,'glas',24)
  v.front(21,G+19,18,1,'dark',24); v.front(21,G+9,18,1,'dark',24); 
  for z in(G+9,G+14,G+19): rij(v,'v',24,41,58,z,1,3,3); rij(v,'r',58,8,24,z,1,3,3)
  for x in(5,12): v.box(x,23,G,x+1,24,G+12,'steel')
  for x in range(10,50,9): v.box(x,30,G,x+6,31,G+1,'wood')
  tree(v,6,32,9); tree(v,55,32,8); return v

def wijk():
  """Drie van de residenties, elk vijf verdiepingen, los in het groen."""
  v=V(60,36,36); ground(v,'grass','grass2'); v.box(0,22,1,60,25,2,'path'); v.box(28,14,1,32,36,2,'path')
  def blok(x0,y0,x1,y1):
    for k in range(5):
      z=G+k*4; v.box(x0,y0,z,x1,y1,z+4,'oranje','oranje2')
      v.front(x0+1,z+2,x1-x0-2,2,'win',y1-1); v.side(y0+1,z+2,y1-y0-2,2,'win',x1-1)
      for x in range(x0+3,x1-1,4): v.front(x,z+2,1,2,'white',y1-1)
      for y in range(y0+3,y1-1,4): v.side(y,z+2,1,2,'white',x1-1)
    v.box(x0,y0,G+20,x1,y1,G+21,'white2'); v.box((x0+x1)//2-2,y0+3,G+21,(x0+x1)//2+2,y0+6,G+23,'steel2')
    v.front(x0+2,G,3,4,'dark',y1-1); v.box(x0+1,y1,G+4,x0+6,y1+1,G+5,'white')
  blok(4,4,24,14); blok(36,2,56,12); blok(38,25,57,34)
  for x,y,h in((6,29,10),(14,31,9),(22,28,10),(30,6,10),(32,18,8),(8,19,7),(46,19,8)): tree(v,x,y,h)
  v.box(17,24,G,21,25,G+1,'wood'); fietsen(v,(24,50),21); return v

def landbouw():
  v=V(60,36,50); ground(v,'grass','grass2'); v.box(22,26,1,40,36,2,'path'); v.box(6,24,1,54,27,2,'path')
  def kant(x0,x1,y0,y1,h):
    v.box(x0,y0,G,x1,y1,G+h,'bruin','bruin2'); v.box(x0,y0,G+h-3,x1,y1,G+h-2,'stone2')
    for x in range(x0,x1,4): v.box(x,y0,G+h,x+2,y1,G+h+1,'bruin'); 
    v.box(x0+2,y0+1,G+h,x1-2,y1-2,G+h+1,'steel2')
  kant(3,57,8,19,22); kant(46,58,6,23,24); kant(2,13,6,22,22)
  for z in(G+2,G+8,G+14):
    rij(v,'v',18,14,23,z,3,4,4,'win','cream2'); rij(v,'v',18,39,46,z,3,4,4,'win','cream2'); rij(v,'v',22,48,57,z,3,4,4,'win','cream2'); rij(v,'r',57,8,22,z,3,4,4,'win','cream2'); rij(v,'v',21,4,12,z,3,4,4,'win','cream2')
  kant(23,39,7,23,27); kant(26,36,9,21,33); kant(28,34,11,19,37)
  for z in(G+8,G+14): rij(v,'v',22,25,38,z,3,4,5,'win','cream2')
  rij(v,'v',22,25,38,G+20,3,5,5,'win','cream2',True); v.box(30,14,G+38,31,15,G+45,'white')
  v.box(27,23,G,35,26,G+5,'stone','stone2'); v.front(29,G,4,4,'dark',25); v.front(28,G+6,6,1,'almablauw' if 'almablauw' in C else 'water',22)
  for x,y,h,c in((5,30,11,('#C4741D','#D98B2B')),(13,32,10,('gold','#D9A51E')),(48,31,10,('leaf','leaf2')),(56,29,11,('leaf','leaf2'))): tree(v,x,y,h,*c)
  return v

def ohl():
  v=V(60,36,40); ground(v,'cobble','cobble2'); v.box(11,11,1,49,28,2,'gras3'); 
  for x in range(11,49,8): v.box(x,11,1,x+4,28,2,'grass')
  for x in(12,30,47): v.box(x,12,1,x+1,27,2,'white')
  for y in(12,26): v.box(12,y,1,48,y+1,2,'white')
  for a in range(64): v.p(int(round(30+4*np.cos(a/10))),int(round(19+4*np.sin(a/10))),1,'white')
  for x in(12,43): v.box(x,16,1,x+5,17,2,'white'); v.box(x,22,1,x+5,23,2,'white')
  for x in(12,47): v.box(x,17,G,x+1,18,G+3,'white'); v.box(x,21,G,x+1,22,G+3,'white'); v.box(x,17,G+2,x+1,22,G+3,'white')
  def stoel(a,b): return 'white' if (a//5+b)%4==0 else '#3A4552'
  for k in range(8):                                                       # de hoofdtribune achteraan
    for x in range(9,51): v.box(x,1,G,x+1,9-k,G+2+k,stoel(x,k)); 
    for x in(16,30,44): v.box(x,8-k,G+1+k,x+1,9-k,G+2+k,'gold')
  for y in range(0,10): v.box(8,y,G+17+y//4,52,y+1,G+18+y//4,'steel2','steel')
  for x in(9,23,37,50): v.box(x,1,G,x+1,2,G+17,'steel2')
  v.box(9,0,G,51,1,G+17,'#4C5A6E','#445166')
  for k in range(4):                                                       # achter de doelen, en een lage tribune vooraan
    for y in range(11,28): v.box(1,y,G,9-k,y+1,G+1+k,stoel(y,k)); v.box(50+k,y,G,57,y+1,G+1+k,stoel(y,k))
  for y in range(11,28): v.box(0,y,G+11,8,y+1,G+12,'steel2','steel')
  v.box(0,11,G,1,28,G+11,'#4C5A6E'); 
  for k in range(3):
    for x in range(11,49): v.box(x,30+k,G,x+1,33,G+1+k,stoel(x,k))
  v.box(11,29,G,49,30,G+1,'#1F5FAE'); v.box(11,9,G,49,10,G+1,'#1F5FAE')
  for x,y in((4,4),(55,4),(4,32),(55,32)):
    v.box(x,y,G,x+1,y+1,G+26,'steel'); v.box(x-2,y,G+26,x+3,y+1,G+29,'white2'); 
    for q in(-1,1): v.p(x+q,y,G+27,'lit')
  return v

def kruidtuin():
  v=V(60,36,34); ground(v,'grass','grass2'); v.box(0,21,1,60,24,2,'path'); v.box(28,21,1,32,36,2,'path')
  c,c2='#CE8A6C','#C27E60'
  v.box(22,6,G,56,17,G+11,c,c2); v.gable(21,5,57,18,G+11,5,'slate','slate2')
  rij(v,'v',16,24,34,G+1,3,7,5,'glas','stone',True); rij(v,'v',16,46,56,G+1,3,7,5,'glas','stone',True); rij(v,'r',55,8,17,G+1,3,7,5,'glas','stone',True)
  v.box(35,6,G,44,19,G+14,c,c2); v.gable(34,6,45,20,G+14,5,'stone','stone2','y')
  for x in(35,43): v.box(x,18,G,x+1,20,G+14,'stone')
  v.front(37,G,5,9,'stone',18); v.front(38,G,3,8,'dark',18); v.front(38,G+9,3,2,'glas',18)
  for k in range(16):                                                      # de glazen serre
    r=8 if k<10 else 8-(k-9)*1.2
    for x in range(2,20):
      for y in range(3,20):
        q=((x-11)**2+(y-11)**2)**.5
        if q<=r: v.p(x,y,G+k,'white' if (x+y)%4==0 or k==9 else '#A9CBE3')
  v.box(9,18,G,13,20,G+5,'white'); v.front(10,G,2,4,'dark',19)
  for a in range(-4,5):
    for b in range(-3,4):
      q=a*a/16+b*b/9
      if q<=1: v.p(14+a,29+b,1,'water'); 
      if .75<q<=1.05: v.p(14+a,29+b,G,'stone')
  for x,y in((34,20),(45,20),(24,20)):
    for k in range(6): v.box(x-max(0,2-k//2),y-max(0,1-k//3),G+k,x+1+max(0,2-k//2),y+1,G+k+1,'leaf2')
  for x0,y0 in((35,27),(46,27),(35,32),(46,32)):
    for x in range(x0,x0+9):
      for y in range(y0,y0+3): v.p(x,y,G,'leaf'); v.p(x,y,G+1,('#E86FA0','gold','white','red','#8E6BC0')[(x+y*2)%5]) if (x+y)%2 else None
  tree(v,4,28,9); tree(v,24,30,9); tree(v,57,22,10); return v

def keizersberg():
  v=V(60,36,56); ground(v,'grass','grass2'); v.box(26,24,1,36,36,2,'path')
  def vl(x0,x1,y0,y1,h,as_='x'):
    v.box(x0,y0,G,x1,y1,G+h,'brick','brick2'); v.box(x0,y0,G+h//2,x1,y1,G+h//2+1,'stone2'); v.gable(x0-1,y0-1,x1+1,y1+1,G+h,6,'slate','slate2',as_)
  vl(4,56,5,16,17); vl(45,56,5,27,17,'y'); vl(4,14,5,26,17,'y')
  for z,h in((G+2,5),(G+10,5)): rij(v,'v',15,16,45,z,3,h,5,'win','stone',True); rij(v,'r',55,7,26,z,3,h,5,'win','stone',True); rij(v,'v',26,47,55,z,2,h,4,'win','stone',True); rij(v,'v',25,6,13,z,2,h,4,'win','stone',True)
  for k in range(6): v.box(45+k,26,G+17+k,56-k,27,G+18+k,'brick','brick2'); v.box(4+k,25,G+17+k,14-k,26,G+18+k,'brick','brick2')
  for x in range(18,44,7): v.box(x,12,G+18,x+3,15,G+21,'brick'); v.p(x+1,14,G+19,'win')
  v.box(5,4,G,15,14,G+31,'brick','brick2'); v.box(5,4,G+29,15,14,G+31,'stone','stone2'); rij(v,'v',13,7,14,G+22,2,5,4,'dark','stone',True); rij(v,'r',14,6,13,G+22,2,5,4,'dark','stone',True)
  v.pyr(4,3,16,15,G+31,16,'copper','copper2'); v.box(9,8,G+46,11,10,G+50,'gold')
  v.box(28,27,G,34,33,G+3,'st1' if 'st1' in C else 'stone'); v.box(29,28,G+3,33,32,G+7,'stone','stone2'); v.box(30,29,G+7,32,31,G+14,'white','white2'); v.p(30,30,G+14,'white'); v.p(31,30,G+14,'white'); v.p(32,30,G+11,'white'); v.p(32,30,G+12,'white'); v.p(30,30,G+15,'gold'); v.p(31,30,G+15,'gold')
  for x,y in((20,28),(24,31),(38,31),(42,29)): 
    for k in range(8): v.box(x-(k<5),y-(k<5),G+k,x+1+(k<5),y+1+(k<5),G+k+1,'leaf2' if k%3 else 'leaf')
  tree(v,5,31,10); tree(v,54,32,10); return v

def kbc():
  """Het "paleis" van KBC aan de Brusselsesteenweg (Jaspers-Eyers, 1991, gebouwd voor CERA): een vierkant blok in
  graniet en glas rond een atrium onder een glazen piramide, met de verdiepingen in terrassen, en een grote vijver ervoor."""
  v=V(60,36,52); ground(v,'grass','grass2'); C.update(graniet='#C4ACA3',graniet2='#B59C92',groenglas='#4F7F86',groenglas2='#6E9EA2')
  # de vijver vooraan, met een fontein en riet
  for x in range(2,58):
    for y in range(27,36):
      q=((x-30)/27)**2+((y-32)/4.6)**2
      if q<=1: v.p(x,y,1,'water' if q<.86 else 'path')
  for x,y in((9,30),(50,31),(14,33)): v.box(x,y,G-1,x+1,y+1,G+2,'leaf2')
  v.box(30,31,G-1,31,32,G+4,'#CFE7F5'); v.p(30,31,G+4,'white')
  def laag(x0,y0,x1,y1,z0,n):
    """`n` verdiepingen: graniet onder en een lint groen glas erboven."""
    for k in range(n):
      z=z0+k*4; v.box(x0,y0,z,x1,y1,z+4,'graniet','graniet2')
      for x in range(x0+1,x1-1): v.box(x,y1-1,z+2,x+1,y1,z+4,'groenglas2' if (x-x0)%5 else 'graniet2')
      for y in range(y0+1,y1-1): v.box(x1-1,y,z+2,x1,y+1,z+4,'groenglas' if (y-y0)%5 else 'graniet2')
    top=z0+n*4; v.box(x0,y0,top,x1,y1,top+1,'graniet2'); v.box(x0+1,y0+1,top,x1-1,y1-1,top+1,'#B4BDCC')
    return top
  # drie verdiepingen breed, dan twee terugwijkende, telkens met terrassen en een haag erop
  t1=laag(8,3,52,26,G,3)
  for x in range(9,51,3): v.p(x,25,t1+1,'leaf2')
  t2=laag(11,5,49,23,t1,2)
  for x in range(12,48,3): v.p(x,22,t2+1,'leaf2')
  # de hoeken springen terug: een schuine glazen hoek
  for x0,y0 in((51,25),(48,22)):
    for k in range(3): v.box(x0-k,y0-2+k,G,x0-k+1,y0+1,G+(12 if x0==51 else 20),'groenglas')
  # het atrium: een glazen piramide die boven het dak uitsteekt
  ax0,ay0,ax1,ay1=20,6,40,22; z=t2+1; v.box(ax0-1,ay0-1,t2,ax1+1,ay1+1,z,'graniet2')
  n=(ax1-ax0)//2
  for k in range(n):
    for x in range(ax0+k,ax1-k):
      for y in range(ay0+k,ay1-k):
        if x in(ax0+k,ax1-k-1) or y in(ay0+k,ay1-k-1):
          rib=x-ax0==y-ay0 or (ax1-1-x)==(y-ay0) or k%3==2
          for j in(0,1): v.p(x,y,z+2*k+j,'white2' if rib else ('#A9CBE3' if (x+y+k)%4==0 else 'glas2'))
  v.box(29,13,z+2*n,31,15,z+2*n+2,'white2')
  # de ingang: een glazen voorbouw tussen granieten pijlers, met een luifel
  v.box(24,26,G,36,28,G+9,'groenglas','groenglas2'); v.box(23,26,G+9,37,30,G+10,'white2')
  for x in(23,28,31,36): v.box(x,26,G,x+1,29,G+9,'graniet')
  v.box(28,28,G,32,29,G+5,'dark')
  v.box(26,29,1,34,36,2,'path'); v.box(26,30,1,34,34,2,'path')
  for x,y,h in((4,8,10),(56,10,9),(3,20,9),(57,22,8)): bol(v,x,y,h,3)
  for x in(42,46,50): v.p(x,27,G,'dark')
  return v

def gevangenis():
  v=V(60,36,42); ground(v,'cobble','cobble2'); v.box(0,30,1,60,36,2,'grass','grass2')
  def kanteel(x0,y0,x1,y1,z):
    for x in range(x0,x1):
      for y in range(y0,y1):
        if x in(x0,x1-1) or y in(y0,y1-1):
          if (x+y)%3: v.p(x,y,z,'stone2')
  for k in(0,1):                                                           # de vleugels van de ster
    for d in range(-9,19):
      x=30+(d+6)*(1 if k else -1); y=12+(d*2)//5
      if d>0: v.box(x-3,max(2,y-7),G,x+3,y,G+10,'brick','brick2'); v.box(x-3,max(2,y-6),G+10,x+3,y-1,G+12,'slate','slate2'); v.box(x-3,max(2,y-5),G+12,x+3,y-2,G+13,'slate')
  v.box(27,2,G,34,21,G+10,'brick','brick2'); v.gable(26,2,35,22,G+10,5,'slate','slate2','y')
  for z in(G+3,G+7): rij(v,'r',33,14,21,z,1,2,3,'dark')
  v.pyr(24,5,37,17,G+14,6,'slate','slate2'); v.box(24,5,G,37,17,G+14,'brick','brick2'); v.box(30,10,G+20,32,12,G+23,'stone')
  v.box(2,25,G,58,27,G+9,'brick','brick2'); v.box(2,2,G,4,27,G+9,'brick','brick2'); v.box(56,2,G,58,27,G+9,'brick','brick2')          # de muur
  for x in range(2,58,3): v.box(x,25,G+9,x+2,27,G+10,'stone2')
  for y in range(2,25,3): v.box(56,y,G+9,58,y+2,G+10,'stone2'); v.box(2,y,G+9,4,y+2,G+10,'stone2')
  for x in range(7,20,6): v.front(x,G+3,1,4,'dark',26)
  for x in range(41,54,6): v.front(x,G+3,1,4,'dark',26)
  for x0 in(0,54): v.box(x0,23,G,x0+6,29,G+13,'brick','brick2'); kanteel(x0,23,x0+6,29,G+13); v.front(x0+2,G+6,2,4,'dark',28)
  v.box(22,22,G,39,29,G+14,'brick','brick2'); kanteel(22,22,39,29,G+14); rij(v,'v',28,25,38,G+9,2,3,4,'dark','stone')
  for x0,h in((21,23),(34,20)):                                            # de twee torens naast de poort, een iets hoger
    v.box(x0+1,24,G,x0+6,32,G+h,'brick','brick2'); v.box(x0,25,G,x0+7,31,G+h,'brick','brick2'); v.box(x0-1,24,G+h,x0+8,32,G+h+1,'stone','stone2'); kanteel(x0-1,24,x0+8,32,G+h+1)
    for z in(G+6,G+13): v.front(x0+3,z,1,4,'dark',31); v.side(28,z,1,4,'dark',x0+6)
  v.front(28,G,6,8,'stone',28); v.front(29,G,4,7,'dark',28); 
  for x in(29,31): v.front(x+1,G,1,7,'steel2',28)
  return v

def gasthuis():
  """Gasthuisberg: een ommuurde stad op een heuvel. Losse paviljoens, elk met een eigen gezicht: de hoge
  schijven in roodbruine baksteen met lintramen uit de jaren zeventig, de lichtgroene gevels van O&N5 en O&N6,
  het vierkante Vrouw en Kind in zandkleurige steen, kantoren in wit beton, en het heliplatform op het dak."""
  C.update(uzbr='#9A5A45',uzbr2='#8B4F3C',uzband='#CFCBC2',uzgroen='#A8C8A2',uzgroen2='#98BA92',uzzand='#D8C29A',uzzand2='#CBB48B',uzwit='#ECEBE6',uzwit2='#DEDCD5')
  v=W(120,72,96); ground(v,'grass','grass2'); v.box(0,62,1,120,72,2,'#7C8393','#757C8C'); v.box(0,58,1,120,62,2,'cobble','cobble2')
  for x in range(4,118,9): v.box(x,67,1,x+5,68,2,'white')
  # de heuvel met een muur errond: de stad ligt hoger dan de straat
  H=G+5; v.box(3,2,G,117,56,H,'uzbr2','uzbr'); v.box(4,3,G,116,55,H,'grass','grass2')
  for x in range(3,117,2): v.p(x,55,H,'uzband')
  for y in range(2,56,2): v.p(116,y,H,'uzband')
  v.box(4,3,H-1,116,55,H,'cobble','cobble2')
  for k in range(5): v.box(52+k,55,G+k,68-k,58+5-k,G+k+1,'cobble2' if k%2 else 'cobble')    # de oprit naar boven
  def schijf(x0,y0,x1,y1,n,c,c2,band='uzband',raam='win',pas=4):
    """Verdiepingen van 4: een lint ramen tussen twee banden."""
    for k in range(n):
      z=H+k*pas; v.box(x0,y0,z,x1,y1,z+pas,c,c2); v.box(x0,y0,z,x1,y1,z+1,band)
      v.box(x0,y1-1,z+1,x1,y1,z+3,raam); v.box(x1-1,y0,z+1,x1,y1,z+3,raam)
      for x in range(x0,x1,6): v.box(x,y1-1,z+1,x+1,y1,z+3,c)
      for y in range(y0,y1,6): v.box(x1-1,y,z+1,x1,y+1,z+3,c)
    top=H+n*pas; v.box(x0,y0,top,x1,y1,top+1,band); v.box(x0+1,y0+1,top,x1-1,y1-1,top+1,'#8E939C')
    return top
  def punten(x0,y0,x1,y1,n,c,c2):
    """Vrouw en Kind: een strak raster van hoge vensters, zonder banden."""
    v.box(x0,y0,H,x1,y1,H+n*5,c,c2)
    for k in range(n):
      z=H+k*5+1
      for x in range(x0+1,x1-2,3): v.box(x,y1-1,z,x+2,y1,z+3,'glasd')
      for y in range(y0+1,y1-2,3): v.box(x1-1,y,z,x1,y+2,z+3,'glasd')
    top=H+n*5; v.box(x0,y0,top,x1,y1,top+1,c2); return top
  # achteraan het oudste deel: twee lange schijven en de hoge toren ertussen
  schijf(8,5,62,19,7,'uzbr','uzbr2'); t=schijf(64,4,82,34,14,'uzbr','uzbr2')
  for x,y in((10,8),(28,9),(46,8)): v.box(x,y,H+29,x+6,y+5,H+32,'steel','steel2')
  # O&N5 en O&N6, lichtgroen
  schijf(86,5,114,25,7,'uzgroen','uzgroen2','uzgroen2')
  # kantoren in wit beton, laag en lang
  schijf(8,24,40,44,4,'uzwit','uzwit2','uzwit2','zwart')
  # Vrouw en Kind: vierkant, zandkleurig
  punten(86,30,112,52,6,'uzzand','uzzand2')
  # de lage verbinding met de inkomhal en de spoed
  l=schijf(40,22,84,50,2,'uzbr','uzbr2')
  v.box(43,25,l,62,47,l+1,'grass','grass2')                                    # een groen dak
  for x,y in((66,38),(70,26)): v.box(x,y,l,x+8,y+6,l+3,'steel','steel2'); v.box(x+1,y+1,l+3,x+7,y+5,l+4,'steel2')
  v.box(14,28,H+17,24,36,H+20,'steel','steel2'); v.box(90,9,H+29,100,17,H+31,'steel','steel2'); v.box(94,36,H+31,104,44,H+33,'steel2','steel')
  v.box(50,49,H,72,53,H+7,'glas2','glas'); v.box(48,49,H+7,74,55,H+8,'uzwit')
  for x in(48,73): v.box(x,53,H,x+1,55,H+7,'uzwit')
  v.box(76,50,H,84,54,H+5,'dark'); v.box(75,50,H+5,85,56,H+6,'green'); v.box(78,55,H+6,82,56,H+9,'white'); v.p(80,56,H+7,'red'); v.p(79,56,H+7,'red'); v.p(81,56,H+7,'red'); v.p(80,56,H+8,'red'); v.p(80,56,H+6,'red')
  # het heliplatform op de toren, met een helikopter
  z=t+1; v.box(66,6,z,80,32,z+2,'steel2')
  for x in range(62,86):
    for y in range(4,34):
      q=((x-73)**2+(y-19)**2)**.5
      if q<=11: v.p(x,y,z+2,'white' if 9.5<q<=10.5 else '#5C667F')
  for x in(69,76): v.box(x,15,z+2,x+2,24,z+3,'white')
  v.box(69,19,z+2,78,20,z+3,'white')
  v.box(70,26,z+3,78,30,z+6,'red'); v.box(75,26,z+4,78,30,z+5,'win'); v.box(63,27,z+4,70,28,z+5,'red'); v.box(62,27,z+4,63,28,z+7,'white'); v.box(74,28,z+6,75,29,z+7,'dark'); v.box(66,28,z+7,84,29,z+8,'dark'); v.box(74,22,z+7,75,35,z+8,'dark')
  # twee ziekenwagens voor de spoed
  for x in(86,100):
    v.box(x,62,G+1,x+12,67,G+7,'#FFE14A'); v.box(x+12,62,G+1,x+15,67,G+5,'#FFE14A'); v.box(x,62,G+3,x+12,67,G+4,'red'); v.box(x+12,63,G+3,x+15,67,G+5,'win'); v.box(x+4,64,G+7,x+6,66,G+8,'#3F8FCB')
    for q in(2,10): v.box(x+q,62,G,x+q+3,67,G+2,'dark')
  from groot import bol
  for x,y,h in((10,50,10),(24,51,9),(46,58,0),(112,58,9),(100,57,0),(6,30,9)):
    if h: bol(v,x,y,h,4)
  return v

N=dict(cw=cw,esat=esat,bouwkunde=bouwkunde,quadrivium=quadrivium,wijk=wijk,landbouw=landbouw,ohl=ohl,kruidtuin=kruidtuin,keizersberg=keizersberg,kbc=kbc,gevangenis=gevangenis)
