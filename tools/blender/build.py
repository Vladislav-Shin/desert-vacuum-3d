"""Всё сразу: снять модели из игры, обработать в Blender в несколько процессов, собрать js/baked.js.
python build.py ПАПКА [путь к blender.exe]"""
import sys, json, base64, pathlib, subprocess, glob
here = pathlib.Path(__file__).resolve().parent; out = pathlib.Path(sys.argv[1]); exe = sys.argv[2] if len(sys.argv) > 2 else sorted(glob.glob("C:/Program Files/Blender Foundation/*/blender.exe"))[-1]
subprocess.run([sys.executable, str(here / "export.py"), str(out)], check=True)
mods = json.loads((out / "models.json").read_text()); mods.sort(key=lambda m: -sum(len(x["ix"]) for x in m["meshes"])); N = 5; parts = [[] for _ in range(N)]; load = [0] * N
for m in mods: k = load.index(min(load)); parts[k].append(m["key"]); load[k] += 40000 + sum(len(x["ix"]) for x in m["meshes"])
ps = [subprocess.Popen([exe, "-b", "--factory-startup", "-P", str(here / "bake.py"), "--", str(out), str(out / f"part{i}.js"), ",".join(p)], stdout=open(out / f"part{i}.log", "w"), stderr=subprocess.STDOUT) for i, p in enumerate(parts)]
for p in ps: p.wait()
M = {}; blob = bytearray()
for i in range(N):
    t = (out / f"part{i}.js").read_text(encoding="utf8"); d = json.loads(t[t.index("=") + 1:].rstrip().rstrip(";")); 
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob += base64.b64decode(d["d"])
    for k, L in d["m"].items():
        for e in L:
            for j in (3, 4, 5, 6): e[j] += o
        M[k] = L
(here.parents[1] / "js" / "baked.js").write_text("/* Собрано tools/blender/build.py: геометрия моделей после Blender */\nAssets.baked=" + json.dumps({"m": M, "d": base64.b64encode(bytes(blob)).decode()}, separators=(",", ":")) + ";\n", encoding="utf8", newline="\n")
print("моделей", len(M), "треугольников", sum(e[2] // 3 for L in M.values() for e in L), "КБ", len(blob) // 1024)
