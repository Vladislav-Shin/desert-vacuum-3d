"""Шаг 2, внутри Blender: blender -b --factory-startup -P bake.py -- ПАПКА ../../js/baked.js [ключ,ключ]
Скругляет острые кромки, упрощает лишнее, запекает тени в стыках и потёртости на кромках."""
import bpy, bmesh, sys, json, base64, math, pathlib, time
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
a = sys.argv[sys.argv.index("--") + 1:]; src = pathlib.Path(a[0]); out = pathlib.Path(a[1]); only = a[2].split(",") if len(a) > 2 else None
data = json.loads((src / "models.json").read_text()); t0 = time.time()
BUD = {"tool": 10500, "mach": 11000, "find": 11000, "small": 1600}           # треугольников на модель
N = 56; DIR = []
for i in range(N):                                                           # лучи по полусфере, гуще к нормали
    z = math.sqrt(1 - (i + 0.5) / N); r = math.sqrt(1 - z * z); f = i * 2.399963; DIR.append((math.cos(f) * r, math.sin(f) * r, z))
def mesh_of(m, diag):
    P = np.frombuffer(base64.b64decode(m["p"]), np.float32).reshape(-1, 3); I = np.frombuffer(base64.b64decode(m["ix"]), np.uint32).reshape(-1, 3)
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in P.tolist()]
    for t in I.tolist():
        if len(set(t)) == 3:
            try: bm.faces.new([vs[k] for k in t])
            except ValueError: pass
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=diag * 1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges[:], dist=diag * 1e-6)
    lone = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=lone, context="VERTS")
    return bm
