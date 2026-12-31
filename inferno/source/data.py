import json,re,os
P=json.load(open('longfellow.json'))
R=['','I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX','XXI','XXII','XXIII','XXIV','XXV','XXVI','XXVII','XXVIII','XXIX','XXX','XXXI','XXXII','XXXIII','XXXIV']
# name, place, hint, [ [verb, who, first, last] ... ], bed mix wind drone choir fire water
D={
1:("The Dark Wood","Before Hell","Three beasts guard the hill. Turn aside and find the one who waits.",[["Look up","The mountain",16,18],["Speak","Virgil",67,75]],[.5,.35,.12,0,0]),
2:("Three Blessed Ladies","Dusk","Dante’s courage fails. Three lights will restore it.",[["Approach","Beatrice",70,72],["Approach","The gentle Lady",94,96],["Approach","Lucia",100,102]],[.25,.3,.6,0,0]),
3:("The Gate of Hell","The Vestibule and Acheron","Pass the gate. Follow the banner to the ferryman.",[["Read","The inscription",7,9],["Watch","Those who never chose",52,57],["Board","Charon",84,87]],[.35,.7,.25,.35,.2]),
4:("Limbo","First Circle","Greet the poets, then pass the seven gates.",[["Greet","The four poets",88,90],["Enter","The noble castle",106,111],["Behold","Aristotle",131,133]],[.15,.3,.6,0,.1]),
5:("The Lustful","Second Circle","Lean into the hurricane.",[["Face","Minos",16,20],["Listen","The infernal hurricane",31,33],["Call","Francesca and Paolo",121,123]],[1,.4,.35,0,0]),
6:("The Gluttonous","Third Circle","Cast earth into all three mouths of Cerberus.",[["Take up earth","Cerberus",13,15],["Take up earth","Cerberus",22,24],["Take up earth","Cerberus",25,27],["Speak","Ciacco",49,54]],[.4,.4,0,0,1]),
7:("The Avaricious and the Prodigal","Fourth Circle, to the Styx","Slip between the rolling weights.",[["Stand firm","Plutus",7,9],["Ask","Fortune",77,81],["Look down","The sullen in the mire",121,124]],[.25,.7,.1,.3,.15]),
8:("Phlegyas","Fifth Circle, the Styx","Take the boat across the marsh to the burning city.",[["Look up","The signal fires",3,6],["Board","Phlegyas",28,30],["Wait","The gates of Dis",82,85]],[.25,.7,.15,.3,.7]),
9:("The Furies","Before the City of Dis","When Medusa comes, look away. Do not turn back until help arrives.",[["Look up","The three Furies",45,48],["Look away","Medusa",55,57],["Bow","The messenger from Heaven",89,93]],[.35,.8,.3,.7,0]),
10:("The Heretics","Sixth Circle","Walk between the burning tombs. Mind the ones that flare.",[["Turn","Farinata",31,36],["Answer","Cavalcante",58,60]],[.15,.55,.2,1,0]),
11:("The Map of Hell","The Lee of a Tomb","Rest from the stench. Virgil explains what lies below.",[["Read","Pope Anastasius",8,9],["Study","The violent",28,30],["Study","The fraudulent",52,54],["Study","The usurers",109,111]],[.45,.5,.12,0,0]),
12:("The River of Blood","Seventh Circle, First Ring","Run past the Minotaur. The centaurs know the ford.",[["Descend","The broken cliff",28,30],["Answer","Chiron",80,82],["Mount","Nessus",100,102]],[.2,.65,.1,.75,.55]),
13:("The Wood of Thorns","Seventh Circle, Second Ring","Touch the branch gently. Something runs in these trees.",[["Touch","A great thorn",31,33],["Listen","Pier della Vigna",58,61],["Stand back","The hunt",115,117]],[.55,.5,.25,0,0]),
14:("The Burning Sand","Seventh Circle, Third Ring","Fire falls slowly here. Watch the sky and keep moving.",[["Speak","Capaneus",49,51],["Behold","The Old Man of Crete",103,108]],[.35,.5,.1,.8,0]),
15:("Brunetto Latini","The Stone Margin","Walk beside your old teacher. He may not stop.",[["Greet","Brunetto Latini",30,33],["Listen","If thou thy star do follow",55,57],["Part","The Green Mantle",121,124]],[.3,.45,.3,.6,.2]),
16:("The Cord","The Brink","Cast the cord into the abyss, and see what rises.",[["Speak","Three Florentines",19,21],["Cast the cord","The abyss",106,114],["Behold","A figure swimming upward",130,132]],[.4,.6,.15,.3,.9]),
17:("Geryon","The Descent","Climb on. Hold tight. Lean to steer.",[["Behold","The monster with the pointed tail",1,3],["Look","The usurers",55,57],["Mount","Geryon",97,99]],[.95,.6,.3,.3,.2]),
18:("Malebolge","Eighth Circle, First and Second Ditches","Cross the bridges. Look down from each.",[["Look down","Venedico Caccianemico",48,50],["Look down","Jason",83,86],["Look down","Alessio Interminei",120,122]],[.25,.65,.12,.5,0]),
19:("The Simoniacs","Third Ditch","One pair of feet burns fiercer than the rest.",[["Speak","Pope Nicholas III",46,48],["Listen","He mistakes you",52,55],["Judge","Constantine’s gift",115,117]],[.2,.55,.25,.8,0]),
20:("The Diviners","Fourth Ditch","Their faces look behind them. Here, forward is backward.",[["Behold","Amphiaraus",31,34],["Behold","Tiresias",40,42],["Behold","Manto",52,56]],[.35,.5,.5,0,0]),
21:("The Malebranche","Fifth Ditch","Demons hunt this shore. Hide behind the rocks.",[["Look down","The boiling pitch",46,51],["Stand firm","Malacoda",79,84],["Follow","The ten demons",118,123]],[.15,.7,0,.85,.4]),
22:("Ciampolo’s Trick","Fifth Ditch","Slip past while they quarrel.",[["Watch","A soul on the hook",31,36],["Ask","Ciampolo of Navarre",48,54],["Escape","The leap",121,123]],[.15,.7,0,.85,.4]),
23:("The Hypocrites","Sixth Ditch","The gold is lead. Its weight slows you too.",[["Look","The painted people",58,62],["Speak","Catalano and Loderingo",100,104],["Look down","Caiaphas",115,120]],[.2,.55,.6,0,0]),
24:("The Thieves","Seventh Ditch","Climb the ruin. Keep clear of the serpents.",[["Climb","The broken bridge",46,48],["Watch","Vanni Fucci",100,105]],[.35,.6,.1,.2,0]),
25:("The Metamorphoses","Seventh Ditch","Nothing here keeps its own shape.",[["Watch","Vanni Fucci’s blasphemy",1,3],["Flee","Cacus",17,24],["Watch","Agnello",67,69]],[.25,.65,.15,.35,0]),
26:("Ulysses","Eighth Ditch","A valley of flames like fireflies. One burns with two tongues.",[["Look down","The valley of flames",25,32],["Approach","Ulysses and Diomed",55,57],["Listen","The last voyage",112,120],["Listen","The sea",136,142]],[.35,.4,.55,.45,.35]),
27:("Guido da Montefeltro","Eighth Ditch","Another flame wants to talk.",[["Listen","A voice in the flame",19,21],["Answer","Guido da Montefeltro",61,66],["Watch","The black cherub",118,123]],[.25,.6,.25,.65,0]),
28:("The Sowers of Discord","Ninth Ditch","Time your steps past the turning blade.",[["Listen","Pier da Medicina",73,75],["Listen","Mosca",106,108],["Look","Bertran de Born",130,135]],[.2,.75,.15,.2,0]),
29:("The Alchemists","Tenth Ditch","Dark as the inside of a tomb. Stay in Virgil’s light.",[["Look back","Geri del Bello",25,27],["Speak","Griffolino of Arezzo",109,113],["Look","Capocchio",134,139]],[.2,.6,.15,0,0]),
30:("The Falsifiers","Tenth Ditch","The mad run blind. Step out of their way.",[["Beware","Gianni Schicchi",32,33],["Speak","Master Adam",58,63],["Listen","Sinon the Greek",98,99]],[.3,.6,.1,.1,0]),
31:("The Giants","The Well","They are not towers.",[["Listen","Nimrod",67,69],["Look up","Ephialtes",94,96],["Ask","Antaeus",139,142]],[.6,.7,.35,0,0]),
32:("Cocytus","Ninth Circle, Caina and Antenora","The ice is slick. Do not tread upon the heads.",[["Look down","Look how thou steppest",19,21],["Look down","Two brothers",41,45],["Ask","Bocca degli Abati",106,108],["Look","Two frozen in one hole",124,126]],[.7,.5,.4,0,.1]),
33:("Count Ugolino","Ptolomea","Hear him out. Then walk on, into the wind.",[["Listen","Count Ugolino",1,3],["Remember","The tower of hunger",46,49],["Ask","Friar Alberigo",118,120],["Look","Branca d’Oria",137,141]],[1,.5,.35,0,0]),
34:("Lucifer","Judecca, and the Way Out","Climb down the shaggy side, past the centre of the world.",[["Behold","The Emperor of the kingdom dolorous",28,31],["Look up","Judas, Brutus, Cassius",61,67],["Take hold","The fell of Lucifer",73,75]],[.8,.75,.5,0,0]),
}
N=[0,2,3,3,3,3,4,3,3,3,2,4,3,3,2,3,3,3,3,3,3,3,3,3,2,3,4,3,3,3,3,3,4,4,3]
out=[]
for c in range(1,35):
    n,pl,h,pts,bed=D[c];assert len(pts)==N[c],c
    for v,w,a,b in pts: assert 1<=a<=b<=len(P[c-1]),(c,w)
    out.append(dict(n=n,p=pl,h=h,r=R[c],q=pts,b=bed,l=P[c-1]))
