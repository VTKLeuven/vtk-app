"""Het Theokot (Kasteelpark Arenberg 41), de broodjesbar van VTK (26 december 2026).
Gekozen uit https://claude.ai/artifact/AuUzMr8k4W5fH9kAmk7u6Q, versie A: de witte poort. Dat voorstel staat op een
vierkant perceel; hier is het hertekend op het gewone van 60 bij 36, met de poort en de letters blokje voor blokje gelijk.
De poort, de letters, de kopgevel en de container komen van de ploegfoto; de rechterkant en de toren (vorm en plaats) zijn een gok.
Een kleur heet hier `to...`, want `C` is gedeeld."""
from binnenstad import *

C.update(tobaks='#C4775A',tobaks2='#B06B51',tovoeg='#A96349',tolei='#4A556A',tolei2='#59667F',toleid='#414B5E',
  towit='#F3EFE4',tobord='#F1EDE2',torand='#8D8576',toletter='#20242C',toplint='#A0957F',
  tosteen='#C1B7A4',tosteen2='#B7AC97',toboord='#9D8F7A',
  todeur='#F7F6F1',todeurw='#FEFEFD',todeur2='#DDE1E6',tolijst='#B4BCC8',tokant='#B9C0CB',tokant2='#C3CAD4',tokruk='#4A5262',
  toruit='#4C5A68',toruit2='#8EA3B2',toglas='#9ED1F2',toglas2='#D4EEFA',toglas3='#9CCFF0',tokozijn='#F4F2EA',
  tomuur='#E5E1D8',tomuur2='#EFE8D8',toschaduw='#BDB39C',tozetel='#8D7868',tozetel2='#625144',
  torood='#D92B2B',torood2='#CE2828',tooranje='#E2731D',tooranje2='#EE7A1F',togeel='#FBCB35',toblauw='#2347A5',
  tozwart='#2C2F37',tozwart2='#5B606B',topoot='#C3C8D0',togroen='#1F6B4A',togroen2='#2C8560',togroend='#123F2C',
  tobank='#E4E8F0',tobank2='#C6CCD8',totafel='#7A818D',tomok='#6A3F22',
  toschad='#8F98AA',toschad2='#B3BAC8',togrond='#8F8674')

# De poort van links naar rechts en van boven naar onder: de dichte linkerdeur met haar vier ruiten, de rechterdeur die
# naar binnen staat (enkel haar kant), en daarnaast de kamer: slinger, zetel, een rode en een oranje stoel, zwarte tegels.
POORT=["ghhghighhghijcddkekekfkfkd","ghhghighhghijcdkklekkkfkkk","ghhghhghhghhjcdkklekkkfkkk","gihghhgihghhjcdkklekkkfkkk",
  "ghighhghighhjcckklkkkklkkk","ghhghhghhghhjccmmmmmmmmmmm","ghhgihghhgihjccmmmmmmmmmmm","ghhghighhghijccnnnnnnnnnnn","gbbbbbbbbbbbjccnnnnnnnnnnn",
  "gooooooooooojccppppppppppp","gqbbbbbbbbqbjccrrpppsssspp","gqbbbbbbbbqbjccrreeesssstt","gqbbbbbbbbqbjccrreeusssstt","gqbbbbbbbbqvjccrreeusssstu",
  "gqbbbbbbbbqvjccrrwwwsssstw","gqbbbbbbbbqvjccwxuuuxwuxuu","gqbbbbbbbbqbjccuxuuuxuuxuu","gqbbbbbbbbqbjccuuuuwuuuuuw","gqbbbbbbbbqbjccuuuwuuuuuwu"]
VERF=dict(g='todeurw',h='toruit',i='toruit2',b='todeur',o='tolijst',q='todeur2',j='tokant2',c='tokant',v='tokruk',d='togeel',e='torood',
  f='toblauw',k='tomuur',l='toschaduw',m='tomuur2',n='tozetel',p='tozetel2',r='torood2',s='tooranje',t='tooranje2',u='tozwart',w='tozwart2',x='topoot')
# De naam op de luifel, blokje voor blokje van het voorstel.
NAAM=["................................#.",
  "##..##..............##.#....#..##.",
  "###.####..###...###.####..####.###",
  "##..##.#..#.#..#.##.###...#.##.##.",
  "##..##.#.###..##.##.###..##.##.##.",
  "###.##.#.##.#.##.#..####.##.#..###",
  "###.##.#.###..####..##.#.###...###",
  ".#..##.........#....##............"]

# Wat 's nachts brandt (`LIT` in `maak.py`): de ruiten, de letterbak, en de kamer, die haar kleuren houdt.
GLOED=dict(toruit='#FFD772',toruit2='#FFE093',toglas='#FFD772',toglas2='#FFE093',toglas3='#D2994A',tokozijn='#E0C096',tobord='#D6BA88',
  **{k:C[k] for k in('tomuur','tomuur2','toschaduw','tozetel','tozetel2','torood','torood2','tooranje','tooranje2','togeel','toblauw','tozwart','tozwart2','topoot')})
DAK=('tolei','tolei2','toleid')                                            # waar in de winter sneeuw op ligt

