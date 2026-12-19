/* ═══════════════════════════════════════════════════════════
   demos.js — the two research demonstrations, in 3D.

   Drawn for this site, not carried over: a dark drawing-sheet stage,
   off-white and graphite parts, the site's one blue as the working
   colour, and its one warm hue reserved for the two things that
   matter in these projects, a fault and a burn. Both colours are
   read from the instrument surface's tokens (--signal, --limb), so
   the scene and the HUD around it can never disagree.

     initQuadruped   a quadruped trotting under a base policy. One knee
                     seizes; the correction re-levels the body. Driven
                     by progress 0 → 1 along the trial, fault at 0.40
                     (step 200 of 500). A schematic of the mechanism,
                     not a replay of a trial, and labelled as one
                     wherever it is shown. The legs are placed by
                     inverse kinematics on a planted-foot trot; the
                     seized knee is a fixed-length strut, so the body
                     visibly vaults over it until the correction takes
                     the difference up.

     initFlyby       one flyby past a planet, flown by the Oberth
                     atlas's own simulator (oberth.js, vendored) for
                     three burn lengths, Π = 1, 10 and 100. The path,
                     the burn arc, η and the loss are its output; only
                     the planet's size is artistic, since the model
                     treats it as a point mass.

   Each returns { start, stop, … } and renders only while its canvas
   is on screen and the tab is visible. Under reduced motion nothing
   loops: each change of state renders a single settled frame.
   Everything is procedural: no images are loaded.
   ═══════════════════════════════════════════════════════════ */

import * as THREE from './three.module.min.js?v=5f501276';
import { simulate, fromTargets } from './oberth.js?v=5f501276';

const COL = {
  bg: 0x08090b,
  shell: 0xe6e4dd,
  graphite: 0x26282d,
  chassis: 0x15161a,
  rubber: 0x0e0f11,
  accent: '#5B7CFF',
  warm: '#FF7A45',
  ink: '#E8EBEE',
  ink3: '#8C95A1',
};

const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
const clamp01 = (v) => clamp(v, 0, 1);
const ramp = (p, a, b) => { const t = clamp01((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));

/* a colour token off the instrument surface the canvas sits in */
function token(el, name, fallback) {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return new THREE.Color(/^#[0-9a-f]{3,8}$/i.test(v) ? v : fallback);
}

/* ── shared stage ────────────────────────────────────────── */
function stage(canvas, { fov, reducedMotion }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1.6, 0.05, 80);

  /* pointer parallax: the stage leans a little toward the pointer */
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const host = canvas.parentElement;
  host.addEventListener('pointermove', (e) => {
    const r = host.getBoundingClientRect();
    lean.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    lean.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  }, { passive: true });
  host.addEventListener('pointerleave', () => { lean.tx = 0; lean.ty = 0; });

  let aspect = 1.6;
  let onResize = () => {};
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    onResize(aspect);
  };

  /* the loop: wall-clock time, capped steps, off while unseen */
  let raf = 0, last = 0, visible = true, render = () => {};
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    last = now;
    render(dt, now / 1000);
  };
  const start = () => {
    if (raf || !visible || document.hidden || reducedMotion) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const once = () => render(10, performance.now() / 1000);

  new ResizeObserver(() => { resize(); if (!raf) once(); }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible ? start() : stop(); }, { rootMargin: '120px' }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  return {
    renderer, scene, camera, lean, start, stop, once,
    get aspect() { return aspect; },
    set render(fn) { render = fn; },
    set onResize(fn) { onResize = fn; resize(); },
  };
}

/* a soft studio, rendered once into an environment map so the
   satin and metal parts have something to reflect: a broad key
   box overhead, a side strip, and a cool strip behind for the rim */
