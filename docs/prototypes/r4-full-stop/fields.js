// Two small fragment-shader surfaces: the heat-reactive portrait and the cloudscape.
const QUAD = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";

function surface(canvas, source, names) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, source]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(shader)); return null; }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program); gl.useProgram(program);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(names.map((k) => [k, gl.getUniformLocation(program, k)]));
  return { gl, u, draw: () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) };
}

function texture(gl, unit) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
}

const HEAT = `
precision highp float; varying vec2 v; uniform sampler2D img, heat; uniform float t;
void main(){
  vec2 uv = vec2(v.x, 1.-v.y);
  float e = .012;
  float h = texture2D(heat,uv).r;
  vec2 g = vec2(texture2D(heat,uv+vec2(e,0.)).r-texture2D(heat,uv-vec2(e,0.)).r, texture2D(heat,uv+vec2(0.,e)).r-texture2D(heat,uv-vec2(0.,e)).r);
  vec2 shimmer = vec2(sin(uv.y*60.+t*5.), cos(uv.x*52.-t*4.))*.0016*h;
  vec2 w = clamp(uv - g*.06 + shimmer, .001, .999);
  float l = dot(texture2D(img,w).rgb, vec3(.3,.59,.11));
  vec3 cold = vec3(l)*vec3(.97,.985,1.);
  float k = clamp(l*1.02+h*.04,0.,1.);
  vec3 hot = mix(vec3(.05,.03,.04), vec3(.42,.07,.03), smoothstep(0.,.28,k));
  hot = mix(hot, vec3(.92,.33,.14), smoothstep(.22,.56,k));
  hot = mix(hot, vec3(1.,.80,.60), smoothstep(.62,1.05,k));
  gl_FragColor = vec4(mix(cold,hot,smoothstep(.06,.5,h)),1.);
}`;

export async function heatPortrait(figure) {
  const img = figure.querySelector("img");
  img.loading = "eager"; await img.decode();
  const canvas = document.createElement("canvas"); canvas.width = canvas.height = 800;
  const s = surface(canvas, HEAT, ["img", "heat", "t"]); if (!s) return;
  const { gl, u } = s, N = 96;
  const map = document.createElement("canvas"); map.width = map.height = N;
  const ctx = map.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, N, N);
  texture(gl, 0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  texture(gl, 1); gl.uniform1i(u.img, 0); gl.uniform1i(u.heat, 1);
  const touch = (x, y, r = 15, a = .34) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); until = performance.now() + 4200; wake();
  };
  let frame = 0, until = 0, visible = false;
  const tick = (now) => {
    frame = 0; if (!visible) return;
    ctx.fillStyle = "rgba(0,0,0,.022)"; ctx.fillRect(0, 0, N, N);
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, map);
    gl.uniform1f(u.t, now / 1000 % 1000); s.draw();
    if (now < until) wake();
  };
  const wake = () => { if (!frame && visible) frame = requestAnimationFrame(tick); };
  figure.append(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }).observe(figure);
  let last = null;
  figure.addEventListener("pointermove", (e) => {
    const b = figure.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * N, y = (e.clientY - b.top) / b.height * N;
    const steps = last ? Math.min(8, Math.ceil(Math.hypot(x - last.x, y - last.y) / 5)) : 1;
    for (let i = 1; i <= steps; i++) touch(last ? last.x + (x - last.x) * i / steps : x, last ? last.y + (y - last.y) * i / steps : y, 15, .3);
    last = { x, y };
  }, { passive: true });
  figure.addEventListener("pointerdown", (e) => { // a fingertip leaves heat at once, before it moves
    if (e.pointerType === "mouse") return;
    const b = figure.getBoundingClientRect(); last = { x: (e.clientX - b.left) / b.width * N, y: (e.clientY - b.top) / b.height * N };
    touch(last.x, last.y, 18, .6);
  }, { passive: true });
  figure.addEventListener("pointerleave", () => { last = null; }, { passive: true });
  s.draw(); figure.classList.add("live");
  // scroll leaves a pass of heat too, so touch screens get the same surface
  return (p) => touch(N * (.1 + .8 * p), N * (.32 + .22 * Math.sin(p * 5)), 21, .17);
}

