/**
 * Cloth peel for the opening: the silk is a finely divided sheet that rolls
 * up from the bottom-right corner around a soft cylinder and folds back over
 * itself toward the top-left, the way a saree lifts when it is drawn off a
 * table. The edge of the roll ripples a little, the back of the silk shows
 * duller on the fold, and the roll casts a shadow on the page underneath.
 *
 * Plain WebGL, no library. Returns null when WebGL is not available so the
 * caller can fall back to the CSS reveal.
 */

const VERT = `
attribute vec2 aPos;
uniform vec2 uRes;
uniform vec2 uDir;
uniform float uL;
uniform float uR;
uniform float uWave;
uniform float uTime;
varying vec2 vUv;
varying float vTheta;
void main() {
  vec2 o = uRes;                       // bottom-right corner, in pixels
  vec2 n = vec2(-uDir.y, uDir.x);
  vec2 rel = aPos - o;
  float s = dot(rel, uDir);            // distance from the corner along the pull
  float t = dot(rel, n);
  // a soft, travelling ripple along the roll so it reads as cloth, not paper
  float L = uL + uWave * (sin(t * 0.009 + uTime * 2.3) * 0.7 + sin(t * 0.021 - uTime * 1.7) * 0.3);
  float PI = 3.14159265;
  float sN = s;
  float z = 0.0;
  float th = 0.0;
  if (s < L) {
    float a = L - s;
    if (a < PI * uR) {
      th = a / uR;
      sN = L - uR * sin(th);
      z = uR * (1.0 - cos(th));
    } else {
      th = PI;
      sN = L + (a - PI * uR);
      z = 2.0 * uR;
      // the folded-back part floats and sways a little
      z += 0.04 * (a - PI * uR);
    }
  }
  vec2 p = o + uDir * sN + n * t;
  vec2 c = uRes * 0.5;
  float k = 2600.0 / (2600.0 - z);
  p = c + (p - c) * k;
  vUv = aPos / uRes;
  vTheta = th;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, -z / 4000.0, 1.0);
}`;

