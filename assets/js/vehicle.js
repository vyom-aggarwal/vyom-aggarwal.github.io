/* ═══════════════════════════════════════════════════════════
   vehicle.js — the launch vehicle the page opens on.

   A rocket body crossing the whole first screen with the name
   painted along it, rolling slowly. The black and white blocks at
   either end are a roll pattern: real vehicles carry one so a camera
   can measure how far they have turned. Move the pointer across it
   and it picks up spin; drag it and it follows. Scroll, and the
   engine lights and it leaves.

   One fragment shader, no 3D library. The body is a solid of
   revolution seen without perspective, so the surface under each
   pixel has a closed form: at distance d from the axis, where the
   radius is R, the angle round the body is asin(d / R). The tail is
   turned a few degrees toward the viewer (LEAN), which is what lets
   you see into the engine bell; every ring back there is then a thin
   ellipse. The name is square on, so its letters stand straight. Lengths are in body radii.

   The exhaust is noise carried down the axis: a white core with a
   chain of shock diamonds in it, a burning edge that the turbulence
   eats further into with distance, and smoke where it has burnt out.

   It draws only while on screen and in a visible tab. Under reduced
   motion it is drawn once, still; without graphics hardware it is
   redrawn only as the page scrolls.
   ═══════════════════════════════════════════════════════════ */

const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes;      /* px */
uniform vec2 uAt;       /* where the name's middle sits, px */
uniform float uR;       /* body radius, px */
uniform float uTilt, uRoll, uTravel, uThrust, uNight, uTime;
uniform float uChurn;   /* the clock the flames change shape by */
uniform float uRush;    /* how fast the vehicle is being moved, 0 to 1 */
uniform float uPush;    /* and which way: 1 forward, -1 back into its own exhaust */
uniform float uHalf;    /* half the painted name's length */
uniform float uReps;    /* names round the body */
uniform sampler2D uName;
out vec4 o;

const float PI = 3.14159265;
float aa(float v){ return clamp(v / max(fwidth(v), 1e-5) + 0.5, 0.0, 1.0); }
const float LEAN = 0.2;

/* smooth noise on an integer lattice, so it never shows a seam */
float hash(ivec2 p){
  uvec2 q = uvec2(p) * uvec2(1597334673u, 3812015801u);
  uint n = (q.x ^ q.y) * 1597334673u;
  n ^= n >> 15; n *= 2246822519u; n ^= n >> 13;
  return float(n) * (1.0 / 4294967295.0);
}
float noise(vec2 p){
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + ivec2(1, 0)), f.x), mix(hash(i + ivec2(0, 1)), hash(i + ivec2(1, 1)), f.x), f.y);
}
/* octaves rolled over at their zeros: rounded lumps with sharp creases
   between them, the way smoke billows */
float billow(vec2 p){
  float a = 0.55, v = 0.0;
  for (int i = 0; i < 4; i++) {
    v += a * abs(noise(p) * 2.0 - 1.0);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5;
  }
  return v;
}
float fbm(vec2 p){
  float a = 0.5, v = 0.0;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 9.1; a *= 0.5; }
  return v / 0.9375;
}

/* the profile: a flared skirt, the body, an ogive nose */
float A0, A1, F0, N0, NL;
vec2 profile(float s){
  if (s < A0) return vec2(1.1, -0.143);
  if (s < A0 + 0.7) { float t = (s - A0) / 0.7; return vec2(1.1 - 0.1 * t, -0.143); }
  if (s < N0) return vec2(1.0, 0.0);
  if (s < N0 + NL) {
    float rho = (1.0 + NL * NL) * 0.5, x = s - N0;
    float q = sqrt(rho * rho - x * x);
    return vec2(q + 1.0 - rho, -x / q);
  }
  return vec2(0.0);
}

/* the bell: narrow at the base plate, opening fast and then nearly
   straight at the lip */
const float BL = 1.62, B0 = 0.27, BE = 0.86;
vec2 bell(float s){
  float t = clamp((A0 - s) / BL, 0.0, 1.0);
  float g = 1.0 - t;
  return vec2(BE - (BE - B0) * pow(g, 1.9), -(BE - B0) * 1.9 * pow(g, 0.9) / BL);
}

