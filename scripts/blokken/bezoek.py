"""Wat er op een eiland van een groep of een vriend staat (december 2026).

De haan staat op het dak van wie vandaag als eerste begon, de uil op dat van wie gisteren als
laatste stopte (`AppStudyBirds` in het contract). Een bloem, een briefje en een tekening laat
een groepsgenoot achter bij je gebouw (`AppStudyNote`). Net als het verkeer in `straat.py`
kijken ze naar +x: je ziet de kant met y aan het maximum en de voorkant.
"""
from vox import *
import straat                                                             # voor 'zwart'
C.update(bz_veer='#F6F3EA',bz_veer2='#E3DDCC',bz_kam='#D8392C',bz_staart='#2E5E46',bz_staart2='#244C38',
         bz_uil='#8A5A35',bz_uil2='#764B2B',bz_uilbuik='#E9D3A6',bz_klauw='#E2A43A',
         bz_blad='#4E8F4A',bz_kroon='#E98AA6',bz_kroon2='#D46A8B',bz_hart='#E25D7F',
         bz_papier='#F7F4EC',bz_inkt='#46506A',bz_paal='#7A5236',bz_muur='#C9C2B4',bz_muur2='#B9B2A3',
         bz_specht='#2B2B33',bz_specht2='#1E1E25',bz_zwaluw='#2C3E78',bz_zwaluw2='#22305E',bz_keel='#C8432F')

def haan():
  v=V(9,4,12)
  v.box(3,1,0,4,2,2,'bz_klauw'); v.box(5,2,0,6,3,2,'bz_klauw')                 # poten
  v.box(2,0,2,7,4,6,'bz_veer','bz_veer2')                                       # lijf
  v.box(0,1,4,2,3,9,'bz_staart','bz_staart2'); v.box(1,1,9,2,3,11,'bz_staart')     # staart, omhoog
  v.box(5,1,6,7,3,9,'bz_veer')                                               # nek en kop
  v.box(5,1,9,7,3,10,'bz_kam'); v.p(6,1,10,'bz_kam'); v.p(5,2,10,'bz_kam')         # kam
  v.p(7,1,8,'bz_klauw'); v.p(7,2,8,'bz_klauw'); v.p(8,1,8,'bz_klauw')              # snavel
  v.p(7,1,7,'bz_kam')                                                        # lel
  v.p(6,0,8,'zwart'); v.p(6,3,8,'zwart')                                  # ogen
  return v

def uil():
  v=V(5,5,10)
  v.p(3,1,0,'bz_klauw'); v.p(3,3,0,'bz_klauw')                                  # klauwen
  v.box(0,0,1,5,5,8,'bz_uil','bz_uil2')                                         # lijf en kop
  v.box(4,1,2,5,4,6,'bz_uilbuik')                                            # buik
  v.box(4,1,6,5,4,8,'bz_uilbuik'); v.p(4,1,7,'bz_klauw'); v.p(4,3,7,'bz_klauw')    # gezicht met gele ogen
  v.p(4,2,6,'bz_klauw')                                                      # snavel
  v.p(4,0,8,'bz_uil'); v.p(4,4,8,'bz_uil'); v.p(3,0,9,'bz_uil2'); v.p(3,4,9,'bz_uil2')  # oorpluimen
  return v

def specht():
  # Wie vandaag het langst aan een stuk zat: zwart en wit, met een rode kruin en een lange snavel.
  v=V(7,4,11)
  v.p(3,1,0,'bz_klauw'); v.p(3,2,0,'bz_klauw')                                  # poten
  v.box(1,0,1,5,4,6,'bz_specht','bz_specht2')                                   # lijf
  v.box(4,1,1,5,3,5,'bz_veer')                                               # witte borst
  v.box(1,0,3,3,1,5,'bz_veer'); v.box(1,3,3,3,4,5,'bz_veer')                    # witte vlekken op de vleugels
  v.box(0,1,0,1,3,3,'bz_specht2')                                            # stijve staart, naar beneden
  v.box(2,0,6,5,4,9,'bz_veer','bz_veer2')                                       # kop
  v.box(2,0,9,4,4,10,'bz_kam')                                               # rode kruin
  v.box(2,0,6,3,4,8,'bz_specht')                                             # zwarte nek
  v.p(5,1,7,'bz_inkt'); v.p(5,2,7,'bz_inkt'); v.p(6,1,7,'bz_inkt')                 # lange snavel
  v.p(4,0,8,'zwart'); v.p(4,3,8,'zwart')                                  # ogen
  return v

