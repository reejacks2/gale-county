import json,re,os,subprocess,sys,numpy as np,soundfile as sf
import onnxruntime as ort
from kokoro_onnx import Kokoro
from story import S
so=ort.SessionOptions();so.intra_op_num_threads=2
k=Kokoro.from_session(ort.InferenceSession('/home/claude/voice/kokoro-v1.0.onnx',so,providers=['CPUExecutionProvider']),'/home/claude/voice/voices-v1.0.bin')
V=k.get_voice_style('bm_fable')*.6+k.get_voice_style('bm_lewis')*.4
RATE=.94;SR=int(24000*RATE)
FIX={'Phlegyas':'Fledge-ee-as','Geryon':'Gerry-on','Ciacco':'Chahko','Malacoda':'Mala-coda','Gianni Schicchi':'Johnny Skeeky','Capocchio':'Capockio','Farinata':'Farinahta','Ugolino':'Oogoleeno','Alberigo':'Alberreego','Caiaphas':'Kye-a-fuss','Vanni Fucci':'Vanny Foochy','Antaeus':'Antee-us','Charon':'Karon','Chiron':'Kye-ron','Dis':'Diss','Sinon':'Sigh-non','Anselm':'Anselm','Cacus':'Kaykus','Diomedes':'Dye-o-meedees','Tiresias':'Tye-reesias','Bertran de Born':'Bertran de Born','Brunetto':'Broonetto','Pier':'Pee-air','Branca Doria':'Branka Doria','Paolo':'Powlo','Bocca':'Bocka','Lucia':'Loochee-a'}
def say(t):
    for a,b in FIX.items(): t=re.sub(r'\b'+a+r'\b',b,t)
    return t
def sentences(t): return [x.strip() for x in re.findall(r'[^.?!]+[.?!]+',t)]
def groups(ss):
    # Speak very short sentences with their neighbour, so the telling flows.
    o=[]
    for s in ss:
        if o and (len(o[-1][-1])<34 or len(s)<26) and sum(map(len,o[-1]))+len(s)<170: o[-1].append(s)
        else: o.append([s])
    return o
def cut(s):
    # One caption: at most about two short lines.
    if len(s)<=84: return [s]
    m=[i.end() for i in re.finditer(r', ',s) if 24<i.end()<len(s)-20]
    if not m: m=[i.end() for i in re.finditer(r' (?=and |but |that |who |with |to )',s) if 24<i.end()<len(s)-20]
    if not m: return [s]
    j=min(m,key=lambda i:abs(i-len(s)/2));return cut(s[:j].strip())+cut(s[j:].strip())
def one(c):
    o=f'out/s{c:02d}';au=[np.zeros(int(.25*SR),np.float32)];n=len(au[0]);segs=[]
    for seg in S[c]:
        st=n/SR;caps=[]
        for g in groups(sentences(seg)):
            a,_=k.create(say(' '.join(g)),voice=V,speed=.9/RATE,lang='en-gb');a=np.asarray(a,np.float32).reshape(-1)
            nz=np.where(np.abs(a)>.006)[0]
            if len(nz): a=a[max(0,nz[0]-500):nz[-1]+1900]
            parts=[p for s in g for p in cut(s)];tot=sum(len(p)+4 for p in parts);ac=0
            e=np.convolve(np.abs(a),np.ones(900)/900,'same')
            for p in parts:
                s=int(ac/tot*len(a))
                if ac:
                    lo,hi=max(0,s-9000),min(len(a),s+9000);v=e[lo:hi:100]+np.abs(np.arange(lo,hi,100)-s)/9000*.012;s=lo+100*int(v.argmin())
                caps.append([round((n+s)/SR,2),p]);ac+=len(p)+4
            gap=.42 if g[-1][-1]=='.' else .5
            au+=[a,np.zeros(int(gap*SR),np.float32)];n+=len(a)+int(gap*SR)
        segs.append({'a':round(st,2),'b':round(n/SR-.15,2),'c':caps});au.append(np.zeros(int(.5*SR),np.float32));n+=int(.5*SR)
    x=np.concatenate(au);x=x/np.abs(x).max()*.9;sf.write(o+'.wav',x,SR)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',o+'.wav','-af','aresample=24000,highpass=f=50,acompressor=threshold=-20dB:ratio=1.8:attack=15:release=220:makeup=1.35,alimiter=limit=0.95','-ac','1','-ar','24000','-b:a','48k',o+'.mp3'],check=True);os.remove(o+'.wav')
    json.dump({'s':segs,'d':round(len(x)/SR,2)},open(o+'.json','w'),ensure_ascii=False);print(c,round(len(x)/SR),flush=True)
for c in ([int(a) for a in sys.argv[1:]] or range(1,35)):
    if not os.path.exists(f'out/s{c:02d}.json'): one(c)
