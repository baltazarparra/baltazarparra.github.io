// The 3D Smile: quantized geometry, lit like enamel. It closes the wordmark as its full stop.
const VERTEX = `
attribute vec3 a; attribute vec3 b;
uniform vec3 r; uniform float fit;
varying vec3 N; varying vec3 P;
mat3 X(float a){float s=sin(a),c=cos(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 Y(float a){float s=sin(a),c=cos(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 Z(float a){float s=sin(a),c=cos(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void main(){
  mat3 m = Y(r.y)*X(r.x)*Z(r.z);
  vec3 q = m*(a*vec3(1.,1.,2.1));
  N = normalize(m*(b*vec3(1.,1.,.62))); P = q;
  float d = 4.4 - q.z;
  gl_Position = vec4(q.xy*fit*4.4, q.z*-.2*d, d);
}`;

const FRAGMENT = `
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

/** The canvas is larger than the ball, so the turning rim is never cropped. Matches `.ball canvas`. */
export const BLEED = 1.28;

export async function createSmile(stage) {
  const response = await fetch("/smile-lite.bin");
  if (!response.ok) throw new Error(`Smile geometry: ${response.status}`);
  const data = await response.arrayBuffer();
  const header = new DataView(data);
  const [count, positionBytes, normalBytes, indexBytes, padding] = [12, 16, 20, 24, 28].map((at) =>
    header.getUint32(at, true),
  );

  const { gl } = stage;
  const { program, uniforms } = await stage.link(VERTEX, FRAGMENT, ["r", "fit", "tint", "key", "cool"]);
  const vertices = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, 32, positionBytes + normalBytes), gl.STATIC_DRAW);
  const indices = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint8Array(data, 32 + positionBytes + normalBytes + padding, indexBytes),
    gl.STATIC_DRAW,
  );
  const indexType = indexBytes / count === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;

  const drawSmile = ({ pitch, yaw, roll, keyX, keyY, tint, cool }) => {
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.SHORT, true, 0, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.BYTE, true, 0, positionBytes);
    gl.uniform3f(uniforms.r, pitch, yaw, roll);
    gl.uniform1f(uniforms.fit, 0.985 / BLEED);
    gl.uniform3fv(uniforms.tint, tint);
    gl.uniform2f(uniforms.key, keyX, keyY);
    gl.uniform1f(uniforms.cool, cool);
    gl.drawElements(gl.TRIANGLES, count, indexType, 0);
  };

  await stage.warmUp(() => drawSmile({ pitch: 0, yaw: 0, roll: 0, keyX: 0, keyY: 0, tint: [0, 0, 0], cool: 0 }));
  return drawSmile;
}
