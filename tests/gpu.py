import pathlib,sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
with sync_playwright() as p:                                # окно за краем экрана: только так доступна настоящая видеокарта
    b=p.chromium.launch(channel="msedge",headless=False,args=["--window-position=-3000,-3000","--window-size=1920,1080","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding","--disable-features=CalculateNativeWinOcclusion"]); g=b.new_page(viewport={"width":1920,"height":1000}); g.goto((root/"index.html").as_uri()); g.wait_for_function("window.GAME",timeout=20000)
    print(g.evaluate("(()=>{const g=GAME.X.R.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()"))
    F="new Promise(r=>{let n=0,t=performance.now();(function f(){if(++n<150)requestAnimationFrame(f);else r(Math.round(150000/(performance.now()-t)))})()})"
    g.evaluate("GAME.noLock();GAME.resume()"); print("fps начало",g.evaluate(F)); g.evaluate("GAME.s.help=[30,30,30,30];GAME.s.tool=7;GAME.s.up.bag=24;GAME.equip();GAME.P.pitch=-.3;GAME.inp.dig=true"); print("fps под нагрузкой",g.evaluate(F),"качество",g.evaluate("GAME.X.q")); g.screenshot(path=str(root/"tests/shots/gpu.png")); b.close()