import sys;sys.path.insert(0,'story')
from story import S as TELL
def merge(c):
    # No flashes: a very short caption joins its neighbour.
    o=[]
    for t,s in c:
        if o and (len(s)<24 or len(o[-1][1])<24) and len(o[-1][1])+len(s)<72: o[-1][1]+=' '+s
        else: o.append([t,s])
    return o
T={}
for c in range(1,35):
    f=f'story/timing/s{c:02d}.json'
    if os.path.exists(f):
        j=json.load(open(f));T[c]={'audio':1,'s':[{'a':s['a'],'b':s['b'],'c':merge(s['c'])} for s in j['s']]}
    else:
        t=0;ss=[]
        for g in TELL[c]:
            a=t;cs=[]
            for x in re.findall(r'[^.?!]+[.?!]+',g): cs.append([round(t,2),x.strip()]);t+=1.1+len(x)*.06
            ss.append({'a':round(a,2),'b':round(t,2),'c':merge(cs)});t+=.5
        T[c]={'s':ss}
json.dump({'c':out,'s':T},open('../poem.json','w'),ensure_ascii=False,separators=(',',':'))
print('told:',[c for c in T if 'audio' in T[c]],os.path.getsize('../poem.json'))
for c in range(1,35):
    for v,w,a,b in D[c][3]:
        if c in (3,7,8,9,11,13,14,19,22,23,24,25,26,31,32,33,34): print(c,w,'|',P[c-1][a-1][:60],'...',P[c-1][b-1][-40:])
