import json,urllib.request,os,sys
def get(u):
    r=urllib.request.Request(u,headers={'User-Agent':'inferno-build'});return urllib.request.urlopen(r,timeout=60).read()
def files(i):
    f=f'meta_{i}.json'
    if not os.path.exists(f): open(f,'wb').write(get('https://api.polyhaven.com/files/'+i))
    return json.load(open(f))
if __name__=='__main__':
    for i in sys.argv[2:]:
        d=files(i)
        if sys.argv[1]=='tex':
            for k in('Diffuse','nor_gl','Displacement','Rough','AO'):
                if k not in d: print(i,'no',k);continue
                u=d[k]['1k'].get('jpg') or d[k]['1k'].get('png');p=f"tex/{i}_{k}.{u['url'].split('.')[-1]}"
                if not os.path.exists(p): open(p,'wb').write(get(u['url']))
        else:
            g=d['gltf'][sys.argv[1]]['gltf'];b=f'mod/{i}';os.makedirs(b,exist_ok=True)
            for p,u in [(i+'.gltf',g['url'])]+[(k,v['url']) for k,v in g['include'].items()]:
                q=f'{b}/{p}';os.makedirs(os.path.dirname(q),exist_ok=True)
                if not os.path.exists(q): open(q,'wb').write(get(u))
        print(i,'ok')
