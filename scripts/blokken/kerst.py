"""De kerstman in zijn slee, met twee rendieren en Rudolf voorop, en de cadeautjes die hij laat vallen.

Op kerstdag vliegt hij over de stad (`src/components/studies/Kerstman.tsx`). Net als het verkeer in
`straat.py` kijkt hij naar +x, en `richtingen` draait hem; je ziet dus de kant met y=6 en de voorkant.
Er zijn vier beelden: de rendieren galopperen (`stap`) en de kerstman zwaait (`zwaai`).
's Nachts tekent de app hem in daglicht, met een gloed eromheen: hij heeft dus geen nachtkleuren nodig.
"""
from vox import *
import straat                                                             # voor 'zwart' en 'huid'
C.update(slee='#A92A2A',slee2='#972424',sleegoud='#E9B92E',sleegoud2='#CF9E1F',
         pak='#E2412F',pak2='#CF3A2A',bont='#F6F4EE',baard='#FBFAF6',riem='#262A33',
         rendier='#8B5A3A',rendier2='#7B4D30',buik='#CBA47C',gewei='#B48A56',hoef='#3B2A21',
         neus='#E5322B',zak='#A97F4E',zak2='#97703F',lantaarn='#FFD86B',
         cadrood='#D8433A',cadgroen='#2F9E6B',cadblauw='#4F7FD0',lint='#F4D35E',lint2='#FBFAF6',
         lamp1='#F2C94C',lamp2='#E8574A',lamp3='#4CC27A')

def rendier(v,x0,y0,stap,rudolf=False):
  """Een rendier van x0 tot x0+10, twee blokjes breed. `stap` 0 strekt de poten, 1 trekt ze in."""
  v.box(x0+1,y0,4,x0+6,y0+2,7,'rendier','rendier2'); v.box(x0+2,y0,4,x0+5,y0+2,5,'buik')
  v.box(x0,y0,6,x0+1,y0+2,7,'bont')                                       # het witte staartje
  v.box(x0+5,y0,6,x0+7,y0+2,9,'rendier'); v.box(x0+6,y0,8,x0+9,y0+2,10,'rendier'); v.box(x0+8,y0,8,x0+9,y0+2,9,'buik')
  v.box(x0+9,y0,8,x0+10,y0+2,9 if not rudolf else 10,'neus' if rudolf else 'hoef')
  v.p(x0+7,y0+1,9,'riem'); v.p(x0+7,y0,9,'riem'); v.p(x0+6,y0,10,'rendier2'); v.p(x0+6,y0+1,10,'rendier2')
  for y in(y0,y0+1):                                                      # het gewei, met een tak naar voren en een naar achteren
    v.box(x0+7,y,10,x0+8,y+1,12,'gewei'); v.p(x0+8,y,11,'gewei'); v.p(x0+6,y,12,'gewei')
  v.box(x0+4,y0,4,x0+5,y0+2,7,'slee'); v.p(x0+4,y0+1,3,'sleegoud')         # het tuig, met een belletje
  for y in(y0,y0+1):
    if stap==0:                                                           # in volle vlucht: voor naar voren, achter naar achteren
      v.p(x0+5,y,3,'rendier2'); v.p(x0+6,y,2,'rendier2'); v.p(x0+7,y,2,'hoef')
      v.p(x0+1,y,3,'rendier2'); v.p(x0,y,2,'rendier2'); v.p(x0-1,y,2,'hoef')
    else:                                                                 # de poten onder het lijf
      v.p(x0+5,y,3,'rendier2'); v.p(x0+4,y,2,'rendier2'); v.p(x0+4,y,1,'hoef')
      v.p(x0+2,y,3,'rendier2'); v.p(x0+3,y,2,'rendier2'); v.p(x0+3,y,1,'hoef')

