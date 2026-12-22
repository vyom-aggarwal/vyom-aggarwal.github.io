/* ═══════════════════════════════════════════════════════════
   vehicle.js — the launch vehicle the page opens on.

   A rocket body crossing the whole first screen with the name
   painted along it, rolling slowly. The black and white blocks at
   either end are a roll pattern: real vehicles carry one so a camera
   can measure how far they have turned. Move the pointer across it
   and it picks up spin; drag it and it follows. Scroll, and the
   engine lights and it leaves.

   One fragment shader, no 3D library. The body is a solid of
   revolution whose axis lies in the picture plane, seen without
   perspective, so the surface under each pixel has a closed form:
   at distance d from the axis, where the radius is R, the angle
   round the body is asin(d / R). Lengths are in body radii.

   It draws only while on screen and in a visible tab. Under reduced
   motion it is drawn once, still.
   ═══════════════════════════════════════════════════════════ */

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes;      /* px */
uniform vec2 uAt;       /* where the name's middle sits, px */
uniform float uR;       /* body radius, px */
uniform float uTilt, uRoll, uTravel, uThrust, uNight, uTime;
uniform float uHalf;    /* half the painted name's length */
uniform float uReps;    /* names round the body */
uniform sampler2D uName;
out vec4 o;

const float PI = 3.14159265;
float aa(float v){ return clamp(v / max(fwidth(v), 1e-5) + 0.5, 0.0, 1.0); }
float flutter(float x){ return sin(x) * 0.5 + sin(x * 2.31 + 1.7) * 0.3 + sin(x * 4.7 + 0.4) * 0.2; }

/* the profile: a bell, a flared skirt, the body, an ogive nose */
float A0, A1, F0, N0, NL;
vec2 profile(float s){
  if (s < A0 - 1.35) return vec2(0.0);
  if (s < A0) {                                    /* the bell */
    float t = (A0 - s) / 1.35;
    return vec2(0.3 + 0.44 * sqrt(t), -0.22 / 1.35 / max(sqrt(t), 0.12));
  }
  if (s < A0 + 0.7) { float t = (s - A0) / 0.7; return vec2(1.1 - 0.1 * t, -0.143); }
  if (s < N0) return vec2(1.0, 0.0);
  if (s < N0 + NL) {
    float rho = (1.0 + NL * NL) * 0.5, x = s - N0;
    float q = sqrt(rho * rho - x * x);
    return vec2(q + 1.0 - rho, -x / q);
  }
  return vec2(0.0);
}

