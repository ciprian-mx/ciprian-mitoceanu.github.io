/* Shaders. Two WebGL programs give the paper its third dimension:
   CST.gl.stage(canvas, layers)   composites flat paper layers as a diorama: each layer sits at a height above the
                                  backdrop, the lamp casts soft shadows from every layer onto the ones below (the
                                  penumbra widens with distance), cut edges catch the light, and fibres, felt fuzz
                                  and cardboard grain are lit per pixel.
   CST.gl.pixels(canvas)          shows a low-resolution pixel canvas as a paper mosaic: every colour region is a
                                  hand-cut piece with a wobbly edge, raised pieces cast shadows on the background
                                  and the paper grain shows through.
   Both fall back cleanly: CST.gl.ok is false when WebGL is missing or the visitor turned shaders off. */
(function () {
  'use strict';
  const CST = window.CST, doc = document;
  const G = CST.gl = {};

  let probe = null;
  G.supported = (function () {
    try { const c = doc.createElement('canvas'); probe = c.getContext('webgl', { failIfMajorPerformanceCaveat: true }) || c.getContext('experimental-webgl'); return !!probe; } catch (e) { return false; }
  })();
  if (probe) { const ext = probe.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); probe = null; }
  Object.defineProperty(G, 'ok', { get() { return G.supported && !(CST.settings && CST.settings.shaders === false); } });

  const NOISE = `
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
    float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 3; i++){ s += a * vnoise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;
  const VERT = `attribute vec2 a; varying vec2 vUv; void main(){ vUv = vec2(a.x * .5 + .5, .5 - a.y * .5); gl_Position = vec4(a, 0., 1.); }`;

  function compile(gl, vs, fs) {
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  function quad(gl) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); return b; }
  function texture(gl, filter) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    return t;
  }
  function context(canvas, opts) {
    const o = Object.assign({ alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }, opts || {});
    return canvas.getContext('webgl', o) || canvas.getContext('experimental-webgl', o);
  }

  /* ======================= Stage compositor ======================= */
  function stageFrag(n) {
    return `precision highp float;
    #define N ${n}
    varying vec2 vUv;
    uniform sampler2D uT[N]; uniform float uZ[N]; uniform float uMat[N];
    uniform vec2 uRes; uniform vec3 uLight; uniform float uLightR; uniform float uSpot; uniform float uScale;
    uniform vec3 uLightCol; uniform vec3 uAmb; uniform vec3 uBg; uniform float uVig;
    ${NOISE}
    void main(){
      vec2 P = vUv * uRes;
      vec4 c[N];
      for (int i = 0; i < N; i++) c[i] = texture2D(uT[i], vUv);
      vec2 gp = P / uScale;
      float g0 = fbm(gp * .5), gx = fbm(gp * .5 + vec2(.4, 0.)), gy = fbm(gp * .5 + vec2(0., .4));
      vec3 Ng = vec3((g0 - gx) * 1.5, (g0 - gy) * 1.5, 1.);
      float fib = vnoise(gp * vec2(.16, 1.7) + vec2(3.1, 0.)) * .6 + vnoise(gp * vec2(1.5, .2)) * .4;
      vec3 col = vec3(0.); float T = 1.;
      for (int k = N - 1; k >= 0; k--) {
        if (T < .01) break;
        vec4 ck = c[k];
        if (ck.a < .004) continue;
        vec3 alb = ck.rgb / ck.a;
        float zk = uZ[k];
        float occD = 0., occA = 0.;
        for (int j = 0; j < N; j++) {
          if (j <= k) continue;
          float dz = uZ[j] - zk;
          float t = dz / max(uLight.z - zk, 1.);
          vec2 Q = P + (uLight.xy - P) * t;
          float pen = (1.5 + uLightR * t);
          float a = texture2D(uT[j], (Q + vec2(.5, .9) * pen) / uRes).a + texture2D(uT[j], (Q + vec2(-.9, .5) * pen) / uRes).a
                  + texture2D(uT[j], (Q + vec2(-.5, -.9) * pen) / uRes).a + texture2D(uT[j], (Q + vec2(.9, -.5) * pen) / uRes).a;
          occD = max(occD, a * .25 * clamp(dz / (12. * uScale), .35, 1.));
          float ab = dz * .3;
          float ao = texture2D(uT[j], (P + vec2(ab * .35, ab)) / uRes).a + texture2D(uT[j], (P + vec2(-ab * .7, ab * .55)) / uRes).a;
          occA = max(occA, ao * .5 * clamp(dz / (40. * uScale), .25, 1.));
        }
        float e = 1.4 * uScale;
        float ax = texture2D(uT[k], (P + vec2(e, 0.)) / uRes).a - texture2D(uT[k], (P - vec2(e, 0.)) / uRes).a;
        float ay = texture2D(uT[k], (P + vec2(0., e)) / uRes).a - texture2D(uT[k], (P - vec2(0., e)) / uRes).a;
        float m = uMat[k];
        float bump = m > .5 && m < 1.5 ? 2.2 : (m > 1.5 ? 1.3 : 1.);
        vec3 Nn = normalize(vec3(Ng.xy * bump - vec2(ax, ay) * 1.7, 1.));
        vec3 Lv = normalize(vec3(uLight.xy - P, uLight.z - zk));
        float diff = max(dot(Nn, Lv), 0.);
        float spot = 1. - smoothstep(uSpot * .15, uSpot * 1.3, length(uLight.xy - P));
        vec3 lit = uAmb * (1. - occA * .5) + uLightCol * diff * (.3 + .7 * spot) * (1. - occD * .8);
        vec3 cc = alb * lit;
        if (m < .5) cc *= .962 + .058 * fib;
        else if (m < 1.5) cc *= .86 + .22 * vnoise(gp * 1.6 + vec2(9.)) * (.7 + .3 * fib);
        else cc *= .93 + .1 * fbm(gp * 1.1) + .04 * sin(gp.y * 2.1);
        col += T * ck.a * cc; T *= 1. - ck.a;
      }
      col += T * uBg;
      vec2 q = vUv - .5; col *= 1. - dot(q, q) * uVig;
      gl_FragColor = vec4(col, 1.);
    }`;
  }

  function Stage(canvas, layers) {
    this.canvas = canvas; this.layers = layers; this.n = layers.length; this.lost = false;
    const gl = this.gl = context(canvas);
    if (!gl) throw new Error('no webgl');
    this.prog = compile(gl, VERT, stageFrag(this.n)); gl.useProgram(this.prog); quad(gl);
    this.tex = layers.map(() => texture(gl, gl.LINEAR));
    const U = this.u = {};
    ['uRes', 'uLight', 'uLightR', 'uSpot', 'uScale', 'uLightCol', 'uAmb', 'uBg', 'uVig'].forEach(k => U[k] = gl.getUniformLocation(this.prog, k));
    gl.uniform1iv(gl.getUniformLocation(this.prog, 'uT'), this.tex.map((_, i) => i));
    gl.uniform1fv(gl.getUniformLocation(this.prog, 'uMat'), layers.map(l => l.mat || 0));
    this.uZ = gl.getUniformLocation(this.prog, 'uZ');
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; if (this.onlost) this.onlost(); }, false);
  }
  /* rect (device px) uploads only the part of the layer that can change; the rest of the texture keeps its pixels */
  Stage.prototype.upload = function (i, src, rect) {
    if (this.lost) return; const gl = this.gl, sz = this.sz || (this.sz = []);
    gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]);
    const full = !sz[i] || sz[i][0] !== src.width || sz[i][1] !== src.height || !rect || rect.w >= src.width * 0.9;
    if (full) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); sz[i] = [src.width, src.height]; return; }
    const sc = this.scratch || (this.scratch = doc.createElement('canvas'));
    if (sc.width !== rect.w || sc.height !== rect.h) { sc.width = rect.w; sc.height = rect.h; }
    const x = sc.getContext('2d'); x.clearRect(0, 0, rect.w, rect.h); x.drawImage(src, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, rect.x, rect.y, gl.RGBA, gl.UNSIGNED_BYTE, sc);
  };
  Stage.prototype.render = function (o) {
    if (this.lost) return; const gl = this.gl, U = this.u, s = o.scale || 1;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(U.uRes, this.canvas.width, this.canvas.height);
    gl.uniform3f(U.uLight, o.light.x, o.light.y, o.light.z);
    gl.uniform1f(U.uLightR, o.light.r || 60 * s); gl.uniform1f(U.uSpot, o.spot || 600 * s); gl.uniform1f(U.uScale, s);
    gl.uniform3fv(U.uLightCol, o.lightCol || [1, 0.93, 0.8]); gl.uniform3fv(U.uAmb, o.amb || [0.42, 0.42, 0.52]);
    gl.uniform3fv(U.uBg, o.bg || [0.1, 0.08, 0.1]); gl.uniform1f(U.uVig, o.vig === undefined ? 0.5 : o.vig);
    gl.uniform1fv(this.uZ, this.layers.map(l => l.z * s));
    for (let i = 0; i < this.n; i++) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]); }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  Stage.prototype.destroy = function () { const ext = this.gl && this.gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); };
  G.stage = function (canvas, layers) { try { return new Stage(canvas, layers); } catch (e) { if (window.console) console.warn('[shaders] stage fallback:', e.message); return null; } };

  /* ======================= Pixel paper ======================= */
  const PIX_FRAG = `precision highp float;
    varying vec2 vUv;
    uniform sampler2D uSrc; uniform vec2 uSrcRes; uniform vec2 uOut; uniform vec3 uB0; uniform vec3 uB1; uniform vec3 uB2; uniform float uSeed; uniform float uDepth;
    ${NOISE}
    vec3 S(vec2 cell){ return texture2D(uSrc, (cell + .5) / uSrcRes).rgb; }
    float isBase(vec3 c){ return step(min(min(distance(c, uB0), distance(c, uB1)), distance(c, uB2)), .05); }
    void main(){
      vec2 p = vUv * uSrcRes;
      vec2 w = p + (vec2(vnoise(p * .8 + uSeed), vnoise(p * .8 + 31.7 + uSeed)) - .5) * .32;
      vec2 cell = floor(w), f = fract(w);
      vec3 c = S(cell);
      float base = isBase(c);
      vec3 cl = S(cell + vec2(-1., 0.)), cr = S(cell + vec2(1., 0.)), cu = S(cell + vec2(0., -1.)), cd = S(cell + vec2(0., 1.));
      float e = .16 + .08 * uDepth, hl = 0.;
      if (base < .5) {
        if (distance(cl, c) > .1 && f.x < e) hl += 1. - f.x / e;
        if (distance(cu, c) > .1 && f.y < e) hl += 1. - f.y / e;
        if (distance(cr, c) > .1 && f.x > 1. - e) hl -= (f.x - 1. + e) / e;
        if (distance(cd, c) > .1 && f.y > 1. - e) hl -= (f.y - 1. + e) / e;
      }
      float sh = 0.;
      if (base > .5) {
        vec2 o = vec2(.38, .55) * uDepth;
        sh += 1. - isBase(S(floor(w - o)));
        sh += 1. - isBase(S(floor(w - o + vec2(.22, .1))));
        sh += 1. - isBase(S(floor(w - o + vec2(-.1, .24))));
        sh += 1. - isBase(S(floor(w - o * 1.5)));
        sh *= .25;
      }
      vec3 col = c * (1. + clamp(hl, -1., 1.) * (.18 + .08 * uDepth)) * (1. - sh * (.4 + .14 * uDepth));
      vec2 g = vUv * uOut;
      float fib = vnoise(g * vec2(.18, 1.6) + uSeed) * .6 + vnoise(g * vec2(1.4, .22)) * .4;
      col *= .93 + .1 * fib + .04 * (fbm(p * 1.3) - .5);
      gl_FragColor = vec4(col, 1.);
    }`;

  function Pixels(src, o) {
    o = o || {};
    this.src = src; this.o = o;
    const c = this.canvas = doc.createElement('canvas');
    c.className = 'paperpx'; c.setAttribute('aria-hidden', 'true');
    const gl = this.gl = context(c);
    if (!gl) throw new Error('no webgl');
    this.prog = compile(gl, VERT, PIX_FRAG); gl.useProgram(this.prog); quad(gl);
    this.tex = texture(gl, gl.NEAREST);
    this.U = {}; ['uSrcRes', 'uOut', 'uB0', 'uB1', 'uB2', 'uSeed', 'uDepth'].forEach(k => this.U[k] = gl.getUniformLocation(this.prog, k));
    gl.uniform1i(gl.getUniformLocation(this.prog, 'uSrc'), 0);
    gl.uniform1f(this.U.uSeed, o.seed || 3.7); gl.uniform1f(this.U.uDepth, o.depth || 1);
    this.base = [[-9, -9, -9], [-9, -9, -9], [-9, -9, -9]]; this.frame = 0; this.on = false;
    src.parentNode.insertBefore(c, src.nextSibling);
    src.classList.add('has-paper');
    this.sync = () => { // follow the source canvas, including any transform it has
      const par = c.offsetParent || src.offsetParent || doc.body, r = src.getBoundingClientRect(), pr = par.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
      Object.assign(c.style, { left: (r.left - pr.left - par.clientLeft) + 'px', top: (r.top - pr.top - par.clientTop) + 'px', width: r.width + 'px', height: r.height + 'px' });
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    };
    this.ro = new ResizeObserver(this.sync); this.ro.observe(src); this.sync();
    this.loop = this.loop.bind(this);
  }
  Pixels.prototype.findBase = function () {
    const s = this.src, w = s.width, h = s.height; if (!w || !h) return;
    let d; try { d = s.getContext('2d').getImageData(0, 0, w, h).data; } catch (e) { return; }
    const counts = new Map(), step = Math.max(1, Math.floor((w * h) / 6000));
    for (let i = 0; i < w * h; i += step) { const k = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2]; counts.set(k, (counts.get(k) || 0) + 1); }
    const total = Math.ceil((w * h) / step), top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).filter(e => e[1] > total * 0.06);
    this.base = [0, 1, 2].map(i => top[i] ? [((top[i][0] >> 16) & 255) / 255, ((top[i][0] >> 8) & 255) / 255, (top[i][0] & 255) / 255] : [-9, -9, -9]);
  };
  Pixels.prototype.render = function () {
    const gl = this.gl, s = this.src; if (!s.width || !s.height || gl.isContextLost()) return;
    if (this.frame++ % 24 === 0) this.findBase();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, s);
    gl.uniform2f(this.U.uSrcRes, s.width, s.height); gl.uniform2f(this.U.uOut, this.canvas.width, this.canvas.height);
    gl.uniform3fv(this.U.uB0, this.base[0]); gl.uniform3fv(this.U.uB1, this.base[1]); gl.uniform3fv(this.U.uB2, this.base[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  Pixels.prototype.loop = function () { if (!this.on) return; this.render(); this.raf = requestAnimationFrame(this.loop); };
  Pixels.prototype.start = function () { if (this.on) return; this.on = true; this.sync(); this.loop(); };
  Pixels.prototype.stop = function () { this.on = false; cancelAnimationFrame(this.raf); };
  Pixels.prototype.destroy = function () {
    this.stop(); this.ro.disconnect(); this.src.classList.remove('has-paper');
    const ext = this.gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext();
    this.canvas.remove();
  };
  G.pixels = function (src, o) { if (!G.ok) return null; try { return new Pixels(src, o); } catch (e) { if (window.console) console.warn('[shaders] pixel fallback:', e.message); return null; } };
})();
