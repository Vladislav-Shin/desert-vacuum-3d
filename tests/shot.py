import sys,time,pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
JS=lambda f:(root/'tests'/f)
with sync_playwright() as p:
    b=p.chromium.launch(channel="msedge",args=["--headless=new","--force_high_performance_gpu","--use-angle=d3d11","--enable-gpu","--ignore-gpu-blocklist","--allow-file-access-from-files"])
    pg=b.new_page(viewport={"width":960,"height":560}); er=[]
    pg.on("console",lambda m:er.append(m.text[:900]) if m.type in("error","warning") else None); pg.on("pageerror",lambda e:er.append("PAGE "+str(e)[:600]))
    t=time.time(); pg.goto((root/"index.html").as_uri()); 
    try: pg.wait_for_function("window.GAME",timeout=25000)
    except Exception as e: print("не стартовала",pg.inner_text("#vp"))
    print("старт",round(time.time()-t,1)); 
    print(pg.evaluate("(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)})()"))
    out=root/"tests"/"shots"; out.mkdir(exist_ok=True)
    pg.evaluate("GAME.noLock();GAME.resume()"); 
    for name,js,w in eval(open(sys.argv[1],encoding='utf8').read()):
        pg.evaluate(js+';0'); pg.wait_for_timeout(w); pg.screenshot(path=str(out/f"{name}.png"))
    print("fps",pg.evaluate("new Promise(r=>{let n=0,t=performance.now();(function f(){if(++n<60)requestAnimationFrame(f);else r(60000/(performance.now()-t))})()})"),"кач.",pg.evaluate("GAME.X.q"),pg.evaluate("JSON.stringify(GAME.X.R.info.render)"))
    print("\n".join(dict.fromkeys(er))[:3500]); b.close()