def slee(stap,zwaai):
  v=V(34,7,17)
  # de glijders in goud, met een krul vooraan
  for y in(1,5):
    v.box(0,y,0,11,y+1,1,'sleegoud','sleegoud2'); v.p(11,y,1,'sleegoud'); v.p(12,y,2,'sleegoud'); v.p(12,y,3,'sleegoud'); v.p(11,y,4,'sleegoud')
    for x in(2,8): v.p(x,y,1,'sleegoud2')
  # de bak: rood, met een gouden band, achteraan hoger en vooraan een krul naar boven
  v.box(1,1,2,11,6,5,'slee','slee2'); v.box(1,1,5,11,2,6,'slee'); v.box(1,5,5,11,6,6,'slee')
  v.box(1,1,5,3,6,8,'slee','slee2'); v.box(1,1,8,3,6,9,'sleegoud')
  v.box(10,1,5,11,6,7,'slee'); v.box(11,1,6,12,6,8,'slee'); v.box(11,1,8,12,6,9,'sleegoud')
  v.box(2,5,3,11,6,4,'sleegoud'); v.box(2,1,3,11,2,4,'sleegoud')
  for i,x in enumerate(range(2,11,2)): v.p(x,5,5,('lamp1','lamp2','lamp3')[i%3])
  v.box(11,5,9,12,6,10,'sleegoud2'); v.p(11,5,10,'lantaarn')               # de lantaarn op de punt
  # de zak met cadeautjes, achter de kerstman
  v.box(1,1,8,4,6,11,'zak','zak2'); v.box(2,2,11,3,5,12,'zak2')
  v.box(1,1,11,3,3,13,'cadgroen'); v.p(2,1,12,'lint2'); v.p(1,2,12,'lint2')
  v.box(1,4,11,2,6,12,'cadblauw'); v.p(1,5,11,'lint')
  # de kerstman: rood pak, witte boord, zwarte riem met een gouden gesp
  v.box(6,2,5,10,5,7,'pak','pak2'); v.box(9,2,5,10,5,6,'riem')               # zijn schoot en zijn laarzen
  v.box(5,2,6,8,5,10,'pak','pak2'); v.box(5,2,6,8,5,7,'bont')
  v.box(5,2,7,8,5,8,'riem'); v.p(7,3,7,'sleegoud'); v.p(7,2,7,'sleegoud')
  v.box(6,2,9,8,5,11,'baard'); v.box(8,3,9,9,4,10,'baard')                  # de baard, die vooraan uitsteekt
  v.box(5,2,11,8,5,13,'huid'); v.box(7,2,11,8,5,12,'baard')               # zijn gezicht, met een snor
  v.box(5,2,13,8,5,14,'bont'); v.box(5,2,14,7,5,15,'pak'); v.box(4,3,15,6,4,16,'pak'); v.p(3,3,15,'bont'); v.p(3,3,16,'bont')
  v.box(7,1,8,9,2,9,'pak'); v.p(9,1,8,'riem')                              # de andere hand houdt de leidsels
  if zwaai==0: v.box(6,5,9,7,6,13,'pak'); v.p(6,5,9,'bont'); v.p(6,5,13,'riem'); v.p(6,6,13,'riem')   # de arm omhoog
  else: v.box(6,5,9,7,6,11,'pak'); v.box(7,5,11,8,6,12,'pak'); v.p(8,5,12,'riem'); v.p(8,6,12,'riem')  # en schuin naar voren
  # de leidsels in goud, naar het tuig van de rendieren
  for x in range(11,18): v.p(x,2,7-(x-11)//3,'sleegoud'); v.p(x,4,7-(x-11)//3,'sleegoud')
  for x in range(19,25): v.p(x,3,6,'sleegoud')
  rendier(v,13,1,stap); rendier(v,13,4,1-stap); rendier(v,23,3,stap,rudolf=True)
  return v

def cadeaus():
  """Drie pakjes van vijf bij vijf, met een lint erover en een strik erop."""
  out=[]
  for kleur,lint in(('cadrood','lint'),('cadgroen','lint2'),('cadblauw','lint')):
    v=V(5,5,6); v.box(0,0,0,5,5,4,kleur); v.box(2,0,0,3,5,4,lint); v.box(0,2,0,5,3,4,lint)
    v.p(1,2,4,lint); v.p(3,2,4,lint); v.p(2,1,4,lint); v.p(2,3,4,lint); v.p(1,1,5,lint); v.p(3,3,5,lint); out.append(v)
  return out