def metsel(v,x0,y0,z0,x1,y1,z1):
  """Baksteen in lagen van drie, met een voeg en af en toe een donkere steen."""
  v.box(x0,y0,z0,x1,y1,z1,'tobaks','tobaks2')
  for z in range(z0+1,z1,3): v.box(x0,y0,z,x1,y1,z+1,'tovoeg')

def dak(v,x0,y0,x1,y1,z,h):
  """Een zadeldak met de nok langs x en de rechtse topgevel in baksteen."""
  zadel(v,x0,y0,x1,y1,z,h,'tobaks','tobaks2','tolei','tolei2')

def theokot():
  v=V(60,36,72); ground(v,'tosteen','tosteen2'); v.box(0,0,0,60,36,1,'toboord')
  X0,X1,Y0,Y1=17,55,1,20; F=Y1-1; H=36; T=G+H
  # de toren achteraan, met zijn leien klok
  cx,cy=20,8
  acht(v,cx,cy,7,G,G+44,'tobaks','tobaks2'); acht(v,cx,cy,8,G+44,G+49,'towit')
  for k in range(16): acht(v,cx,cy,max(0,round(8*(1-(k/16)**1.5))),G+49+k,G+50+k,'tolei' if k%3 else 'toleid','tolei2')
  v.box(cx,cy,G+64,cx+1,cy+1,G+68,'toletter')
  # de zaal
  metsel(v,X0,Y0,G,X1,Y1,T); v.box(X1-1,Y0,G,X1,Y1,G+2,'toplint')
  dak(v,X0,Y0,X1,Y1,T,9)
  for i,rij_ in enumerate(POORT):
    for c,k in enumerate(rij_): v.p(X0+7+c,F,G+18-i,VERF[k])
  # de schaduw van de zetel op de poort, anders loopt wit in wit over; bovenaan zachter
  for x in range(X0+7,X0+22):
    for z in range(G,G+6): v.p(x,F,z,'toschad' if z<G+5 else 'toschad2')
  # twee hoge ramen in de rechtse gevel, elk van twee bij zes ruiten
  for u in(2,11):
    v.box(X1-1,u,G+7,X1,u+7,G+32,'tokozijn')
    for r in range(6):
      for q in(0,1):
        a,z=u+1+3*q,G+8+4*r; v.box(X1-1,a,z,X1,a+2,z+3,'toglas3' if (r*5+q*3+u)%4==0 else 'toglas')
        v.p(X1-1,a+(r+q)%2,z+(r*2+q)%3,'toglas2')
  # de luifel met de naam, een blokje voor de gevel; erboven loopt de baksteen door tot aan het dak
  v.box(X0,Y1,G+19,X1,Y1+1,G+29,'tobord'); v.box(X0,Y1,G+28,X1,Y1+1,G+29,'torand')
  for r,rij_ in enumerate(NAAM):
    for i,p in enumerate(rij_):
      if p=='#': v.p(X0+3+i,Y1,G+27-r,'toletter')
  # het lage huis links vooraan: een raam naar voren, de kopgevel naar de koer, en een schouw
  a,b,c,d=2,17,15,34; h=G+20
  metsel(v,a,b,G,c,d,h); dak(v,a,b,c,d,h,9); v.box(a,d,h-1,c,d+1,h,'towit'); v.box(c,b,h-1,c+1,d,h,'towit')
  v.box(a+4,d-1,G+5,a+9,d,G+13,'tokozijn'); v.box(a+5,d-1,G+6,a+8,d,G+12,'toglas'); v.box(a+5,d-1,G+11,a+8,d,G+12,'toglas2')
  v.box(c-1,24,h+3,c,27,h+6,'toletter')
  v.box(5,26,h+3,10,30,h+13,'tobaks','tobaks2'); v.box(4,25,h+13,11,31,h+15,'toleid')
  for z in range(G,G+19): v.p(X0+1,Y1,z,'tokant')                           # de regenpijp in de hoek
  # de koer: de groene container, de witte zetel en de tafel met een mok
  v.box(17,24,G,24,34,G+6,'togroen'); v.box(17,24,G+6,24,34,G+7,'togroend')
  for y in range(25,34,3): v.box(23,y,G,24,y+1,G+6,'togroen2')
  for u in range(18,24,3): v.box(u,33,G,u+1,34,G+6,'togroen2')
  v.box(28,23,1,45,31,2,'togrond')                                          # de schaduw van de zetel op de grond
  v.box(30,24,G,44,29,G+3,'tobank2'); v.box(30,24,G+3,44,26,G+7,'tobank'); v.box(30,26,G+3,32,29,G+5,'tobank'); v.box(42,26,G+3,44,29,G+5,'tobank')
  v.box(31,31,G+2,41,35,G+3,'totafel')
  for x in(31,40):
    for y in(31,34): v.box(x,y,G,x+1,y+1,G+2,'tozwart2')
  v.box(35,32,G+3,37,34,G+4,'todeurw'); v.p(35,32,G+4,'tomok')
  v.gevel=Y1+1                                                              # de steiger komt tegen de zaal, niet op de koer
  return v