const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform float uSheen;
varying vec2 vUv;
varying float vTheta;
void main() {
  vec3 col = texture2D(uTex, vUv).rgb;
  float th = vTheta;
  if (gl_FrontFacing) {
    // front: darker as the cloth turns away, a gold glint where it bends
    float shade = 0.72 + 0.28 * cos(min(th, 1.5707));
    float glint = pow(max(0.0, sin(th * 1.2)), 6.0) * 0.32;
    float band = exp(-pow((vUv.x + vUv.y - uSheen) * 5.0, 2.0)) * 0.22;
    col = col * shade + vec3(1.0, 0.86, 0.6) * (glint + band);
  } else {
    // back of the silk: the weave shows through, duller and warmer
    vec3 back = mix(col, vec3(0.62, 0.12, 0.07), 0.55) * 0.78;
    float shade = 0.7 + 0.3 * abs(cos(th));
    float rim = pow(max(0.0, sin(th)), 10.0) * 0.18;
    col = back * shade + vec3(1.0, 0.8, 0.55) * rim;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const SHADOW_VERT = `
attribute vec2 aPos;
varying vec2 vP;
uniform vec2 uRes;
void main() {
  vP = (aPos * 0.5 + 0.5) * uRes;
  vP.y = uRes.y - vP.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const SHADOW_FRAG = `
precision highp float;
uniform vec2 uRes;
uniform vec2 uDir;
uniform float uL;
uniform float uR;
varying vec2 vP;
void main() {
  float s = dot(vP - uRes, uDir);
  float d = uL - s;
  float a = d > 0.0 ? 0.42 * exp(-d / (uR * 2.2)) : 0.0;
  gl_FragColor = vec4(0.12, 0.0, 0.0, 1.0) * a;
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

function program(gl, vs, fs) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

// gentle start as the corner lifts, an even glide, then a soft finish
const easeInOut = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
const EASE_IN = 0.18;
const E0 = easeInOut(EASE_IN);

/**
 * @param {HTMLCanvasElement} canvas  full-screen canvas
 * @param {HTMLCanvasElement|HTMLImageElement} image  the silk, already rasterised
 * @param {{ hold?: number, duration?: number, onDone?: () => void }} opts
 */
export function startSilkPeel(canvas, image, { hold = 900, duration = 2600, onDone } = {}) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return null;

  let mesh;
  let shadow;
  try {
    mesh = program(gl, VERT, FRAG);
    shadow = program(gl, SHADOW_VERT, SHADOW_FRAG);
  } catch {
    return null;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = canvas.clientWidth || document.documentElement.clientWidth;
  const H = canvas.clientHeight || document.documentElement.clientHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);

  // grid in CSS pixels; enough cells for a smooth roll
  const cols = 140;
  const rows = Math.max(40, Math.round((cols * H) / W));
  const verts = new Float32Array((cols + 1) * (rows + 1) * 2);
  let v = 0;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      verts[v++] = (i / cols) * W;
      verts[v++] = (j / rows) * H;
    }
  }
  const idx = new Uint32Array(cols * rows * 6);
  let q = 0;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      const b = a + 1;
      const c = a + cols + 1;
      const d = c + 1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b;
      idx[q++] = b; idx[q++] = c; idx[q++] = d;
    }
  }
  const uintOk = gl.getExtension('OES_element_index_uint');
  const indices = uintOk ? idx : new Uint16Array(idx);
  if (!uintOk && verts.length / 2 > 65535) return null;

  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
  const ibo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

  const diag = Math.hypot(W, H);
  const dir = [-W / diag, -H / diag];
  const R = Math.max(90, Math.min(190, diag * 0.1)); // roll radius: soft, like silk
  const wave = R * 0.55;

  const U = (p, n) => gl.getUniformLocation(p, n);
  const mu = { res: U(mesh, 'uRes'), dir: U(mesh, 'uDir'), L: U(mesh, 'uL'), R: U(mesh, 'uR'), wave: U(mesh, 'uWave'), time: U(mesh, 'uTime'), sheen: U(mesh, 'uSheen'), tex: U(mesh, 'uTex') };
  const su = { res: U(shadow, 'uRes'), dir: U(shadow, 'uDir'), L: U(shadow, 'uL'), R: U(shadow, 'uR') };
  const meshPos = gl.getAttribLocation(mesh, 'aPos');
  const shadowPos = gl.getAttribLocation(shadow, 'aPos');

  let raf = 0;
  let start = 0;
  let stopped = false;

  const frame = (now) => {
    if (stopped) return;
    if (!start) start = now;
    const el = now - start;
    const t = Math.min(1, Math.max(0, (el - hold) / duration));
    // the ease starts a little way in, so the corner lifts on the first frame
    // instead of creeping invisibly; it still settles softly at the end
    const e = (easeInOut(EASE_IN + (1 - EASE_IN) * t) - E0) / (1 - E0);
    // start just at the corner, finish once the roll has left the far corner
    const L = -R * 1.1 + e * (diag + R * 4.1);
    // ripple builds up as the cloth is drawn and settles at the end
    const w = wave * Math.sin(Math.PI * Math.min(1, t * 1.15));
    const sheen = -0.4 + Math.min(1, el / (hold + 500)) * 2.8;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // shadow cast by the roll on the page underneath
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(shadow);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(shadowPos);
    gl.vertexAttribPointer(shadowPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(su.res, W, H);
    gl.uniform2f(su.dir, dir[0], dir[1]);
    gl.uniform1f(su.L, L);
    gl.uniform1f(su.R, R);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // the silk
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(mesh);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.enableVertexAttribArray(meshPos);
    gl.vertexAttribPointer(meshPos, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(mu.tex, 0);
    gl.uniform2f(mu.res, W, H);
    gl.uniform2f(mu.dir, dir[0], dir[1]);
    gl.uniform1f(mu.L, L);
    gl.uniform1f(mu.R, R);
    gl.uniform1f(mu.wave, w);
    gl.uniform1f(mu.time, el / 1000);
    gl.uniform1f(mu.sheen, sheen);
    gl.drawElements(gl.TRIANGLES, indices.length, uintOk ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, 0);

    if (t >= 1) {
      stopped = true;
      gl.clear(gl.COLOR_BUFFER_BIT);
      onDone?.();
      return;
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
  };
}
