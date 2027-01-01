// A slow sky for the Clouds EP. Soft subject, so a small buffer at half rate is enough.
import { schedule } from "./stage.js";

const FRAGMENT = `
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

export async function createClouds(stage, canvas) {
  const { gl } = stage;
  const shader = await stage.shader(FRAGMENT, ["t", "asp", "sc", "m"]);
  const target = stage.surface(canvas);
  const aim = { x: 0, y: 0 };
  const drift = { x: 0, y: 0 };
  let clock = 0;
  let scroll = 0;
  let aspect = 1;
  let visible = false;
  let rest = false;

  const measure = () => {
    const { offsetWidth, offsetHeight } = canvas;
    if (!offsetWidth) return;
    canvas.width = Math.min(480, Math.round(offsetWidth / (offsetWidth < 768 ? 1.6 : 3)));
    canvas.height = Math.round((canvas.width * offsetHeight) / offsetWidth);
    aspect = Math.max(1, (offsetWidth / offsetHeight) * 1.35);
    stage.paint(target, draw);
  };
  const draw = () =>
    shader.draw((uniforms) => {
      gl.uniform1f(uniforms.t, clock);
      gl.uniform1f(uniforms.asp, aspect);
      gl.uniform1f(uniforms.sc, scroll);
      gl.uniform2f(uniforms.m, drift.x, drift.y);
    });
  const tick = (now) => {
    if (!visible) return;
    rest = !rest;
    if (!rest) {
      clock = (now / 1000) % 4000;
      drift.x += (aim.x - drift.x) * 0.06;
      drift.y += (aim.y - drift.y) * 0.06;
      stage.paint(target, draw);
    }
    schedule(tick);
  };

  await stage.warmUp(draw);
  new ResizeObserver(measure).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) schedule(tick);
  }).observe(canvas);

  return {
    pointer(x, y) {
      aim.x = x;
      aim.y = y;
    },
    scroll(progress) {
      scroll = progress;
    },
  };
}
