"""Шаг 1: снимает геометрию всех моделей из игры в папку. python export.py ПАПКА"""
import sys, json, base64, pathlib
from playwright.sync_api import sync_playwright
out = pathlib.Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); root = pathlib.Path(__file__).resolve().parents[2]
JS = """()=>{const T=THREE,b64=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
Models.raw=true;const L=[...Models.ids.tool.map(i=>['tool',i]),...Models.ids.mach.map(i=>['mach',i]),...Core.ALL.map(f=>['find',f.id]),...Object.keys(Core.KINDS).map(k=>['small',k])],R=[];
for(const [k,id] of L){const g=Models[k](id);g.updateMatrixWorld(true);let n=0;const M=[];g.traverse(o=>{if(!Models.bakeable(o))return;const q=o.geometry,p=q.attributes.position,ix=q.index?new Uint32Array(q.index.array):Uint32Array.from({length:p.count},(_,i)=>i);M.push({i:n++,name:o.name,n:p.count,two:o.material.side===2,p:b64(new Float32Array(p.array)),ix:b64(ix),m:o.matrixWorld.elements.slice()})});R.push({key:k+':'+id,meshes:M})}return R}"""
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", args=["--use-angle=d3d11", "--ignore-gpu-blocklist"]); g = b.new_page(); g.goto((root / "index.html").as_uri()); g.wait_for_function("window.GAME", timeout=60000)
    r = g.evaluate(JS); (out / "models.json").write_text(json.dumps(r)); print("моделей", len(r), "сеток", sum(len(m["meshes"]) for m in r)); b.close()