def scale_of(m): return Matrix([m["m"][i::4] for i in range(4)])
res = []; blob = bytearray(); total = 0
for mod in data:
    if only and mod["key"] not in only: continue
    kind = mod["key"].split(":")[0]; W = [scale_of(m) for m in mod["meshes"]]; pts = []
    if not W: continue
    for m, w in zip(mod["meshes"], W):
        P = np.frombuffer(base64.b64decode(m["p"]), np.float32).reshape(-1, 3); M = np.array(w); pts.append(P @ M[:3, :3].T + M[:3, 3])
    al = np.concatenate(pts); diag = float(np.linalg.norm(al.max(0) - al.min(0))); objs = []; tri = 0
    for m, w in zip(mod["meshes"], W):
        sc = w.to_scale(); s = max(1e-6, sum(sc) / 3); bm = mesh_of(m, diag / s); me = bpy.data.meshes.new("m"); 
        bmesh.ops.join_triangles(bm, faces=bm.faces[:], angle_face_threshold=0.02, angle_shape_threshold=3.0, cmp_seam=False, cmp_sharp=False, cmp_uvs=False, cmp_vcols=False, cmp_materials=False)
        bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new("m", me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
        hard = sum(1 for e in me.edges) ; b = ob.modifiers.new("b", "BEVEL"); b.width = diag * (0.0022 if kind != "small" else 0.006) / s; b.segments = 1; b.limit_method = "ANGLE"; b.angle_limit = math.radians(50); b.use_clamp_overlap = True
        t = ob.modifiers.new("t", "TRIANGULATE"); dg = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(dg); nm = bpy.data.meshes.new_from_object(ev); ob.modifiers.clear(); ob.data = nm; objs.append((ob, m, w)); tri += len(nm.polygons)
    k = min(1.0, BUD[kind] / max(1, tri))
    if k < 0.98:
        for ob, m, w in objs:
            if len(ob.data.polygons) < 60: continue
            d = ob.modifiers.new("d", "DECIMATE"); d.ratio = k; d.use_collapse_triangulate = True; ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); ob.data = bpy.data.meshes.new_from_object(ev); ob.modifiers.clear()
    # всё вместе в мировых координатах для лучей
    V = []; F = []
    for ob, m, w in objs:
        o = len(V); V += [w @ v.co for v in ob.data.vertices]; F += [tuple(o + i for i in p.vertices) for p in ob.data.polygons]
    tree = BVHTree.FromPolygons(V, F); far = min(diag * 0.22, 0.75); eps = diag * 6e-4; ms = []
    for ob, m, w in objs:
        bm = bmesh.new(); bm.from_mesh(ob.data)
        # длинные грани дробим: тени в стыках нужны вершины
        for _ in range(3):
            L = diag * 0.13; e = [e for e in bm.edges if (w.to_3x3() @ (e.verts[1].co - e.verts[0].co)).length > L]
            if not e or len(bm.faces) + len(e) * 2 > max(900, BUD[kind] * 0.8): break
            bmesh.ops.subdivide_edges(bm, edges=e, cuts=1); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
        bm.normal_update(); bm.verts.index_update(); wear = {}
        for v in bm.verts:
            c = [e.calc_face_angle_signed(0) for e in v.link_edges if len(e.link_faces) == 2]; hi = max(c, default=0); wear[v.index] = min(1, max(0, (hi - 0.45) / 0.55))
        # острые углы разделяем, гладкие оставляем общими
        split = [e for e in bm.edges if len(e.link_faces) == 2 and abs(e.calc_face_angle(0)) > math.radians(56)]; lay = bm.verts.layers.float.new("w")
        for v in bm.verts: v[lay] = wear[v.index]
        if split: bmesh.ops.split_edges(bm, edges=split)
        bm.verts.index_update(); n3 = w.to_3x3().inverted_safe().transposed(); det = w.determinant() < 0; P = []; NN = []; E = []
        for v in bm.verts:
            n = Vector((0, 0, 0))
            for f in v.link_faces: n += f.normal * f.calc_area() * 1.0                 # нормали по площади: плоскости остаются плоскими
            if n.length < 1e-12: n = v.normal.copy() if v.normal.length else Vector((0, 1, 0))
            n.normalize(); wn = (n3 @ n).normalized(); p = w @ v.co; t = wn.orthogonal().normalized(); bt = wn.cross(t); hit = 0.0
            def cast(sg):
                h = 0.0
                for x, y, z in DIR:
                    d = t * x + bt * y + wn * (z * sg); r = tree.ray_cast(p + wn * (eps * sg), d, far)
                    if r[0] is not None: h += 1 - (r[3] / far) ** 0.7
                return h / N
            hit = cast(1)
            if m["two"]: hit = min(hit, cast(-1))
            P.append(tuple(v.co)); NN.append(tuple(n)); E.append((min(255, int(hit * 255 * 1.25)), int(v[lay] * 255)))
        I = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
        P = np.array(P, np.float32); lo = P.min(0); hi = P.max(0); sz = np.maximum(hi - lo, 1e-6); q = np.round((P - lo) / sz * 65535).astype(np.uint16); nn = np.round(np.array(NN) * 127).astype(np.int8); e = np.array(E, np.uint8); big = len(P) > 65535; I = np.array(I, np.uint32 if big else np.uint16)
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob += I.tobytes()
        while len(blob) % 2: blob.append(0)
        op = len(blob); blob += q.tobytes(); on = len(blob); blob += nn.tobytes(); oe = len(blob); blob += e.tobytes()
        ms.append([m["n"], len(P), I.size, o, op, on, oe, [round(float(x), 6) for x in lo], [round(float(x), 6) for x in sz]]); total += len(I)
    res.append((mod["key"], ms)); print(mod["key"], "было", sum(len(base64.b64decode(m["ix"])) // 12 for m in mod["meshes"]), "стало", sum(x[2] // 3 for x in ms), round(time.time() - t0), "с", flush=True)
    for ob, m, w in objs: bpy.data.objects.remove(ob)
out.write_text("/* Собрано tools/blender: геометрия моделей после Blender */\nAssets.baked=" + json.dumps({"m": dict(res), "d": base64.b64encode(bytes(blob)).decode()}, separators=(",", ":")) + ";\n", encoding="utf8"); print("ИТОГО", total, "треугольников,", len(blob) // 1024, "КБ")
