// The portrait answers to heat: pointer, finger and scroll warm the print, and it cools down again.
import { schedule } from "./stage.js";

const FRAGMENT = `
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

const MAP = 96;
const SIZE = 800;
const COOLING_MS = 4200;

export async function createHeatPortrait(stage, figure) {
  const image = figure.querySelector("img");
  image.loading = "eager";
  await image.decode();

  const { gl } = stage;
  const shader = await stage.shader(FRAGMENT, ["img", "heat", "t"]);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  canvas.setAttribute("aria-hidden", "true");
  const target = stage.surface(canvas);
  const map = document.createElement("canvas");
  map.width = map.height = MAP;
  const heat = map.getContext("2d", { willReadFrequently: true });
  heat.fillRect(0, 0, MAP, MAP);

  const texture = (unit, source) => {
    const handle = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, handle);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
  };
  texture(0, image);
  texture(1, map);

  let hotUntil = 0;
  let visible = false;
  let clock = 0;
  const draw = () =>
    shader.draw((uniforms) => {
      gl.activeTexture(gl.TEXTURE1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, map);
      gl.uniform1i(uniforms.img, 0);
      gl.uniform1i(uniforms.heat, 1);
      gl.uniform1f(uniforms.t, clock);
    });
  const tick = (now) => {
    if (!visible) return;
    clock = (now / 1000) % 1000;
    heat.fillStyle = "rgba(0,0,0,.022)";
    heat.fillRect(0, 0, MAP, MAP);
    stage.paint(target, draw);
    if (now < hotUntil) schedule(tick);
  };
  const warm = (x, y, radius, strength) => {
    const glow = heat.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, `rgba(255,255,255,${strength})`);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    heat.fillStyle = glow;
    heat.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    hotUntil = performance.now() + COOLING_MS;
    schedule(tick);
  };

  let last = null;
  const locate = (event) => {
    const box = figure.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * MAP, y: ((event.clientY - box.top) / box.height) * MAP };
  };
  figure.addEventListener(
    "pointermove",
    (event) => {
      const point = locate(event);
      const from = last ?? point;
      const steps = Math.min(8, Math.max(1, Math.ceil(Math.hypot(point.x - from.x, point.y - from.y) / 5)));
      for (let step = 1; step <= steps; step += 1) {
        const part = step / steps;
        warm(from.x + (point.x - from.x) * part, from.y + (point.y - from.y) * part, 15, 0.3);
      }
      last = point;
    },
    { passive: true },
  );
  figure.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType === "mouse") return;
      last = locate(event); // a fingertip leaves heat at once, before it moves
      warm(last.x, last.y, 18, 0.6);
    },
    { passive: true },
  );
  figure.addEventListener(
    "pointerleave",
    () => {
      last = null;
    },
    { passive: true },
  );

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule(tick);
  }).observe(figure);

  await stage.warmUp(draw);
  stage.paint(target, draw);
  figure.append(canvas);
  figure.classList.add("live");

  // Scrolling leaves a pass of heat too, so touch screens get the same surface.
  return (progress) => warm(MAP * (0.1 + 0.8 * progress), MAP * (0.32 + 0.22 * Math.sin(progress * 5)), 21, 0.17);
}
