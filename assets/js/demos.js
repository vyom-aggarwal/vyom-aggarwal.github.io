/* ═══════════════════════════════════════════════════════════
   demos.js — the two research demonstrations, in 3D.

   Both are chronophotographs: many exposures of one motion, taken at
   equal steps of time and left standing in a single frame, the way
   Marey recorded a stride in the 1880s. What the picture shows is the
   timing, so a change in speed or in a joint can be read off it.

     initQuadruped   a quadruped trotting under a base policy, with the
                     lines of its legs left behind it every fourteenth
                     of a second. One knee seizes: from there its lines
                     stop folding and run orange, and the exposures crowd
                     together as the robot slows. The correction
                     re-levels the body and they open out again. Driven
                     by progress 0 → 1 along the trial, fault at 0.40
                     (step 200 of 500). A schematic of the mechanism,
                     not a replay of a trial, and labelled as one
                     wherever it is shown. The legs are placed by
                     inverse kinematics on a planted-foot trot; the
                     seized knee is a fixed-length strut.

     initFlyby       one flyby past a planet, flown by the Oberth
                     atlas's own simulator (oberth.js, vendored) for
                     three burn lengths, Π = 1, 10 and 100. Each blade
                     is one equal step of the simulator's time: its
                     height is the craft's speed, its width the
                     distance covered, orange while the engine burns.
                     The planet is drawn as the symbol for a centre of
                     mass, because in the model that is all it is.

   The parts wear the same black and white blocks as the vehicle on
   the first screen. Colours come from the instrument surface's tokens
   (--signal, --limb, --paint): orange is only ever a fault or a burn.

   Each returns { start, stop, … } and renders only while its canvas
   is on screen and the tab is visible. Under reduced motion nothing
   loops: each change of state renders a single settled frame.
   ═══════════════════════════════════════════════════════════ */

import * as THREE from './three.module.min.js?v=e56d761f';
import { simulate, fromTargets } from './oberth.js?v=e56d761f';

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const clamp01 = (v) => clamp(v, 0, 1);
const ramp = (p, a, b) => { const t = clamp01((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));

/* a colour token off the instrument surface the canvas sits in */
function token(el, name, fallback) {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return new THREE.Color(/^#[0-9a-f]{3,8}$/i.test(v) ? v : fallback);
}

/* ── shared stage ────────────────────────────────────────────
   `aside`: the canvas may fill the window behind a column of text on
   the left; when it does, the picture is shifted to the right of it. */
function stage(canvas, { fov, reducedMotion, aside }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1.6, 0.05, 80);

  /* the stage leans a little toward the pointer */
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const host = canvas.closest('.slide__pin, .proj__stage') || canvas.parentElement;
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    lean.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    lean.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  }, { passive: true });
  host.addEventListener('pointerleave', () => { lean.tx = 0; lean.ty = 0; });

  let onResize = () => {};
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const beside = aside && w > 1000 && w >= document.documentElement.clientWidth - 24;
    if (beside) camera.setViewOffset(w, h, -0.19 * w, 0.03 * h, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    /* the shape of the part of the frame the subject has to itself */
    onResize(beside ? (w * 0.62) / h : w / h, beside);
  };

  /* the loop: wall-clock time, capped steps, off while unseen */
  let raf = 0, last = 0, visible = true, ready = false, render = () => {};
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    render(dt, now / 1000);
  };
  const start = () => {
    if (raf || !ready || !visible || document.hidden || reducedMotion) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const once = () => { if (ready) render(0, 0); };
  /* the shaders compile in the background; the first frame waits for
     them, so that scrolling never does */
  const begin = () => renderer.compileAsync(scene, camera).catch(() => {}).then(() => { ready = true; once(); start(); });

  new ResizeObserver(() => { resize(); if (!raf) once(); }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }, { rootMargin: '120px' }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  return {
    renderer, scene, camera, lean, start, stop, once, begin,
    set render(fn) { render = fn; },
    set onResize(fn) { onResize = fn; resize(); },
  };
}

/* a box with rounded edges, from an extruded rounded rectangle */
function roundedBox(w, h, d, r) {
  r = Math.min(r, Math.min(w, h) / 2.25);
  const b = r * 0.6, rc = r * 0.5;
  const W = w - 2 * b, H = h - 2 * b;
  const s = new THREE.Shape();
  s.moveTo(-W / 2, -H / 2 + rc);
  s.lineTo(-W / 2, H / 2 - rc); s.quadraticCurveTo(-W / 2, H / 2, -W / 2 + rc, H / 2);
  s.lineTo(W / 2 - rc, H / 2); s.quadraticCurveTo(W / 2, H / 2, W / 2, H / 2 - rc);
  s.lineTo(W / 2, -H / 2 + rc); s.quadraticCurveTo(W / 2, -H / 2, W / 2 - rc, -H / 2);
  s.lineTo(-W / 2 + rc, -H / 2); s.quadraticCurveTo(-W / 2, -H / 2, -W / 2, -H / 2 + rc);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.001, d - 2 * b), bevelEnabled: true,
    bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 8,
  });
  g.translate(0, 0, -(d - 2 * b) / 2);
  return g;
}