function studio(renderer, cool) {
  const pm = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  const disposables = [];
  const add = (geo, mat, pos) => {
    const m = new THREE.Mesh(geo, mat);
    if (pos) { m.position.copy(pos); m.lookAt(0, 0, 0); }
    env.add(m);
    disposables.push(geo, mat);
  };
  add(new THREE.SphereGeometry(10, 24, 12), new THREE.MeshBasicMaterial({ color: 0x0a0b0e, side: THREE.BackSide }));
  const glow = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  add(new THREE.PlaneGeometry(7, 4), glow(0xffffff, 2.4), new THREE.Vector3(1.5, 7, 3));
  add(new THREE.PlaneGeometry(1.4, 7), glow(0xffffff, 0.9), new THREE.Vector3(-7, 1.5, 2.5));
  add(new THREE.PlaneGeometry(8, 1.1), glow(cool, 1.4), new THREE.Vector3(-3, 1.2, -7));
  const rt = pm.fromScene(env, 0.04);
  pm.dispose();
  disposables.forEach((d) => d.dispose());
  return rt.texture;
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

/* ═══ A · the quadruped ═════════════════════════════════════ */
export function initQuadruped(canvas, { reducedMotion = false } = {}) {
  const S = stage(canvas, { fov: 26, reducedMotion });
  const { scene, camera, renderer } = S;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.fog = new THREE.Fog(COL.bg, 4.6, 9);

  const SIGNAL = token(canvas, '--signal', COL.accent);
  const LIMB = token(canvas, '--limb', COL.warm);
  const INK3 = token(canvas, '--ink-3', COL.ink3);

  scene.environment = studio(renderer, SIGNAL);

  /* light: a low sky, one key that casts, a cool rim from behind */
  scene.add(new THREE.HemisphereLight(0xdfe4f2, 0x0b0c0f, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(2.2, 4.4, 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 12 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.01;
  key.shadow.radius = 4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(SIGNAL, 2.6);
  rim.position.set(-2.4, -1.1, -3.4);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35);
  fill.position.set(-1.5, 0.6, 2.8);
  scene.add(fill);

  /* materials: a satin shell with a thin clear coat, anodised
     graphite for the actuators, a matte chassis, rubber feet */
  const shell = new THREE.MeshPhysicalMaterial({ color: COL.shell, roughness: 0.46, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.32, envMapIntensity: 0.7 });
  const graphite = new THREE.MeshStandardMaterial({ color: COL.graphite, roughness: 0.36, metalness: 0.7, envMapIntensity: 1.0 });
  const chassis = new THREE.MeshStandardMaterial({ color: COL.chassis, roughness: 0.62, metalness: 0.35, envMapIntensity: 0.6 });
  const rubber = new THREE.MeshStandardMaterial({ color: COL.rubber, roughness: 0.88, metalness: 0, envMapIntensity: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: 0.1, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.4 });
  const led = new THREE.MeshStandardMaterial({ color: SIGNAL, emissive: SIGNAL, emissiveIntensity: 1.5, roughness: 0.4, envMapIntensity: 0 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x1d1e23, roughness: 0.8, metalness: 0, envMapIntensity: 0.06 });
  const fault = new THREE.MeshStandardMaterial({ color: LIMB, emissive: LIMB, emissiveIntensity: 1.3, roughness: 0.35, metalness: 0.1, envMapIntensity: 0 });

  const mesh = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; };
  const put = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = mesh(geo, mat, cast); m.position.set(x, y, z); parent.add(m); return m; };

  /* ── the robot: a stand-in in Laikago proportions ──────────
     Body 1.22 long, 0.46 wide, 0.27 deep; hips at ±0.44 along and
     ±0.29 across; equal thigh and shank, 0.38 and 0.37; all four
     knees folding rearward. Unbranded and schematic. */
  const robot = new THREE.Group();
  const body = new THREE.Group();
  robot.add(body);

  /* the hull: a matte chassis carrying a satin upper shell, a dark
     belly plate and two bumpers, with a sensor visor at the front */
  put(body, roundedBox(1.12, 0.2, 0.4, 0.07), chassis, 0, -0.03, 0);
  put(body, roundedBox(1.22, 0.2, 0.46, 0.085), shell, 0, 0.035, 0);
  put(body, roundedBox(0.98, 0.04, 0.34, 0.02), graphite, 0, -0.13, 0);
  put(body, roundedBox(0.64, 0.022, 0.27, 0.018), deckMat, -0.03, 0.137, 0);
  for (const x of [-0.42, 0.37]) put(body, new THREE.BoxGeometry(0.006, 0.004, 0.3), chassis, x, 0.1345, 0, false);
  put(body, roundedBox(0.14, 0.2, 0.4, 0.06), graphite, 0.63, -0.005, 0);
  put(body, roundedBox(0.03, 0.1, 0.32, 0.026), glass, 0.705, 0.02, 0);
  put(body, new THREE.BoxGeometry(0.006, 0.008, 0.2), led, 0.7275, -0.022, 0, false);
  put(body, roundedBox(0.08, 0.17, 0.38, 0.05), graphite, -0.63, -0.01, 0);
  for (const z of [-1, 1]) {
    put(body, new THREE.BoxGeometry(0.42, 0.012, 0.004), led, -0.06, 0.055, z * 0.2305, false);
    put(body, new THREE.BoxGeometry(0.03, 0.006, 0.12), chassis, -0.64, 0.075, z * 0.12, false);
  }

  /* legs: FL, FR, RL, RR. Trot pairs FL+RR and FR+RL. */
  const L1 = 0.38, L2 = 0.37, FOOT_R = 0.046;
  const HIP_Y = -0.07;
  const LEGS = [
    { x: 0.44, z: 0.29, ph: 0 },
    { x: 0.44, z: -0.29, ph: 0.5 },
    { x: -0.44, z: 0.29, ph: 0.5 },
    { x: -0.44, z: -0.29, ph: 0 },
  ];
  const thighGeo = linkGeo(L1, 0.07, 0.047, 0.046);
  const thighRail = linkGeo(0.2, 0.024, 0.017, 0.006);
  const shankGeo = linkGeo(L2 - 0.02, 0.04, 0.022, 0.034);
  const shankStrip = linkGeo(0.22, 0.011, 0.007, 0.004);
  const ringGeo = new THREE.TorusGeometry(0.05, 0.0045, 8, 48);

  const legs = LEGS.map((L) => {
    const sz = Math.sign(L.z), sx = Math.sign(L.x);
    /* the hip-roll housing is fixed to the hull; its output carries
       the leg */
    put(body, axleX(0.06, 0.15), graphite, L.x - sx * 0.01, HIP_Y, sz * 0.2);
    put(body, axleX(0.062, 0.012), shell, L.x + sx * 0.068, HIP_Y, sz * 0.2);

    const abd = new THREE.Group();
    abd.position.set(L.x, HIP_Y, L.z);
    body.add(abd);
    const hip = new THREE.Group();
    abd.add(hip);
    put(hip, axleZ(0.08, 0.09), graphite);                     /* hip pitch actuator */
    put(hip, thighGeo, shell, 0, 0, sz * 0.072);
    put(hip, thighRail, chassis, 0, -0.1, sz * 0.097, false);
    put(hip, axleZ(0.036, 0.012), graphite, 0, 0, sz * 0.1);   /* hub */
    const band = put(hip, ringGeo, led, 0, 0, sz * 0.097, false);

    const knee = new THREE.Group();
    knee.position.set(0, -L1, 0);
    hip.add(knee);
    put(knee, axleZ(0.048, 0.075), graphite, 0, 0, sz * 0.058);
    const cap = put(knee, axleZ(0.034, 0.01), graphite, 0, 0, sz * 0.1, false);
    put(knee, shankGeo, graphite, 0, 0, sz * 0.03);
    const strip = put(knee, shankStrip, chassis, 0, -0.06, sz * 0.048, false);
    put(knee, new THREE.SphereGeometry(FOOT_R, 24, 16), rubber, 0, -L2, sz * 0.03);
    put(knee, axleZ(0.03, 0.04, 20), graphite, 0, -L2 + 0.045, sz * 0.03);
    return { abd, hip, knee, cap, strip, band, L, sz, sx, w: 0, nx: sx * 0.012 };
  });

  /* the leg that fails: front-left, the one nearest the camera.
     Its knee cap and shank strip take the warm hue, and two rings
     mark it: one steady, one pulsing outward. */
  const LOCKED = 0;
  const haloMat = new THREE.MeshBasicMaterial({ color: LIMB, transparent: true, opacity: 0, depthTest: false, fog: false });
  const pulseMat = haloMat.clone();
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.0045, 8, 64), haloMat);
  const pulse = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.003, 8, 64), pulseMat);
  halo.renderOrder = pulse.renderOrder = 10;
  const marker = new THREE.Group();
  marker.add(halo, pulse);
  marker.position.z = legs[LOCKED].sz * 0.1;
  legs[LOCKED].knee.add(marker);

  scene.add(robot);

  /* ── ground: a shadow catcher, a soft contact shadow, and a
     drawing grid drawn in a shader, so it stays crisp at any
     distance and slides under the feet without popping ─────── */
  const GROUND = -0.74;
  const FOOT_Y = GROUND + FOOT_R;
  const H0 = HIP_Y - FOOT_Y;                 /* hip to foot centre, standing: 0.624 */

  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.5 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.y = GROUND;
  catcher.receiveShadow = true;
  catcher.renderOrder = 3;
  scene.add(catcher);

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.6),
    new THREE.ShaderMaterial({
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        void main(){
          vec2 q = (vUv - 0.5) * vec2(2.6, 1.6);
          float a = 0.5 * exp(-dot(q * vec2(1.25, 2.4), q * vec2(1.25, 2.4)));
          gl_FragColor = vec4(0.0, 0.0, 0.0, a);
        }`,
      transparent: true, depthWrite: false, premultipliedAlpha: true,
    })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = GROUND + 0.0005;
  contact.renderOrder = 2;
  scene.add(contact);

  const gridMat = new THREE.ShaderMaterial({
    uniforms: { uSlide: { value: 0 }, uCol: { value: INK3 }, uCool: { value: SIGNAL } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uSlide; uniform vec3 uCol; uniform vec3 uCool;
      varying vec3 vW;
      float line(vec2 p, float sp, float wd){
        vec2 q = p / sp;
        vec2 g = abs(fract(q - 0.5) - 0.5) / (fwidth(q) * wd);
        return 1.0 - min(min(g.x, g.y), 1.0);
      }
      void main(){
        vec2 p = vW.xz + vec2(uSlide, 0.0);
        float minor = line(p, 0.25, 1.0);
        float major = line(p, 1.0, 1.5);
        float r = length(vW.xz * vec2(0.8, 1.0));
        float fade = exp(-r * r * 0.11);
        float a = (minor * 0.14 + major * 0.3) * fade;
        float pool = exp(-r * r * 0.42) * 0.075;
        vec3 c = linearToOutputTexel(vec4(uCol, 1.0)).rgb;
        vec3 k = linearToOutputTexel(vec4(uCool, 1.0)).rgb;
        vec3 pc = mix(c, k, 0.25);
        gl_FragColor = vec4(c * a + pc * pool, min(1.0, a + pool));
      }`,
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    extensions: { derivatives: true },
  });
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), gridMat);
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = GROUND + 0.001;
  grid.renderOrder = 1;
  scene.add(grid);

  /* ── the trial ───────────────────────────────────────────
     progress 0 → 1 is the trial, steps 0 → 500. The fault lands at
     0.40, step 200; the correction ramps in from 0.52. */
  const FAULT_AT = 0.4, FIX_FROM = 0.52, FIX_TO = 0.66;
  const state = { progress: 0, speed: 1 };
  let target = 0;
  let gait = 0, slide = 0, stride = 0.27, liftH = 0.075, clock = 0;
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

  const camQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion();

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
    slide = (slide + dt * v) % 1;
    gridMat.uniforms.uSlide.value = slide;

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

    /* the fault, made visible: the warm hue on the seized joint, and
       a pulse that settles once the correction has it in hand */
    const on = f > 0.02;
    lk.cap.material = on ? fault : graphite;
    lk.strip.material = on ? fault : chassis;
    fault.emissiveIntensity = 1.0 + Math.sin(clock * 6) * 0.35 * (1 - 0.6 * c);
    haloMat.opacity = f * (0.75 + 0.25 * Math.sin(clock * 4.5));
    halo.scale.setScalar(1 + (1 - f) * 1.4);
    const u = (clock * 0.9) % 1;
    pulseMat.opacity = f * (1 - u) * 0.7 * (1 - 0.5 * c);
    pulse.scale.setScalar(1 + u * 1.3);
    marker.parent.getWorldQuaternion(parentQ);
    marker.quaternion.copy(parentQ.invert().multiply(camera.getWorldQuaternion(camQ)));

    /* the residual at work: the working-colour strips brighten a
       touch while the correction ramps in */
    led.emissiveIntensity = 1.5 + 0.8 * c * (1 - c) * 4 * (0.6 + 0.4 * Math.sin(clock * 5));
  }

  /* camera: three-quarter front, a slow drift, a lean to the pointer */
  let dist = 4.1;
  /* closer on a wide strip (the write-up's stage), further back when
     the frame is narrow, so the robot always fills it sensibly */
  S.onResize = (a) => { dist = a > 2.4 ? 3.2 : 4.1 * Math.max(1, 1.45 / a); };
  const look = new THREE.Vector3(0.05, -0.28, 0);
  function aim(t) {
    const az = 0.72 + Math.sin(t * 0.12) * 0.1 + S.lean.x * 0.16;
    const el = 0.2 - S.lean.y * 0.06;
    camera.position.set(Math.sin(az) * dist, look.y + Math.sin(el) * dist + 0.25, Math.cos(az) * dist);
    camera.lookAt(look);
  }

  S.render = (dt, t) => {
    if (reducedMotion) state.progress = target;
    else state.progress = damp(state.progress, target, dt, 0.25);
    state.speed = speedFor(state.progress);
    S.lean.x = damp(S.lean.x, S.lean.tx, dt, 0.4);
    S.lean.y = damp(S.lean.y, S.lean.ty, dt, 0.4);
    aim(t);
    pose(reducedMotion ? 0.35 : dt);
    renderer.render(scene, camera);
  };

  S.once();
  S.start();

  return {
    state,
    setProgress(p) { target = clamp01(p); if (reducedMotion) S.once(); },
    /* the three slide states: nominal, faulted, correcting */
    setStep(n) { this.setProgress([0.2, 0.45, 0.8][Math.min(3, Math.max(1, n)) - 1]); },
    start: S.start,
    stop: S.stop,
  };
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