def zwaluw():
  # Wie vandaag als eerste zijn dagdoel haalde: donkerblauw, een rode keel, een witte buik en een gevorkte staart.
  v=V(10,5,10)
  v.p(5,2,0,'bz_klauw'); v.p(6,2,0,'bz_klauw')                                  # pootjes
  v.box(3,1,1,8,4,5,'bz_zwaluw','bz_zwaluw2')                                   # lijf
  v.box(6,1,1,8,4,4,'bz_veer','bz_veer2')                                       # witte buik
  v.box(2,0,3,7,1,5,'bz_zwaluw2'); v.box(2,4,3,7,5,5,'bz_zwaluw2')              # vleugels langs het lijf
  v.box(5,1,5,9,4,8,'bz_zwaluw')                                             # kop
  v.box(8,1,4,9,4,7,'bz_keel'); v.box(7,1,4,8,4,5,'bz_keel')                    # rode keel en voorhoofd
  v.p(9,2,6,'bz_inkt')                                                       # kort snaveltje
  v.p(7,0,6,'zwart'); v.p(7,4,6,'zwart')                                  # ogen
  for y in (0,4):                                                            # de twee punten van de staart
    v.box(0,y,3,3,y+1,4,'bz_zwaluw2'); v.p(0,y,2,'bz_zwaluw2')
  v.box(2,1,3,3,4,4,'bz_zwaluw2')
  return v

def bloem():
  v=V(3,3,7)
  v.box(1,1,0,2,2,4,'bz_blad'); v.p(2,1,1,'bz_blad'); v.p(0,1,2,'bz_blad')         # steel en blaadjes
  v.box(0,0,4,3,3,5,'bz_kroon','bz_kroon2'); v.p(1,1,5,'gold')                  # bloem met een gouden hart
  v.p(1,0,5,'bz_kroon'); v.p(1,2,5,'bz_kroon'); v.p(0,1,5,'bz_kroon'); v.p(2,1,5,'bz_kroon')
  return v

def briefje():
  v=V(2,5,9)
  v.box(0,2,0,1,3,5,'bz_paal')                                               # paaltje
  v.box(1,0,4,2,5,9,'bz_papier')                                             # het blad, naar voren
  for z in(5,7): v.box(1,1,z,2,4,z+1,'bz_inkt')                              # twee regels
  v.p(1,2,8,'bz_kam')                                                        # punaise
  return v

def tekening():
  v=V(2,8,8)
  v.box(0,0,0,2,8,7,'bz_muur','bz_muur2')                                       # een muurtje
  for y,z in((2,4),(3,5),(4,5),(5,4),(1,5),(2,6),(1,6),(4,6),(5,5),(5,6),(3,3)):  # een hart
    v.p(1,y,z,'bz_hart')
  for y,z in((6,2),(7,3),(6,4),(1,2)): v.p(1,y,z,'gold')                   # spetters
  return v

FIGUREN=dict(haan=haan,uil=uil,bloem=bloem,briefje=briefje,tekening=tekening,specht=specht,zwaluw=zwaluw)

