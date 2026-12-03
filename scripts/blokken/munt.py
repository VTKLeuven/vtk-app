"""Tekent de baksteen waarmee je betaalt (`munt.png`): `python3 scripts/blokken/munt.py`."""
import os, sys
sys.dont_write_bytecode=True; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from vox import *
L,B,H=17,9,7                                                               # ongeveer 19 bij 9 bij 6,5 cm
KLEI=['#C4573A','#BE5337','#C95D3F','#B94E34','#C4573A','#CD6545']; r=np.random.default_rng(3)
v=V(L,B,H)
for x in range(L):
  for y in range(B):
    for z in range(H): v.p(x,y,z,KLEI[r.integers(6)])
for x in(2,7,12):                                                          # de drie gaten van een baksteen
  v.box(x,3,H-1,x+3,6,H,'#5A2216'); v.box(x,5,H-1,x+3,6,H,'#7A3222')
v.a[0,0,H-1]=0; v.a[L-1,B-1,H-1]=0; v.box(L-1,B-1,H-2,L,B,H-1,'#D9805F')     # een afgebroken hoekje
i=iso(v); i=i.crop(i.getbbox()); w=Image.new('RGBA',(i.width+2,i.height+2)); w.paste(i,(1,1))
a=np.array(w); o=a[...,3]>0; p=np.pad(o,1); rand=(p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:])&~o; a[rand]=(*rgb('#6E2A1C'),255)
Image.fromarray(a).save(os.path.join(os.path.dirname(os.path.abspath(__file__)),'munt.png')); print(w.size)
