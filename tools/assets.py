"""Собирает js/assets.js из скачанных файлов: python tools/assets.py <папка>.
Песок: Poly Haven aerial_beach_01 и playground_sand (CC0), по три серых листа: наклон X, наклон Y, яркость.
Кисть: WebXR Input Profiles generic-hand (MIT). Оси после пересчёта: пальцы -Z, ладонь +Y, большой палец +X."""
import sys,json,struct,base64,pathlib
from playwright.sync_api import sync_playwright
d=pathlib.Path(sys.argv[1]); out=pathlib.Path(__file__).resolve().parents[1]/"js/assets.js"; b64=lambda b:base64.b64encode(b).decode()
JS="""async([a,b])=>{const im=async s=>{const i=new Image();i.src='data:image/jpeg;base64,'+s;await i.decode();const c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');x.drawImage(i,0,0,N,N);return x.getImageData(0,0,N,N).data},N=1024;
const D=await im(a),M=await im(b),c=document.createElement('canvas');c.width=N*3;c.height=N;const x=c.getContext('2d'),o=x.createImageData(N*3,N);
const L=new Float32Array(N*N);let m=0;for(let i=0;i<N*N;i++)m+=L[i]=D[i*4]*.3+D[i*4+1]*.59+D[i*4+2]*.11;m/=N*N;
/* крупные пятна убираем, чтобы повтор не бросался в глаза */const S=64,lo=new Float32Array(S*S);for(let i=0;i<N*N;i++)lo[((i/N|0)>>4)*S+((i%N)>>4)]+=L[i]/256;const g=(u,v)=>lo[((v+S)%S)*S+(u+S)%S],bl=(px,py)=>{const u=px/16-.5,v=py/16-.5,i=Math.floor(u),j=Math.floor(v),f=u-i,h=v-j;let s=0,w=0;for(let q=-2;q<=3;q++)for(let p=-2;p<=3;p++){const k=Math.exp(-((p-f)**2+(q-h)**2)/3);s+=g(i+p,j+q)*k;w+=k}return s/w};
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,v=[M[k*4],M[k*4+1],128+(L[k]-bl(i,j))*110/m];for(let t=0;t<3;t++){const q=(j*N*3+i+t*N)*4;o.data[q]=o.data[q+1]=o.data[q+2]=v[t];o.data[q+3]=255}}
x.putImageData(o,0,0);return c.toDataURL('image/jpeg',.82)}"""
g=(d/"right.glb").read_bytes(); n=struct.unpack_from("<I",g,12)[0]; j=json.loads(g[20:20+n]); bin_=g[28+n:]
def acc(i):
    a=j["accessors"][i]; v=j["bufferViews"][a["bufferView"]]; c={"SCALAR":1,"VEC2":2,"VEC3":3,"VEC4":4,"MAT4":16}[a["type"]]; f={5126:"f",5121:"B",5123:"H"}[a["componentType"]]; return struct.unpack_from("<%d%s"%(a["count"]*c,f),bin_,v.get("byteOffset",0)+a.get("byteOffset",0))
A=j["meshes"][0]["primitives"][0]; at=A["attributes"]; P=acc(at["POSITION"]); Nn=acc(at["NORMAL"]); J=acc(at["JOINTS_0"]); W=acc(at["WEIGHTS_0"]); I=acc(A["indices"]); sk=j["skins"][0]["joints"]; w0=j["nodes"][sk[[j["nodes"][s]["name"] for s in sk].index("wrist")]]["translation"]
ax=lambda v,o=(0,0,0):(-(v[2]-o[2]),-(v[0]-o[0]),v[1]-o[1])
q=lambda v:struct.pack("<%dh"%len(v),*[max(-32767,min(32767,round(x*1e5))) for x in v]); p=[c for i in range(0,len(P),3) for c in ax(P[i:i+3],w0)]; nn=[c*0.32 for i in range(0,len(Nn),3) for c in ax(Nn[i:i+3])]
hand={"p":b64(q(p)),"n":b64(q(nn)),"j":b64(bytes(J)),"w":b64(bytes(round(x*255) for x in W)),"i":b64(struct.pack("<%dH"%len(I),*I)),"b":[[j["nodes"][s]["name"],[round(c,5) for c in ax(j["nodes"][s]["translation"],w0)]] for s in sk]}
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(); f=lambda s:b64((d/s).read_bytes()); t=[pg.evaluate(JS,[f(k+"_diff.jpg"),f(k+"_nor_gl.jpg")]) for k in("aerial_beach_01","playground_sand")]; b.close()
out.write_text("/* Собрано tools/assets.py. Песок: Poly Haven, CC0. Кисть: WebXR Input Profiles, MIT (js/assets.LICENSE.txt). */\nconst Assets = "+json.dumps({"ripple":t[0],"loose":t[1],"hand":hand})+";\n",encoding="utf8"); print(out.stat().st_size)
