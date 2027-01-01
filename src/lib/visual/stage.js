// The page's only WebGL context. Every 3D or shader surface is painted here, off screen, and then
// handed over as a bitmap to the canvas that sits in the layout. One context, one frame loop.

const queue = new Set();
let frame = 0;

const run = (now) => {
  frame = 0;
  const jobs = [...queue];
  queue.clear();
  for (const job of jobs) job(now);
};

/** Runs `job` on the next frame. Asking twice before that frame runs it once. */
export const schedule = (job) => {
  queue.add(job);
  if (!frame) frame = requestAnimationFrame(run);
};

const QUAD = `
attribute vec2 a; varying vec2 v;
void main(){ v = a*.5+.5; gl_Position = vec4(a,0.,1.); }`;

export function createStage({ onLost }) {
  // Handing a bitmap over costs nothing on the main thread; older browsers get a plain copy instead.
  const handsOver = "OffscreenCanvas" in window && "ImageBitmapRenderingContext" in window;
  const canvas = handsOver ? new OffscreenCanvas(1, 1) : document.createElement("canvas");
  const options = { alpha: true, antialias: true, premultipliedAlpha: true };
  const gl = canvas.getContext("webgl2", options) ?? canvas.getContext("webgl", options);
  if (!gl) return null;

  let alive = true;
  canvas.addEventListener("webglcontextlost", () => {
    alive = false;
    onLost();
  });

  /** Resolves once the GPU has finished what it was asked, so compiling never holds the main thread. */
  const settled = async () => {
    if (!gl.fenceSync) return;
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (alive && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) {
      await new Promise(requestAnimationFrame);
    }
    gl.deleteSync(fence);
  };

  const link = async (vertex, fragment, names) => {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "a");
    gl.bindAttribLocation(program, 1, "b");
    gl.linkProgram(program);
    await settled();
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`WebGL program failed: ${gl.getProgramInfoLog(program)}`);
    }
    const uniforms = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
    return { program, uniforms };
  };

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.clearColor(0, 0, 0, 0);

  return {
    gl,
    link,
    /** Draws once out of sight: the first use of a program is the slow one. */
    async warmUp(draw) {
      draw();
      await settled();
    },
    /** A full-surface fragment shader. */
    async shader(fragment, names) {
      const { program, uniforms } = await link(QUAD, fragment, names);
      return {
        uniforms,
        draw(setUniforms) {
          gl.useProgram(program);
          gl.disable(gl.DEPTH_TEST);
          gl.bindBuffer(gl.ARRAY_BUFFER, quad);
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
          setUniforms(uniforms);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        },
      };
    },
    /** Wraps a canvas in the layout so that `paint` can fill it. */
    surface(element) {
      return { canvas: element, context: element.getContext(handsOver ? "bitmaprenderer" : "2d") };
    },
    /** Draws at the size of the surface's canvas and shows the result there. */
    paint({ canvas: element, context }, draw) {
      const { width, height } = element;
      if (!alive || !width || !height) return;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      draw();
      if (handsOver) {
        context.transferFromImageBitmap(canvas.transferToImageBitmap());
        return;
      }
      context.globalCompositeOperation = "copy";
      context.drawImage(canvas, 0, 0);
    },
  };
}