const CLOUD = `
precision highp float; varying vec2 v; uniform float t, asp, sc; uniform vec2 m;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
void main(){
  vec2 p = vec2(v.x*asp, v.y*1.75 + sc*.5) + m*.05;
  vec2 q = vec2(fbm(p*1.3+t*.045), fbm(p*1.3+vec2(4.1,1.7)-t*.03));
  float c = fbm(p*1.55 + q*1.35 + vec2(t*.07,0.));
  float d = fbm(p*1.55 + q*1.35 + vec2(t*.07,0.) + vec2(.02,-.11));
  float body = smoothstep(.34,.78,c);
  float lit = clamp((c-d)*5.+.34,0.,1.);
  float low = smoothstep(.60,.16,v.y);
  vec3 sky = mix(vec3(.16,.185,.225), vec3(.045,.05,.062), smoothstep(.1,.95,v.y));
  sky = mix(sky, vec3(.70,.225,.10), low*low*.85);
  vec3 cloud = mix(vec3(.07,.078,.096), vec3(.74,.75,.77), lit*lit);
  cloud = mix(cloud, mix(vec3(.16,.06,.045), vec3(1.,.55,.32), lit), low*.9);
  vec3 col = mix(sky, cloud, body*.94);
  float edge = smoothstep(0.,.24,v.y)*smoothstep(1.,.80,v.y);
  col = mix(vec3(.047,.051,.059), col, edge);
  gl_FragColor = vec4(col,1.);
}`;

export function cloudscape(canvas) {
  const s = surface(canvas, CLOUD, ["t", "asp", "sc", "m"]); if (!s) return null;
  const { gl, u } = s; let visible = false, frame = 0, mx = 0, my = 0, tx = 0, ty = 0, scroll = 0, skip = false;
  const size = () => { // soft subject, so a small buffer is enough
    canvas.width = Math.min(480, Math.round(canvas.offsetWidth / (canvas.offsetWidth < 768 ? 1.6 : 3))); canvas.height = Math.round(canvas.width * canvas.offsetHeight / canvas.offsetWidth);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform1f(u.asp, Math.max(1, canvas.offsetWidth / canvas.offsetHeight * 1.35));
  };
  const tick = (now) => {
    frame = 0; if (!visible) return;
    skip = !skip;
    if (skip) { mx += (tx - mx) * .06; my += (ty - my) * .06;
      gl.uniform1f(u.t, now / 1000 % 4000); gl.uniform1f(u.sc, scroll); gl.uniform2f(u.m, mx, my); s.draw(); }
    frame = requestAnimationFrame(tick);
  };
  size(); new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !frame) frame = requestAnimationFrame(tick); }).observe(canvas);
  return { pointer(x, y) { tx = x; ty = y; }, scroll(p) { scroll = p; } };
}

// Low-resolution forest, drawn once per layer and panned with the walk.
export function forest(canvas) {
  const ctx = canvas.getContext("2d"); let layers = [], W = 0, H = 0;
  const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const build = () => {
    const unit = canvas.offsetHeight / 130; H = 130; W = Math.ceil(canvas.offsetWidth / unit);
    canvas.width = W; canvas.height = H;
    layers = [["#3a140a", .18, 17, 1, 3], ["#260d07", .4, 31, 3, 7], ["#0d0605", .8, 74, 7, 29]].map(([color, speed, gap, thick, seed]) => {
      const c = document.createElement("canvas"); c.width = Math.ceil(W * (1 + speed * 2.6)); c.height = H;
      const g = c.getContext("2d"), r = rnd(seed * 7919); g.fillStyle = color;
      for (let x = -4; x < c.width; x += gap * (.5 + r())) {
        const w = Math.max(1, Math.round(thick * (.6 + r() * .9))); let cx = Math.round(x);
        for (let y = H; y > 0; y -= 4) { if (r() < .22) cx += r() < .5 ? -1 : 1; g.fillRect(cx, y - 4, w + (y > H - 8 ? 2 : 0), 4);
          if (y < H * .72 && r() < .11) { const dir = r() < .5 ? -1 : 1, len = 4 + Math.round(r() * thick * 4); let by = y; for (let i = 0; i < len; i++) { if (i % 2) by--; g.fillRect(cx + (dir > 0 ? w : 0) + dir * i, by, 1, i < len / 2 && thick > 2 ? 2 : 1); } } }
      }
      return { c };
    });
  };
  build();
  const draw = (p) => { ctx.clearRect(0, 0, W, H); for (const { c } of layers) ctx.drawImage(c, -Math.round(p * (c.width - W)), 0); };
  return { build, draw };
}