/* a tapered link: two circles of radius r0 (at the origin) and r1
   (len below it), joined by their outer tangents, extruded to a
   bevelled plate `thick` deep. A thigh or a shank. */
function linkGeo(len, r0, r1, thick) {
  const b = Math.min(0.009, thick * 0.28);
  const R0 = r0 - b, R1 = r1 - b;
  const beta = Math.asin((R0 - R1) / len);
  const s = new THREE.Shape();
  s.absarc(0, 0, R0, -beta, Math.PI + beta, false);
  s.absarc(0, -len, R1, Math.PI + beta, 2 * Math.PI - beta, false);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.001, thick - 2 * b), bevelEnabled: true,
    bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 18,
  });
  g.translate(0, 0, -(thick - 2 * b) / 2);
  return g;
}

/* a cylinder whose axis runs along z (a joint) or x (a hip roll) */
const axleZ = (r, len, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2);
const axleX = (r, len, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2);

/* paint: a lit material whose black blocks are worked out in the
   shader from the part's own coordinates, so an edge stays sharp at
   any distance. `blocks` is GLSL giving a signed value, black where it
   is positive. */
function painted(blocks, { white = 0xf1f5f9, black = 0x0d1014, ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, ...rest });
  const u = { uWhite: { value: new THREE.Color(white) }, uBlack: { value: new THREE.Color(black) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform vec3 uWhite; uniform vec3 uBlack;')
      .replace('#include <color_fragment>', `
        { float b = ${blocks};
          diffuseColor.rgb *= mix(uWhite, uBlack, clamp(b / max(fwidth(b), 1e-5) + 0.5, 0.0, 1.0)); }`);
  };
  m.customProgramCacheKey = () => blocks;
  m.userData.paint = u;
  return m;
}

