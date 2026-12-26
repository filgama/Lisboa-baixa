# Descarrega texturas do Poly Haven (CC0) para $PH_DIR/tex: PH_DIR=... python3 phtex.py id1 id2
import json,sys,os,subprocess,concurrent.futures as F
S=os.path.join(os.environ.get('PH_DIR','ph'),'')
def get(u,o):
    if not os.path.exists(o) or os.path.getsize(o)<100: subprocess.run(['curl','-sf','-m','90','--retry','3','-A','asset-fetch/1.0',u,'-o',o],check=True)
def one(k):
    d=S+'tex/'+k;os.makedirs(d,exist_ok=True)
    try:
        get(f'https://api.polyhaven.com/files/{k}',d+'/files.json');f=json.load(open(d+'/files.json'))
        for a,b in(('Diffuse','a'),('nor_gl','n'),('arm','m')):
            q=f.get(a) or {}
            r='2k' if '2k' in q else '1k'
            if r in q: get(q[r]['jpg']['url'],f'{d}/{b}.jpg')
            else: print(k,'sem',a,list(f)[:20])
    except Exception as e: print(k,e)
with F.ThreadPoolExecutor(8) as p: list(p.map(one,sys.argv[1:]))