/* the planet: a banded gas giant in the site's greys with a faint
   cast of the working blue, a soft terminator, limb darkening, and
   scattered light on the sunward limb. All in the shader. */
const PLANET_VS = `
  varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  void main(){
    vObj = position;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const PLANET_FS = `
  uniform vec3 uSun; uniform vec3 uTint;
  varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vW);
    vec3 o = normalize(vObj);
    float lon = atan(o.z, o.x);
    float lat = o.y + sin(lon * 2.0 + o.y * 7.0) * 0.035 + sin(lon * 5.0 - o.y * 13.0) * 0.012;
    float bands = 0.5 + 0.3 * sin(lat * 19.0) + 0.14 * sin(lat * 47.0 + 1.3) + 0.06 * sin(lat * 97.0 + 0.4);
    float tint = smoothstep(0.55, 0.95, 0.5 + 0.5 * sin(lat * 7.0 + 0.6));
    vec3 albedo = vec3(0.026 + 0.034 * bands) * vec3(0.96, 0.98, 1.04);
    albedo = mix(albedo, uTint * 0.06, tint * 0.22);
    albedo *= 0.7 + 0.3 * (1.0 - o.y * o.y);
    float ndl = dot(n, uSun);
    float lit = smoothstep(-0.1, 0.6, ndl);
    float mu = max(dot(n, v), 0.0);
    vec3 col = albedo * (0.06 + 1.8 * lit) * (0.45 + 0.55 * sqrt(mu));
    float rim = pow(1.0 - mu, 4.0);
    col += uTint * rim * smoothstep(-0.3, 0.6, ndl) * 0.4;
    gl_FragColor = linearToOutputTexel(vec4(col, 1.0));
  }`;
/* the atmosphere: a back-faced shell, lit by how close each view ray
   passes to the limb, brighter on the sunward side */
const HALO_FS = `
  uniform vec3 uSun; uniform vec3 uTint; uniform vec3 uCenter; uniform float uR; uniform float uRh;
  varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 d = normalize(vW - cameraPosition);
    vec3 oc = uCenter - cameraPosition;
    vec3 cp = cameraPosition + d * dot(oc, d);
    float b = length(cp - uCenter);
    float x = clamp((b - uR) / (uRh - uR), 0.0, 1.0);
    float g = exp(-x * 4.5) * (1.0 - smoothstep(0.7, 1.0, x));
    float sun = 0.18 + 0.82 * smoothstep(-0.5, 0.8, dot(normalize(cp - uCenter), uSun));
    float a = g * sun * 0.75;
    vec3 c = linearToOutputTexel(vec4(uTint, 1.0)).rgb;
    gl_FragColor = vec4(c * a, a);
  }`;

/* the flown path: one tube per run, its width and colour set along
   its length in the shader. Coast is a fine blue line, the burn a
   thicker warm one with a hot core, and both taper and fade where
   the frame clips them. The stretch ahead of the craft is dimmer. */
const PATH_VS = `
  attribute vec3 aCenter;
  uniform float uS0; uniform float uS1; uniform float uCore; uniform float uBurnW;
  varying float vS; varying float vBurn; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main(){
    float s = uv.x; vS = s;
    vBurn = smoothstep(uS0 - 0.003, uS0 + 0.003, s) * (1.0 - smoothstep(uS1 - 0.003, uS1 + 0.003, s));
    float taper = smoothstep(0.0, 0.14, s) * (1.0 - smoothstep(0.86, 1.0, s));
    float w = mix(uCore, uBurnW, vBurn) * mix(0.3, 1.0, taper);
    vec3 p = aCenter + (position - aCenter) * w;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vV = cameraPosition - wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const PATH_FS = `
  uniform vec3 uCoast; uniform vec3 uBurn; uniform vec3 uInk; uniform vec3 uCraft;
  uniform float uFade; uniform float uGlow; uniform float uSc;
  varying float vS; varying float vBurn; varying vec3 vN; varying vec3 vV; varying vec3 vW;
  void main(){
    float mu = abs(dot(normalize(vN), normalize(vV)));
    float taper = smoothstep(0.0, 0.14, vS) * (1.0 - smoothstep(0.86, 1.0, vS));
    vec3 col = mix(uCoast, uBurn, vBurn);
    float a;
    if (uGlow > 0.5) {
      a = pow(mu, 2.5) * mix(0.09, 0.28, vBurn);
    } else {
      a = smoothstep(0.0, 0.45, mu) * mix(0.8, 1.0, vBurn);
      col = mix(col, uInk, vBurn * pow(mu, 12.0) * 0.3);
    }
    float ahead = smoothstep(uSc, uSc + 0.012, vS);
    a *= mix(1.0, 0.6, ahead);
    float d = distance(vW, uCraft);
    a *= 1.0 + 0.9 * exp(-d * d * 14.0) * (1.0 - ahead);
    a = min(1.0, a * taper * uFade);
    vec3 c = linearToOutputTexel(vec4(col, 1.0)).rgb;
    gl_FragColor = vec4(c * a, a);
  }`;

/* a soft round glow on a single point: stars, and the craft's light */
const DOT_VS = `
  attribute float aSize; attribute float aB;
  uniform float uPR; varying float vB;
  void main(){
    vB = aB;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPR;
    gl_Position = projectionMatrix * mv;
  }`;
const DOT_FS = `
  uniform vec3 uColor; uniform float uCore; varying float vB;
  void main(){
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = (exp(-d * d * 5.0) * (1.0 - d) + uCore * smoothstep(0.22, 0.0, d)) * vB;
    if (a <= 0.002) discard;
    vec3 c = linearToOutputTexel(vec4(uColor, 1.0)).rgb;
    gl_FragColor = vec4(c * a, a);
  }`;

export function initFlyby(canvas, { reducedMotion = false, hud = null } = {}) {
  const S = stage(canvas, { fov: 30, reducedMotion });
  const { scene, camera, renderer } = S;

  const SIGNAL = token(canvas, '--signal', COL.accent);
  const LIMB = token(canvas, '--limb', COL.warm);
  const INK = token(canvas, '--ink', COL.ink);
  const INK3 = token(canvas, '--ink-3', COL.ink3);

  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x0a0b0e, 0.35));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-5, 2.5, 3);
  scene.add(sun);
  const SUN = sun.position.clone().normalize();

  const pr = { value: Math.min(devicePixelRatio || 1, 2) };

  /* stars, faint and few, each its own size and brightness */
  const N_STARS = 420;
  const starPts = new Float32Array(N_STARS * 3), starSize = new Float32Array(N_STARS), starB = new Float32Array(N_STARS);
  for (let i = 0; i < N_STARS; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 28;
    const s = Math.sqrt(1 - u * u);
    starPts.set([r * s * Math.cos(a), r * u, r * s * Math.sin(a)], i * 3);
    const k = Math.random();
    starSize[i] = 2 + k * k * 4;
    starB[i] = 0.25 + Math.random() * 0.5;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPts, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
  starGeo.setAttribute('aB', new THREE.BufferAttribute(starB, 1));
  scene.add(new THREE.Points(starGeo, new THREE.ShaderMaterial({
    uniforms: { uPR: pr, uColor: { value: INK3 }, uCore: { value: 0.6 } },
    vertexShader: DOT_VS, fragmentShader: DOT_FS,
    transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.AdditiveBlending,
  })));

  /* the system: the orbital plane faces the viewer, tipped back a
     little so the arc has depth */
  const sys = new THREE.Group();
  sys.rotation.x = -0.5;
  scene.add(sys);

  /* the planet. The model's planet is a point mass; this one is drawn
     at 0.42 of the periapsis radius so there is something to see. */
  const R_PLANET = 0.42, R_HALO = 0.6;
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(R_PLANET, 96, 64),
    new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN }, uTint: { value: SIGNAL } },
      vertexShader: PLANET_VS, fragmentShader: PLANET_FS,
    })
  );
  planet.rotation.x = 0.7;   /* bands roughly level on screen */
  sys.add(planet);
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(R_HALO, 64, 32),
    new THREE.ShaderMaterial({
      uniforms: {
        uSun: { value: SUN }, uTint: { value: SIGNAL },
        uCenter: { value: new THREE.Vector3() }, uR: { value: R_PLANET }, uRh: { value: R_HALO },
      },
      vertexShader: PLANET_VS, fragmentShader: HALO_FS,
      side: THREE.BackSide, transparent: true, depthWrite: false,
      premultipliedAlpha: true, blending: THREE.AdditiveBlending,
    })
  );
  sys.add(atmo);

  /* periapsis marker: a short tick at r = 1, above the planet */
  const tickGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.5, 0), new THREE.Vector3(0, 0.94, 0)]);
  const tick = new THREE.Line(tickGeo, new THREE.LineDashedMaterial({ color: INK3, dashSize: 0.035, gapSize: 0.04, transparent: true, opacity: 0.55 }));
  tick.computeLineDistances();
  sys.add(tick);

  /* ── the three flights ─────────────────────────────────── */
  const CLIP = 4.6;
  const RADIAL = 8;
  const runs = FLYBY_PIS.map((pi) => {
    const res = simulate({ ...fromTargets(pi, CASE.vOverVesc, CASE.dvOverVp, CASE.dvOverC), record: true });
    const track = [];
    let b0 = 0, b1 = 0;
    res.segments.forEach((seg, si) => {
      seg.t.forEach((t, i) => {
        if (si > 0 && i === 0) return;
        const y = seg.y[i];
        track.push({ t, p: new THREE.Vector3(y[1], y[0], 0) });
      });
      if (seg.burn) { b0 = seg.t[0]; b1 = seg.t[seg.t.length - 1]; }
    });
    const inside = track.filter((s) => s.p.length() <= CLIP);
    const tA = inside[0].t, tB = inside[inside.length - 1].t;

    /* one smooth curve through the accepted steps on screen, and the
       arc length at each, so a simulator time maps to a place along
       the tube */
    const step = Math.max(1, Math.floor(inside.length / 260));
    const thin = inside.filter((_, i) => i % step === 0 || i === inside.length - 1);
    const cum = [0];
    for (let i = 1; i < thin.length; i++) cum.push(cum[i - 1] + thin[i].p.distanceTo(thin[i - 1].p));
    const total = cum[cum.length - 1] || 1;
    const sAt = (t) => {
      if (t <= thin[0].t) return 0;
      if (t >= thin[thin.length - 1].t) return 1;
      let lo = 0, hi = thin.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (thin[m].t <= t) lo = m; else hi = m; }
      const u = (t - thin[lo].t) / (thin[hi].t - thin[lo].t || 1);
      return (cum[lo] + (cum[hi] - cum[lo]) * u) / total;
    };

    const curve = new THREE.CatmullRomCurve3(thin.map((s) => s.p), false, 'centripetal');
    const segs = Math.min(900, thin.length * 3);
    const geo = new THREE.TubeGeometry(curve, segs, 1, RADIAL, false);
    const centers = new Float32Array(geo.attributes.position.count * 3);
    const c = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      curve.getPointAt(i / segs, c);
      for (let j = 0; j <= RADIAL; j++) c.toArray(centers, (i * (RADIAL + 1) + j) * 3);
    }
    geo.setAttribute('aCenter', new THREE.BufferAttribute(centers, 3));

    const s0 = sAt(b0), s1 = sAt(b1);
    const craftAt = new THREE.Vector3();
    const mat = (glow) => new THREE.ShaderMaterial({
      uniforms: {
        uCoast: { value: SIGNAL }, uBurn: { value: LIMB }, uInk: { value: INK },
        uS0: { value: s0 }, uS1: { value: s1 },
        uCore: { value: glow ? 0.05 : 0.012 }, uBurnW: { value: glow ? 0.11 : 0.027 },
        uGlow: { value: glow ? 1 : 0 }, uFade: { value: 0 }, uSc: { value: 0 }, uCraft: { value: craftAt },
      },
      vertexShader: PATH_VS, fragmentShader: PATH_FS,
      transparent: true, depthWrite: false, premultipliedAlpha: true,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const group = new THREE.Group();
    const mats = [mat(true), mat(false)];
    mats.forEach((m) => group.add(new THREE.Mesh(geo, m)));
    sys.add(group);

    return { pi, res, track, b0, b1, tA, tB, group, mats, sAt, craftAt, fade: 0 };
  });

  /* ── the craft: a bus, two panels, a bell nozzle, and a plume ── */
  const craft = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({ color: COL.shell, roughness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: COL.graphite, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide });
  craft.add(new THREE.Mesh(roundedBox(0.075, 0.046, 0.046, 0.014), shellMat));
  const collar = new THREE.Mesh(roundedBox(0.012, 0.05, 0.05, 0.006), darkMat);
  collar.position.x = 0.014;
  craft.add(collar);
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x14161c, roughness: 0.3, metalness: 0.5, emissive: SIGNAL, emissiveIntensity: 0.05 });
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(axleZ(0.0035, 0.03, 8), darkMat);
    arm.position.z = s * 0.036;
    craft.add(arm);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.0035, 0.1), panelMat);
    panel.position.z = s * 0.1;
    craft.add(panel);
  }
  const nozzle = new THREE.Mesh(
    new THREE.LatheGeometry([new THREE.Vector2(0.009, 0), new THREE.Vector2(0.011, -0.007), new THREE.Vector2(0.017, -0.021), new THREE.Vector2(0.022, -0.031)], 20),
    darkMat
  );
  nozzle.rotation.z = -Math.PI / 2;
  nozzle.position.x = -0.037;
  craft.add(nozzle);

  /* the plume: hot and narrow at the bell, fading as it opens */
  const plumeMat = new THREE.ShaderMaterial({
    uniforms: { uBurn: { value: LIMB }, uInk: { value: INK }, uFlick: { value: 1 }, uFade: { value: 0 } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        vUv = uv;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uBurn; uniform vec3 uInk; uniform float uFlick; uniform float uFade;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){
        float y = vUv.y;
        float mu = abs(dot(normalize(vN), normalize(vV)));
        float a = pow(y, 1.7) * pow(mu, 1.4) * (0.75 + 0.25 * uFlick) * uFade;
        vec3 col = mix(uBurn, uInk, pow(y, 7.0) * 0.55);
        vec3 c = linearToOutputTexel(vec4(col, 1.0)).rgb;
        gl_FragColor = vec4(c * a, a);
      }`,
    transparent: true, depthWrite: false, premultipliedAlpha: true,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.17, 20, 1, true), plumeMat);
  plume.rotation.z = -Math.PI / 2;
  plume.position.x = -0.152;
  craft.add(plume);

  /* the craft's own light, so it can be found at this distance:
     white on coast, the warm hue while the engine is on */
  const lightGeo = new THREE.BufferGeometry();
  lightGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  lightGeo.setAttribute('aSize', new THREE.Float32BufferAttribute([30], 1));
  lightGeo.setAttribute('aB', new THREE.Float32BufferAttribute([1], 1));
  const lightCol = INK.clone();
  const craftLight = new THREE.Points(lightGeo, new THREE.ShaderMaterial({
    uniforms: { uPR: pr, uColor: { value: lightCol }, uCore: { value: 0 } },
    vertexShader: DOT_VS, fragmentShader: DOT_FS,
    transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, blending: THREE.AdditiveBlending,
  }));
  craftLight.renderOrder = 5;
  craft.add(craftLight);
  craft.scale.setScalar(2.4);
  sys.add(craft);

  /* position along a run at simulator time t, linear between the
     integrator's accepted steps, so the craft is fast at periapsis
     and slow far out, as it is in the run */
  function at(run, t) {
    const tr = run.track;
    let lo = 0, hi = tr.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tr[m].t <= t) lo = m; else hi = m; }
    const a = tr[lo], b = tr[hi];
    const u = b.t > a.t ? clamp01((t - a.t) / (b.t - a.t)) : 0;
    return a.p.clone().lerp(b.p, u);
  }

  /* ── state ─────────────────────────────────────────────── */
  let idx = 1, clock = 0, burnGlow = 0;
  const LOOP = 7.5;

  function readout() {
    if (!hud) return;
    const r = runs[idx].res;
    const set = (sel, v) => { const el = hud.querySelector(sel); if (el) el.textContent = v; };
    set('[data-demo-pi]', String(runs[idx].pi));
    set('[data-demo-eta]', fmtEta(r.eta));
    set('[data-demo-loss]', fmtPct(r.loss_rel));
  }

  let dist = 8.6;
  S.onResize = (a) => { dist = 8.6 * Math.max(1, 1.5 / a); pr.value = renderer.getPixelRatio(); };
  const look = new THREE.Vector3(0, -0.35, 0);

  S.render = (dt, t) => {
    const run = runs[idx];
    clock = reducedMotion ? LOOP * 0.5 : (clock + dt) % LOOP;
    /* linear in the simulator's own time, so the craft keeps the
       run's real pace: fastest at periapsis */
    const u = clock / LOOP;
    const simT = run.tA + (run.tB - run.tA) * u;
    const pos = at(run, simT);
    const ahead = at(run, simT + (run.tB - run.tA) * 0.004);
    craft.position.copy(pos);
    const dir = ahead.sub(pos);
    if (dir.lengthSq() > 1e-10) craft.rotation.z = Math.atan2(dir.y, dir.x);
    const burning = simT >= run.b0 && simT <= run.b1;
    burnGlow = reducedMotion ? (burning ? 1 : 0) : damp(burnGlow, burning ? 1 : 0, dt, 0.08);
    plume.visible = burnGlow > 0.01;
    plumeMat.uniforms.uFade.value = burnGlow;
    plumeMat.uniforms.uFlick.value = reducedMotion ? 1 : Math.random();
    plume.scale.y = 0.85 + (reducedMotion ? 0.15 : Math.random() * 0.3);
    lightCol.copy(INK).lerp(LIMB, burnGlow);
    lightGeo.attributes.aSize.array[0] = 26 + 14 * burnGlow;
    lightGeo.attributes.aSize.needsUpdate = true;

    runs.forEach((r, i) => {
      const want = i === idx ? 1 : 0;
      r.fade = reducedMotion ? want : damp(r.fade, want, dt, 0.18);
      r.group.visible = r.fade > 0.01;
      const sc = i === idx ? r.sAt(simT) : 1;
      r.mats.forEach((m) => { m.uniforms.uFade.value = r.fade; m.uniforms.uSc.value = sc; });
    });
    /* the tube's craft uniform is in world space */
    sys.updateMatrixWorld();
    run.craftAt.copy(craft.position).applyMatrix4(sys.matrixWorld);

    planet.rotation.y += dt * 0.05;
    S.lean.x = damp(S.lean.x, S.lean.tx, dt, 0.5);
    S.lean.y = damp(S.lean.y, S.lean.ty, dt, 0.5);
    const az = Math.sin(t * 0.08) * 0.12 + S.lean.x * 0.18;
    camera.position.set(Math.sin(az) * dist, 0.9 - S.lean.y * 0.3, Math.cos(az) * dist);
    camera.lookAt(look);
    renderer.render(scene, camera);
  };

  readout();
  S.once();
  S.start();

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
