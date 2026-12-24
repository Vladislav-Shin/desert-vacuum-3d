"""Текстуры песка (считаются) и фото досок/металла (Poly Haven, CC0) -> js/assets.js. Запуск: python build.py ПАПКА_ДЛЯ_СКАЧАННОГО"""
import sys,json,re,base64,pathlib,urllib.request as u,concurrent.futures as c
from playwright.sync_api import sync_playwright
tmp=pathlib.Path(sys.argv[1]); root=pathlib.Path(__file__).resolve().parents[2]
PH={"wall":"weathered_brown_planks","deck":"weathered_planks","beam":"rough_wood","tin":"rusty_metal_sheet","hop":"rusty_metal_03"}
def get(k):
    f=tmp/(k+".jpg")
    if not f.exists():
        q=lambda x:u.urlopen(u.Request(x,headers={"User-Agent":"Mozilla/5.0"}),timeout=30).read()
        j=json.loads(q("https://api.polyhaven.com/files/"+PH[k])); f.write_bytes(q(j["Diffuse"]["1k"]["jpg"]["url"]))
    return "data:image/jpeg;base64,"+base64.b64encode(f.read_bytes()).decode()
with c.ThreadPoolExecutor(5) as p: src=dict(zip(PH,p.map(get,PH)))
JS=r"""async src=>{
 const N=1024,out={};let sd=7;const R=()=>{sd=(sd*1664525+1013904223)>>>0;return sd/4294967296};
 const put=(h,b,k,q)=>{const c=document.createElement('canvas');c.width=N*3;c.height=N;const x=c.getContext('2d'),d=x.createImageData(N*3,N),D=d.data;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const g=(a,v)=>{const o=(j*N*3+a*N+i)*4;D[o]=D[o+1]=D[o+2]=Math.max(0,Math.min(255,v));D[o+3]=255},A=(I,J)=>h[((J+N)%N)*N+(I+N)%N];g(0,128+(A(i-1,j)-A(i+1,j))*k);g(1,128-(A(i,j-1)-A(i,j+1))*k);g(2,b[j*N+i])}x.putImageData(d,0,0);return c.toDataURL('image/jpeg',q)};
 const noise=(cells)=>{const g=Array.from({length:cells*cells},R),o=new Float32Array(N*N);for(let j=0;j<N;j++){const y=j*cells/N,b=y|0,v=y-b,V=v*v*(3-2*v);for(let i=0;i<N;i++){const x=i*cells/N,a=x|0,q=x-a,U=q*q*(3-2*q),p=(m,n)=>g[(n%cells)*cells+m%cells];o[j*N+i]=(p(a,b)*(1-U)+p(a+1,b)*U)*(1-V)+(p(a,b+1)*(1-U)+p(a+1,b+1)*U)*V}}return o};
 // рябь: узкий пучок волн поперёк ветра. Сумма даёт длинные гребни, которые сами сливаются и ветвятся; профиль: пологий склон к ветру, крутой под ветер
 const W=[];while(W.length<46){const ky=Math.round(26+(R()+R()-1)*7),kx=Math.round((R()+R()+R()-1.5)*7);W.push([kx,ky,R()*6.283,.5+R()*.5])}
 const re=new Float32Array(N*N),im=new Float32Array(N*N);for(const [kx,ky,f,a] of W){const dc=Math.cos(6.28318*kx/N),ds=Math.sin(6.28318*kx/N);for(let j=0;j<N;j++){let t=6.28318*ky*j/N+f,c=Math.cos(t)*a,s=Math.sin(t)*a;for(let i=0;i<N;i++){const n=j*N+i;re[n]+=c;im[n]+=s;const q=c*dc-s*ds;s=s*dc+c*ds;c=q}}}
 const n1=noise(9),n2=noise(64),n3=noise(200),n4=noise(400),h=new Float32Array(N*N),b=new Float32Array(N*N),h2=new Float32Array(N*N),b2=new Float32Array(N*N);let m=0;for(let n=0;n<N*N;n++)m+=Math.hypot(re[n],im[n]);m/=N*N;
 for(let n=0;n<N*N;n++){let t=(Math.atan2(im[n],re[n])/6.28318+1)%1;const A=Math.min(1,Math.hypot(re[n],im[n])/m*1.15),up=.70,x=t<up?t/up:1-(t-up)/(1-up),p=x*x*(3-2*x)*.75+x*.25;
  const g=R(),gr=(g-.5)*30+(R()<.03?-46:0)+(R()<.025?40:0);
  h[n]=p*A*(.72+.5*n1[n])*5.2+(n2[n]-.5)*.5+(n3[n]-.5)*.35+(R()-.5)*.16;b[n]=124+(p-.45)*20*A+(n2[n]-.5)*12+gr;
  h2[n]=(n2[n]-.5)*2.2+(n3[n]-.5)*1.5+(n4[n]-.5)*.8+(R()-.5)*.35+Math.max(0,n3[n]-.78)*5;b2[n]=126+(n2[n]-.5)*16+(n3[n]-.5)*20+gr*1.05}
 out.ripple=put(h,b,95,.84);out.loose=put(h2,b2,62,.82);
 for(const k in src){const im=new Image();im.src=src[k];await im.decode();const c=document.createElement('canvas');c.width=c.height=512;c.getContext('2d').drawImage(im,0,0,512,512);out[k]=c.toDataURL('image/jpeg',.8)}
 return out}"""
with sync_playwright() as p:
    b=p.chromium.launch(); g=b.new_page(); r=g.evaluate(JS,src); b.close()
f=root/"js/assets.js"; s=f.read_text(encoding="utf8")
for k in ("ripple","loose"):
    s,n=re.subn(r'("?%s"?\s*:\s*)"data:image/jpeg;base64,[^"]+"'%k,lambda m:m[1]+'"'+r[k]+'"',s); assert n==1,k
s=re.sub(r'\nAssets\.photo = .*','',s).rstrip()+"\nAssets.photo = "+json.dumps({k:r[k] for k in PH})+";\n"
f.write_text(s,encoding="utf8",newline=""); print({k:len(v)//1024 for k,v in r.items()})
for k,v in r.items(): (tmp/("o_"+k+".jpg")).write_bytes(base64.b64decode(v.split(",")[1]))