# ── Zestien bloemen (december 2026) ─────────────────────────────────────────
# Wie op bezoek een bloem achterlaat, kiest er een uit zestien. De eerste is `bloem` hierboven,
# zodat een bloem van een oudere app (zonder keuze) dezelfde blijft. De volgorde is die van
# `STUDY_NOTE_FLOWERS` in het contract, en de namen staan in `src/components/studies/BlokBezoek.tsx`:
# verander er dus niets aan, zet een nieuwe achteraan.
C.update(bl_rood='#D8392C',bl_rood2='#B82D22',bl_geel='#F2C230',bl_geel2='#D9A91E',bl_bruin='#6B4423',bl_bruin2='#57361B',
         bl_wit='#F7F6F0',bl_wit2='#DEDCD2',bl_paars='#7E5BC2',bl_paars2='#654499',bl_blauw='#4F7FD9',bl_blauw2='#3B66B8',
         bl_oranje='#F08A2C',bl_roze='#E98AC0',bl_roze2='#CC6AA4',bl_magenta='#C0418F',bl_cactus='#3F8F5A',bl_cactus2='#2F7247',
         bl_licht='#FFF1A8',bl_hort='#8FA8E8',bl_hort2='#A98AD8',bl_pluis='#ECEDEF',bl_pluis2='#C9CCD3',
         bl_klaproos='#EE4B2B',bl_klaproos2='#D93A1E',bl_karmijn='#9E1B32',bl_karmijn2='#7F1528',bl_doorn='#2F5E2C')

def gat(v,x,y,z): v.a[x,y,z]=0

def steel(v,x,y,h,blad=((1,0,1),(-1,0,2))):
  v.box(x,y,0,x+1,y+1,h,'bz_blad')
  for dx,dy,z in blad: v.p(x+dx,y+dy,z,'bz_blad')

def tulp(c,c2):
  def maak():
    v=V(3,3,7); steel(v,1,1,4,((1,0,1),(-1,0,1),(-1,0,2)))
    v.box(0,0,4,3,3,6,c,c2)
    for x,y in((1,0),(0,1),(2,1),(1,2)): gat(v,x,y,5)                      # vier punten bovenaan
    return v
  return maak

def zonnebloem():
  v=V(5,5,10); steel(v,2,2,7,((1,0,2),(2,0,2),(-1,0,4),(-2,0,4)))
  for y in range(5):
    for z in range(5,10):
      if (y-2)**2+(z-7)**2<=5: v.p(3,y,z,'bl_geel' if (y+z)%3 else 'bl_geel2')
  v.box(3,1,6,5,4,9,'bl_bruin','bl_bruin2')                                # het hart, naar voren
  return v

def madeliefje():
  v=V(5,5,6); steel(v,2,2,4,((1,0,1),(-1,0,1)))
  for x in range(5):
    for y in range(5):
      if abs(x-2)+abs(y-2)<=2: v.p(x,y,4,'bl_wit' if (x+y)%2 else 'bl_wit2')
  v.p(2,2,4,'bl_geel'); v.p(2,2,5,'bl_geel')
  return v

def klaproos():
  # Open en plat, oranjerood met een zwart hart.
  v=V(5,5,6); steel(v,2,2,4,((1,0,1),(-1,0,2)))
  for x in range(5):
    for y in range(5):
      if abs(x-2)+abs(y-2)<=2 and (x,y)!=(2,2): v.p(x,y,4,'bl_klaproos' if (x+y)%2 else 'bl_klaproos2')
  v.p(2,2,4,'zwart'); v.p(2,2,5,'zwart')
  return v

def lavendel():
  v=V(4,4,9)
  for x,y,h in((3,0,3),(0,3,3),(2,2,4),(1,1,2)):
    v.box(x,y,0,x+1,y+1,h,'bz_blad')
    for z in range(h,h+4): v.p(x,y,z,'bl_paars' if z%2 else 'bl_paars2')
  return v

def korenbloem():
  v=V(3,3,7); steel(v,1,1,4)
  v.box(0,0,4,3,3,5,'bl_blauw','bl_blauw2')
  for x,y in((1,0),(0,1),(2,1),(1,2)): v.p(x,y,5,'bl_blauw')
  v.p(1,1,5,'bl_paars2')
  return v