/* ═══ A · the quadruped ═════════════════════════════════════ */
export function initQuadruped(canvas, { reducedMotion = false, aside = false } = {}) {
  const S = stage(canvas, { fov: 24, reducedMotion, aside });
  const { scene, camera, renderer } = S;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const LIMB = token(canvas, '--limb', '#FF6A2B');
  const PAINT = token(canvas, '--paint', '#F1F5F9');

  /* one hard key, a cold edge from behind, little else: the plate is
     dark so the exposures stand out */
  scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x20242b, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.5);
  key.position.set(1.6, 4.2, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 12 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.01;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9cc8f5, 2.2);
  rim.position.set(-2.6, 1.2, -3.2);
  scene.add(rim);

  /* quartered discs, the targets a camera tracks a joint by */
  const QUARTERS = 'vO.x * vO.y * 900.0';
  const body4 = painted('max(min(min(abs(vO.x) - 0.21, 0.40 - abs(vO.x)), vO.y), min(abs(vO.x) - 0.40, -vO.y))');
  const white = new THREE.MeshStandardMaterial({ color: PAINT, roughness: 0.55 });
  const black = new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.6 });
  const target = painted(QUARTERS);
  const targetHot = painted(QUARTERS, { white: LIMB, emissive: LIMB, emissiveIntensity: 0.25 });
  const hot = new THREE.MeshStandardMaterial({ color: LIMB, emissive: LIMB, emissiveIntensity: 0.55, roughness: 0.5 });

  const put = (parent, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    m.position.set(x, y, z); parent.add(m); return m;
  };

  /* ── the robot: a stand-in in Laikago proportions ──────────
     Body 1.22 long, 0.46 wide, 0.27 deep; hips at ±0.44 along and
     ±0.29 across; equal thigh and shank, 0.38 and 0.37; all four
     knees folding rearward. Unbranded and schematic. */
  const robot = new THREE.Group();
  const body = new THREE.Group();
  robot.add(body);
  put(body, roundedBox(1.22, 0.27, 0.46, 0.1), body4);
  put(body, roundedBox(0.04, 0.09, 0.3, 0.02), black, 0.605, 0.01, 0);

  /* legs: FL, FR, RL, RR. Trot pairs FL+RR and FR+RL. */
  const L1 = 0.38, L2 = 0.37, FOOT_R = 0.044;
  const HIP_Y = -0.07;
  const LEGS = [
    { x: 0.44, z: 0.29, ph: 0 },
    { x: 0.44, z: -0.29, ph: 0.5 },
    { x: -0.44, z: 0.29, ph: 0.5 },
    { x: -0.44, z: -0.29, ph: 0 },
  ];
  const thighGeo = linkGeo(L1, 0.078, 0.05, 0.05);
  const shankGeo = linkGeo(L2 - 0.01, 0.046, 0.026, 0.036);
  const hipDisc = axleZ(0.088, 0.02, 48), kneeDisc = axleZ(0.06, 0.016, 48);

  const legs = LEGS.map((L) => {
    const sz = Math.sign(L.z), sx = Math.sign(L.x);
    put(body, axleX(0.062, 0.17), black, L.x - sx * 0.01, HIP_Y, sz * 0.2);
    const abd = new THREE.Group();
    abd.position.set(L.x, HIP_Y, L.z);
    body.add(abd);
    const hip = new THREE.Group();
    abd.add(hip);
    put(hip, axleZ(0.07, 0.1), black);
    put(hip, thighGeo, white, 0, 0, sz * 0.07);
    put(hip, hipDisc, target, 0, 0, sz * 0.105);
    const knee = new THREE.Group();
    knee.position.set(0, -L1, 0);
    hip.add(knee);
    const shank = put(knee, shankGeo, white, 0, 0, sz * 0.028);
    const disc = put(knee, kneeDisc, target, 0, 0, sz * 0.105);
    const foot = put(knee, new THREE.SphereGeometry(FOOT_R, 24, 16), black, 0, -L2, sz * 0.028);
    return { abd, hip, knee, shank, disc, foot, L, sz, sx, w: 0, nx: sx * 0.012 };
  });
  const LOCKED = 0;      /* front-left, the one nearest the camera */
  scene.add(robot);

  /* ── the ground: a dark floor that takes the shadow, and a strip of
     quarter-metre blocks running with the robot to measure it by ── */
  const GROUND = -0.74;
  const FOOT_Y = GROUND + FOOT_R;
  const H0 = HIP_Y - FOOT_Y;                 /* hip to foot centre, standing */

  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1b2027, roughness: 0.95, transparent: true });
  floorMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n{ vec2 q = vF * vec2(0.42, 0.62); gl_FragColor.a *= exp(-dot(q, q)); }');
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 8), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = GROUND;
  floor.receiveShadow = true;
  scene.add(floor);

  const flat = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide,
  });
  const rule = flat(
    { uSlide: { value: 0 }, uPaint: { value: PAINT } },
    'varying vec2 vP; void main(){ vP = vec2(position.x, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    `uniform float uSlide; uniform vec3 uPaint; varying vec2 vP;
     void main(){
       float x = (vP.x + uSlide) / 0.25;
       float t = abs(fract(x * 0.5) - 0.5) * 2.0 - 0.5;
       float on = clamp(t / fwidth(x) + 0.5, 0.0, 1.0);
       float row = step(0.5, vP.y);
       on = mix(on, 1.0 - on, row);
       float fade = exp(-pow(abs(vP.x + 0.5) * 0.30, 2.0));
       vec3 c = linearToOutputTexel(vec4(uPaint, 1.0)).rgb;
       float a = mix(0.10, 0.82, on) * fade;
       gl_FragColor = vec4(c * a, a);
     }`);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(11, 0.13), rule);
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(-1, GROUND + 0.003, 0.72);
  strip.renderOrder = 1;
  scene.add(strip);

  /* ── the exposures ───────────────────────────────────────────
     Every STEP seconds the legs' two lines each are written into a
     ring of instances, with how far the ground had run by then; the
     shader carries them back from there. */
  const STEP = 1 / 14, KEEP = 96;
  const MAX = KEEP * LEGS.length * 2;
  const aA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);   /* one end, and the ground's run */
  const aB = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);   /* the other, and the kind of line */
  aA.setUsage(THREE.DynamicDrawUsage); aB.setUsage(THREE.DynamicDrawUsage);
  aA.array.fill(-1e4);
  const lineGeo = new THREE.InstancedBufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  lineGeo.setIndex([0, 1, 2, 0, 2, 3]);
  lineGeo.setAttribute('aA', aA); lineGeo.setAttribute('aB', aB);
  lineGeo.instanceCount = MAX;
  const lineMat = flat(
    { uRun: { value: 0 }, uPaint: { value: PAINT }, uHot: { value: LIMB }, uPx: { value: new THREE.Vector2(1, 1) }, uPR: { value: 1 } },
    `attribute vec4 aA; attribute vec4 aB;
     uniform float uRun; uniform vec2 uPx; uniform float uPR;
     varying float vAge; varying float vHot; varying float vFar; varying float vSide;
     void main(){
       vAge = uRun - aA.w;
       vHot = step(1.5, aB.w); vFar = step(0.5, mod(aB.w, 2.0));
       vec3 back = vec3(vAge, 0.0, 0.0);
       vec4 a = projectionMatrix * viewMatrix * vec4(aA.xyz - back, 1.0);
       vec4 b = projectionMatrix * viewMatrix * vec4(aB.xyz - back, 1.0);
       vec2 d = (b.xy / b.w - a.xy / a.w) * uPx;
       vec2 n = normalize(vec2(-d.y, d.x) + 1e-6);
       vec4 p = mix(a, b, position.x);
       float w = mix(1.15, 1.9, vHot) * uPR;
       vSide = position.y * (w + 1.0);
       p.xy += n * position.y * (w + 1.0) / uPx * p.w;
       gl_Position = p;
     }`,
    `uniform vec3 uPaint; uniform vec3 uHot; uniform float uPR;
     varying float vAge; varying float vHot; varying float vFar; varying float vSide;
     void main(){
       if (vAge < 0.0 || vAge > 6.0) discard;
       float w = mix(1.15, 1.9, vHot) * uPR;
       float a = clamp(w + 0.5 - abs(vSide), 0.0, 1.0);
       a *= exp(-vAge * 0.62) * smoothstep(0.0, 0.10, vAge);
       a *= mix(0.78, 0.26, vFar) * mix(1.0, 1.25, vHot);
       vec3 c = linearToOutputTexel(vec4(mix(uPaint, uHot, vHot), 1.0)).rgb;
       a = min(a, 1.0);
       gl_FragColor = vec4(c * a, a);
     }`);
  const lines = new THREE.Mesh(lineGeo, lineMat);
  lines.frustumCulled = false;
  lines.renderOrder = 2;
  scene.add(lines);

  let head = 0, sinceShot = 0, run = 0;
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
  function expose(f) {
    legs.forEach((leg, i) => {
      leg.hip.getWorldPosition(pa); leg.knee.getWorldPosition(pb); leg.foot.getWorldPosition(pc);
      const z = leg.sz * 0.09;
      const kind = (leg.sz < 0 ? 1 : 0) + (i === LOCKED && f > 0.5 ? 2 : 0);
      const k = (head * LEGS.length + i) * 2;
      aA.setXYZW(k, pa.x, pa.y, pa.z + z, run); aB.setXYZW(k, pb.x, pb.y, pb.z + z, kind);
      aA.setXYZW(k + 1, pb.x, pb.y, pb.z + z, run); aB.setXYZW(k + 1, pc.x, pc.y, pc.z + z * 0.3, kind);
    });
    head = (head + 1) % KEEP;
    aA.needsUpdate = aB.needsUpdate = true;
  }

  /* where on the ground the knee seized: a post, left behind */
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.014, 1.15, 0.014), new THREE.MeshBasicMaterial({ color: LIMB, transparent: true }));
  post.position.set(0, GROUND + 0.575, 0.62);
  post.visible = false;
  scene.add(post);
  let postRun = 0, wasFaulted = false;

  /* ── the trial ───────────────────────────────────────────
     progress 0 → 1 is the trial, steps 0 → 500. The fault lands at
     0.40, step 200; the correction ramps in from 0.52. */
  const FAULT_AT = 0.4, FIX_FROM = 0.52, FIX_TO = 0.66;
  const state = { progress: 0, speed: 1 };
  let target01 = 0, pace = 0;
  let gait = 0, stride = 0.27, liftH = 0.075, clock = 0;
  const speedFor = (p) => 1 - ramp(p, FAULT_AT, FAULT_AT + 0.08) * 0.62 + ramp(p, FIX_FROM, FIX_TO) * 0.5;

  /* two-link leg geometry */
  const legLen = (k) => Math.sqrt(L1 * L1 + L2 * L2 + 2 * L1 * L2 * Math.cos(k));
  const kneeFor = (d) => Math.acos(clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1));
  const alphaFor = (k) => Math.atan2(L2 * Math.sin(k), L1 + L2 * Math.cos(k));
  const REACH = L1 + L2 - 0.004;
  /* the seized knee holds straighter than the standing angle, so the
     leg is a strut about 5 cm too long for the gait */
  const K_LOCK = kneeFor(H0) - 0.3;

  const DUTY = 0.56;
  const T = new THREE.Vector3();

  /* where a foot should be, in its hip's frame: planted and sliding
     back at the ground's speed through stance, then lifted forward
     on an eased arc through swing */
  function footTarget(leg, f) {
    const ph = (gait + leg.L.ph) % 1;
    let x, lift = 0;
    leg.w = 0;
    if (ph < DUTY) {
      x = stride * (0.5 - ph / DUTY);
    } else {
      const u = (ph - DUTY) / (1 - DUTY);
      x = stride * (0.5 - 0.5 * Math.cos(Math.PI * u) - 0.5);
      leg.w = Math.sin(Math.PI * u);
      lift = liftH * Math.pow(leg.w, 0.85) * (leg === legs[LOCKED] ? 1 - 0.75 * f : 1);
    }
    leg.abd.getWorldPosition(T);
    T.x += leg.nx + x;
    T.y = FOOT_Y + lift;
    body.worldToLocal(T).sub(leg.abd.position);
    return T;
  }

  function solve(leg, t, kLocked) {
    let tz = t.z, k;
    if (kLocked === undefined) {
      k = kneeFor(clamp(t.length(), 0.2, REACH));
    } else {
      /* a fixed-length leg: swing it wide (circumduction) to clear
         the ground, which is how a stiff leg gets forward */
      k = kLocked;
      const d = legLen(k);
      tz += leg.sz * leg.w * Math.sqrt(Math.max(0, d * d - t.x * t.x - t.y * t.y));
    }
    const r = Math.hypot(t.y, tz);
    leg.abd.rotation.x = Math.atan2(-tz, -t.y);
    leg.hip.rotation.z = Math.atan2(t.x, r) - alphaFor(k);
    leg.knee.rotation.z = k;
  }

  function pose(dt) {
    const p = state.progress;
    const f = ramp(p, FAULT_AT, FAULT_AT + 0.06);
    const c = ramp(p, FIX_FROM, FIX_TO);
    const sp = state.speed;
    clock += dt;

    /* gait timing: slower and shorter under the fault, longer again
       once the correction carries it */
    const freq = 1.15 * (0.6 + 0.4 * sp);
    const v = 0.55 * sp;
    gait = (gait + dt * freq) % 1;
    stride = (v * DUTY) / freq;
    liftH = 0.075 * (0.6 + 0.4 * sp);
    run += dt * v;
    rule.uniforms.uSlide.value = run % 0.5;
    lineMat.uniforms.uRun.value = run;

    /* the body: a trot bob and a little sway; the correction stands
       it taller so the stiff leg's extra length is taken up */
    const raise = f * c * 0.8 * (legLen(K_LOCK) - H0);
    body.position.set(0, -0.009 * Math.cos(4 * Math.PI * gait) * sp + raise, 0);
    body.rotation.set(Math.sin(2 * Math.PI * gait) * 0.01 * sp, 0, Math.sin(4 * Math.PI * gait) * 0.004 * sp);
    robot.updateMatrixWorld(true);

    /* the seized leg: whatever it cannot fold, the body has to rise
       over. Its corner vaults up as the strut passes under the hip. */
    const lk = legs[LOCKED];
    let kEff;
    if (f > 0) {
      footTarget(lk, f);
      const kIk = kneeFor(clamp(T.length(), 0.2, REACH));
      kEff = kIk + (K_LOCK - kIk) * f;
      const d = legLen(kEff);
      const over = Math.sqrt(Math.max(0, d * d - T.x * T.x)) - Math.hypot(T.y, T.z);
      const vault = Math.max(0, over) * (1 - 0.55 * lk.w);
      if (vault > 0) {
        body.position.y += 0.3 * vault;
        body.rotation.z += (0.35 * vault / Math.abs(lk.L.x)) * lk.sx;
        body.rotation.x -= (0.35 * vault / Math.abs(lk.L.z)) * lk.sz;
        robot.updateMatrixWorld(true);
      }
    }
    legs.forEach((leg, i) => {
      footTarget(leg, f);
      solve(leg, T, i === LOCKED && f > 0 ? kEff : undefined);
    });

    /* the fault, made visible: the seized joint and the link below it */
    const on = f > 0.5;
    lk.disc.material = on ? targetHot : target;
    lk.shank.material = on ? hot : white;
    hot.emissiveIntensity = 0.55 + 0.25 * Math.sin(clock * 5) * (1 - 0.7 * c);
    if (on && !wasFaulted) { postRun = run; post.visible = true; }
    if (!on) post.visible = false;
    wasFaulted = on;
    if (post.visible) {
      const age = run - postRun;
      post.position.x = lk.L.x - age;
      post.material.opacity = Math.exp(-age * 0.35);
      if (age > 6) post.visible = false;
    }

    sinceShot += dt;
    if (sinceShot >= STEP) {
      sinceShot %= STEP;
      robot.updateMatrixWorld(true);
      expose(f);
    }
  }

  /* fill the trail as if it had been walking at this state all along;
     `from` lets it have walked healthy first */
  function walk(p, seconds, from = p) {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n; i++) {
      state.progress = from + (p - from) * clamp01((i / n) * 2.2 - 0.5);
      state.speed = speedFor(state.progress);
      pose(1 / 60);
    }
    state.progress = p;
  }

  /* camera: from the side and a little ahead, the trail running back */
  let dist = 5;
  const look = new THREE.Vector3(-0.35, -0.3, 0);
  S.onResize = (a, beside) => {
    dist = beside ? 5.9 * Math.max(1, 1.12 / a) : a > 2.4 ? 3.9 : 5.6 * Math.max(1, 1.45 / a);
    look.x = beside ? -0.28 : a > 2.4 ? -0.9 : -0.35;
    renderer.getDrawingBufferSize(lineMat.uniforms.uPx.value).multiplyScalar(0.5);
    lineMat.uniforms.uPR.value = renderer.getPixelRatio();
  };
  function aim(t) {
    const az = 0.44 + Math.sin(t * 0.11) * 0.07 + S.lean.x * 0.2;
    const el = 0.17 - S.lean.y * 0.07;
    camera.position.set(look.x + Math.sin(az) * Math.cos(el) * dist, look.y + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    camera.lookAt(look);
  }

  S.render = (dt, t) => {
    S.lean.x = damp(S.lean.x, S.lean.tx, dt, 0.4);
    S.lean.y = damp(S.lean.y, S.lean.ty, dt, 0.4);
    aim(t);
    if (dt) {
      /* a critically damped follow: it leaves as gently as it arrives.
         Beside the page it is slow enough to run one notch of a mouse
         wheel into the next; under a slider it keeps up with the hand */
      const w = aside ? 4 : 10;
      const off = state.progress - target01, c = pace + w * off, e = Math.exp(-w * dt);
      state.progress = clamp01(target01 + (off + c * dt) * e);
      pace = (pace - w * c * dt) * e;
      state.speed = speedFor(state.progress);
      pose(dt);
    }
    renderer.render(scene, camera);
    api.onFrame?.(dt);
  };

  const api = {
    state,
    onFrame: null,      /* called after each drawn frame, for the readouts */
    setProgress(p) {
      const was = target01;
      target01 = clamp01(p);
      if (reducedMotion && was !== target01) { walk(target01, 7, target01 >= FAULT_AT ? 0.3 : target01); S.once(); }
    },
    /* the three slide states: nominal, faulted, correcting */
    setStep(n) { this.setProgress([0.2, 0.45, 0.8][Math.min(3, Math.max(1, n)) - 1]); },
    start: S.start,
    stop: S.stop,
  };

  walk(0, 6);
  S.begin();
  return api;
}

/* ═══ B · the flyby ═════════════════════════════════════════ */
/* a slow arrival, so the path visibly turns: about 90° here */
const CASE = { vOverVesc: 0.45, dvOverVp: 0.1, dvOverC: 0.3 };
export const FLYBY_PIS = [1, 10, 100];

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export function fmtPct(frac) {
  if (!Number.isFinite(frac)) return '–';
  const p = 100 * frac;
  if (p >= 10) return p.toFixed(1) + '%';
  if (p >= 1) return p.toFixed(2) + '%';
  if (p >= 0.01) return p.toPrecision(3) + '%';
  if (p <= 0) return '0%';
  const e = Math.floor(Math.log10(p));
  return `${(p / 10 ** e).toFixed(1)}×10${String(e).split('').map((c) => SUP[c] ?? c).join('')}%`;
}
export const fmtEta = (e) => (!Number.isFinite(e) ? '–' : e > 0.99 ? e.toFixed(4) : e.toFixed(3));

export function initFlyby(canvas, { reducedMotion = false, hud = null, aside = false } = {}) {
  const S = stage(canvas, { fov: 28, reducedMotion, aside });
  const { scene, camera, renderer } = S;

  const SIGNAL = token(canvas, '--signal', '#7DB7F5');
  const LIMB = token(canvas, '--limb', '#FF6A2B');
  const PAINT = token(canvas, '--paint', '#F1F5F9');

  scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x2a3038, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-3, 5, 4);
  scene.add(sun);

  /* the orbital plane is the floor: x to the right, y up out of it, and
     the periapsis on the side nearest the camera */
  const flat = (uniforms, vertexShader, fragmentShader) => new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide,
  });

  /* the planet, as the symbol for a centre of mass. The model's planet
     is a point; this one is drawn at 0.42 of the periapsis radius. */
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 96, 64),
    painted('vO.x * vO.y * vO.z * 60.0', { roughness: 0.6 })
  );
  scene.add(planet);

  /* the periapsis radius, laid out on the plane in blocks */
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), flat(
    { uPaint: { value: PAINT } },
    'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    `uniform vec3 uPaint; varying vec2 vP;
     void main(){
       float r = length(vP), e = fwidth(r);
       float band = clamp((0.024 - abs(r - 0.976)) / e + 0.5, 0.0, 1.0);
       float g = sin(atan(vP.y, vP.x) * 18.0);
       float on = clamp(g / fwidth(g) + 0.5, 0.0, 1.0);
       float a = band * mix(0.10, 0.5, on);
       gl_FragColor = vec4(linearToOutputTexel(vec4(uPaint, 1.0)).rgb * a, a);
     }`));
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);

  /* ── the three flights ─────────────────────────────────── */
  const CLIP = 5.2, N = 132, TALL = 0.95;
  const BLADE_VS = `
    attribute vec3 aAt; attribute vec2 aDir; attribute vec2 aSize; attribute vec2 aWhen;
    uniform float uNow; uniform float uGrow;
    varying float vUp; varying float vBurn; varying float vFlown; varying float vJust; varying float vEdge;
    void main(){
      vUp = position.y; vBurn = aWhen.y;
      vFlown = step(aWhen.x, uNow);
      vJust = exp(-max(uNow - aWhen.x, 0.0) * 70.0) * vFlown;
      vEdge = smoothstep(0.0, 0.09, aWhen.x) * smoothstep(1.0, 0.91, aWhen.x);
      /* the blades rise from the periapsis outward when a run comes up */
      float rise = clamp(uGrow * 1.9 - abs(aWhen.x - 0.5) * 1.8, 0.0, 1.0);
      rise = rise * rise * (3.0 - 2.0 * rise);
      vec3 p = aAt + vec3(aDir.x, 0.0, aDir.y) * position.x * aSize.x;
      p.y += 0.07 + position.y * aSize.y * rise;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`;
  const BLADE_FS = `
    uniform vec3 uCoast; uniform vec3 uBurn; uniform vec3 uPaint; uniform float uFade;
    varying float vUp; varying float vBurn; varying float vFlown; varying float vJust; varying float vEdge;
    void main(){
      vec3 col = mix(uCoast, uBurn, vBurn);
      float a = mix(0.12, 0.95, vUp) * mix(0.30, 1.0, vFlown);
      float tip = smoothstep(0.955, 0.97, vUp);
      a = max(a, tip * mix(0.45, 1.0, vFlown));
      col = mix(col, uPaint, max(tip * 0.4 * vFlown, vJust * 0.8));
      a = min(1.0, a + vJust * 0.6) * vEdge * uFade;
      gl_FragColor = vec4(linearToOutputTexel(vec4(col, 1.0)).rgb * a, a);
    }`;

  const runs = FLYBY_PIS.map((pi) => {
    const res = simulate({ ...fromTargets(pi, CASE.vOverVesc, CASE.dvOverVp, CASE.dvOverC), record: true });
    const track = [];
    let b0 = 0, b1 = 0;
    res.segments.forEach((seg, si) => {
      seg.t.forEach((t, i) => {
        if (si > 0 && i === 0) return;
        const y = seg.y[i];
        track.push({ t, x: y[1], z: y[0], vx: y[3], vz: y[2] });
      });
      if (seg.burn) { b0 = seg.t[0]; b1 = seg.t[seg.t.length - 1]; }
    });
    const inside = track.filter((s) => Math.hypot(s.x, s.z) <= CLIP);
    const tA = inside[0].t, tB = inside[inside.length - 1].t;

    /* the state at a time: cubic Hermite between the integrator's
       accepted steps, which carry their own velocities */
    const at = (t) => {
      let lo = 0, hi = track.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (track[m].t <= t) lo = m; else hi = m; }
      const a = track[lo], b = track[hi], h = b.t - a.t || 1;
      const s = clamp01((t - a.t) / h), s2 = s * s, s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
      return {
        x: h00 * a.x + h10 * h * a.vx + h01 * b.x + h11 * h * b.vx,
        z: h00 * a.z + h10 * h * a.vz + h01 * b.z + h11 * h * b.vz,
        vx: a.vx + (b.vx - a.vx) * s, vz: a.vz + (b.vz - a.vz) * s,
      };
    };

    const gap = (tB - tA) / N;
    const aAt = new Float32Array(N * 3), aDir = new Float32Array(N * 2), aSize = new Float32Array(N * 2), aWhen = new Float32Array(N * 2);
    let top = 0;
    const shots = Array.from({ length: N }, (_, i) => { const t = tA + (i + 0.5) * gap; const q = at(t); q.t = t; q.v = Math.hypot(q.vx, q.vz); top = Math.max(top, q.v); return q; });
    shots.forEach((q, i) => {
      aAt.set([q.x, 0, q.z], i * 3);
      aDir.set([q.vx / q.v, q.vz / q.v], i * 2);
      aSize.set([q.v * gap * 0.56, (TALL * q.v) / top], i * 2);
      aWhen.set([(q.t - tA) / (tB - tA), q.t >= b0 && q.t <= b1 ? 1 : 0], i * 2);
    });
    /* a burn shorter than one step still has to show */
    if (!aWhen.some((v, i) => i % 2 && v)) aWhen[2 * Math.round((((b0 + b1) / 2 - tA) / (tB - tA)) * N - 0.5) + 1] = 1;
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(aAt, 3));
    geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(aDir, 2));
    geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(aSize, 2));
    geo.setAttribute('aWhen', new THREE.InstancedBufferAttribute(aWhen, 2));
    geo.instanceCount = N;
    const mat = flat(
      { uCoast: { value: SIGNAL }, uBurn: { value: LIMB }, uPaint: { value: PAINT }, uNow: { value: 0 }, uGrow: { value: 0 }, uFade: { value: 0 } },
      BLADE_VS, BLADE_FS);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    return { pi, res, track, b0, b1, tA, tB, at, mesh, mat, fade: 0, grow: 0 };
  });

  /* ── the craft: the vehicle off the first screen, small ──── */
  const craft = new THREE.Group();
  const hull = painted('sin(atan(vO.z, vO.x) * 2.0) * (abs(vO.y) < 0.045 ? -1.0 : 1.0) * (vO.y > 0.0 ? 1.0 : -1.0) * step(0.045, abs(vO.y)) - 0.001');
  craft.add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 32), hull));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.1, 32), new THREE.MeshStandardMaterial({ color: PAINT, roughness: 0.55 }));
  nose.position.y = 0.15;
  craft.add(nose);
  const plumeMat = flat(
    { uBurn: { value: LIMB }, uPaint: { value: PAINT }, uFade: { value: 0 } },
    'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vN = normalize(normalMatrix * normal); vec4 m = modelViewMatrix * vec4(position, 1.0); vV = -m.xyz; gl_Position = projectionMatrix * m; }',
    `uniform vec3 uBurn; uniform vec3 uPaint; uniform float uFade; varying float vY; varying vec3 vN; varying vec3 vV;
     void main(){
       float mu = abs(dot(normalize(vN), normalize(vV)));
       float a = vY * vY * smoothstep(0.0, 0.8, mu) * uFade;
       vec3 c = linearToOutputTexel(vec4(mix(uBurn, uPaint, pow(vY, 5.0) * mu * 0.9), 1.0)).rgb;
       gl_FragColor = vec4(c * a, a);
     }`);
  const plume = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.6, 24, 1, true), plumeMat);
  plume.position.y = -0.4;
  craft.add(plume);
  craft.scale.setScalar(1.15);
  scene.add(craft);
  const UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();

  /* ── state ─────────────────────────────────────────────── */
  let idx = 0, clock = 0, burnGlow = 0;
  const LOOP = 7.5;

  function readout() {
    if (!hud) return;
    const r = runs[idx].res;
    const set = (sel, v) => { const el = hud.querySelector(sel); if (el) el.textContent = v; };
    set('[data-demo-pi]', String(runs[idx].pi));
    set('[data-demo-eta]', fmtEta(r.eta));
    set('[data-demo-loss]', fmtPct(r.loss_rel));
  }

  let dist = 9;
  const look = new THREE.Vector3(0, 0.1, 0.1);
  S.onResize = (a, beside) => { dist = beside ? 7.7 * Math.max(1, 1.05 / a) : 8.2 * Math.max(1, 1.5 / a); };

  S.render = (dt, t) => {
    const run = runs[idx];
    clock = reducedMotion ? LOOP * 0.55 : (clock + dt) % LOOP;
    /* linear in the simulator's own time, so the craft keeps the
       run's real pace: fastest at periapsis */
    const u = clock / LOOP;
    const simT = run.tA + (run.tB - run.tA) * u;
    const q = run.at(simT);
    craft.position.set(q.x, 0, q.z);
    craft.quaternion.setFromUnitVectors(UP, dir.set(q.vx, 0, q.vz).normalize());
    const burning = simT >= run.b0 && simT <= run.b1;
    burnGlow = reducedMotion ? (burning ? 1 : 0) : damp(burnGlow, burning ? 1 : 0, dt, 0.08);
    plumeMat.uniforms.uFade.value = burnGlow * (reducedMotion ? 1 : 0.8 + 0.2 * Math.random());

    runs.forEach((r, i) => {
      const on = i === idx;
      r.fade = reducedMotion ? +on : damp(r.fade, +on, dt, on ? 0.1 : 0.14);
      r.grow = reducedMotion ? 1 : on ? Math.min(1, r.grow + dt / 1.1) : r.fade < 0.02 ? 0 : r.grow;
      r.mesh.visible = r.fade > 0.01;
      r.mat.uniforms.uFade.value = r.fade;
      r.mat.uniforms.uGrow.value = r.grow;
      r.mat.uniforms.uNow.value = on ? u : 1;
    });

    planet.rotation.y += dt * 0.16;
    S.lean.x = damp(S.lean.x, S.lean.tx, dt, 0.5);
    S.lean.y = damp(S.lean.y, S.lean.ty, dt, 0.5);
    const az = 0.24 + Math.sin(t * 0.08) * 0.14 + S.lean.x * 0.3;
    const el = 0.5 - S.lean.y * 0.14;
    camera.position.set(look.x + Math.sin(az) * Math.cos(el) * dist, look.y + Math.sin(el) * dist, look.z + Math.cos(az) * Math.cos(el) * dist);
    camera.lookAt(look);
    renderer.render(scene, camera);
  };

  readout();
  S.begin();

  return {
    runs,
    setStep(n) {
      const next = Math.min(3, Math.max(1, n)) - 1;
      if (next !== idx) { idx = next; clock = 0; readout(); }
      if (reducedMotion) S.once();
    },
    start: S.start,
    stop: S.stop,
  };
}
