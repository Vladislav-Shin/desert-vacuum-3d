# магазин не дёргается, пока растут деньги: меряем места всех кнопок и строк. python tests/shopui.py
import pathlib,sys
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]; R=(ROOT/"index.html").as_uri(); SH=str(ROOT/"tests/shots")+"/"
JS="""([tab,many])=>{const G=GAME,S=G.s,L=document.getElementById('list');document.querySelectorAll('#tabs button')[tab].click();const mb=document.querySelectorAll('#many button')[many];if(mb&&mb.offsetWidth)mb.click();
const snap=()=>{const o={},r=(n,e)=>{if(!e||!e.offsetWidth)return;const b=e.getBoundingClientRect();o[n]=[b.left,b.top,b.width,b.height].map(v=>Math.round(v*2)/2).join()};for(const i of['smoney:0','tabs','bar','sgoal','sbuy','many','list','sx'])if(!i.includes(':'))r(i,document.getElementById(i));document.querySelectorAll('#tabs button').forEach((e,i)=>{r('tab'+i,e);const q=document.createRange();q.selectNode(e.firstChild);const b=q.getBoundingClientRect();o['tabtext'+i]=[b.left,b.top].map(Math.round).join()});document.querySelectorAll('#list .it').forEach((e,i)=>{r('row'+i,e);r('buy'+i,e.querySelector('.buy'));r('txt'+i,e.querySelector('h3'))});return o};
const bad={},cut={};let a=null,n=0;const V=[];for(let e=0;e<8;e+=.043)V.push(10**e*1.0137);for(const v of V){S.money=v;G.draw();n++;const b=snap();if(a)for(const k in b)if(k in a&&a[k]!==b[k])bad[k]=(bad[k]||0)+1;a=b;document.querySelectorAll('#shop .buy,#smoney,#sinc,#tabs button').forEach(e=>{if(e.offsetWidth&&(e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'))cut[(e.id||'buy')]=e.textContent})}return[Object.entries(bad).map(q=>q.join(' ')).join(', '),JSON.stringify(cut)]}"""
bad=0
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome",headless=True,args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for tag,w,h,t in [("d",1280,720,0),("l",800,360,1),("s",667,320,1),("p",390,760,1)]:
        c=b.new_context(viewport={"width":w,"height":h},has_touch=bool(t),is_mobile=bool(t),device_scale_factor=1.5 if t else 1); g=c.new_page(); er=[]; g.on("pageerror",lambda e:er.append(str(e)))
        g.goto(R); g.wait_for_function("window.GAME",timeout=60000); g.click("#vb"); g.wait_for_timeout(900)
        if t: g.evaluate("document.body.classList.add('tch')")
        if g.is_visible("#turn"): g.tap("#turnGo"); g.wait_for_timeout(300)
        g.evaluate("GAME.s.tool=2;GAME.s.help[0]=6;GAME.s.help[1]=2;GAME.s.bag=20;GAME.s.bagV=20;GAME.s.money=4200;GAME.equip();GAME.place([Core.SHOP.x-3.4,Core.SHOP.z-3.6,3.14,-.2])"); g.wait_for_timeout(400); g.keyboard.press("KeyE"); g.wait_for_timeout(1500)
        for i in range(5):
            for m in (0,1,2) if i<3 else (0,):
                r=g.evaluate(JS,[i,m]); 
                if r[0] or r[1]!="{}": bad+=1; print(tag,"вкладка",i,"режим",m,"| прыгает:",r[0] or "нет","| не влезло:",r[1])
            g.evaluate("GAME.s.money=4200;document.querySelectorAll('#many button')[0].click()"); g.wait_for_timeout(700); g.screenshot(path=f"{SH}shop_{tag}{i}.jpg",type="jpeg")
        print(tag,"ошибки",er); c.close()
    b.close()
print("дёрганий",bad)
