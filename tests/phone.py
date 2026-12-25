# телефон: три экрана, продажа и копание вторым пальцем при занятом джойстике. python tests/phone.py [l|s|p]
import pathlib,sys
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]; R=(ROOT/"index.html").as_uri(); SH=str(ROOT/"tests/shots")+"/"
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome",headless=True,args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for tag,w,h in [q for q in [("l",800,360),("s",667,320),("p",390,760)] if len(sys.argv)<2 or q[0]==sys.argv[1]]:
        c=b.new_context(viewport={"width":w,"height":h},has_touch=True,is_mobile=True,device_scale_factor=2); g=c.new_page(); g.set_default_timeout(8000); er=[]; g.on("pageerror",lambda e:er.append(str(e)))
        g.goto(R,wait_until="commit"); g.wait_for_selector("#veil"); g.screenshot(path=f"{SH}{tag}_load.jpg",type="jpeg")
        g.wait_for_function("window.GAME",timeout=60000); g.wait_for_timeout(500); g.screenshot(path=f"{SH}{tag}_veil.jpg",type="jpeg")
        g.tap("#vb"); g.wait_for_timeout(1300); print(tag,"просьба повернуть:",g.is_visible("#turn"))
        if g.is_visible("#turn"): g.screenshot(path=f"{SH}{tag}_turn.jpg",type="jpeg"); g.tap("#turnGo"); g.wait_for_timeout(300)
        cd=c.new_cdp_session(g)
        def T(t,pts): cd.send("Input.dispatchTouchEvent",{"type":t,"touchPoints":[{"x":x,"y":y,"id":i} for i,x,y in pts]})
        def mid(q): r=g.locator(q).bounding_box(); return r["x"]+r["width"]/2,r["y"]+r["height"]/2
        g.evaluate("GAME.place([Core.SHOP.x-3.4,Core.SHOP.z-3.6,3.14,-.2]);GAME.s.up.lantern=1;GAME.s.bag=5;GAME.s.bagV=50;window.LOG=[];for(const n of ['pointerdown','pointerup','pointercancel'])addEventListener(n,e=>LOG.push(n.slice(7)+e.pointerId+(e.target.id||'')),true)"); g.wait_for_timeout(600); g.screenshot(path=f"{SH}{tag}_play.jpg",type="jpeg")
        g.evaluate("GAME.s.up.fly=1;GAME.s.up.courier=1"); g.wait_for_timeout(500); g.screenshot(path=f"{SH}{tag}_all.jpg",type="jpeg")
        print(tag,"наложения:",g.evaluate("""()=>{const I=["top","prog","bag","joy","tSet","tDig","tSell","tShop","tLamp","tFly","hint","fps"],B=I.map(i=>[i,document.getElementById(i).getBoundingClientRect()]).filter(q=>q[1].width&&q[1].height),o=[];for(let a=0;a<B.length;a++)for(let b=a+1;b<B.length;b++){const[p,q]=[B[a][1],B[b][1]],x=Math.min(p.right,q.right)-Math.max(p.left,q.left),y=Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top);if(x>3&&y>3)o.push(B[a][0]+"x"+B[b][0]+" "+Math.round(x)+"/"+Math.round(y))}return o}""")); g.evaluate("GAME.s.up.courier=0")
        J=(1,w*.2,h*.7); J2=(1,w*.2+25,h*.7)
        T("touchStart",[J]); T("touchMove",[J2]); g.wait_for_timeout(100); jx=g.evaluate("GAME.inp.jx"); m0=g.evaluate("[GAME.s.money,GAME.s.bag,!document.querySelector(\"#tSell\").hidden]")
        x,y=mid("#tSell"); T("touchStart",[J2,(2,x,y)]); T("touchEnd",[(2,x,y)]); g.wait_for_timeout(150)
        print(tag,"джойстик",jx,"->",g.evaluate("GAME.inp.jx"),"мешок",g.evaluate("GAME.s.bag"),"деньги",m0,"->",g.evaluate("GAME.s.money"))
        x,y=mid("#tDig"); T("touchStart",[J2,(2,x,y)]); g.wait_for_timeout(50); print(tag,"копает на ходу",g.evaluate("GAME.inp.dig")); T("touchEnd",[(2,x,y)])
        g.evaluate("GAME.place([Core.SHOP.x-3.4,Core.SHOP.z-3.6,3.14,-.2])"); g.wait_for_timeout(300)
        x,y=mid("#tShop"); T("touchStart",[J2,(2,x,y)]); T("touchEnd",[(2,x,y)]); g.wait_for_timeout(900); print(tag,"магазин открыт",g.is_visible("#shop")); print(tag,g.evaluate("LOG.join(' ')")); T("touchEnd",[J2]); g.wait_for_timeout(300); g.screenshot(path=f"{SH}{tag}_shop.jpg",type="jpeg")
        g.tap("#sx"); g.wait_for_timeout(300)
        # обычное одиночное нажатие срабатывает ровно один раз
        g.evaluate("GAME.place([Core.SHOP.x-3.4,Core.SHOP.z-3.6,3.14,-.2])"); g.wait_for_timeout(400); g.tap("#tSet"); g.wait_for_timeout(500); print(tag,"настройки",g.is_visible("#dlg"),"ошибки",er); c.close()
    b.close()
