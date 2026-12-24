"""Подгрузка: пробежка через всю пустыню. Кусков в памяти столько же, находки приходят и уходят, рывков нет."""
import pathlib,sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome",args=["--use-angle=d3d11","--ignore-gpu-blocklist"]); g=b.new_page(viewport={"width":1280,"height":720}); er=[]; g.on("pageerror",lambda e:er.append(str(e)[:300])); g.goto((root/"index.html").as_uri()); g.wait_for_function("window.GAME",timeout=30000); g.mouse.move(640,360)
    r=g.evaluate("""async()=>{GAME.noLock();GAME.resume();GAME.place([0,176,0,-.15]);const w=n=>new Promise(r=>setTimeout(r,n));await w(800);const X=GAME.X,m0=X.stat(),t=[];let mx=0,geo=0,l=performance.now(),T0=l,n=0;
    await new Promise(r=>{(function f(){const a=performance.now();t.push(a-l);l=a;GAME.P.z-=(t[t.length-1]/1000)*9;const s=X.stat();mx=Math.max(mx,s.chunks);geo=Math.max(geo,X.R.info.memory.geometries);n++;GAME.P.z>32?requestAnimationFrame(f):r()})()});
    const d=performance.now()-T0;t.sort((a,b)=>a-b);return {'кусков в начале':m0.chunks,'кусков максимум':mx,'сеток максимум':geo,'кадров/с':Math.round(n/d*1000),'обычный кадр мс':Math.round(t[n>>1]),'1% худших мс':Math.round(t[Math.floor(n*.99)]),'худший мс':Math.round(t[n-1]),'чёткость':+X.q.toFixed(2),'лёгкий':X.LOW,'gpu':X.gpu.slice(0,50)}}"""); print(r); print("ошибки",er); g.screenshot(path=str(root/"tests/shots/stream.png")); b.close()
