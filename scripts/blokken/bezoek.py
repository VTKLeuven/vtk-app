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
