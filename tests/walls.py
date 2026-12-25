# столкновения: игрок ходит, прыгает и летает у каждой находки и руины, в подземельях и у магазина. Тело не должно оказаться в камне. python tests/walls.py [часть] [частей]
import pathlib,sys
from playwright.sync_api import sync_playwright
R=(pathlib.Path(__file__).resolve().parents[1]/"index.html").as_uri(); K,N=(int(sys.argv[1]),int(sys.argv[2])) if len(sys.argv)>2 else (0,1)
JS="""async ([id,secs,fly])=>{ const G=GAME,C=Core,P=G.P,S=G.s,f=id==='shop'?{x:C.SHOP.x,z:C.SHOP.z,r:7}:C.ALL.find(q=>q.id===id.replace('*','')),deep=id.endsWith('*'); let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 S.up.fly=fly?C.UPS.find(u=>u.id==='fly').max:0; P.in=null;
 if(!deep&&id!=='shop')for(let n=0;n<S.h.length;n++){const x=n%C.G*C.CELL-C.HALF,z=(n/C.G|0)*C.CELL-C.HALF;if(Math.hypot(x-f.x,z-f.z)<f.r+3)S.h[n]=Math.min(S.h[n],0.3+0.9*(1+Math.sin(x*1.3)*Math.sin(z*1.1)));}
 G.place([f.x,f.z+f.r+2,0,0]); for(let i=0;i<200&&id!=='shop'&&!(G.FN[f.id].g&&G.FN[f.id].v);i++)await new Promise(r=>setTimeout(r,30));
 const spots=[]; let D=null; if(deep){ S.door[f.id]=1; for(let i=0;i<400&&!Deep.ready(f);i++){await new Promise(r=>setTimeout(r,30));G.caves(0.03);} D=Deep.grid(f); }
 const start=()=>{ for(let k=0;k<400;k++){ if(deep){ const i=rnd()*D.X|0,j=rnd()*D.Y|0,l=rnd()*D.Z|0; if(!D.d[(l*D.Y+j)*D.X+i])continue; const x=f.x+D.o[0]+(i+.5)*(D.sx||0.3),z=f.z+D.o[2]+(l+.5)*(D.sx||0.3),y=G.FN[f.id].y+D.o[1]+j*(D.sy||0.3); P.in=f; const h=G.gy(x,z,y); if(!isFinite(h)||Math.abs(h-y)>2||G.clog(x,z,h))continue; P.x=x;P.z=z;P.y=h; } else { const a=rnd()*6.28,r=Math.sqrt(rnd())*(f.r+2); P.in=null; P.x=f.x+Math.cos(a)*r; P.z=f.z+Math.sin(a)*r; P.y=G.gy(P.x,P.z,C.surf(S,P.x,P.z)); if(G.clog(P.x,P.z,P.y))continue; } P.vx=P.vz=P.vy=0; P.gr=true; return true; } return false; };
 let bad=0,deepBad=0,steps=0,runs=0,ex=null,jump=0,fell=0,trap=0; const dt=1/60; const t0=performance.now();
 while(performance.now()-t0<secs*1000){ if(!start())break; runs++; let lx=P.x,lz=P.z,far=0; for(let i=0;i<900;i++){ if(i%45===0){P.yaw=rnd()*6.28;G.key.KeyW=rnd()<0.9;G.key.ShiftLeft=rnd()<0.5;} G.key.Space=fly?rnd()<0.8:i%50<2; const px=P.x,py=P.y,pz=P.z; G.walk(dt); steps++; far=Math.max(far,Math.hypot(P.x-lx,P.z-lz));
   const c=G.clog(P.x,P.z,P.y); if(c){bad++; if(c>1)deepBad++; if(!ex)ex=[P.x-f.x,P.y-(G.FN[f.id]?G.FN[f.id].y:0),P.z-f.z,c].map(v=>+v.toFixed(2));} if(Math.hypot(P.x-px,P.z-pz)>0.6)jump++; if(P.y<-80||!isFinite(P.y))fell++; } if(far<0.3)trap++; }
 for(const k in G.key)G.key[k]=false; P.in=null; return {id,runs,steps,bad,deepBad,jump,fell,trap,ex}; }"""
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome",headless=True,args=["--use-angle=d3d11","--ignore-gpu-blocklist"]); g=b.new_page(viewport={"width":480,"height":270}); g.on("pageerror",lambda e:print("ОШИБКА",e))
    g.goto(R); g.wait_for_function("window.GAME",timeout=60000); g.click("#vb"); g.wait_for_timeout(400)
    ids=g.evaluate("['shop',...Core.ALL.map(f=>f.id),...Core.RUINS.map(f=>f.id+'*')]"); tot=0
    for i in ids[K::N]:
        for fly in (0,1):
            if fly and i.endswith("*"): continue
            r=g.evaluate(JS,[i,1.0,fly]); tot+=r["bad"]; print("летает" if fly else "ходит",*[f"{k}={v}" for k,v in r.items()],flush=True)
    print("в камне шагов всего:",tot); b.close()
