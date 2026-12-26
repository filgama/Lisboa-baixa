# Descarrega modelos glTF do Poly Haven (CC0) para $PH_DIR/mod: PH_DIR=... python3 phmod.py id1 id2
import json,sys,os,subprocess,concurrent.futures as F
S=os.path.join(os.environ.get('PH_DIR','ph'),'mod','')
def get(u,o):
    if not os.path.exists(o) or os.path.getsize(o)<10:
        os.makedirs(os.path.dirname(o),exist_ok=True);subprocess.run(['curl','-sf','-m','120','--retry','3','-A','asset-fetch/1.0',u,'-o',o],check=True)
def one(k):
    d=S+k+'/'
    try:
        get(f'https://api.polyhaven.com/files/{k}',d+'files.json');q=json.load(open(d+'files.json'))['gltf'];g=(q.get('2k') or q['1k'])['gltf']
        get(g['url'],d+'m.gltf')
        for p,v in g['include'].items():
            assert '..' not in p and not p.startswith('/'); get(v['url'],d+p)
        return k,sum(os.path.getsize(os.path.join(a,f)) for a,_,fs in os.walk(d) for f in fs)//1024
    except Exception as e: return k,'ERRO '+repr(e)[:200]
with F.ThreadPoolExecutor(8) as p: print(list(p.map(one,sys.argv[1:])))
