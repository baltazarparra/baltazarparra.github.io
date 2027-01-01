// One WebGL context for the 3D Smile. The canvas is moved between the two slots
// (opening and closing wordmark), so it scrolls with the page and never floats over content.
const VERT = `
attribute vec3 p; attribute vec3 n;
uniform vec3 r; uniform float fit;
varying vec3 N; varying vec3 P;
mat3 X(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 Y(float a){float s=sin(a),c=cos(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 Z(float a){float s=sin(a),c=cos(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void main(){
  mat3 m = Y(r.y)*X(r.x)*Z(r.z);
  vec3 q = m*(p*vec3(1.,1.,2.1));
  N = normalize(m*(n*vec3(1.,1.,.62))); P = q;
  float d = 4.4 - q.z;
  gl_Position = vec4(q.xy*fit*4.4, q.z*-.2*d, d);
}`;
const FRAG = `
precision highp float;
varying vec3 N; varying vec3 P;
uniform vec3 tint; uniform vec2 key; uniform float cool;
float box(vec3 d, vec3 c, vec2 s, float soft){
  vec3 u = normalize(cross(vec3(0.,1.,0.), c)), v = cross(c,u);
  float f = step(0., dot(d,c));
  vec2 q = abs(vec2(dot(d,u),dot(d,v))) - s;
  return f*(1.-smoothstep(0.,soft,q.x))*(1.-smoothstep(0.,soft,q.y));
}
void main(){
  vec3 n = normalize(N); if(!gl_FrontFacing) n = -n;
  n = normalize(n + vec3(P.xy*.42,0.)); // a slight dome, so the flat face catches light like enamel
  vec3 v = normalize(vec3(-P.xy*.24, 1.));
  vec3 l = normalize(vec3(key.x*.9-.35, key.y*.8+.75, .85));
  float d = max(dot(n,l)*.8+.2, 0.); d *= d;
  vec3 R = reflect(-v,n);
  float top = box(R, normalize(vec3(-.25+key.x*.3,.9,.45)), vec2(.5,.06), .12);
  float side = box(R, normalize(vec3(.95,.1+key.y*.3,.3)), vec2(.02,.5), .28);
  float fres = .05 + .95*pow(1.-max(dot(n,v),0.), 4.5);
  float back = pow(max(dot(n, normalize(vec3(.7,-.75,-.1))),0.), 2.);
  vec3 c = mix(tint*vec3(.34,.16,.2), tint*1.3, smoothstep(0.,.95,d));
  c += tint*tint*back*.55;
  c += mix(vec3(1.,.66,.48), vec3(.85,.26,.12), cool)*top*(.5+fres);
  c += mix(vec3(1.,.42,.22), vec3(.8,.3,.16), cool)*side*(.05+fres*.8);
  c = c/(1.+max(max(c.r,c.g),c.b)*.22);
  gl_FragColor = vec4(pow(c, vec3(1./2.2)), 1.);
}`;

export async function createSmile() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const res = await fetch("assets/smile-lite.bin");
  if (!res.ok) return null;
  const buf = await res.arrayBuffer();
  const head = new DataView(buf);
  const count = head.getUint32(12, true), pb = head.getUint32(16, true), nb = head.getUint32(20, true), ib = head.getUint32(24, true), pad = head.getUint32(28, true);
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(shader)); return null; }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, 32, pb + nb), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, 32 + pb + nb + pad, ib), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, "p"), n = gl.getAttribLocation(program, "n");
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 3, gl.SHORT, true, 0, 0);
  gl.enableVertexAttribArray(n); gl.vertexAttribPointer(n, 3, gl.BYTE, true, 0, pb);
  const u = Object.fromEntries(["r", "fit", "tint", "key", "cool"].map((k) => [k, gl.getUniformLocation(program, k)]));
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  let slot = null;
  return {
    canvas,
    mount(next) { if (slot !== next) { slot = next; next.append(canvas); this.resize(); } },
    resize() {
      if (!slot) return;
      const size = Math.round(slot.offsetWidth * 1.28 * Math.min(devicePixelRatio || 1, 2));
      if (canvas.width !== size) { canvas.width = canvas.height = size; }
    },
    draw({ pitch, yaw, roll, keyX, keyY, tint, cool }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(u.r, pitch, yaw, roll); gl.uniform1f(u.fit, 1 / 1.28 * .985);
      gl.uniform3fv(u.tint, tint); gl.uniform2f(u.key, keyX, keyY); gl.uniform1f(u.cool, cool);
      gl.drawElements(gl.TRIANGLES, count, ib / count === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);
    },
  };
}