def roos():
  # Een dichte knop in donker karmijn, met doorns aan de steel.
  v=V(3,3,8); steel(v,1,1,5,((1,0,1),(-1,0,3)))
  v.p(0,1,2,'bl_doorn'); v.p(2,1,4,'bl_doorn')
  v.box(0,0,5,3,3,7,'bl_karmijn','bl_karmijn2')
  for x,y in((0,0),(2,0),(0,2)): gat(v,x,y,6)
  v.p(1,1,7,'bl_karmijn2'); v.p(2,2,7,'bl_karmijn')
  return v

def narcis():
  # Lichtgele blaadjes rond een oranje trompet, naar voren.
  v=V(5,5,8); steel(v,2,2,5,((-1,0,1),(-1,0,2),(1,0,2)))
  for y in range(5):
    for z in range(4,8):
      if abs(y-2)+abs(z-5.5)<=2.5: v.p(3,y,z,'bl_licht')
  v.box(4,2,5,5,3,7,'bl_oranje')
  return v

def viooltje():
  v=V(3,3,5); steel(v,1,1,3,((1,0,1),(-1,0,1)))
  v.box(0,0,3,3,3,4,'bl_paars','bl_paars2'); v.p(1,0,4,'bl_paars'); v.p(1,2,4,'bl_paars'); v.p(1,1,4,'bl_paars2')
  v.p(2,1,3,'bl_geel')
  return v

def lelie():
  v=V(3,3,9); steel(v,1,1,6,((1,0,2),(-1,0,3)))
  v.box(0,0,6,3,3,7,'bl_wit','bl_wit2')
  for x,y in((0,0),(2,0),(0,2),(2,2)): v.p(x,y,7,'bl_wit')             # de punten krullen omhoog
  v.p(1,1,7,'bl_oranje')
  return v

def hortensia():
  v=V(5,5,8); steel(v,2,2,4,((1,0,1),(2,0,1),(-1,0,2),(-2,0,2)))
  for x in range(5):
    for y in range(5):
      for z in range(3,8):
        if (x-2)**2+(y-2)**2+(z-5.2)**2<=5.2: v.p(x,y,z,'bl_hort' if (x+y+z)%3 else 'bl_hort2')
  return v

def pluisbol():
  v=V(3,3,8); steel(v,1,1,5,((1,0,1),(-1,0,1)))
  v.box(0,0,5,3,3,8,'bl_pluis','bl_pluis2')
  for x,y,z in((0,0,5),(2,0,5),(0,2,5),(2,2,5),(0,0,7),(2,2,7),(2,0,7),(0,2,7)): gat(v,x,y,z)
  return v

def cactus():
  v=V(3,3,7)
  v.box(1,1,0,2,2,5,'bl_cactus','bl_cactus2')
  v.box(1,2,2,2,3,4,'bl_cactus'); v.p(1,0,3,'bl_cactus'); v.p(1,0,4,'bl_cactus2')   # armpjes
  v.p(1,1,5,'bl_roze'); v.p(1,1,6,'bl_roze2'); v.p(2,1,5,'bl_roze')
  return v

def orchidee():
  v=V(3,3,7); steel(v,1,1,4,((1,0,1),(-1,0,1)))
  v.box(0,0,4,3,3,5,'bl_magenta','bl_roze2')
  for x,y in((0,0),(0,2)): gat(v,x,y,4)
  v.p(1,0,5,'bl_magenta'); v.p(1,2,5,'bl_magenta'); v.p(2,1,4,'bl_wit')
  return v

BLOEMEN=[bloem,tulp('bl_rood','bl_rood2'),tulp('bl_geel','bl_geel2'),zonnebloem,madeliefje,klaproos,lavendel,korenbloem,
         roos,narcis,viooltje,lelie,hortensia,pluisbol,cactus,orchidee]
