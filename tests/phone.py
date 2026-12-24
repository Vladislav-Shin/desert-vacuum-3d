import pathlib
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=d3d11","--ignore-gpu-blocklist"]); c=b.new_context(viewport={"width":390,"height":760},has_touch=True,is_mobile=True); g=c.new_page(); er=[]; g.on("pageerror",lambda e:er.append(str(e)))
    g.goto((root/"index.html").as_uri()); g.wait_for_function("window.GAME",timeout=40000); g.wait_for_timeout(500); g.screenshot(path=str(root/"tests/shots/ph0.png")); g.tap("#vb"); g.wait_for_timeout(700); g.evaluate("GAME.P.pitch=-.6")
    g.dispatch_event("#tDig","pointerdown",{"pointerId":5,"clientX":320,"clientY":650,"pointerType":"touch"}); g.wait_for_timeout(2500); print("кг с телефона",g.evaluate("GAME.s.kg")); g.screenshot(path=str(root/"tests/shots/ph1.png")); g.dispatch_event("#tDig","pointerup",{"pointerId":5,"pointerType":"touch"}); g.evaluate("GAME.place([Core.SHOP.x+1,Core.SHOP.z-6,3.14,-.05])"); g.wait_for_timeout(600); g.tap("#tShop"); g.wait_for_timeout(1200); g.screenshot(path=str(root/"tests/shots/ph2.png")); print("ошибки",er); b.close()