/* what polished metal has to reflect: ground, a dark horizon, sky */
vec3 around(float y){
  vec3 day = mix(vec3(0.36, 0.35, 0.34), vec3(0.62, 0.76, 0.94), smoothstep(-0.10, 0.34, y));
  day = mix(day, vec3(0.99, 0.99, 0.97), smoothstep(0.50, 0.66, y) * smoothstep(0.98, 0.80, y));
  day *= 1.0 - 0.78 * exp(-pow((y + 0.06) * 5.5, 2.0));
  vec3 night = mix(vec3(0.95, 0.90, 0.84), vec3(0.05, 0.08, 0.20), smoothstep(-0.72, -0.34, y));
  night *= 0.25 + 0.75 * smoothstep(-1.0, -0.72, y) + 0.3 * step(-0.3, y);
  night += vec3(0.10, 0.20, 0.52) * smoothstep(0.62, 0.95, y);
  return mix(day, night, uNight);
}

/* the exhaust, b radii behind the lip and d off the axis; premultiplied,
   with less alpha than light where it glows */
vec4 exhaust(float b0, float d, float start){
  /* pulled out long as the vehicle runs ahead, bunched up as it backs in */
  float b = max(b0, 0.0) * (1.0 - 0.24 * max(uPush, 0.0) + 0.55 * max(-uPush, 0.0));
  float reach = mix(0.4, 16.0, uThrust * uThrust);
  float T = uTime, C = uChurn;
  float lit = smoothstep(reach, reach * 0.55, b) * smoothstep(0.0, 0.12, uThrust);
  if (lit <= 0.0) return vec4(0.0);
  float side = d + (fbm(vec2(b * 0.55 - T * 3.2, 4.0)) - 0.5) * (0.16 + 1.1 * uRush) * smoothstep(0.3, 7.0, b);

  /* the jet: necks in and swells once a shock cell */
  float beat = sin(C * 37.0) * 0.5 + sin(C * 23.3 + 1.0) * 0.5;
  float cell = 1.55 * (1.0 + (0.035 + 0.05 * uRush) * beat + 0.02 * sin(C * 11.0)), u = b / cell, f = fract(u);
  float dying = exp(-b * 0.13);
  float w = BE * (0.93 - 0.11 * (0.5 - 0.5 * cos(u * 6.28318)) * dying) + (0.055 + 0.05 * max(-uPush, 0.0)) * b;
  float q = abs(side) / w;

  /* turbulence, fine and quick at the lip, large and slow downstream */
  float grow = smoothstep(0.0, 6.0, b);
  vec2 flow = vec2(b * 1.25 - T * 9.5, side * 2.6 + 11.0);
  /* what bends the flow moves slower than it and across it, so the
     flames change shape as they go instead of sliding past whole */
  vec2 slow = vec2(b * 1.0 - T * 5.6, side * 2.1 + 11.0);
  vec2 bend = vec2(fbm(slow + vec2(0.0, C * 1.9)), fbm(slow + vec2(31.7, -C * 1.6))) - 0.5;
  float lump = billow(flow * vec2(0.9, 1.0) + bend * (2.1 + 0.9 * uRush));
  float streak = fbm(vec2(b * 0.8 - T * 13.0, side * 8.0 + 40.0 + C * 0.7));

  float edge = q + (lump - 0.24) * mix(0.16 + 0.34 * uRush, 1.35, grow);
  float soft = mix(0.05, 0.16, grow);
  float fire = 1.0 - smoothstep(0.98 - soft, 0.98 + soft, edge);

  /* heat falls off outward and downstream, and in the creases */
  float heat = (1.22 - 0.80 * edge * edge) * exp(-b * 0.075) + (streak - 0.5) * (0.42 + 0.62 * uRush) * mix(0.62, 1.0, smoothstep(0.2, 0.9, q));
  heat -= smoothstep(2.5, 9.0, b) * (0.10 + (lump - 0.2) * 0.55);

  /* shock diamonds: cones closing on the axis, a disc, cones opening */
  float m = abs(f - 0.5) * 2.0;
  float waver = (streak - 0.5) * 0.22 + (lump - 0.24) * 0.35 * grow;
  float cone = exp(-pow((q + waver * 0.5 - m * 0.84) / (0.06 + 0.05 * grow), 2.0)) * smoothstep(1.0, 0.6, m);
  float ahead = f - 0.5;                       /* the disc, then a tail that thins out */
  float after = 1.0 - smoothstep(0.35, 1.0, (q + waver) / 0.40 + max(-ahead / 0.10, ahead / 0.44));
  heat += (cone * 0.15 + after * (0.62 + 0.16 * beat)) * dying;
  heat -= 0.24 * dying * smoothstep(0.75, 0.0, q) * (0.5 + 0.5 * cos((u - 0.12) * 6.28318));

  vec3 c = mix(vec3(0.62, 0.10, 0.02), vec3(1.0, 0.30, 0.04), smoothstep(0.02, 0.34, heat));
  c = mix(c, vec3(1.0, 0.62, 0.16), smoothstep(0.34, 0.66, heat));
  c = mix(c, vec3(1.0, 0.90, 0.60), smoothstep(0.66, 0.90, heat));
  c = mix(c, vec3(1.0, 0.995, 0.96), smoothstep(0.90, 1.14, heat));

  /* smoke, wider than the fire and slower; lit from above by day, by
     the fire itself at night */
  float ws = 0.80 + 0.17 * b;
  vec2 drift = vec2(b * 0.95 - T * 5.2, side * 1.35);
  vec2 ds = vec2(b * 0.66 - T * 2.6, side * 0.95);
  vec2 bs = vec2(fbm(ds + vec2(3.0, C * 0.9)), fbm(ds + vec2(57.0, -C * 0.8))) - 0.5;
  float puff = billow(drift + bs * 1.5);
  float above = billow(drift + bs * 1.5 + vec2(0.0, 0.16));
  float es = abs(side) / ws + (puff - 0.34) * 0.95;
  float smoke = (1.0 - smoothstep(0.66, 0.98, es)) * smoothstep(1.4, 4.6, b) * exp(-max(b - 7.0, 0.0) * 0.16);
  float shade = clamp(0.56 + side / ws * 0.34 + (above - puff) * 1.7, 0.0, 1.0);
  float near = exp(-max(q - 0.7, 0.0) * 2.1) * exp(-b * 0.10);
  vec3 sm = mix(mix(vec3(0.50, 0.53, 0.60), vec3(0.97, 0.965, 0.96), shade), mix(vec3(0.05, 0.07, 0.16), vec3(0.17, 0.21, 0.38), shade), uNight);
  sm = mix(sm, vec3(1.0, 0.45, 0.14) * (0.55 + 0.45 * shade), near * mix(0.55, 0.85, uNight));

  float aF = fire * lit * start * smoothstep(-0.02, 0.26, heat);
  float aS = smoke * lit * start * 0.94;
  vec4 col = vec4(sm * aS, aS);
  col = vec4(c * aF, aF) + col * (1.0 - aF);
  /* the light it throws into the air */
  float halo = exp(-max(abs(d) - w * 0.8, 0.0) * 2.6) * exp(-b * 0.12) * lit * smoothstep(-1.2, 1.6, b0);
  col.rgb += vec3(1.0, 0.36, 0.09) * halo * mix(0.10, 0.34, uNight) * (1.0 - col.a);
  return col;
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

  vec2 pr = profile(s);
  float R = pr.x;
  /* rings on the near side sit a little forward of their centres */
  float plate = length(vec2((s - A0) / LEAN, d) / 1.1);       /* the base plate, < 1 inside */
  if (R > 0.0 && abs(d) < R + 0.02 && s > A0 - 0.02) {
    float q = clamp(d, 0.7 / uR - R, R - 0.7 / uR) / R;
    float th = asin(q);
    float at = s;
    /* only the tail is turned: by the name it is square on again, so
       the letters stand straight */
    s = max(s - R * cos(th) * LEAN * (1.0 - smoothstep(A0, A1, s)), A0 + 0.001);
    float ph = th + uRoll;
    vec3 n = normalize(vec3(-pr.y, q, cos(th)));

    /* ── paint: white, black, and the name ── */
    float black = 0.0;
    float quarter = aa(sin(ph * 2.0));
    if (s > A0 && s < A1) {
      float half2 = aa(s - (A0 + A1) * 0.5);
      black = mix(quarter, 1.0 - quarter, half2) * aa(A1 - s);
    } else if (s > F0 && s < N0) {
      float half2 = aa(s - (F0 + N0) * 0.5);
      black = mix(1.0 - quarter, quarter, half2) * aa(s - F0);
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
    rgb += vec3(1.0, 0.36, 0.09) * uThrust * exp(-(s - A0) * 1.5) * 0.30 * (0.25 + 0.75 * paint);

    rgb = pow(clamp(rgb, 0.0, 1.0), vec3(0.94));
    float edge = clamp((R - abs(d)) * uR + 0.5, 0.0, 1.0);
    s = at;
    edge *= clamp((s - A0) * uR + 0.5, 0.0, 1.0);
    col = vec4(rgb * edge, edge);
  }

  float lip = A0 - BL;
  if (s < A0 + 0.4) {
    /* ── the base plate, looking up at it ── */
    float p = aa(1.0 - plate);
    float ring = smoothstep(0.93, 0.95, plate);
    vec3 base = mix(vec3(0.075, 0.08, 0.09), mix(vec3(0.52, 0.55, 0.60), vec3(0.16, 0.20, 0.34), uNight), ring);
    base *= 0.75 + 0.25 * aa(sin(plate * 30.0));
    base += vec3(1.0, 0.34, 0.08) * uThrust * mix(0.10 + 0.34 * smoothstep(1.0, 0.1, plate), 0.30, ring);
    col = vec4(base * p, p) + col * (1.0 - p);

    /* ── the bell ── */
    float mouth = length(vec2((s - lip) / LEAN, d) / BE);     /* the opening, < 1 inside */
    vec2 bw = bell(s);
    float th = asin(clamp(d / bw.x, -0.999, 0.999));
    float x = s - bw.x * cos(th) * LEAN;
    vec2 bp = bell(x);
    vec3 n = normalize(vec3(-bp.y, sin(th), cos(th)));
    float back = clamp((A0 - x) / BL, 0.0, 1.0);
    vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
    /* the wall is brazed tubes, with bands round it */
    float tubes = (th + uRoll) * 96.0;
    float fine = 1.0 - smoothstep(0.8, 2.6, fwidth(tubes));
    float tube = sin(tubes) * fine;
    float bandAt = back * 5.0, bf = abs(fract(bandAt) - 0.5) / 5.0 * BL;
    float band = (1.0 - smoothstep(0.030, 0.036, bf)) * step(0.9, bandAt) * step(bandAt, 4.95);
    float under = (1.0 - smoothstep(0.036, 0.075, bf)) * (1.0 - band) * step(0.9, bandAt) * step(bandAt, 4.95);
    vec3 steel = mix(vec3(0.62, 0.52, 0.45), vec3(0.74, 0.76, 0.80), smoothstep(0.05, 0.55, back));
    vec3 metal = steel * around(r.y + tube * 0.07 * (1.0 - band)) * (0.90 + 0.10 * tube);
    metal = mix(metal, around(r.y * 0.9 + 0.05) * 0.95, band);
    metal *= 1.0 - 0.5 * under;
    metal *= mix(0.42, 1.0, smoothstep(0.0, 0.34, back));     /* shaded by the skirt */
    metal += pow(1.0 - max(n.z, 0.0), 3.0) * mix(vec3(0.20, 0.30, 0.42), vec3(0.14, 0.24, 0.55), uNight) * 0.6;
    /* running, the last of it glows */
    float glow = uThrust * smoothstep(0.35, 1.0, back);
    metal = metal * (1.0 - 0.35 * glow) + mix(vec3(0.75, 0.10, 0.01), vec3(1.0, 0.50, 0.14), glow * glow) * glow * (0.55 + 0.12 * tube);
    float inB = clamp((bw.x - abs(d)) * uR + 0.5, 0.0, 1.0) * clamp((s - lip) * uR + 0.5, 0.0, 1.0) * clamp((A0 - x) * uR + 0.5, 0.0, 1.0);
    col = vec4(metal * inB, inB) + col * (1.0 - inB);

    /* the lip, and the inside of the far wall */
    float o1 = aa(1.045 - mouth), o2 = aa(0.955 - mouth);
    vec3 edgeC = mix(around(d / BE * 0.8 + 0.25) * 0.95 + 0.05, vec3(1.0, 0.62, 0.26), uThrust * 0.8);
    col = vec4(edgeC * o1, o1) + col * (1.0 - o1);
    float deep = clamp((s - lip) / (BE * LEAN) * 0.5 + 0.5, 0.0, 1.0);
    vec3 cave = mix(vec3(0.17, 0.165, 0.165), vec3(0.025, 0.025, 0.03), deep) * (0.8 + 0.5 * around(-d / BE));
    cave = mix(cave, vec3(1.0, 0.86, 0.56), uThrust);
    col = vec4(cave * o2, o2) + col * (1.0 - o2);
  }

  /* the exhaust comes toward the viewer, so it lies over the mouth */
  if (uThrust > 0.002 && s < lip + 1.2) {
    float v = d / (BE * 0.95);
    float b = lip + BE * 0.95 * LEAN * sqrt(max(1.0 - v * v, 0.0)) - s;
        float start = abs(v) < 1.0 ? smoothstep(-0.01, 0.02, b) : smoothstep(0.0, 0.5, b);
    vec4 e = exhaust(b, d, start);
    /* keep clear of the canvas edge */
    float room = min(gl_FragCoord.y, uRes.y - gl_FragCoord.y) / uR;
    e *= smoothstep(0.0, 0.6, room);
    col = e + col * (1.0 - e.a);
  }
  o = col;
}`;

/* the name, white on black, as a tile that repeats round the body.
   It runs on one line, and on two only on a phone. */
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
  const opts = { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' };
  let gl = canvas.getContext('webgl2', { ...opts, failIfMajorPerformanceCaveat: true });
  /* no graphics hardware: every pixel is worked out on the processor.
     It still launches with the scroll, but at a coarse size, and it
     does not turn by itself */
  let soft = !gl;
  if (soft) gl = canvas.getContext('webgl2', opts);
  if (!gl) throw new Error('no webgl2');
  const who = gl.getExtension('WEBGL_debug_renderer_info');
  if (who && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(who.UNMASKED_RENDERER_WEBGL))) soft = true;

  /* the shader takes a good half second to compile. Asking whether it
     worked would stop the page until it had, so the browser is left to
     it in the background and asked only once it says it is done */
  const later = gl.getExtension('KHR_parallel_shader_compile');
  const prog = gl.createProgram();
  const shaders = [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].map(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
    return s;
  });
  gl.linkProgram(prog);
  await document.fonts.load('100px Livery', 'VYOM');
  while (later && !gl.isContextLost() && !gl.getProgramParameter(prog, later.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 40));
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(shaders.map((s) => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const n of ['uRes', 'uAt', 'uR', 'uTilt', 'uRoll', 'uTravel', 'uThrust', 'uNight', 'uTime', 'uChurn', 'uRush', 'uPush', 'uHalf', 'uReps', 'uName']) U[n] = gl.getUniformLocation(prog, n);
  gl.uniform1i(U.uName, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  const hero = canvas.closest('.hero');
  const root = document.documentElement;
  const isNight = () => (root.dataset.theme === 'dark' ? 1 : 0);

  let W = 0, H = 0, dpr = 1, R = 100, tilt = 0.12, mid = 0, narrow = null, name = null;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    dpr = soft ? 0.5 : Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    const n = W < 480;                 /* a phone: the name goes on two lines */
    if (n !== narrow) {
      narrow = n;
      name = paintName(n);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, name.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    /* the name keeps its size. Where the band between the texts is
       short (the canvas laps 56px over each, CSS) the vehicle climbs
       less steeply and sits lower; only if that is not enough does it
       get smaller, and never by more than a tenth */
    const band = H - 112;
    const beside = W > 860;            /* the text below is in two columns */
    const across = W * (beside ? 0.5 : 1);
    R = Math.min((W * (narrow ? 0.84 : 0.88)) / (2 * name.half), H * (narrow ? 0.3 : 0.29));
    R = Math.max(R * 0.9, Math.min(R, (band - across * 0.05) / 2));
    tilt = Math.min(narrow ? 0.2 : beside ? 0.115 : 0.15, Math.max(0.05, (band - 2 * R) / across));
    mid = Math.max(H / 2, beside ? 56 + R + (W * tilt) / 2 : 0);
  };

  /* ── motion ─────────────────────────────────────────────── */
  const REST = 0.18;                   /* rad/s, always turning a little */
  let roll = reducedMotion || soft ? 1.02 : 0.62, vel = REST, clock = 0, night = isNight();
  let intro = reducedMotion || soft || scrollY > 40 ? 1 : 0;
  let launch = 0;                      /* 0 standing, 1 gone */
  const want = () => {
    const run = Math.max(1, hero.offsetHeight - innerHeight);
    return Math.min(1.4, Math.max(0, scrollY / run));
  };

  /* the exhaust. Scrolling moves the vehicle far faster than its gas
     streams, and a flame that only kept its usual pace rides along
     like a picture. So it answers the scroll: the faster the vehicle
     moves, either way, the faster the gas leaves it and the harder it
     flickers, and it stretches or bunches with the direction */
  let gas = 0, churn = 0, rush = 0, push = 0, wasAt = null;
  const travelAt = () => {
    const e = 1 - (1 - intro) ** 4;
    /* far enough that the bell and most of the plume leave the frame */
    const span = W / R;
    return -(1 - e) * (span + name.half * 2 + 8) + launch * launch * (span + name.half + 14);
  };
  const stream = (dt) => {
    const at = travelAt();
    const v = wasAt === null || dt <= 0 ? 0 : (at - wasAt) / dt;   /* radii a second */
    wasAt = at;
    const to = Math.min(1, Math.abs(v) / 14), way = Math.max(-1, Math.min(1, v / 22));
    /* quick to answer, slow to settle, so it carries over from one
       notch of a mouse wheel to the next */
    rush += (to - rush) * (1 - Math.exp(-dt / (to > rush ? 0.05 : 0.45)));
    push += (way - push) * (1 - Math.exp(-dt / (Math.abs(way) > Math.abs(push) ? 0.09 : 0.3)));
    gas = (gas + dt * (1 + 3.6 * rush)) % 1000;
    churn = (churn + dt * (1 + 5 * rush)) % 1000;
  };

  let held = false, lastY = 0;
  if (!reducedMotion && !soft) {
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
    const travel = travelAt();
    const thrust = Math.min(1, launch * 7);
    const shake = thrust * Math.sin(clock * 71) * 0.0016;
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uAt, canvas.width / 2, canvas.height - mid * dpr);
    gl.uniform1f(U.uR, R * dpr);
    gl.uniform1f(U.uTilt, tilt + shake + (mid > H / 2 ? 0 : launch * 0.05));
    gl.uniform1f(U.uRoll, -roll);
    gl.uniform1f(U.uTravel, travel);
    gl.uniform1f(U.uThrust, thrust);
    gl.uniform1f(U.uNight, night);
    gl.uniform1f(U.uTime, gas);
    gl.uniform1f(U.uChurn, churn);
    gl.uniform1f(U.uRush, rush);
    gl.uniform1f(U.uPush, push);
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
    stream(dt);
    draw();
  };
  const start = () => { if (!raf && seen && !document.hidden && !reducedMotion && !soft) { last = 0; raf = requestAnimationFrame(frame); } };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };

  new ResizeObserver(() => { resize(); draw(); }).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? start() : stop(); }).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  if (soft && !reducedMotion) {
    let due = 0;
    addEventListener('scroll', () => {
      if (!due && seen) due = requestAnimationFrame(() => { due = 0; launch = want(); gas = churn = launch * 9; draw(); });
    }, { passive: true });
  }
  if (reducedMotion || soft) new MutationObserver(() => { night = isNight(); draw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  resize();
  draw();
  start();
}
