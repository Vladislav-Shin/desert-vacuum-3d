/* Свет, небо, материалы и песок.
   Песок: вложенные сетки вокруг игрока, каждая вдвое крупнее прошлой, и участок с ячейкой 3-5 см под ногами. Стыки между ними совпадают точно. */
const Gfx = (() => {
  const T = THREE, C = Core, cv = document.getElementById("cv"), QK = "desert3d.quality"; let want = "auto"; try { want = localStorage.getItem(QK) || "auto"; } catch {}
  const probe = (() => { try { const g = document.createElement("canvas").getContext("webgl2"), e = g.getExtension("WEBGL_debug_renderer_info"), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); const x = g.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); return n; } catch { return ""; } })();
  const SOFT = /basic render|swiftshader|llvmpipe|software|warp/i.test(probe), WEAK = SOFT || /mali|adreno|powervr|intel.*(hd|uhd) graphics|apple gpu/i.test(probe) || matchMedia("(pointer:coarse)").matches, LOW = want === "low" || (want !== "high" && WEAK);
  const R = new T.WebGLRenderer({ canvas: cv, antialias: !LOW, powerPreference: "high-performance" });
  R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 0.8; R.shadowMap.enabled = true; R.shadowMap.type = LOW ? T.BasicShadowMap : T.PCFSoftShadowMap; R.autoClear = false; R.info.autoReset = false;
  const scene = new T.Scene(), fp = new T.Scene(), cam = new T.PerspectiveCamera(66, 1, 0.05, 1200);
  /* ---- шум считается один раз в текстуру: R крупный, G мелкий, B зерно, A редкие крупинки ---- */
  const NS = 512, NT = (() => {
    const d = new Uint8Array(NS * NS * 4), lay = (cells, seed) => { const g = new Float32Array(cells * cells), o = new Float32Array(NS * NS), k = cells / NS; for (let i = 0; i < g.length; i++) g[i] = C.hash(i + seed, seed * 7 + 3); for (let j = 0; j < NS; j++) { const y = j * k, b = y | 0, v = y - b, vv = v * v * (3 - 2 * v), r0 = b * cells, r1 = (b + 1) % cells * cells; for (let i = 0; i < NS; i++) { const x = i * k, a = x | 0, u = x - a, uu = u * u * (3 - 2 * u), a1 = (a + 1) % cells, p = g[r0 + a], q = g[r0 + a1], r = g[r1 + a], t = g[r1 + a1]; o[j * NS + i] = p + (q - p) * uu + (r - p + (p - q - r + t) * uu) * vv; } } return o; };
    const a = lay(16, 1), b = lay(32, 2), c = lay(64, 3), e = lay(128, 4), f = lay(256, 5); for (let i = 0; i < NS * NS; i++) { d[i * 4] = (a[i] * 0.5 + b[i] * 0.27 + c[i] * 0.15 + e[i] * 0.08) * 255; d[i * 4 + 1] = (c[i] * 0.5 + e[i] * 0.3 + f[i] * 0.2) * 255; d[i * 4 + 2] = Math.random() * 256; d[i * 4 + 3] = Math.random() < 0.02 ? 255 : 0; }
    return tex(new T.DataTexture(d, NS, NS)); })();
  function tex(t) { t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = LOW ? T.LinearMipmapNearestFilter : T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LOW ? 1 : 8; t.needsUpdate = true; return t; }
  /* фото песка: наклон X, наклон Y, яркость. До загрузки стоит ровная заглушка */
  function photo(src) { const u = { value: tex(new T.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1)) }, im = new Image(); im.onload = () => { const N = im.height, n = LOW ? 512 : N, c = document.createElement("canvas"); c.width = n * 3; c.height = n; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, n * 3, n); const a = [0, 1, 2].map(i => x.getImageData(i * n, 0, n, n).data), d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n * 4; i += 4) { d[i] = a[0][i]; d[i + 1] = a[1][i]; d[i + 2] = a[2][i]; d[i + 3] = 255; } u.value.dispose(); u.value = tex(new T.DataTexture(d, n, n)); }; im.src = src; return u; }
  const U = { uN: { value: NT }, uA: photo(Assets.ripple), uL: photo(Assets.loose), uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Color() }, uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uEnv: { value: 0 }, uPx: { value: 0.0016 }, uT: { value: 0 } };
  /* ---- небо ---- */
  const skyM = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: U, vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
    fragmentShader: `uniform sampler2D uN;varying vec3 vD;uniform vec3 uSun,uSunC,uTop,uHor;uniform float uEnv,uT;void main(){vec3 d=normalize(vD);float h=max(d.y,0.),s=max(dot(d,uSun),0.);
      vec3 c=mix(uHor,uTop,1.-exp(-h*4.2));c=mix(c,uTop*.72,smoothstep(.35,1.,h));c+=uSunC*(pow(s,7.)*.10+pow(s,60.)*.22+pow(s,900.)*.8)*(1.-uEnv*.6);
      if(d.y>.01){vec2 p=d.xz/(d.y+.16);float q=textureLod(uN,p*vec2(.069,.2)+uT*.00025,0.).r,w=smoothstep(.5,.86,q+.16*textureLod(uN,p*.44,0.).r)*smoothstep(.02,.22,d.y);c=mix(c,uHor*.75+uSunC*(.16+.35*pow(s,5.)),w*.55);}
      if(uEnv<.5){c+=uSunC*14.*smoothstep(.99985,.99993,s);c=mix(c,vec3(.50,.36,.22)*(uSunC*.62+uTop*.35),smoothstep(-.035,-.07,d.y));}else if(d.y<0.)c=mix(uHor,vec3(.42,.29,.17)*(uSunC*.42+uTop*.3),smoothstep(0.,-.12,d.y));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const box = new T.BoxGeometry(2, 2, 2), sky = new T.Mesh(box, skyM), skyS = new T.Scene(); sky.frustumCulled = false; sky.renderOrder = 10; scene.add(sky); const sky2 = new T.Mesh(box, skyM); sky2.frustumCulled = false; skyS.add(sky2);
  const pm = LOW ? null : new T.PMREMGenerator(R); let env = null; const hemi = new T.HemisphereLight(), hemi2 = new T.HemisphereLight(); if (LOW) { scene.add(hemi); fp.add(hemi2); }
  const sun = new T.DirectionalLight(), sun2 = new T.DirectionalLight(), SH = LOW ? 15 : 30, SM = LOW ? 1024 : 2048; scene.add(sun, sun.target); fp.add(sun2, sun2.target);
  sun.castShadow = sun2.castShadow = true; sun.shadow.mapSize.set(SM, SM); sun2.shadow.mapSize.setScalar(LOW ? 512 : 1024);
  Object.assign(sun.shadow.camera, { left: -SH, right: SH, top: SH, bottom: -SH, near: 1, far: 190 }); Object.assign(sun2.shadow.camera, { left: -0.9, right: 0.9, top: 0.9, bottom: -0.9, near: 0.1, far: 8 }); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0005; sun2.shadow.normalBias = 0.005; sun2.shadow.bias = -0.001;
  scene.fog = new T.FogExp2(0xffffff, LOW ? 0.0034 : 0.0024);
  const col = (a, b, k) => new T.Color(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  let lastClock = -9;
  function light(clock) {                        // clock 0..1: утро → день → вечер → обратно
    if (Math.abs(clock - lastClock) < 0.014) return; lastClock = clock; const a = (clock - 0.5) * 2, el = 0.17 + 0.5 * Math.cos(a * 1.45), k = C.ss(0.2, 0.6, el), az = 0.9 + a * 1.35;
    U.uSun.value.set(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
    U.uSunC.value = col([1, 0.52, 0.24], [1, 0.9, 0.76], k); U.uTop.value = col([0.17, 0.25, 0.44], [0.07, 0.2, 0.52], k); U.uHor.value = col([0.92, 0.56, 0.36], [0.73, 0.76, 0.76], k);
    for (const l of [sun, sun2]) { l.color.copy(U.uSunC.value); l.intensity = 4.65 + 0.75 * k; } scene.fog.color.copy(U.uHor.value);
    if (LOW) { for (const l of [hemi, hemi2]) { l.color.copy(U.uTop.value).lerp(U.uHor.value, 0.38); l.groundColor.setRGB(0.60, 0.43, 0.30).multiply(U.uSunC.value); l.intensity = 2.05; } return; }
    U.uEnv.value = 1; const e = pm.fromScene(skyS, 0, 0.1, 10); U.uEnv.value = 0; if (env) env.dispose(); env = e; scene.environment = fp.environment = e.texture;
  }
  /* ---- песок ---- */
  const Lit = o => LOW ? new T.MeshLambertMaterial(o) : new T.MeshStandardMaterial(Object.assign({ roughness: 0.95, metalness: 0, envMapIntensity: 0.55 }, o));
  const share = s => { for (const k of ["uN", "uA", "uL", "uRk", "uBd", "uSun", "uSunC", "uPx", "uTop"]) s.uniforms[k] = U[k]; };
  /* камень: слои песчаника с уступами, вертикальные трещины и мелкий скол. R,G наклон, B яркость, A тень в трещинах. Плитка бесшовная */
  U.uRk = { value: (() => { const n = NS, H = new Float32Array(n * n), d = new Uint8Array(n * n * 4), Z = NT.image.data, L = 13, h = (i, s) => C.hash((i % L + L) % L, s), S = C.ss, m = n - 1, V = new Float32Array(n * n), A = new Float32Array(n * n);
    const wv = (u, v, s) => { let r = 0; for (let q = 0; q < 5; q++) { const e = 1 + Math.floor(C.hash(q, s) * (2 + q * 2)), g = Math.floor((C.hash(q, s + 1) - 0.5) * (3 + q * 3)); r += Math.sin(6.2832 * (e * u + g * v + C.hash(q, s + 2))) / (1 + q * 0.7); } return r * 0.42; };   // плавный бесшовный изгиб
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, u = i / n, v = j / n, a = Z[k * 4] / 255, b = Z[k * 4 + 1] / 255, w = v * L + wv(u, v, 3) * 0.55 + (a - 0.5) * 0.7, l = Math.floor(w), f = w - l, e = S(0, 0.14 + 0.35 * h(l, 5), f), hh = h(l - 1, 11) * (1 - e) + h(l, 11) * e, q = 2 + Math.floor(h(l, 17) * 5), t = u * q + (a - 0.5) * 0.34 + wv(v, u, 9) * 0.12 + h(l, 23), c0 = Math.round(t), g = Math.abs(t - c0) / q, cr = (1 - S(0.0008, 0.006, g)) * (C.hash((c0 % q + q) % q + (l % L + L) % L * 31, 29) > 0.45 ? 1 : 0), d2 = Math.abs(wv(u, v, 21) - 0.05 + (b - 0.5) * 0.12), fi = (1 - S(0.004, 0.03, d2)) * S(0.42, 0.56, a), lip = (1 - S(0, 0.12, f)) * h(l, 41);
      H[k] = hh * 1.1 + (a - 0.5) * 1.3 + (b - 0.5) * 0.5 + (Z[k * 4 + 2] / 255 - 0.5) * 0.05 - cr * 0.3 - fi * 0.18 - lip * 0.35; A[k] = Math.min(1, cr * 0.8 + fi * 0.55 + lip * 0.7); V[k] = 0.5 + ((h(l, 53) - 0.5) * e + (h(l - 1, 53) - 0.5) * (1 - e)) * 0.4 + (a - 0.5) * 0.35 + (b - 0.5) * 0.45 + (Z[k * 4 + 2] / 255 - 0.5) * 0.12; }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = H[j * n + (i + 1 & m)] - H[j * n + (i - 1 & m)], y = H[(j + 1 & m) * n + i] - H[(j - 1 & m) * n + i]; d[k * 4] = C.clamp(128 - x * 300, 0, 255); d[k * 4 + 1] = C.clamp(128 - y * 300, 0, 255); d[k * 4 + 2] = C.clamp(V[k] * 255, 0, 255); d[k * 4 + 3] = A[k] * 255; }
    return tex(new T.DataTexture(d, n, n)); })() };
  /* дно: сухая каменистая земля. R,G наклон, B яркость, A высота: по ней последний песок остаётся в трещинах, а камешки торчат */
  U.uBd = { value: (() => { const n = NS, m = n - 1, H = new Float32Array(n * n), V = new Float32Array(n * n), d = new Uint8Array(n * n * 4), Z = NT.image.data, S = C.ss, near = (u, v, c, s) => { const a = Math.floor(u), b = Math.floor(v); let f1 = 9, f2 = 9, id = 0; for (let y = b - 1; y <= b + 1; y++) for (let x = a - 1; x <= a + 1; x++) { const X = (x + c) % c, Y = (y + c) % c, h = C.hash(X + s, Y), k = (x + 0.15 + 0.7 * h - u) ** 2 + (y + 0.15 + 0.7 * C.hash(Y + s, X + 71) - v) ** 2; if (k < f1) { f2 = f1; f1 = k; id = h; } else if (k < f2) f2 = k; } return [Math.sqrt(f1), Math.sqrt(f2), id]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, a = Z[k * 4] / 255 - 0.5, b = Z[k * 4 + 1] / 255 - 0.5, w = Z[k * 4 + 2] / 255 - 0.5, [f1, f2, id] = near(i / n * 7 + a * 0.5 + b * 0.16, j / n * 7 + b * 0.22, 7, 5), cr = 1 - S(0.015, 0.075, f2 - f1), [p1, , pd] = near(i / n * 26 + b * 0.35, j / n * 26 + a * 0.3, 26, 40), r = pd > 0.74 ? (pd - 0.62) * 1.05 : 0, st = r ? Math.sqrt(Math.max(0, 1 - (p1 / r) ** 2)) : 0;
      H[k] = 0.5 + a * 0.28 + b * 0.24 + w * 0.05 - cr * 0.34 + st * (0.18 + r * 0.5) + (id - 0.5) * 0.10; V[k] = 0.42 + (id - 0.5) * 0.16 + a * 0.3 + b * 0.36 + w * 0.16 - cr * 0.3 + (st > 0 ? 0.12 + (C.hash(pd * 1e5 | 0, 3) - 0.35) * 0.42 : 0); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i, x = H[j * n + (i + 1 & m)] - H[j * n + (i - 1 & m)], y = H[(j + 1 & m) * n + i] - H[(j - 1 & m) * n + i]; d[k * 4] = C.clamp(128 - x * 420, 0, 255); d[k * 4 + 1] = C.clamp(128 - y * 420, 0, 255); d[k * 4 + 2] = C.clamp(V[k] * 255, 0, 255); d[k * 4 + 3] = C.clamp(H[k] * 255, 0, 255); }
    return tex(new T.DataTexture(d, n, n)); })() };
  /* край карты теней гаснет плавно, а не обрывается линией */
  T.ShaderChunk.shadowmap_pars_fragment = T.ShaderChunk.shadowmap_pars_fragment.replace(/return shadow;/, "vec2 sE=abs(shadowCoord.xy-.5)*2.;return mix(shadow,1.,smoothstep(.78,.98,max(sE.x,sE.y)));");
  /* блеск: у каждой крупинки своя грань; ярко вспыхивает только та, что повернулась между солнцем и глазом. Размер крупинки растёт с расстоянием, чтобы искра была в точку экрана */
  const GLINT = "uniform float uPx;float glint(vec2 p,float ds,vec3 n,vec3 h,out vec3 r){float s=exp2(floor(log2(max(ds,.35)*uPx)));vec2 c=mod(floor(p/s),1021.);vec3 q=fract(c.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);r=fract((q.xxy+q.yzz)*q.zyx);vec3 f=normalize(n+(r-.5)*vec3(1.5,1.5,.6));return smoothstep(.988,.9988,dot(f,h))*step(" + (LOW ? ".86" : ".45") + ",r.z)*(.2+1.7*r.z*r.z);}";
  /* сетки рельефа: у точки две высоты, своя (position.y) и та, что в соседней грубой сетке (aH). К краю сетки высота, наклон и цвет плавно переходят в грубые, поэтому стык совпадает и ничего не прыгает.
     uE: игрок x, z, 1/ячейка, на сколько утопить. uB: прямоугольник, занятый более мелкой сеткой: точки внутри него уходят под неё, и щели на стыке закрыты */
  const ON = LOW ? 128 : 192, LN = LOW ? 7 : 6, TN = LOW ? 32 : 48, M1 = ON / 2 - 7, M0 = M1 - ON * 0.14;
  const MORPH = `attribute float aH;attribute vec4 aG,aS;uniform vec4 uE,uB;float mo(){vec2 e=abs(position.xz-uE.xy)*uE.z;return clamp((max(e.x,e.y)-${M0.toFixed(2)})/${(M1 - M0).toFixed(2)},0.,1.);}float dn(){vec2 h=vec2(.5/uE.z),a=step(uB.xy+h,position.xz)*step(position.xz,uB.zw-h);return a.x*a.y*uE.w;}\n`;
  function sandMat(lv) {
    const m = Lit({ vertexColors: true }); m.customProgramCacheKey = () => lv ? "sandL" : "sandP"; m.onBeforeCompile = s => { share(s); if (lv) { s.uniforms.uE = lv.uE; s.uniforms.uB = lv.uB; }
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + (lv ? MORPH : "attribute vec2 aG,aS;") + "varying vec2 vS;varying vec3 vW,vNw;")
        .replace("#include <beginnormal_vertex>", lv ? "float mk=mo();vec2 gg=mix(aG.xy,aG.zw,mk);vec3 objectNormal=normalize(vec3(gg.x,1.,gg.y));" : "vec3 objectNormal=normalize(vec3(aG.x,1.,aG.y));")
        .replace("#include <begin_vertex>", "vec3 transformed=position;vNw=objectNormal;" + (lv ? "transformed.y=mix(position.y,aH,mk);vS=mix(aS.xy,aS.zw,mk);vW=transformed;transformed.y-=dn();" : "vS=aS;vW=transformed;"));
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uN,uA,uL,uRk,uBd;uniform vec3 uSun,uSunC,uTop;varying vec2 vS;varying vec3 vW,vNw;float rk0;vec3 wN;vec2 sl;vec3 rn;vec4 gr;const mat2 RT=mat2(.76,.65,-.65,.76);" + (LOW ? "" : GLINT))
        .replace("#include <color_fragment>", `#include <color_fragment>
        float ds=length(vW-cameraPosition),ds2=min(1.,ds*.06),big=vColor.a;vec3 gX=dFdx(vW)${LOW ? "*.6" : ""},gY=dFdy(vW)${LOW ? "*.6" : ""},an=abs(vNw);
        vec2 lp=vW.xz,lx=gX.xz,ly=gY.xz;if(an.y<.8){if(an.x>an.z){lp=vW.zy;lx=gX.zy;ly=gY.zy;}else{lp=vW.xy;lx=gX.xy;ly=gY.xy;}}   // на крутой стенке рисунок ложится по стенке, а не растягивается полосами
        gr=textureGrad(uN,lp*.83,lx*.83,ly*.83);float sd=vS.x,rk=0.;const bool bed=true;vec4 bt=vec4(.5);
        if(bed){if(sd<.4){bt=textureGrad(uBd,lp*.40,lx*.40,ly*.40);rk=1.-smoothstep(.015,.06,sd+(bt.a-.5)*.11*(1.-ds2*.5)+(gr.g-.5)*.10);}}
        else{if(sd<3.)sd+=(textureGrad(uN,vW.xz*.045,gX.xz*.045,gY.xz*.045).g-.5)*min(1.6,.12+ds*.012);rk=1.-smoothstep(0.,.05+ds*.0015,sd+(gr.r-.5)*.09);}
        vec3 c=vec3(0.);rn=vec3(0.);sl=vec2(0.);float dg=0.;
        if(rk<.999){vec3 A=vec3(.502,.502,.5);${LOW ? "if(ds<90.)" : ""}A=textureGrad(uA,RT*vW.xz*.3333,RT*gX.xz*.3333,RT*gY.xz*.3333).rgb;vec3 L=vec3(.502,.502,.5);${LOW ? "if(ds<42.)" : ""}L=textureGrad(uL,lp*.71,lx*.71,ly*.71).rgb;
        dg=smoothstep(.05,.26,vS.y+(gr.g-.5)*.16);float calm=smoothstep(.30,.50,big+gr.r*.10),rip=(1.-dg)*smoothstep(.80,.94,an.y);
        vec2 a=(A.rg-.502)*vec2(1.,-1.),l=(L.rg-.502)*vec2(1.,-1.);a=a*RT;sl=a*rip*(.78*calm+.2)+l*mix(.22,.75,dg);
        c=diffuseColor.rgb*(.84+.32*big);c*=1.+(mix(L.b,A.b,rip)-.5)*mix(1.15,.7,ds2);c*=1.+(gr.b-.5)*.5*(1.-ds2);c=mix(c,c*.52,gr.a*(1.-ds2)*.75);
        c=mix(c,c*vec3(.90,.86,.82),dg*.85);}
        if(rk>.001&&bed){   // дно
        vec4 b2=textureGrad(uBd,(RT*lp)*.093+.4,(RT*lx)*.093,(RT*ly)*.093);float bv=bt.b*.8+min(b2.b,.5)*.5-.10;vec3 rc=mix(vec3(.125,.083,.057),vec3(.215,.145,.097),smoothstep(.3,.7,big+(b2.b-.5)*.5))*(.35+1.7*bv);rc=mix(rc,vec3(.19,.155,.125)*(.45+bt.b),smoothstep(.70,.86,bt.a)*.6);
        rn=vec3((bt.r-.502)*1.9+(b2.r-.502)*.8,0.,(bt.g-.502)*1.9+(b2.g-.502)*.8)*rk;c=mix(c,rc,rk);sl*=1.-rk;}
        else if(rk>.001){   // камень: рисунок двух размеров, крупность растёт с расстоянием
        float dt=(gr.r-.5)*.22,sx=step(an.z,an.x+dt),tp=step(.90+dt*.6,an.y);vec2 rp=tp>.5?vW.xz:sx>.5?vW.zy:vW.xy,rx=tp>.5?gX.xz:sx>.5?gX.zy:gX.xy,ry=tp>.5?gY.xz:sx>.5?gY.zy:gY.xy;
        float lf=clamp(log(max(ds,1.)*.22)*.8,0.,3.),l0=min(floor(lf),2.),k0=.30*exp(-1.25*l0),k1=k0*.2865,fr=smoothstep(.15,.85,lf-l0);vec4 r0=textureGrad(uRk,rp*k0,rx*k0,ry*k0),r1=textureGrad(uRk,rp*k1+.37,rx*k1,ry*k1),r2=mix(r0,r1,.35+.5*fr);
        float nr=1.-smoothstep(3.,14.,ds);if(nr>0.){vec4 r3=textureGrad(uRk,rp*1.43+.61,rx*1.43,ry*1.43);r2.rg+=(r3.rg-.502)*.75*nr;r2.b+=((r3.b-.5)*.45+(gr.b-.5)*.22)*nr;r2.a=max(r2.a,r3.a*.6*nr);}
        vec2 ss=texture2D(uN,vec2(dot(vW.xz,vec2(.0021,.0013)),vW.y*.0125)).rg;float s1=ss.x,s2=ss.y,sv=.5;${LOW ? "if(ds<110.)" : ""}sv=texture2D(uN,vec2(dot(rp,vec2(.045,0.)),vW.y*.004)).g;
        vec3 rc=mix(vec3(.30,.175,.105),vec3(.52,.345,.215),smoothstep(.34,.62,s1));rc=mix(rc,vec3(.66,.50,.345),smoothstep(.52,.68,s2)*.7);rc=mix(rc,rc*vec3(.62,.54,.50),smoothstep(.52,.72,sv)*(1.-smoothstep(.5,.85,an.y))*.75);
        rc*=(.42+1.16*r2.b)*(1.-.62*r2.a);vec2 rg=(r2.rg-.502)*2.;rn=(tp>.5?vec3(rg.x,0.,rg.y):sx>.5?vec3(0.,rg.y,rg.x):vec3(rg.x,rg.y,0.))*1.15;
        float dust=smoothstep(.74,.93,an.y+(r2.b-.5)*.35+(sv-.5)*.25)*.8;rc=mix(rc,diffuseColor.rgb*(.80+.3*r2.b),dust);rn*=1.-.6*dust;c=mix(c,rc,rk);rn*=rk;sl*=1.-rk;}
        diffuseColor.rgb=c;rk0=rk;`)
        .replace("#include <normal_fragment_maps>", "{vec3 wn=inverseTransformDirection(normal,viewMatrix);wn=normalize(wn+vec3(sl.x,0.,sl.y)*1.5+rn);wN=wn;normal=normalize((viewMatrix*vec4(wn,0.)).xyz);}")
        .replace("#include <lights_fragment_begin>", T.ShaderChunk.lights_fragment_begin.replace("vDirectionalShadowCoord[ i ] )", "vDirectionalShadowCoord[ i ]+vec4((gr.gb-.5)*vec2(8.,4.)/directionalLightShadow.shadowMapSize,0.,0.) )") + "\nreflectedLight.directDiffuse*=smoothstep(-.02,.13,dot(vNw,uSun));")   // граница тени рассыпается по песчинкам, а не идёт зубцами
        .replace(LOW ? "#no" : "#include <lights_fragment_end>", `#include <lights_fragment_end>
        {vec3 vv=normalize(vViewPosition),sd=normalize((viewMatrix*vec4(uSun,0.)).xyz),hv=normalize(sd+vv),gr3;float gds=length(vViewPosition),g1=glint(RT*lp,gds,normal,hv,gr3),near=(1.-smoothstep(1.5,7.,gds))*${LOW ? ".5" : "1."}*(1.-rk0);vec3 lit=reflectedLight.directDiffuse;
        reflectedLight.directDiffuse*=mix(1.,(.80+.34*gr3.x)*(gr3.y>.965?.5:1.),near);reflectedLight.indirectDiffuse*=mix(1.,(.84+.28*gr3.x)*(gr3.y>.965?.55:1.),near);   // кварц светлее, редкие тёмные крупинки магнетита
        float gz=pow(1.-max(dot(normal,vv),0.),4.),sh=pow(max(dot(normal,hv),0.),14.);totalEmissiveRadiance+=lit*(g1*vec3(7.,6.6,5.8)*${LOW ? ".26" : "1."}*(1.-smoothstep(${LOW ? "4.,17." : "14.,46."},gds))*(1.-rk0*.9)+(sh*.20+gz*.16)*(1.-rk0*.7));}`)
        .replace("#include <emissivemap_fragment>", "{vec3 bn=wN,bd=normalize(vec3(-uSun.x,.35,-uSun.z));float bk=max(0.,.30+.70*dot(bn,bd));totalEmissiveRadiance+=diffuseColor.rgb*uSunC*vec3(1.,.86,.68)*bk*(.10+.52*max(dg,rk0*float(bed)*.8))*(1.+dot(sl,vec2(.8,.6))*1.6);}")   // свет, отражённый от солнечной стенки ямы: в тени виден песок, а не тёмное пятно
        .replace("#include <fog_fragment>", "{float fd=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);vec3 vd=normalize(vW-cameraPosition);vec3 fc=mix(fogColor,uTop,(1.-exp(-max(vd.y,0.)*4.2))*fd*fd)+uSunC*pow(max(dot(vd,uSun),0.),7.)*.10;gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,fd);}")
        .replace(/#include <tonemapping_fragment>\s*#include <colorspace_fragment>\s*(\{float fd=[\s\S]*?fc,fd\);\})/, "$1\n#include <tonemapping_fragment>\n#include <colorspace_fragment>"); };   // туман до тонмаппинга, чтобы совпал с небом
    return m;
  }
  const CH = C.CH, NC = C.NC, G = C.G, CELL = C.CELL, HALF = C.HALF, GH = Math.round(HALF / CELL);
  const CS = C.SIZE / 40, areaCol = (x, z) => [0, 1, 2].map(i => C.mix(x, z, a => a.col[i]) * [0.86, 0.71, 0.53][i]), cg = new Float32Array(41 * 41 * 3), OCOL = [0, 0, 0];
  const colAt = (x, z, o, k) => { const u = C.clamp((x + HALF) / CS, 0, 39.99), v = C.clamp((z + HALF) / CS, 0, 39.99), p = u | 0, q = v | 0, f = u - p, h = v - q, n = (q * 41 + p) * 3, r2 = x * x + z * z, e = r2 > RD2 ? C.ss(C.RAD, C.RAD + 180, Math.sqrt(r2)) : 0, v1 = C.noise(x / 17 + 3, z / 11) + C.noise(x / 41, z / 33 + 5) - 1, w1 = C.noise(x / 27 + 9, z / 38) * 2 - 1; for (let t = 0; t < 3; t++) { const c = (cg[n + t] * (1 - f) + cg[n + 3 + t] * f) * (1 - h) + (cg[n + 123 + t] * (1 - f) + cg[n + 126 + t] * f) * h; o[k + t] = (c + (OCOL[t] - c) * e) * (t === 0 ? 1 + v1 * 0.10 + w1 * 0.03 : t === 1 ? 1 + v1 * 0.12 - w1 * 0.05 : 1 + v1 * 0.13 - w1 * 0.20); } o[k + 3] = 0.47 + v1 * 0.28; };
  const dirty = (g, ...k) => { for (const a of k) g.attributes[a].needsUpdate = true; };
  /* весь рельеф это вложенные сетки вокруг игрока: ячейка 0,2 м, потом 0,4, 0,8 и так далее, каждая вдвое шире прошлой. Внутри главного поля высота берётся из сохранения, снаружи из формулы, поэтому на границе поля стыка нет.
     Все сетки обновляются в одном кадре: высоты у соседних сеток всегда одинаковые */
  const BD = 2, W2 = ON + 1 + BD * 2, W1 = ON + 1, TT = ON / TN, lev = [], RD2 = C.RAD * C.RAD, tmp = new Float32Array(W2 * W2);
  for (let k = 0; k < LN; k++) {
    const l = { k, st: 1 << k, c: CELL * (1 << k), a: 1e9, b: 0, Y: new Float32Array(W2 * W2), X: new Float32Array(W2 * W2), D: new Float32Array(W2 * W2), gr: new Float32Array(W2 * W2), rd: new Float32Array(W2 * W2), uE: { value: new T.Vector4() }, uB: { value: new T.Vector4(9e5, 9e5, -9e5, -9e5) }, lo: 1e9, hi: -1, tl: [], hole: [9, 9, 0, 0] };
    l.at = { position: new T.BufferAttribute(new Float32Array(W1 * W1 * 3), 3), aH: new T.BufferAttribute(new Float32Array(W1 * W1), 1), aG: new T.BufferAttribute(new Float32Array(W1 * W1 * 4), 4), aS: new T.BufferAttribute(new Float32Array(W1 * W1 * 4), 4), color: new T.BufferAttribute(new Float32Array(W1 * W1 * 4), 4) };
    const mt = sandMat(l), dp = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); dp.customProgramCacheKey = () => "sandD"; dp.onBeforeCompile = s => { s.uniforms.uE = l.uE; s.uniforms.uB = l.uB; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\n" + MORPH).replace("#include <begin_vertex>", "vec3 transformed=position;transformed.y=mix(position.y,aH,mo())-dn()-.08;"); };
    for (let t = 0; t < TT * TT; t++) { const g = new T.BufferGeometry(); for (const q in l.at) g.setAttribute(q, l.at[q]); g.setIndex(new T.BufferAttribute(new Uint16Array(TN * TN * 6), 1)); g.boundingSphere = new T.Sphere(new T.Vector3(), 1); const m = new T.Mesh(g, mt); m.customDepthMaterial = dp; m.receiveShadow = true; m.castShadow = k < 2; m.matrixAutoUpdate = false; m.renderOrder = k + 2; l.tl.push({ m, i: t % TT * TN, j: (t / TT | 0) * TN, r: 1 }); }
    lev.push(l);
  }
  const sandP = sandMat(null); let cs = null;
  function build() {
    for (let j = 0; j < 41; j++) for (let i = 0; i < 41; i++) cg.set(areaCol(i * CS - HALF, j * CS - HALF), (j * 41 + i) * 3);
    for (let k = 0; k < 41; k++) for (const n of [k, 1640 + k, k * 41, k * 41 + 40]) for (let t = 0; t < 3; t++) OCOL[t] += cg[n * 3 + t] / 164;
    for (const l of lev) for (const t of l.tl) scene.add(t.m); scene.add(pat);
  }
  /* высоты узлов i0..i1, j0..j1 (номера с учётом полей по BD) */
  function source(l, i0, i1, j0, j1) {
    const { st, Y, X, D, gr, rd } = l, B = C.base(), fl = B.floor, h0 = B.h0, lm = B.lim, h = cs.h;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const n = j * W2 + i, I = (l.a + i - BD) * st, J = (l.b + j - BD) * st, x = I * CELL, z = J * CELL;
      if (x * x + z * z < RD2) { const g = (J + GH) * G + I + GH; Y[n] = fl[g] + h[g]; let s = h[g];
        if (l.k < 4 && lm[g] !== 0) { const p = Math.abs(fl[g + 1] + h[g + 1] - fl[g - 1] - h[g - 1]), q = Math.abs(fl[g + G] + h[g + G] - fl[g - G] - h[g - G]); if (Math.max(p, q) > 0.8 && (lm[g + 1] === 0 || lm[g - 1] === 0 || lm[g + G] === 0 || lm[g - G] === 0 || lm[g + 2] === 0 || lm[g - 2] === 0 || lm[g + 2 * G] === 0 || lm[g - 2 * G] === 0)) s = -0.5; }   // отвесный бок твёрдого дна под находкой это земля, не песок
        X[n] = s; D[n] = Math.min(1, Math.abs(h0[g] - h[g]) * 5); }
      else { if (gr[n] !== gr[n]) { gr[n] = C.ground(x, z); rd[n] = C.layer(x, z); } const o = C.outS(cs, x, z, rd[n]); Y[n] = gr[n] + o; X[n] = o; D[n] = o < rd[n] - 0.2 ? 1 : 0; } }
  }
  /* какой диагональю резать квадрат: ближе к настоящей поверхности, иначе гребни и края ям идут зубцами */
  const diag = (Y, n, s, w, par, e) => { const a = Y[n], b = Y[n + s], c = Y[n + w], d = Y[n + w + s], p = (a + d) / 2, q = (b + c) / 2, m = (9 * (p + q) - (Y[n - w - s] + Y[n + 2 * w + 2 * s] + Y[n - w + 2 * s] + Y[n + 2 * w - s]) / 2) / 16, u = Math.abs(p - m) - Math.abs(q - m); return u < -e ? true : u > e ? false : par; };
  function derive(l, i0, i1, j0, j1, paint) {
    i0 = Math.max(0, i0); j0 = Math.max(0, j0); i1 = Math.min(ON, i1); j1 = Math.min(ON, j1); if (i0 > i1 || j0 > j1) return;
    const { Y, X, D, c, at } = l, P = at.position.array, H = at.aH.array, A = at.aG.array, S = at.aS.array, K = at.color.array, v = 1 / (2 * c), v2 = 1 / (4 * c), md = ON / 2, mr = M0 - 5, W = W2, e0 = c * 0.004;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * W1 + i, n = (j + BD) * W + i + BD, y = Y[n]; P[k * 3] = (l.a + i) * c; P[k * 3 + 1] = y; P[k * 3 + 2] = (l.b + j) * c; const gx = A[k * 4] = (Y[n - 1] - Y[n + 1]) * v, gz = A[k * 4 + 1] = (Y[n - W] - Y[n + W]) * v; S[k * 4] = X[n]; S[k * 4 + 1] = D[n];
      if (Math.abs(i - md) < mr && Math.abs(j - md) < mr) { H[k] = y; A[k * 4 + 2] = gx; A[k * 4 + 3] = gz; S[k * 4 + 2] = X[n]; S[k * 4 + 3] = D[n]; }
      else { let p = n, q = n; if (i & 1 && j & 1) { const o = n - W - 1; if (diag(Y, o, 2, 2 * W, !((i >> 1) + (j >> 1) & 1), e0 * 2)) { p = o; q = n + W + 1; } else { p = n - W + 1; q = n + W - 1; } } else if (i & 1) { p = n - 1; q = n + 1; } else if (j & 1) { p = n - W; q = n + W; }
        H[k] = (Y[p] + Y[q]) / 2; A[k * 4 + 2] = (Y[p - 2] - Y[p + 2] + Y[q - 2] - Y[q + 2]) * v2 / 2; A[k * 4 + 3] = (Y[p - 2 * W] - Y[p + 2 * W] + Y[q - 2 * W] - Y[q + 2 * W]) * v2 / 2; S[k * 4 + 2] = (X[p] + X[q]) / 2; S[k * 4 + 3] = (D[p] + D[q]) / 2; }
      if (paint) colAt((l.a + i) * c, (l.b + j) * c, K, k * 4); }
    l.lo = Math.min(l.lo, j0); l.hi = Math.max(l.hi, j1); if (paint) l.pt = 1;
    for (const t of l.tl) if (t.i <= i1 + 2 && t.i + TN >= i0 - 2 && t.j <= j1 + 2 && t.j + TN >= j0 - 2) t.r = 1;
  }
  const inh = (h, i, j) => i > h[0] && j > h[1] && i + 1 < h[2] && j + 1 < h[3];
  function tile(l, t) {
    t.r = 0; const { Y, c, a, b, hole: h } = l, g = t.m.geometry, ix = g.index.array, e = c * 0.004; let n = 0, ch = 0, lo = 1e9, hi = -1e9; const put = v => { if (ix[n] !== v) { ix[n] = v; ch = 1; } n++; };
    for (let j = t.j; j < t.j + TN; j++) for (let i = t.i; i < t.i + TN; i++) { const m = (j + BD) * W2 + i + BD, y = Y[m]; if (y < lo) lo = y; if (y > hi) hi = y; if (inh(h, i, j)) continue; const p = j * W1 + i, r = p + W1; if (diag(Y, m, 1, W2, !(i + j & 1), e)) { put(p); put(r); put(r + 1); put(p); put(r + 1); put(p + 1); } else { put(p); put(r); put(p + 1); put(p + 1); put(r); put(r + 1); } }
    if (ch) g.index.needsUpdate = true; if (t.n !== n) { t.n = n; g.setDrawRange(0, n); } t.m.visible = n > 0; const s = g.boundingSphere, w = TN * c / 2; s.center.set((a + t.i) * c + w, (lo + hi) / 2, (b + t.j) * c + w); s.radius = Math.hypot(w * 1.42, (hi - lo) / 2 + 2 * c + 0.5);
  }
  /* сетка переехала: общая часть копируется, считаются только новые полосы */
  function move(l, a, b) {
    const dx = a - l.a, dz = b - l.b, all = Math.abs(dx) >= W2 || Math.abs(dz) >= W2; if (all) l.gr.fill(NaN); else for (const k of ["Y", "X", "D", "gr", "rd"]) { const o = l[k]; tmp.fill(NaN); const x0 = Math.max(0, dx), x1 = Math.min(W2, W2 + dx); for (let j = Math.max(0, -dz); j < Math.min(W2, W2 - dz); j++) tmp.set(o.subarray((j + dz) * W2 + x0, (j + dz) * W2 + x1), j * W2 + x0 - dx); o.set(tmp); }
    l.a = a; l.b = b; const E = W2 - 1; if (all) source(l, 0, E, 0, E); else { if (dz > 0) source(l, 0, E, W2 - dz, E); else if (dz < 0) source(l, 0, E, 0, -dz - 1); if (dx > 0) source(l, W2 - dx, E, 0, E); else if (dx < 0) source(l, 0, -dx - 1, 0, E); }
    derive(l, 0, ON, 0, ON, true); const u = lev[l.k + 1]; if (u) u.rh = 1; l.rh = 1;
  }
  /* песок изменился в узлах I0..I1, J0..J1 (номера по 0,2 м от центра мира) */
  function redo(I0, I1, J0, J1) {
    for (const l of lev) { const i0 = Math.max(0, Math.ceil(I0 / l.st) - l.a + BD), i1 = Math.min(W2 - 1, Math.floor(I1 / l.st) - l.a + BD), j0 = Math.max(0, Math.ceil(J0 / l.st) - l.b + BD), j1 = Math.min(W2 - 1, Math.floor(J1 / l.st) - l.b + BD); if (i0 > i1 || j0 > j1) continue; source(l, i0, i1, j0, j1); const h = ON / 2, q = M0 - 8, e = i0 - BD > h - q && i1 - BD < h + q && j0 - BD > h - q && j1 - BD < h + q ? 1 : 3; derive(l, i0 - BD - e, i1 - BD + e, j0 - BD - e, j1 - BD + e, false); }   // в середине сетки грубая высота не нужна, хватает соседних точек
    return pon && I1 >= ci - GH - 2 && I0 <= ci - GH + N + 2 && J1 >= cj - GH - 2 && J0 <= cj - GH + N + 2;
  }
  let tk = 0, over = 0;
  function terrain(s, me, max) {
    const v = s.rt.view; let re = 0, nd = 0, mv = 1, mvd = 0; tk++; if (cs !== s) { cs = s; for (const l of lev) l.a = 1e9; pon = false; }
    for (let c = 0; c < v.length; c++) nd += v[c] ? 1 : 0;
    for (const l of lev) { const u = me.x / l.c, w = me.z / l.c, h = ON / 2, far = Math.max(Math.abs(u - l.a - h), Math.abs(w - l.b - h)); if (far > 4.6 && (l.k < 1 || mv > 0 || far > 6.5 || max > 99)) { if (l.k) mv--; mvd = 1; move(l, Math.round(u / 8) * 8 - h, Math.round(w / 8) * 8 - h); } l.uE.value.set(me.x, me.z, 1 / l.c, 3 * l.c + 0.5); }
    if (nd > 160) { v.fill(0); re = 1; for (const l of lev) { source(l, 0, W2 - 1, 0, W2 - 1); derive(l, 0, ON, 0, ON, false); } }
    else if (nd) for (let c = 0; c < v.length; c++) if (v[c]) { const a = c % NC * CH - GH, b = (c / NC | 0) * CH - GH, rr = Math.hypot(a + CH / 2, b + CH / 2) * CELL, ex = rr > C.RAD - 6.5 && rr < C.RAD + 6.5; if (!mvd && c + tk & 3 && Math.max(Math.abs((a + CH / 2) * CELL - me.x), Math.abs((b + CH / 2) * CELL - me.z)) > 12) continue;   // дальние куски раз в четыре кадра. Если сетка переехала, обновляются все: новые полосы читают свежий песок
      v[c] = 0; if (ex) { const u = a + CH / 2, w = b + CH / 2, q = 218 / Math.hypot(u, w), x = u * q, z = w * q; if (redo(Math.floor(a + Math.min(0, x)) - 26, Math.ceil(a + CH + Math.max(0, x)) + 26, Math.floor(b + Math.min(0, z)) - 26, Math.ceil(b + CH + Math.max(0, z)) + 26)) re = 1; }      // край поля тянет за собой склон дальних песков
      else if (redo(a, a + CH - 1, b, b + CH - 1)) re = 1; }
    if (over !== C.outInfo.ver) { const O = C.outInfo; over = O.ver; if (redo(O.i0 - 2, O.i1 + 2, O.j0 - 2, O.j1 + 2)) re = 1; O.i0 = O.j0 = 1e9; O.i1 = O.j1 = -1e9; }      // копают за краем поля
    patch(s, me, re);
    for (const l of lev) { if (l.rh && l.k) { l.rh = 0; const q = lev[l.k - 1], H = l.hole; l.uB.value.set(q.a * q.c, q.b * q.c, (q.a + ON) * q.c, (q.b + ON) * q.c); H[0] = q.a / 2 - l.a; H[1] = q.b / 2 - l.b; H[2] = H[0] + ON / 2; H[3] = H[1] + ON / 2; for (const t of l.tl) t.r = 1; }
      for (const t of l.tl) if (t.r) tile(l, t);
      if (l.hi >= 0) { for (const k in l.at) { if (k === "color" && !l.pt) continue; const A = l.at[k], w = A.itemSize * W1; if (A.updateRanges.length > 3) { A.clearUpdateRanges(); A.addUpdateRange(0, A.array.length); } else A.addUpdateRange(l.lo * w, (l.hi - l.lo + 1) * w); A.needsUpdate = true; } l.lo = 1e9; l.hi = -1; l.pt = 0; } }
    footCheck();
  }
  /* ---- участок под ногами: песок по сетке игры плюс мелкие неровности D (следы, борозды, комки), которые сами осыпаются. Узлы берутся из самой мелкой сетки, поэтому он есть и за границей поля ---- */
  const K = LOW ? 4 : 6, N = LOW ? 36 : 38, F = CELL / K, Q = N * K + 1, MD = 512, MM = MD - 1, D = new Float32Array(MD * MD), DW = new Float32Array(MD * MD), Hc = new Float32Array(Q * Q), Ht = new Float32Array(Q * Q), lin = [1, 2, 3, 4, 5].map(() => new Float32Array((N + 1) * (N + 1))), cub = new Float32Array((N + 3) * Q);
  let pon = false, ci = -1, cj = -1, wi = 0, wj = 0, wet = 0, act = [];
  const pat = (() => { const a = new Uint16Array((Q - 1) * (Q - 1) * 6); let n = 0; for (let j = 0; j < Q - 1; j++) for (let i = 0; i < Q - 1; i++) { const p = j * Q + i; if (i + j & 1) { a[n++] = p; a[n++] = p + Q; a[n++] = p + 1; a[n++] = p + 1; a[n++] = p + Q; a[n++] = p + Q + 1; } else { a[n++] = p; a[n++] = p + Q; a[n++] = p + Q + 1; a[n++] = p; a[n++] = p + Q + 1; a[n++] = p + 1; } }
    const g = new T.BufferGeometry(); for (const [k, q] of [["position", 3], ["aG", 2], ["aS", 2], ["color", 4]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(Q * Q * q), q)); g.setIndex(new T.BufferAttribute(a, 1)); const m = new T.Mesh(g, sandP); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 1; return m; })();
  const CW = [...Array(K)].map((_, k) => { const t = k / K, a = t * t, b = a * t; return [(-b + 2 * a - t) / 2, (3 * b - 5 * a + 2) / 2, (-3 * b + 4 * a + t) / 2, (b - a) / 2]; });
  function shift(i, j) { const x = i * K + (N * K >> 1) - 256, y = j * K + (N * K >> 1) - 256; if (!pon || Math.abs(x - wi) >= MD || Math.abs(y - wj) >= MD) { D.fill(0); DW.fill(0); } else { const cx = (a, b) => { for (let I = a; I < b; I++) for (let J = 0; J < MD; J++) D[J * MD + (I & MM)] = DW[J * MD + (I & MM)] = 0; }, cy = (a, b) => { for (let J = a; J < b; J++) { const r = (J & MM) * MD; D.fill(0, r, r + MD); DW.fill(0, r, r + MD); } }; x > wi ? cx(wi + MD, x + MD) : cx(x, wi); y > wj ? cy(wj + MD, y + MD) : cy(y, wj); } wi = x; wj = y; ci = i; cj = j; pon = true; }
  function patch(s, me, re) {
    const b = LOW ? 0.9 : 0.8, px = me.x - Math.sin(me.yaw || 0) * b, pz = me.z - Math.cos(me.yaw || 0) * b, u = (px + HALF) / CELL - N / 2, v = (pz + HALF) / CELL - N / 2, far2 = !pon || Math.abs(u - ci) > 2 || Math.abs(v - cj) > 2;
    if (far2) { shift(Math.round(u), Math.round(v)); re = 1; lev[0].uB.value.set((ci - GH) * CELL, (cj - GH) * CELL, (ci - GH + N) * CELL, (cj - GH + N) * CELL); }
    if (re) coarse(); if (act.length) slump(); if (re || wet) fine(s, far2); wet = 0;
  }
  function coarse() {                            // гладкая поверхность между узлами сетки, у края прямые, чтобы совпасть с соседней сеткой
    const l = lev[0], Y = l.Y, o = (cj - GH - l.b + BD) * W2 + ci - GH - l.a + BD, [Ly, Lh, Lw, Lx, Lz] = lin, v = 1 / (2 * CELL);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const n = o + j * W2 + i, k = j * (N + 1) + i; Ly[k] = Y[n]; Lh[k] = l.X[n]; Lw[k] = l.D[n]; Lx[k] = (Y[n - 1] - Y[n + 1]) * v; Lz[k] = (Y[n - W2] - Y[n + W2]) * v; }
    for (let j = 0; j < N + 3; j++) { const r = o + (j - 1) * W2; for (let i = 0; i < Q; i++) { const a = i / K | 0, w = CW[i - a * K], n = r + a; cub[j * Q + i] = w[0] * Y[n - 1] + w[1] * Y[n] + (i - a * K ? w[2] * Y[n + 1] + w[3] * Y[n + 2] : 0); } }
    for (let j = 0; j < Q; j++) { const b = j / K | 0, t = j - b * K, w = CW[t]; for (let i = 0; i < Q; i++) { const k = j * Q + i, r = b * Q + i, e = Math.min(1, Math.min(i, j, Q - 1 - i, Q - 1 - j) / (2 * K)); let c = w[0] * cub[r] + w[1] * cub[r + Q] + (t ? w[2] * cub[r + 2 * Q] + w[3] * cub[r + 3 * Q] : 0); if (e < 1) c = bi(Ly, i, j) * (1 - e) + c * e; Hc[k] = c; } }
  }
  function bi(a, i, j) { const p = Math.min(N - 1, i / K | 0), q = Math.min(N - 1, j / K | 0), f = i / K - p, g = j / K - q, n = q * (N + 1) + p; return (a[n] * (1 - f) + a[n + 1] * f) * (1 - g) + (a[n + N + 1] * (1 - f) + a[n + N + 2] * f) * g; }
  function fine(s, paint) {
    const at = pat.geometry.attributes, P = at.position.array, Gr = at.aG.array, S = at.aS.array, Kc = at.color.array, i0 = ci * K, j0 = cj * K, [, Lh, Lw, Lx, Lz] = lin, m2 = 1.5 * K;
    for (let j = 0, k = 0; j < Q; j++) { const r = (j0 + j & MM) * MD; for (let i = 0; i < Q; i++, k++) { const e = Math.min(1, Math.min(i, j, Q - 1 - i, Q - 1 - j) / m2), n = r + (i0 + i & MM), hh = bi(Lh, i, j), lo = C.clamp(hh * 9, 0.25, 1); Ht[k] = Hc[k] + D[n] * e * lo; S[k * 2] = hh; S[k * 2 + 1] = Math.max(bi(Lw, i, j), DW[n] * e); } }
    for (let j = 0, k = 0; j < Q; j++) for (let i = 0; i < Q; i++, k++) { const ed = Math.min(i, j, Q - 1 - i, Q - 1 - j); let gx, gz; if (!ed) { gx = bi(Lx, i, j); gz = bi(Lz, i, j); } else { gx = (Ht[k - 1] - Ht[k + 1]) / (2 * F); gz = (Ht[k - Q] - Ht[k + Q]) / (2 * F); if (ed < m2) { const e = ed / m2; gx = bi(Lx, i, j) * (1 - e) + gx * e; gz = bi(Lz, i, j) * (1 - e) + gz * e; } } P[k * 3 + 1] = Ht[k]; Gr[k * 2] = gx; Gr[k * 2 + 1] = gz; if (paint) { const p = i / K | 0, q = j / K | 0, x = P[k * 3] = (ci - GH + p) * CELL + (i - p * K) * F, z = P[k * 3 + 2] = (cj - GH + q) * CELL + (j - q * K) * F; colAt(x, z, Kc, k * 4); } }
    dirty(pat.geometry, "position", "aG", "aS"); if (paint) dirty(pat.geometry, "color");
  }
  /* осыпание мелких неровностей: песок стекает по склону, пока он круче откоса */
  function slump() {
    const lim = 1.3 * F, i0 = ci * K, j0 = cj * K; let any = 0;
    for (const a of act) { a.t--; const x0 = Math.max(2, a.x0 - i0), x1 = Math.min(Q - 3, a.x1 - i0), z0 = Math.max(2, a.z0 - j0), z1 = Math.min(Q - 3, a.z1 - j0); let mv = 0;
      for (let p = 0; p < 6; p++) for (let jj = z0; jj <= z1; jj++) { const j = p & 1 ? z0 + z1 - jj : jj, r = (j0 + j & MM) * MD; for (let ii = x0; ii <= x1; ii++) { const i = p & 1 ? x0 + x1 - ii : ii, k = j * Q + i, n = r + (i0 + i & MM); let y = Hc[k] + D[n];
        for (let q = 0; q < 4; q++) { const di = q === 0 ? 1 : q === 1 ? -1 : 0, dj = q === 2 ? 1 : q === 3 ? -1 : 0, m = (j0 + j + dj & MM) * MD + (i0 + i + di & MM), df = y - Hc[k + dj * Q + di] - D[m]; if (df > lim) { const t = Math.min(0.012, (df - lim) * 0.24); D[n] -= t; D[m] += t; y -= t; if (DW[m] < 0.9) DW[m] += 0.12; mv++; } } } }
      if (mv < 6) a.t = 0; any += mv; }
    act = act.filter(a => a.t > 0); if (any) wet = 1;
  }
  const spot = (x, z, r, f, still) => { const a = Math.round((x + HALF) / F), b = Math.round((z + HALF) / F), q = Math.ceil(r / F); for (let J = b - q; J <= b + q; J++) for (let I = a - q; I <= a + q; I++) if (I >= wi && J >= wj && I < wi + MD && J < wj + MD) f((J & MM) * MD + (I & MM), I * F - HALF - x, J * F - HALF - z, I, J); if (!still) act.push({ x0: a - q - 6, x1: a + q + 6, z0: b - q - 6, z1: b + q + 6, t: 40 }); if (act.length > 7) act.shift(); wet = 1; };
  const lump = (I, J) => (C.noise(I * F * 13, J * F * 13) - 0.5) * 0.7 + (C.noise(I * F * 31 + 9, J * F * 31) - 0.5) * 0.5;
  /* след инструмента: x,z центр, R радиус, yaw куда смотрит игрок */
  function carve(x, z, R, yaw, kind) {
    if (!pon) return; const s = Math.sin(yaw), c = Math.cos(yaw), hw = kind === "hands" ? 0.075 : kind === "scoop" ? 0.06 : 0.12, L = kind === "shovel" ? 0.17 : 0.15, dp = kind === "shovel" ? 0.075 : kind === "scoop" ? 0.05 : 0.055;
    spot(x, z, R * 1.5, (n, dx, dz, I, J) => { const v = dx * c - dz * s, u = -dx * s - dz * c, d = Math.hypot(u, v) / R; if (d > 1.5) return;   // u вперёд, v вправо
      const w = 1 - C.ss(0.9, 1.45, d); DW[n] = Math.max(DW[n], w); let y = lump(I, J) * 0.02 * w;
      if (kind === "hands") { const a = v, q = C.ss(1.15, 0.7, Math.hypot(a / hw, u / L)); y -= dp * q * (1 + 0.22 * Math.cos(a / hw * 11)); } else y -= dp * C.ss(1.12, 0.86, Math.max(Math.abs(v) / hw, Math.abs(u) / L));
      y += 0.014 * Math.exp(-(((u + L + 0.1) / 0.08) ** 2) - (v / 0.17) ** 2) + 0.008 * Math.exp(-(((Math.abs(v) - hw * 1.2 - 0.12) / 0.05) ** 2) - (u / 0.2) ** 2); D[n] = C.clamp(D[n] * 0.45 + y, -0.09, 0.05); });
  }
  function suck(x, z, R) { if (pon) spot(x, z, R * 1.2, (n, dx, dz, I, J) => { const w = 1 - C.ss(0.5, 1.2, Math.hypot(dx, dz) / R); D[n] += (lump(I, J) * 0.007 - D[n]) * 0.2 * w; DW[n] = Math.max(DW[n], w); }, true); }   // тяга сама разглаживает мелочь, отдельное осыпание не нужно
  /* ---- отпечатки подошв: отдельные накладки с рельефом из текстуры, поэтому ровные под любым углом ---- */
  const FN = 150, FU = 4, FV = 8, FQ = (FU + 1) * (FV + 1), prints = [], fgeo = new T.BufferGeometry(), ftex = (() => {
    const w = 64, h = 160, H = new Float32Array(w * h), d = new Uint8Array(w * h * 4), S = C.ss;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (i + 0.5) / w * 0.17 - 0.085, y = (j + 0.5) / h * 0.40 - 0.20, t = C.clamp((y + 0.145) / 0.29, 0, 1);   // y от пятки к носку, внутренний край слева
      const mid = -0.006 * Math.sin(t * Math.PI) + 0.004 * t, half = 0.038 + 0.012 * S(0.42, 0.75, t) - 0.004 * Math.exp(-(((t - 0.42) / 0.13) ** 2)), ey = Math.max(0, -y - 0.112, y - 0.098), dd = Math.hypot(Math.max(0, Math.abs(x - mid) - half + 0.034), ey) - 0.034, inn = S(0.007, -0.006, dd), arch = 1 - 0.35 * Math.exp(-(((t - 0.42) / 0.09) ** 2)), tread = Math.abs(((y * 58 + Math.abs(x - mid) * 26) % 1 + 1) % 1 - 0.5) * 2;
      H[j * w + i] = -inn * (0.85 + 0.15 * t) * arch + inn * 0.17 * S(0.45, 0.8, tread) * S(0, -0.008, dd) + 0.30 * Math.exp(-(((dd - 0.013) / 0.010) ** 2)) * (0.75 + 0.5 * C.noise(i * 0.3, j * 0.3)) * (1 - inn); }
    const at = (i, j) => H[C.clamp(j, 0, h - 1) * w + C.clamp(i, 0, w - 1)]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, e = Math.min(1, Math.min(i, j, w - 1 - i, h - 1 - j) / 5); d[k] = 128 + C.clamp((at(i - 1, j) - at(i + 1, j)) * 200 * e, -127, 127); d[k + 1] = 128 + C.clamp((at(i, j - 1) - at(i, j + 1)) * 200 * e, -127, 127); d[k + 2] = 128 + C.clamp(H[j * w + i] * 120 * e, -127, 127); d[k + 3] = 255; }
    const t = new T.DataTexture(d, w, h); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LOW ? 2 : 8; t.needsUpdate = true; return t; })();
  { const ix = []; for (let n = 0; n < FN; n++) for (let j = 0; j < FV; j++) for (let i = 0; i < FU; i++) { const p = n * FQ + j * (FU + 1) + i; ix.push(p, p + 1, p + FU + 2, p, p + FU + 2, p + FU + 1); } for (const [k, q] of [["position", 3], ["aU", 3], ["aR", 2], ["aN", 3]]) fgeo.setAttribute(k, new T.BufferAttribute(new Float32Array(FN * FQ * q), q)); fgeo.setIndex(ix);
    const m = new T.Mesh(fgeo, new T.ShaderMaterial({ uniforms: { uF: { value: ftex }, uSun: U.uSun, uSunC: U.uSunC }, side: T.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12, blending: T.CustomBlending, blendSrc: T.DstColorFactor, blendDst: T.SrcColorFactor,   // 0.5 не меняет песок, темнее и светлее — тень и освещённый край
      vertexShader: "attribute vec3 aU,aN;attribute vec2 aR;varying vec3 vU,vN;varying vec2 vR;varying float vD;void main(){vU=aU;vR=aR;vN=aN;vec4 p=modelViewMatrix*vec4(position,1.);vD=-p.z;gl_Position=projectionMatrix*p;}",
      fragmentShader: "uniform sampler2D uF;uniform vec3 uSun;varying vec3 vU,vN;varying vec2 vR;varying float vD;void main(){vec3 t=texture2D(uF,vU.xy).rgb-.502;vec2 g=t.xy*2.*1.15;g.x*=vR.x*vR.x+vR.y*vR.y>1.5?-1.:1.;vec2 r=normalize(vR);vec3 R=vec3(r.x,0.,-r.y),F=vec3(-r.y,0.,-r.x);vec3 n=normalize(vN+R*g.x+F*g.y);float a=.42,l0=a+max(dot(vN,uSun),0.),l1=a+max(dot(n,uSun),0.);float k=l1/l0*(1.+t.z*.42);k=mix(1.,k,vU.z*(1.-smoothstep(14.,34.,vD)));gl_FragColor=vec4(vec3(clamp(pow(k,.75)*.5,.12,.72)),1.);}" }));
    m.frustumCulled = false; m.renderOrder = 5; scene.add(m); fgeo.setDrawRange(0, 0); }
  let fnx = 0, fck = 0;
  const top = (x, z) => { if (pon) { const u = (x + HALF) / F - ci * K, v = (z + HALF) / F - cj * K, i = u | 0, j = v | 0; if (u > 0 && v > 0 && i < Q - 1 && j < Q - 1) { const f = u - i, g = v - j, n = j * Q + i; return (Ht[n] * (1 - f) + Ht[n + 1] * f) * (1 - g) + (Ht[n + Q] * (1 - f) + Ht[n + Q + 1] * f) * g; } } return cs ? C.surf(cs, x, z) : 0; };
  /* side 1 правая, -1 левая; у левой рисунок зеркальный */
  function foot(x, z, yaw, side) {
    if (!cs) return; const s = Math.sin(yaw), c = Math.cos(yaw), n = fnx++ % FN, A = fgeo.attributes, p = { n, x, z, y: C.surf(cs, x, z), a: 1 }; prints[n] = p; let k = n * FQ; const m = side < 0 ? 1.3 : 1;
    for (let j = 0; j <= FV; j++) for (let i = 0; i <= FU; i++, k++) { const v = (i / FU - 0.5) * 0.17, u = (j / FV - 0.5) * 0.40, X = x + c * v - s * u, Z = z - s * v - c * u, e = 0.1, gx = top(X - e, Z) - top(X + e, Z), gz = top(X, Z - e) - top(X, Z + e), l = 1 / Math.hypot(gx, 2 * e, gz); A.position.setXYZ(k, X, top(X, Z) + 0.007, Z); A.aU.setXYZ(k, side < 0 ? 1 - i / FU : i / FU, j / FV, 1); A.aR.setXY(k, c * m, s * m); A.aN.setXYZ(k, gx * l, 2 * e * l, gz * l); }
    for (const q in A) A[q].needsUpdate = true; fgeo.setDrawRange(0, Math.min(fnx, FN) * FU * FV * 6);
  }
  function footCheck() { /* песок под следом выкопали или засыпали: след исчезает */ for (let i = 0; i < 12 && prints.length; i++) { const p = prints[fck++ % prints.length]; if (p && p.a && Math.abs(C.surf(cs, p.x, p.z) - p.y) > 0.012) { p.a = 0; for (let k = p.n * FQ; k < (p.n + 1) * FQ; k++) fgeo.attributes.aU.setZ(k, 0); fgeo.attributes.aU.needsUpdate = true; } } }
  function footClear() { prints.length = 0; fnx = 0; fgeo.setDrawRange(0, 0); }
  /* материал предметов: пятна, износ и мелкий рельеф из той же текстуры шума */
  const mats = {};
  const shots = {}, shot = k => shots[k] || (shots[k] = (() => { const u = { value: tex(new T.DataTexture(new Uint8Array([90, 80, 70, 255]), 1, 1)) }, im = new Image(); im.onload = () => { const t = tex(new T.Texture(im)); t.colorSpace = T.SRGBColorSpace; u.value.dispose(); u.value = t; }; im.src = Assets.photo[k]; return u; })());
  function mat(c, o = {}) {
    const key = c + JSON.stringify(o); if (mats[key]) return mats[key]; const { m = 0, r = 0.8, c2, sc = [6, 6, 6], b = 0.4, mix = 0.5, vc = false, side, em, ei = 1, ph, rot = 0, sz = 1, kind = ph ? "ph" + rot : "" } = o, c3 = new T.Color(c2 == null ? c : c2), base = { color: c, vertexColors: vc, side: side || T.FrontSide, emissive: em || 0, emissiveIntensity: ei };
    const M = !LOW ? new T.MeshStandardMaterial(Object.assign(base, { metalness: m, roughness: r })) : m > 0.4 || r < 0.5 ? new T.MeshPhongMaterial(Object.assign(base, { color: new T.Color(c).multiplyScalar(1 - 0.5 * m), shininess: 12 + 90 * (1 - r) ** 2, specular: new T.Color(c).multiplyScalar(0.25 + 0.4 * m) })) : new T.MeshLambertMaterial(base);
    M.customProgramCacheKey = () => "w" + kind; M.onBeforeCompile = s => { share(s); Object.assign(s.uniforms, { uC2: { value: c3 }, uK: { value: new T.Vector3(...sc) }, uB: { value: new T.Vector2(b, c2 == null ? 0 : mix) } }); if (ph) { s.uniforms.uP = shot(ph); s.uniforms.uZ = { value: 1 / sz }; }
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vO;attribute vec2 aE;varying vec2 vE;" + (ph ? "varying vec3 vQ;" : "") + (kind === "skin" ? "attribute vec3 aO;" : "")).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (ph ? "vQ=normal;" : "") + "vE=aE;vO=" + (kind === "skin" ? "aO" : kind === "sand" ? "position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz))" : "position") + ";\n#ifdef USE_INSTANCING\nvO+=instanceMatrix[3].xyz*1.7;\n#endif");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uN;varying vec2 vE;varying vec3 vO;uniform vec3 uC2,uK,uSun,uSunC;uniform vec2 uB;" + (ph ? "uniform sampler2D uP;uniform float uZ;varying vec3 vQ;" : "") + (kind === "sand" && !LOW ? GLINT : ""))
        .replace("#include <color_fragment>", "#include <color_fragment>\nvec3 np=vO*uK*.0625;vec4 n1=texture2D(uN,np.xy+np.z*.37),n2=texture2D(uN,np.yz+np.x*.41+.3);float wf=(n1.r+n2.r)*.5,wg=(n1.g+n2.g)*.5;" + (kind === "skin" ? `
          vec4 po=texture2D(uN,vO.xz*4.+vO.y*2.);float dust=smoothstep(.47,.66,wf+.12*(po.g-.5)-vO.z*.7-.04);diffuseColor.rgb*=.88+.24*wg;diffuseColor.rgb*=1.-.16*smoothstep(.55,.8,po.g);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.39,.23)*(.8+.4*po.b),dust*.42);` : kind === "sand" ? "diffuseColor.rgb*=(.8+.4*wg)*(1.+(n1.b-.5)*.5);" : kind === "jute" ? "float ju=atan(vO.z,vO.x)*62.,jv=vO.y*560.,wv=mix(abs(sin(ju*2.)),abs(sin(jv)),step(0.,sin(ju)*sin(jv*.5)));diffuseColor.rgb=mix(diffuseColor.rgb,uC2,smoothstep(.35,.7,wf)*.6)*(.62+.42*wv)*(.8+.4*wg);" : "diffuseColor.rgb=mix(diffuseColor.rgb,uC2,smoothstep(.52-uB.y*.3,.80-uB.y*.2,wf*.6+wg*.4)*min(1.,uB.y*1.5));" + (ph ? "vec3 qa=abs(vQ);vec2 pq=qa.y>qa.x&&qa.y>qa.z?vO.xz:qa.x>qa.z?vO.zy:vO.xy;" + (rot ? "pq=pq.yx;" : "") + "vec3 pc=texture2D(uP,pq*uZ).rgb;diffuseColor.rgb*=mix(vec3(dot(pc,vec3(.333))),pc,.72)*2.6+.05;wg=mix(wg,dot(pc,vec3(1.1)),.8);diffuseColor.rgb*=.9+.2*wf;" : "diffuseColor.rgb*=.72+.56*wg;") + "float we=smoothstep(.25,.75,vE.y*(.55+.9*wg));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.45+.035,we*.75);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.36,.21)*(.8+.4*wg),smoothstep(.3,.9,vE.x)*.34);"))
        .replace("#include <aomap_fragment>", "#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=1.-.85*vE.x;reflectedLight.directDiffuse*=1.-.4*vE.x;")   // песок в щелях, стёртая краска на кромках, тень в стыках
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor=clamp(roughness*(.75+.5*wg),.05,1.);")
        .replace("#include <normal_fragment_maps>", "{float hh=(wf*.6+wg*.4)*uB.x*.05/max(uK.x,1.)*6.;vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec3 r1=cross(dy,normal),r2=cross(normal,dx);float dt=dot(dx,r1);dt*=float(gl_FrontFacing)*2.-1.;vec3 gg=sign(dt)*(dFdx(hh)*r1+dFdy(hh)*r2);normal=normalize(abs(dt)*normal-gg);}");
      if (kind === "sand" && !LOW) s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n{vec3 vv=normalize(vViewPosition),hv=normalize(normalize((viewMatrix*vec4(uSun,0.)).xyz)+vv),g3;float g1=glint(vO.xz+vO.y*.7,length(vViewPosition),normal,hv,g3);vec3 lit=reflectedLight.directDiffuse;float k=(.78+.38*g3.x)*(g3.y>.965?.5:1.);reflectedLight.directDiffuse*=k;reflectedLight.indirectDiffuse*=k;totalEmissiveRadiance+=lit*g1*vec3(6.,5.6,5.);}");
      // кожа: свет заходит за границу тени красноватым, сверху слабый влажный блик
      if (kind === "skin") s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "{vec3 sd=normalize((viewMatrix*vec4(uSun,0.)).xyz),vv=normalize(vViewPosition);float nl=dot(normal,sd);outgoingLight+=diffuseColor.rgb*uSunC*vec3(.17,.075,.045)*smoothstep(-.5,.05,nl)*(1.-smoothstep(.05,.6,nl));float fr=pow(1.-max(dot(normal,vv),0.),4.);outgoingLight+=uSunC*(pow(max(dot(normal,normalize(sd+vv)),0.),26.)*.10*step(0.,nl)*(1.-dust)+fr*.05);}\n#include <opaque_fragment>"); };
    return mats[key] = M;
  }
  /* ---- песчинки ---- */
  const PN = LOW ? 700 : 1600, pg = new T.BufferGeometry(), pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 4), ps = new Float32Array(PN), P = []; pg.setAttribute("position", new T.BufferAttribute(pp, 3)); pg.setAttribute("aC", new T.BufferAttribute(pc, 4)); pg.setAttribute("aR", new T.BufferAttribute(ps, 1));
  const pmat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 800 } }, vertexShader: "attribute vec4 aC;attribute float aR;varying vec4 vC;uniform float uH;void main(){vC=aC;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(aR*uH/max(.1,-p.z),1.," + (LOW ? "120." : "260.") + ");}", fragmentShader: "varying vec4 vC;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(1.,vC.a<.3?.0:.6,d));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" });
  const pts = new T.Points(pg, pmat); pts.frustumCulled = false; pts.renderOrder = 20; scene.add(pts);
  function puff(o) { if (LOW && o.r > 0.1 && Math.random() < 0.5) return; if (P.length < PN) P.push(Object.assign({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0.7, r: 0.012, a: 1, g: 7, c: [0.7, 0.5, 0.3] }, o)); }
  function particles(dt, target, wind) {
    crest(dt, wind); let n = 0; const S = U.uSunC.value, sh = 0.95 + U.uSun.value.y * 0.6;
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.l -= dt; if (p.pull && target) { const dx = target.x - p.x, dy = target.y - p.y, dz = target.z - p.z, d = Math.hypot(dx, dy, dz) + 1e-3, v = 5 + 9 / (d + 0.4), k = Math.min(1, dt * 9); p.vx += (dx / d * v - p.vx) * k; p.vy += (dy / d * v - p.vy) * k; p.vz += (dz / d * v - p.vz) * k; if (d < 0.12 + v * dt) p.l = 0; } else if (p.roll) { const e = 0.07, gx = (top(p.x - e, p.z) - top(p.x + e, p.z)) / (2 * e), gz = (top(p.x, p.z - e) - top(p.x, p.z + e)) / (2 * e), v = Math.hypot(p.vx, p.vz) + 1e-4, fr = Math.max(0, 1 - dt * 4.2 / v); p.vx = (p.vx + gx * 8 * dt) * fr; p.vz = (p.vz + gz * 8 * dt) * fr; if (v < 0.05 && Math.hypot(gx, gz) < 0.5) p.l = Math.min(p.l, 0.25); p.vy = 0; p.y = top(p.x, p.z) + p.r * 0.7; } else { p.vy -= p.g * dt; if (p.g > 5 && p.vy < 0 && p.r < 0.02) { const y = top(p.x, p.z); if (p.y < y) { p.y = y; if (p.vy < -1.6) { p.vy *= -0.22; p.vx *= 0.5; p.vz *= 0.5; } else { p.roll = 1; p.l = Math.max(p.l, 0.5); } } } } if (p.l <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; } if (p.g < 1 && !p.roll) { p.vx += (wind - p.vx) * dt; p.r += dt * 0.22; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
    for (const p of P) { pp[n * 3] = p.x; pp[n * 3 + 1] = p.y; pp[n * 3 + 2] = p.z; pc[n * 4] = p.c[0] * S.r * sh; pc[n * 4 + 1] = p.c[1] * S.g * sh; pc[n * 4 + 2] = p.c[2] * S.b * sh; pc[n * 4 + 3] = p.a * Math.min(1, p.l * 4); ps[n++] = p.r; }
    pg.setDrawRange(0, n); for (const k of ["position", "aC", "aR"]) pg.attributes[k].needsUpdate = true;
  }
  /* лёгкий режим: блёстки отдельными точками. Грань каждой проверяется в вершинном шейдере, поэтому на пиксели песка ничего не тратится */
  const GN = 6500, GT = 15, spark = LOW ? (() => { const g = new T.BufferGeometry(), F = new Float32Array(GN * 3), B = new Float32Array(GN * 2); for (let i = 0; i < GN; i++) { B[i * 2] = Math.random() * GT; B[i * 2 + 1] = Math.random() * GT; for (let k = 0; k < 3; k++) F[i * 3 + k] = Math.random(); } g.setAttribute("position", new T.BufferAttribute(new Float32Array(GN * 3).fill(1e4), 3)); g.setAttribute("aN", new T.BufferAttribute(new Float32Array(GN * 3), 3)); g.setAttribute("aF", new T.BufferAttribute(F, 3));
    const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uSun: U.uSun, uSunC: U.uSunC, uPx: U.uPx }, vertexShader: "attribute vec3 aN,aF;uniform vec3 uSun;uniform float uPx;varying float vG;void main(){vec3 v=cameraPosition-position;float d=length(v);vec3 h=normalize(uSun+v/d),f=normalize(aN+(aF-.5)*vec3(1.5,.6,1.5));vG=smoothstep(.965,.996,dot(f,h))*(.25+.75*aF.y)*smoothstep(.02,.2,dot(aN,uSun))*(1.-smoothstep(4.5,7.4,d));vec4 p=projectionMatrix*viewMatrix*vec4(position,1.);p.z-=.0006*p.w;gl_Position=vG<.03?vec4(2.,2.,2.,1.):p;gl_PointSize=clamp(.0035/(uPx*d),1.,2.);}", fragmentShader: "uniform vec3 uSunC;varying float vG;void main(){gl_FragColor=vec4(uSunC*vG*.75,1.);}" }));
    m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return { m, B, k: 0 }; })() : null;
  function sparks(me) { if (!spark || !cs) return; const P = spark.m.geometry.attributes.position, N = spark.m.geometry.attributes.aN, p = P.array, n = N.array, B = spark.B; let ch = 0; const k0 = spark.k; spark.k = (k0 + 130) % GN;
    for (let i = 0; i < GN; i++) { const x = B[i * 2] + Math.round((me.x - B[i * 2]) / GT) * GT, z = B[i * 2 + 1] + Math.round((me.z - B[i * 2 + 1]) / GT) * GT; if (p[i * 3] !== Math.fround(x) || p[i * 3 + 2] !== Math.fround(z) || (i - k0 + GN) % GN < 130) { const e = 0.06, gx = top(x - e, z) - top(x + e, z), gz = top(x, z - e) - top(x, z + e), l = 1 / Math.hypot(gx, 2 * e, gz); p[i * 3] = x; p[i * 3 + 1] = top(x, z) + 0.004; p[i * 3 + 2] = z; n[i * 3] = gx * l; n[i * 3 + 1] = 2 * e * l; n[i * 3 + 2] = gz * l; ch = 1; } } if (ch) P.needsUpdate = N.needsUpdate = true; }
  /* одинаковые детали машин рисуются одним вызовом: сетка и материал у них общие. Исходные детали остаются на месте и двигаются как раньше, но видит их только камера со слоем 31, то есть никто */
  const bt = { seen: new Map(), sets: new Map(), fr: new T.Frustum(), pm: new T.Matrix4(), sp: new T.Sphere() };
  function batch() {
    const { seen, sets, fr, pm, sp } = bt, now = new Set(); let ch = 0;
    for (const o of scene.children) if (o.isGroup && o.children.length) now.add(o);
    for (const g of seen.keys()) if (!now.has(g)) { for (const m of seen.get(g)) m.layers.set(0); seen.delete(g); ch = 1; }
    for (const g of now) if (!seen.has(g)) { const L = []; if (g.matrixAutoUpdate) g.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && !o.material.transparent && !o.children.length && Object.keys(o.geometry.morphAttributes).length === 0) L.push(o); }); seen.set(g, L); ch = 1; }
    if (ch) { const by = new Map(); for (const L of seen.values()) for (const m of L) { const k = m.geometry.id + "_" + m.material.id; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
      for (const [k, s] of sets) if (!by.has(k) || by.get(k).length < 3) { scene.remove(s.m); s.m.dispose(); s.mt.dispose(); sets.delete(k); for (const m of by.get(k) || []) m.layers.set(0); }
      for (const [k, L] of by) { if (L.length < 3) continue; let s = sets.get(k); if (!s || s.m.instanceMatrix.count < L.length) { if (s) { scene.remove(s.m); s.m.dispose(); s.mt.dispose(); } const src = L[0].material, mt = src.clone(), key = src.customProgramCacheKey, bc = src.onBeforeCompile; mt.customProgramCacheKey = () => key.call(src) + "b"; mt.onBeforeCompile = (h, r) => { bc.call(src, h, r); h.vertexShader = h.vertexShader.replace("vO+=instanceMatrix[3].xyz*1.7;", ""); };   // рисунок ржавчины привязан к детали и не плывёт, когда машина едет
          const m = new T.InstancedMesh(L[0].geometry, mt, L.length + 6); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = L[0].castShadow; m.receiveShadow = L[0].receiveShadow; m.matrixAutoUpdate = false; m.name = "batch"; scene.add(m); s = { m, mt }; sets.set(k, s); } s.L = L; for (const m of L) m.layers.set(31); } }
    if (!sets.size) return; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const c = cam.position, S2 = (SH * 1.5) ** 2;
    for (const { m, L } of sets.values()) { const g = L[0].geometry, A = m.instanceMatrix.array; if (!g.boundingSphere) g.computeBoundingSphere(); let n = 0; for (const o of L) { let v = o.visible; for (let p = o.parent; v && p && p !== scene; p = p.parent) v = p.visible; if (!v) continue; sp.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); const d = sp.center.distanceToSquared(c); if (sp.radius * sp.radius < d * 4e-6 || (d > S2 && !fr.intersectsSphere(sp))) continue; o.matrixWorld.toArray(A, n++ * 16); } m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true; }
  }
  /* мягкая тень под каждой машиной: карта теней работает только рядом, а без тени машина вдали будто висит над песком */
  const BN = 160, blob = (() => { const g = new T.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); const m = new T.InstancedMesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, vertexShader: "varying vec2 vU;varying float vK;void main(){vU=position.xz;vec4 w=instanceMatrix*vec4(position,1.);vK=1.-smoothstep(60.,110.,length(w.xyz-cameraPosition));gl_Position=projectionMatrix*viewMatrix*w;}", fragmentShader: "varying vec2 vU;varying float vK;void main(){float d=1.-smoothstep(.35,1.,length(vU));gl_FragColor=vec4(mix(vec3(1.),vec3(.42,.40,.42),d*vK),1.);}" }), BN); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.renderOrder = 4; m.matrixAutoUpdate = false; scene.add(m); return m; })();
  function blobs(me) {
    if (!cs) return; const A = blob.instanceMatrix.array, BY = C.BODY || []; let n = 0; for (const a of cs.rt.agents) { if (n >= BN) break; const dx = a.x - me.x, dz = a.z - me.z; if (dx * dx + dz * dz > 12100 || !(a.x === a.x) || a.dive > 0.35) continue; const H = C.HELPERS[a.t], fly = H.kind ? H.kind === "air" : a.t === 1, b = (BY[a.t] || 0.8) * (fly ? 1.1 : 1.35), e = b * 0.7, y = C.surf(cs, a.x, a.z), l = C.surf(cs, a.x - e, a.z), r = C.surf(cs, a.x + e, a.z), u = C.surf(cs, a.x, a.z - e), d = C.surf(cs, a.x, a.z + e), gx = C.clamp((r - l) / (2 * e), -1.5, 1.5), gz = C.clamp((d - u) / (2 * e), -1.5, 1.5), k = n++ * 16; A.fill(0, k, k + 16); A[k] = b; A[k + 1] = gx * b; A[k + 5] = 1; A[k + 9] = gz * b; A[k + 10] = b; A[k + 12] = a.x; A[k + 13] = Math.max(y, (l + r + u + d) / 4) + 0.03; A[k + 14] = a.z; A[k + 15] = 1; }
    blob.count = n; blob.visible = n > 0; if (n) blob.instanceMatrix.needsUpdate = true;
  }
  /* ветер срывает песок с гребней: ищем рядом острый верх дюны и пускаем с него низкую струйку */
  function crest(dt, wind) {
    if (!cs || !pon) return; const c = cam.position; for (let q = 0; q < (LOW ? 2 : 5); q++) { const a = Math.random() * 6.283, d = 5 + Math.random() * 34, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, y = C.surf(cs, x, z), e = 1.6, k = 2 * y - C.surf(cs, x - e, z) - C.surf(cs, x + e, z), k2 = 2 * y - C.surf(cs, x, z - e) - C.surf(cs, x, z + e); if (Math.max(k, k2) < 0.42) continue; const cl = areaCol(x, z).map(v => v * 0.95); for (let i = 0; i < 2; i++) P.push({ x: x + (Math.random() - 0.5) * 1.5, y: y + 0.06 + Math.random() * 0.1, z: z + (Math.random() - 0.5) * 1.5, vx: wind * (1.2 + Math.random()), vy: 0.12, vz: (Math.random() - 0.5) * 0.5, l: 1.5 + Math.random(), r: 0.16 + Math.random() * 0.2, a: 0.10, g: 0.12, c: cl }); } if (P.length > PN) P.length = PN;
  }
  let q = LOW ? 0.62 : 1; function size() { const w = innerWidth, h = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, LOW ? 1 : 1.5) * q); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 78 : 66; cam.updateProjectionMatrix(); U.uPx.value = 2.2 * Math.tan(cam.fov * Math.PI / 360) / (h * R.getPixelRatio()); pmat.uniforms.uH.value = h * R.getPixelRatio() * 0.8; }
  /* смена размера стирает холст, поэтому она откладывается до начала следующего кадра: сразу за ней идёт рисование, чёрного кадра нет */
  let rs = 0; addEventListener("resize", () => { rs = 1; }); let sk = 0;
  function render(me, t) {
    if (rs) { rs = 0; size(); } sparks(me); scene.updateMatrixWorld(); batch(); blobs(me); U.uT.value = t; R.info.reset(); const S = U.uSun.value;
    R.shadowMap.autoUpdate = false; if (!LOW || sk++ % 3 === 0) { const st = SH * 2 / SM * 8, x = Math.round((me.x - Math.sin(me.yaw || 0) * SH * 0.4) / st) * st, z = Math.round((me.z - Math.cos(me.yaw || 0) * SH * 0.4) / st) * st; sun.target.position.set(x, 0, z); sun.position.set(x + S.x * 90, S.y * 90, z + S.z * 90); R.shadowMap.needsUpdate = true; }
    R.clear(); R.render(scene, cam); sun2.target.position.copy(cam.position); sun2.position.copy(cam.position).addScaledVector(S, 4); R.shadowMap.needsUpdate = !LOW || sk % 2 === 0; R.clearDepth(); R.render(fp, cam);
  }
  return { R, scene, fp, cam, U, light, build, terrain, mat, puff, particles, size, render, carve, suck, foot, footClear, LOW, SOFT, want, gpu: probe, setWant(v) { try { localStorage.setItem(QK, v); } catch {} }, quality(v) { q = v; size(); }, get q() { return q; }, areaCol, stat: () => ({ chunks: lev.reduce((n, l) => n + l.tl.filter(t => t.m.visible).length, 0), pool: 0 }) };
})();