void main(){
  vec2 px = gl_FragCoord.xy - uAt;
  float c = cos(uTilt), k = sin(uTilt);
  float s = (px.x * c + px.y * k) / uR - uTravel;
  float d = (-px.x * k + px.y * c) / uR;

  A1 = -uHalf - 0.45;      /* aft pattern, forward edge */
  A0 = A1 - 3.1;           /* the skirt's end */
  F0 = uHalf + 0.45;       /* forward pattern, aft edge */
  N0 = F0 + 2.4;
  NL = 4.4;

  vec4 col = vec4(0.0);

  /* the plume: hot at the bell, orange as it opens */
  float back = A0 - 1.2 - s;
  if (uThrust > 0.002 && back > 0.0) {
    float grow = smoothstep(0.0, 1.2, back);
    float w = 0.66 + 0.13 * back + 0.045 * grow * (flutter(back * 2.6 - uTime * 23.0) + sign(d) * 0.6 * flutter(back * 3.4 - uTime * 29.0 + 2.0));
    float q = abs(d) / w;
    float body = 1.0 - smoothstep(0.30, 1.0, q);
    float fade = exp(-back * 0.10) * uThrust;
    float cells = 0.5 + 0.5 * cos(back * 3.6);
    float core = (1.0 - smoothstep(0.0, 0.46 + 0.14 * cells, q)) * exp(-back * 0.17);
    vec3 hot = mix(vec3(1.0, 0.34, 0.08), vec3(1.0, 0.95, 0.86), core * (0.55 + 0.45 * cells));
    float a = clamp(body * fade * 1.2, 0.0, 1.0);
    /* keep clear of the canvas edge */
    float room = min(gl_FragCoord.y, uRes.y - gl_FragCoord.y) / uR;
    a *= smoothstep(0.0, 0.5, room);
    col = vec4(hot * a, a);
  }

  vec2 pr = profile(s);
  float R = pr.x;
  if (R > 0.0 && abs(d) < R + 0.02) {
    float q = clamp(d, 0.7 / uR - R, R - 0.7 / uR) / R;
    float th = asin(q);
    float ph = th + uRoll;
    vec3 n = normalize(vec3(-pr.y, q, cos(th)));

    /* ── paint: white, black, and the name ── */
    float black = 0.0;
    float quarter = aa(sin(ph * 2.0));
    if (s > A0 && s < A1) {
      float half2 = aa(s - (A0 + A1) * 0.5);
      black = mix(quarter, 1.0 - quarter, half2);
    } else if (s > F0 && s < N0) {
      float half2 = aa(s - (F0 + N0) * 0.5);
      black = mix(1.0 - quarter, quarter, half2);
    } else if (s >= N0) {
      black = aa(sin(ph));
    }
    float rep = ph / (2.0 * PI) * uReps;
    vec2 uv = vec2((s + uHalf) / (2.0 * uHalf), fract(rep));
    vec2 gx = vec2(dFdx(s) / (2.0 * uHalf), dFdx(rep)), gy = vec2(dFdy(s) / (2.0 * uHalf), dFdy(rep));
    float ink = textureGrad(uName, uv, gx, gy).r;
    if (abs(s) < uHalf) black = max(black, ink);

    /* joints between stages, thin and shallow */
    float lineW = 0.012;
    float joint = 0.0;
    joint = max(joint, 1.0 - smoothstep(0.0, lineW, abs(s - A1 - 0.16)));
    joint = max(joint, 1.0 - smoothstep(0.0, lineW, abs(s - F0 + 0.16)));
    joint = max(joint, 1.0 - smoothstep(0.0, lineW, abs(s - N0)));

    vec3 paint = mix(vec3(0.93, 0.945, 0.955), vec3(0.035, 0.040, 0.048), black);
    paint *= 1.0 - 0.45 * joint;
    bool bell = s < A0;
    if (bell) paint = mix(vec3(0.10, 0.105, 0.12), vec3(0.17, 0.17, 0.18), aa(sin(s * 26.0)));

    /* ── light: one high sun by day; at night, floods from below
       and a cold rim ── */
    vec3 L = normalize(vec3(-0.25 * c + 0.78 * k, 0.78 * c + 0.25 * k, 0.62));
    vec3 L2 = normalize(vec3(0.35, -0.72, 0.62));
    vec3 V = vec3(0.0, 0.0, 1.0);
    float up = n.y * 0.5 + 0.5;

    float dif = max(dot(n, L), 0.0);
    float sp = pow(max(dot(n, normalize(L + V)), 0.0), 90.0);
    /* sky above, and the light the ground throws back up */
    vec3 amb = mix(vec3(0.50, 0.55, 0.62), vec3(0.52, 0.56, 0.61), up) + vec3(0.17, 0.16, 0.14) * smoothstep(0.45, 0.0, up);
    vec3 day = paint * (amb + vec3(1.0, 0.96, 0.90) * smoothstep(0.0, 1.0, dif) * 0.47);
    day += sp * 0.22;

    float dif2 = max(dot(n, L2), 0.0);
    float sp2 = pow(max(dot(n, normalize(L2 + V)), 0.0), 70.0);
    vec3 night = paint * (vec3(0.10, 0.15, 0.30) * (0.35 + up) + vec3(1.0, 0.95, 0.88) * dif2 * 1.05);
    night += sp2 * 0.28;

    vec3 rgb = mix(day, night, uNight);
    float fres = pow(1.0 - n.z, 3.0);
    rgb += fres * mix(vec3(0.42, 0.62, 0.86) * 0.38 * (0.35 + 0.65 * black), vec3(0.22, 0.36, 0.80) * 0.8, uNight) * (0.3 + 0.7 * up);

    /* the engine lights its own skirt */
    rgb += vec3(1.0, 0.36, 0.09) * uThrust * exp(-(s - A0 + 1.35) * 1.3) * (0.25 + 0.5 * paint);

    rgb = pow(clamp(rgb, 0.0, 1.0), vec3(0.94));
    float edge = clamp((R - abs(d)) * uR + 0.5, 0.0, 1.0);
    if (s < A0) edge *= clamp((s - (A0 - 1.35)) * uR + 0.5, 0.0, 1.0);
    col = vec4(rgb * edge, edge) + col * (1.0 - edge);
  }
  o = col;
}`;

/* the name, white on black, as a tile that repeats round the body.
   Wide screens carry it on one line; narrow ones on two. */
function paintName(narrow) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d');
  const lines = narrow ? ['VYOM', 'AGGARWAL'] : ['VYOM AGGARWAL'];
  const cap = narrow ? 0.66 : 0.94;               /* capital height, body radii */
  const em = cap / 0.7;
  const reps = narrow ? 4 : 3;
  x.font = '100px Livery';
  const w = Math.max(...lines.map((l) => x.measureText(l).width)) / 100 * em;
  const half = w / 2 + 0.04;
  const tall = (2 * Math.PI) / reps;              /* the tile's height, body radii */
  c.width = 2048;
  const k = c.width / (2 * half);
  c.height = Math.round(tall * k);
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fff';
  x.font = `${em * k}px Livery`;
  x.textBaseline = 'alphabetic';
  const row = c.height / lines.length;
  lines.forEach((l, i) => x.fillText(l, 0.04 * k, row * (i + 0.5) + (cap * k) / 2));
  return { canvas: c, half, reps };
}

export async function initVehicle(canvas, { reducedMotion = false } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) throw new Error('no webgl2');
  await document.fonts.load('100px Livery', 'VYOM');

  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const n of ['uRes', 'uAt', 'uR', 'uTilt', 'uRoll', 'uTravel', 'uThrust', 'uNight', 'uTime', 'uHalf', 'uReps', 'uName']) U[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(U.uName, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  const hero = canvas.closest('.hero');
  const root = document.documentElement;
  const isNight = () => (root.dataset.theme === 'dark' ? 1 : 0);

  let W = 0, H = 0, dpr = 1, R = 100, tilt = 0.12, narrow = null, name = null;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    const n = W < 760;
    if (n !== narrow) {
      narrow = n;
      name = paintName(n);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, name.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    tilt = narrow ? 0.2 : 0.115;
    /* the name spans most of the width, unless the band is short */
    R = Math.min((W * (narrow ? 0.84 : 0.88)) / (2 * name.half), H * (narrow ? 0.3 : 0.29));
  };

  /* ── motion ─────────────────────────────────────────────── */
  const REST = 0.18;                   /* rad/s, always turning a little */
  let roll = 0.62, vel = REST, clock = 0, night = isNight();
  let intro = reducedMotion || scrollY > 40 ? 1 : 0;
  let launch = 0;                      /* 0 standing, 1 gone */
  const want = () => {
    const run = Math.max(1, hero.offsetHeight - innerHeight);
    return Math.min(1.4, Math.max(0, scrollY / run));
  };

  let held = false, lastY = 0;
  if (!reducedMotion) {
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') { vel += 2.2; return; }
      held = true; lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const dy = e.clientY - lastY;
      lastY = e.clientY;
      if (Math.abs(dy) > 60) return;
      if (held) { roll += dy / R; vel = vel * 0.7 + (dy / R) * 60 * 0.3; }
      else if (e.pointerType !== 'touch') vel = Math.max(-5, Math.min(5, vel + dy * 0.012));
    });
    const drop = () => { held = false; };
    canvas.addEventListener('pointerup', drop);
    canvas.addEventListener('pointercancel', drop);
  }

  const draw = () => {
    const e = 1 - (1 - intro) ** 4;
    const go = launch * launch;
    /* far enough that the bell and most of the plume leave the frame */
    const span = W / R;
    const travel = -(1 - e) * (span + name.half * 2 + 8) + go * (span + name.half + 14);
    const thrust = Math.min(1, launch * 7);
    const shake = thrust * Math.sin(clock * 71) * 0.0016;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uAt, canvas.width / 2, canvas.height * 0.5);
    gl.uniform1f(U.uR, R * dpr);
    gl.uniform1f(U.uTilt, tilt + shake + launch * 0.05);
    gl.uniform1f(U.uRoll, -roll);
    gl.uniform1f(U.uTravel, travel);
    gl.uniform1f(U.uThrust, thrust);
    gl.uniform1f(U.uNight, night);
    gl.uniform1f(U.uTime, clock);
    gl.uniform1f(U.uHalf, name.half);
    gl.uniform1f(U.uReps, name.reps);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /* a phone gets every other frame: at this speed nobody can tell,
     and it halves the work */
  const skip = matchMedia('(pointer: coarse)').matches ? 24 : 0;
  let raf = 0, last = 0, t0 = 0, seen = true;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (last && now - last < skip) return;
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    clock = (clock + dt) % 1000;
    /* on wall-clock time, so a slow machine still sees it arrive */
    if (intro < 1) { t0 = t0 || now; intro = Math.min(1, (now - t0) / 1900); }
    launch += (want() - launch) * (1 - Math.exp(-dt / 0.12));
    if (!held) {
      vel += (REST - vel) * (1 - Math.exp(-dt / 1.4));
      roll += vel * dt;
    }
    night += (isNight() - night) * (1 - Math.exp(-dt / 0.18));
    draw();
  };
  const start = () => { if (!raf && seen && !document.hidden && !reducedMotion) { last = 0; raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };

  new ResizeObserver(() => { resize(); draw(); }).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? start() : stop(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  if (reducedMotion) new MutationObserver(() => { night = isNight(); draw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  resize();
  draw();
  start();
}
