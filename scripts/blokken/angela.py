"""Angela, de camionette van VTK: een witte Opel Movano met een hoog dak, op de maat van het verkeer in `straat.py`.

Ze kijkt naar +x, zoals de auto's daar. `acht` draait en spiegelt haar in acht richtingen, maar nooit opzij,
dus je ziet altijd de kant met y=4. Het blauwe schild staat op allebei de kanten.
"""
from vox import *
import straat                                                             # voor de kleuren van het verkeer: zwart en glasraam
C.update(vtkblauw='#2C4A9E',vtkvlak='#4467C4',bumper='#4A505C')

SCHILD=('#####','#+*+#','#+++#','.#+#.','..#..')                         # rand, vlak en een witte ster, van boven naar onder
DAK={10:7,11:6,12:5,13:4}                                                 # de schuine voorruit loopt over in een korte motorkap

def angela():
  v=V(14,5,9)
  for x in range(14): v.box(x,0,1,x+1,5,DAK.get(x,8),'white')
  for x in(10,11,12): v.box(x,1,DAK[x]-1,x+1,4,DAK[x],'glasraam')       # voorruit, met de stijlen in het wit
  for y in(0,4):
    v.box(0,y,1,14,y+1,2,'bumper')                                       # de donkere strook onderaan
    v.box(9,y,5,10,y+1,7,'glasraam'); v.p(10,y,5,'glasraam')             # het raam van de deur
    for r,rij in enumerate(SCHILD):
      for u,c in enumerate(rij):
        if c!='.': v.p(2+(u if y==4 else 4-u),y,6-r,{'#':'vtkblauw','+':'vtkvlak','*':'white'}[c])
  for x in(2,10): v.box(x,0,0,x+2,5,2,'zwart')
  v.box(13,0,1,14,5,2,'bumper'); v.box(13,1,2,14,4,3,'zwart'); v.p(13,0,2,'lit'); v.p(13,4,2,'lit')   # bumper, rooster en koplampen
  v.box(0,0,1,1,5,2,'bumper'); v.box(0,2,2,1,3,7,'white2')                                              # achterdeuren
  for y in(0,4): v.box(0,y,3,1,y+1,7,'red')                                                             # de hoge achterlichten
  return v
