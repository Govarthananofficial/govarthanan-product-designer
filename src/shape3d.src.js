/* Source of assets/shape3d.bundle.js (three.js r187, only the parts used, minified). Build: see src/README.txt.
   Two WebGL scenes for the black statement sections, white on black:
   - "layers": four app screens floating one behind another (the product designer's work).
   - "pen": a looping curve with anchor points and handles (the pen tool, the craft behind every screen).
   They turn slowly, lean toward the pointer, pause off screen and in a hidden tab, and show one still frame for reduced motion. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, DoubleSide,
  CatmullRomCurve3, QuadraticBezierCurve3, Points, PointsMaterial, BackSide, AdditiveBlending, TubeGeometry, OrthographicCamera, PlaneGeometry, ShaderMaterial, CanvasTexture, LinearFilter, RingGeometry, BufferGeometry, Float32BufferAttribute, BoxGeometry, EdgesGeometry, LineSegments, LineBasicMaterial, SphereGeometry, GridHelper, AmbientLight, DirectionalLight, Vector2, Vector3, MathUtils
} from 'three';
import LAND from './land.js';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

const gsap = window.gsap, ST = window.ScrollTrigger;                // GSAP and ScrollTrigger come from the page (self-hosted), used for the intro, scroll and pointer easing
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const BG = 0x0b0b0b;

/* helpers: outlines as thick lines, rounded rectangles, circles */
function rrPts(cx, cy, w, h, r, seg = 8, close = true) {
  const pts = [], c = [[cx + w / 2 - r, cy + h / 2 - r, 0], [cx - w / 2 + r, cy + h / 2 - r, 90], [cx - w / 2 + r, cy - h / 2 + r, 180], [cx + w / 2 - r, cy - h / 2 + r, 270]];
  c.forEach(k => { for (let i = 0; i <= seg; i++) { const a = (k[2] + 90 * i / seg) * Math.PI / 180; pts.push([k[0] + r * Math.cos(a), k[1] + r * Math.sin(a)]); } });
  if (close) pts.push(pts[0]);
  return pts;
}
function circPts(cx, cy, r, n = 28) { const p = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; }
function rrShape(w, h, r) { const s = new Shape(), p = rrPts(0, 0, w, h, r, 8, false); p.forEach((q, i) => i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1])); s.closePath(); return s; }

const mats = [];                                                     // line materials, so they can learn the canvas size
function lineMat(width, opacity, color = 0xffffff) { const m = new LineMaterial({ color, linewidth: width, transparent: opacity < 1, opacity, depthWrite: false }); mats.push(m); return m; }
function polyline(pts2, z, width, opacity) {
  const g = new LineGeometry(); g.setPositions(pts2.flatMap(p => [p[0], p[1], z]));
  const l = new Line2(g, lineMat(width, opacity)); l.computeLineDistances(); return l;
}
function polyline3(pts3, width, opacity, color) {
  const g = new LineGeometry(); g.setPositions(pts3.flatMap(p => [p.x, p.y, p.z]));
  return new Line2(g, lineMat(width, opacity, color));
}

/* ── scene 1: layers ── */
function buildLayers() {
  const root = new Group(), screens = [];
  const geo = new ShapeGeometry(rrShape(1, 2, 0.14), 12);
  const detail = [
    [rrPts(0, 0.9, 0.3, 0.06, 0.03, 4), 1], [[[-0.38, 0.66], [0.02, 0.66]], 2.2], [circPts(0.33, 0.66, 0.07), 1],
    [rrPts(0, 0.2, 0.76, 0.52, 0.06, 5), 1], [[[-0.3, 0.34], [0.05, 0.34]], 1], [[[-0.3, 0.2], [0.2, 0.2]], 1], [[[-0.3, 0.06], [-0.02, 0.06]], 1],
    [[[-0.38, -0.32], [0.32, -0.32]], 1], [[[-0.38, -0.46], [0.18, -0.46]], 1], [rrPts(0, -0.8, 0.76, 0.16, 0.08, 6), 1.4]
  ];
  for (let i = 0; i < 4; i++) {
    const g = new Group(), front = i / 3, a = 0.32 + 0.68 * front;
    const fill = new Mesh(geo, new MeshBasicMaterial({ color: BG, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    g.add(fill);
    g.add(polyline(rrPts(0, 0, 1, 2, 0.14, 10), 0.002, 2.2, a));
    detail.forEach(d => g.add(polyline(d[0], 0.003, d[1], a * 0.85)));
    g.userData.i = i; screens.push(g); root.add(g);
  }
  return {
    root, camZ: 9.2, fov: 34,
    update(t, ax, ay) {
      const gap = 0.62 + Math.sin(t * 0.5) * 0.07;
      screens.forEach((g, i) => { g.position.z = (i - 1.5) * gap; g.position.y = Math.sin(t * 0.6 + i * 0.9) * 0.04; });
      root.rotation.y = -0.62 + Math.sin(t * 0.32) * 0.3 + ay * 0.3 + ((arguments[3] === undefined ? 0.5 : arguments[3]) - 0.5) * 0.7;
      root.rotation.x = 0.16 + Math.sin(t * 0.25) * 0.05 + ax * 0.18;
    }
  };
}

/* ── scene 2: pen curve ── */
function buildPen(scene) {
  const root = new Group(), A = [];
  for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2, r = 1.35 + 0.3 * Math.cos(2 * t + 0.5); A.push(new Vector3(r * Math.cos(t), 0.9 * Math.sin(t) * (1 + 0.2 * Math.cos(3 * t)), 0.75 * Math.sin(2 * t + 0.4))); }
  const curve = new CatmullRomCurve3(A, true, 'catmullrom', 0.5);
  const tube = new Mesh(new TubeGeometry(curve, 260, 0.038, 10, true), new MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.38, metalness: 0.15 }));
  root.add(tube);
  const grid = new GridHelper(3.4, 10, 0x3a3a3a, 0x242424); grid.position.y = -1.5; root.add(grid);
  const anchors = A.map(p => {
    const m = new Mesh(new BoxGeometry(0.17, 0.17, 0.17), new MeshBasicMaterial({ color: BG }));
    m.position.copy(p); root.add(m);
    const edge = new LineSegments(new EdgesGeometry(new BoxGeometry(0.19, 0.19, 0.19)), new LineBasicMaterial({ color: 0xffffff }));
    edge.position.copy(p); root.add(edge); return { fill: m, edge };
  });
  // the selected anchor shows its two handles, like a pen tool
  const hLine = polyline3([new Vector3(-1, 0, 0), new Vector3(1, 0, 0)], 1.6, 0.95), hDots = [0, 1].map(() => new Mesh(new SphereGeometry(0.075, 14, 10), new MeshBasicMaterial({ color: 0xffffff })));
  root.add(hLine); hDots.forEach(d => root.add(d));
  const sel = { k: -1 };
  function select(k) {
    sel.k = k;
    anchors.forEach((a, i) => { a.fill.material.color.set(i === k ? 0xffffff : BG); });
    const p = A[k], tan = curve.getTangentAt(k / 6).multiplyScalar(0.62), a = p.clone().add(tan), b = p.clone().sub(tan);
    const pos = hLine.geometry; pos.setPositions([a.x, a.y, a.z, b.x, b.y, b.z]); hDots[0].position.copy(a); hDots[1].position.copy(b);
  }
  select(0);
  scene.add(new AmbientLight(0xffffff, 0.55)); const key = new DirectionalLight(0xffffff, 2.2); key.position.set(3, 4, 5); scene.add(key);
  return {
    root, camZ: 8.6, fov: 34,
    update(t, ax, ay) {
      const k = Math.floor(t / 2.6) % 6; if (k !== sel.k) select(k);
      root.rotation.y = t * 0.2 + ay * 0.3 + ((arguments[3] === undefined ? 0.5 : arguments[3]) - 0.5) * 0.9; root.rotation.x = 0.36 + Math.sin(t * 0.3) * 0.07 + ax * 0.16;
    }
  };
}

/* ── scene 4: "every screen starts with a person". A head-and-shoulders figure made of dots, with app screens orbiting it and thin
   dashed lines running from the head to each screen. The person is at the centre; the screens come from them. ── */
function fib(n, rx, ry, rz, cy, keep) {
  const out = [], ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = i * ga, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (keep && !keep(x, y, z)) continue;
    out.push(x * rx, cy + y * ry, z * rz);
  }
  return out;
}
function buildPerson() {
  const root = new Group(), ring = new Group(); root.add(ring);
  // the person: a head, a neck and shoulders, all as dots
  const pts = [].concat(
    fib(1100, 0.5, 0.62, 0.52, 0.62),                                           // head
    fib(160, 0.17, 0.3, 0.17, 0.0, (x, y) => y < 0.5),                          // neck
    fib(1500, 1.18, 0.72, 0.6, -0.78, (x, y) => y > -0.05)                      // shoulders and chest
  );
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pts, 3));
  const dots = new Points(g, new PointsMaterial({ color: 0xf4f1ea, size: 2.4, sizeAttenuation: false, map: dotTexture(), alphaTest: 0.5, transparent: true, opacity: 0.92 }));
  root.add(dots);
  // the screens around them
  const SC = 0.62, base = rrShape(1, 2, 0.14), geo = new ShapeGeometry(base, 10);
  const detail = [
    [rrPts(0, 0.9, 0.3, 0.06, 0.03, 3), 1], [[[-0.38, 0.66], [0.02, 0.66]], 2], [circPts(0.33, 0.66, 0.07, 16), 1],
    [rrPts(0, 0.2, 0.76, 0.52, 0.06, 4), 1], [[[-0.3, 0.34], [0.05, 0.34]], 1], [[[-0.3, 0.2], [0.2, 0.2]], 1], [[[-0.38, -0.32], [0.32, -0.32]], 1], [rrPts(0, -0.8, 0.76, 0.16, 0.08, 5), 1.3]
  ];
  const N = 3, RAD = 2.15, screens = [], links = [];
  for (let i = 0; i < N; i++) {
    const sg = new Group();
    sg.add(new Mesh(geo, new MeshBasicMaterial({ color: BG, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
    sg.add(polyline(rrPts(0, 0, 1, 2, 0.14, 8), 0.002, 2, 0.95));
    detail.forEach(d => sg.add(polyline(d[0], 0.003, d[1], 0.8)));
    sg.scale.setScalar(SC);
    ring.add(sg); screens.push(sg);
    const l = polyline3([new Vector3(0, 0.62, 0), new Vector3(1, 0.62, 0)], 1.2, 0.55); l.material.dashed = true; l.material.dashSize = 0.09; l.material.gapSize = 0.08; l.computeLineDistances(); l.material.needsUpdate = true;
    root.add(l); links.push(l);
  }
  const head = new Vector3(0, 0.62, 0);
  return {
    root, camZ: 9, fov: 34,
    update(t, ax, ay, sp) {
      const spin = t * 0.32;
      root.rotation.y = Math.sin(t * 0.3) * 0.22 + ay * 0.3 + (sp - 0.5) * 0.5;
      root.rotation.x = 0.1 + ax * 0.14;
      screens.forEach((sg, i) => {
        const a = spin + i * Math.PI * 2 / N, y = Math.sin(t * 0.7 + i * 2.1) * 0.12 + (i - 1) * 0.28;
        sg.position.set(Math.sin(a) * RAD, y, Math.cos(a) * RAD); sg.rotation.y = a;
        const end = new Vector3(Math.sin(a) * (RAD - 0.5 * SC - 0.05), y, Math.cos(a) * (RAD - 0.5 * SC - 0.05));   // the inner edge of the screen
        links[i].geometry.setPositions([head.x, head.y, head.z, end.x, end.y, end.z]); links[i].computeLineDistances();
        links[i].material.dashOffset = -t * 0.4;
      });
    }
  };
}

/* shooting stars: a few soft streaks that cross the sky around the globe now and then (no fixed stars). They live in world space,
   so they do not turn with the globe, and the ones that pass behind it are hidden by it. */
function shootingStars(parent) {
  const geo = new PlaneGeometry(1, 1);
  const pool = [0, 1, 2, 3].map(() => {
    const mat = new ShaderMaterial({
      uniforms: { uEnv: { value: 0 } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 vUv; uniform float uEnv; void main(){ float tail = pow(vUv.x, 2.6); float edge = smoothstep(0.5, 0.05, abs(vUv.y - 0.5)); float head = smoothstep(0.93, 1.0, vUv.x) * 0.6; gl_FragColor = vec4(vec3(1.0), clamp((tail + head) * edge, 0.0, 1.0) * uEnv); }'
    });
    const m = new Mesh(geo, mat); m.visible = false; parent.add(m); return { m, mat, on: false, t0: 0, dur: 1, x: 0, y: 0, z: 0, dx: 0, dy: 0, len: 1, speed: 1 };
  });
  let next = 0.6;
  const rnd = (a, b) => a + Math.random() * (b - a);
  return function update(t) {
    if (t >= next) {
      const p = pool.find(q => !q.on);
      if (p) {
        const side = Math.random() < 0.5 ? -1 : 1, ang = rnd(0.25, 0.75);
        p.x = side * 2.8; p.y = rnd(0.3, 2.0); p.z = rnd(-1.6, 2.2); p.dx = -side * Math.cos(ang); p.dy = -Math.sin(ang);
        p.speed = rnd(4.2, 5.6); p.len = rnd(0.9, 1.5); p.dur = 6.4 / p.speed; p.t0 = t; p.on = true; p.m.visible = true;
        p.m.rotation.z = Math.atan2(p.dy, p.dx); p.m.scale.set(p.len, 0.035, 1);
      }
      next = t + rnd(0.6, 1.8);
    }
    pool.forEach(p => {
      if (!p.on) return;
      const k = (t - p.t0) / p.dur;
      if (k >= 1) { p.on = false; p.m.visible = false; return; }
      const d = k * p.dur * p.speed;                                  // distance travelled by the head
      const hx = p.x + p.dx * d, hy = p.y + p.dy * d;
      p.m.position.set(hx - p.dx * p.len / 2, hy - p.dy * p.len / 2, p.z);
      p.mat.uniforms.uEnv.value = Math.sin(Math.PI * Math.min(1, k * 1.05));
    });
  };
}

/* ── scene 3: a dotted world globe. Chennai blinks and sends out rings; one soft arc leaves for the US healthcare product I design for ── */
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.beginPath(); x.arc(32, 32, 30, 0, Math.PI * 2); x.fill(); return new CanvasTexture(c);
}
function buildGlobe() {
  const root = new Group(), R = 1.5;
  const ll = (lat, lon, r) => { const ph = (90 - lat) * Math.PI / 180, th = (lon + 180) * Math.PI / 180; return new Vector3(-r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)); };
  // the sphere itself: dark, with a thin glowing rim so it reads as a ball
  root.add(new Mesh(new SphereGeometry(R * 0.99, 64, 48), new MeshBasicMaterial({ color: 0x0f0f0e })));
  root.add(new Mesh(new SphereGeometry(R * 1.16, 64, 48), new ShaderMaterial({
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vN; void main(){ float i = pow(max(0.0, 0.62 - dot(vN, vec3(0.0, 0.0, 1.0))), 4.2); gl_FragColor = vec4(vec3(1.0), i * 0.32); }',
    side: BackSide, transparent: true, depthWrite: false, blending: AdditiveBlending
  })));
  // faint latitude and longitude lines
  const pos = [], seg = 96;
  const ring = fn => { for (let i = 0; i < seg; i++) { const p = fn(i / seg), q = fn((i + 1) / seg); pos.push(p.x, p.y, p.z, q.x, q.y, q.z); } };
  for (let lat = -60; lat <= 60; lat += 30) ring(u => ll(lat, u * 360 - 180, R * 1.001));
  for (let lon = 0; lon < 180; lon += 30) ring(u => { const t = u * Math.PI * 2; return new Vector3(R * 1.001 * Math.cos(t) * Math.sin(lon * Math.PI / 180), R * 1.001 * Math.sin(t), R * 1.001 * Math.cos(t) * Math.cos(lon * Math.PI / 180)); });
  const gg = new BufferGeometry(); gg.setAttribute('position', new Float32BufferAttribute(pos, 3));
  root.add(new LineSegments(gg, new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.08 })));
  // the land, as dots (Natural Earth, public domain)
  const lp = new Float32Array(LAND.length / 2 * 3);
  for (let i = 0; i < LAND.length; i += 2) { const v = ll(LAND[i], LAND[i + 1], R * 1.004); lp.set([v.x, v.y, v.z], i / 2 * 3); }
  const lg = new BufferGeometry(); lg.setAttribute('position', new Float32BufferAttribute(lp, 3));
  root.add(new Points(lg, new PointsMaterial({ color: 0xf4f1ea, size: 2.6, sizeAttenuation: false, map: dotTexture(), alphaTest: 0.5, transparent: true, opacity: 0.85, depthWrite: false })));
  // Chennai: a bright dot that blinks, and two rings that ripple out over the surface
  const ch = ll(13.08, 80.27, R * 1.006), us = ll(39, -98, R * 1.006), out = ch.clone().multiplyScalar(2);
  const dot = new Mesh(new SphereGeometry(0.06, 20, 14), new MeshBasicMaterial({ color: 0xffffff, transparent: true })); dot.position.copy(ch); root.add(dot);
  const rings = [0, 1].map(() => { const m = new Mesh(new RingGeometry(0.085, 0.105, 48), new MeshBasicMaterial({ color: 0xffffff, transparent: true, side: DoubleSide, depthWrite: false })); m.position.copy(ch.clone().multiplyScalar(1.001)); m.lookAt(out); root.add(m); return m; });
  const dot2 = new Mesh(new SphereGeometry(0.035, 12, 8), new MeshBasicMaterial({ color: 0xffffff })); dot2.position.copy(us); root.add(dot2);
  const mid = ch.clone().add(us).multiplyScalar(0.5).normalize().multiplyScalar(R * 1.55);
  const arc = polyline3(new QuadraticBezierCurve3(ch, mid, us).getPoints(90), 1.4, 0.75); arc.material.dashed = true; arc.material.dashSize = 0.1; arc.material.gapSize = 0.07; arc.computeLineDistances(); arc.material.needsUpdate = true; root.add(arc);
  const yaw = Math.atan2(-ch.x, ch.z);                                    // brings Chennai to the front
  const sky = new Group(), starsUpdate = shootingStars(sky);
  return {
    root, extra: sky, camZ: 8, fov: 34, tag: { obj: dot, text: 'Chennai' },
    update(t, ax, ay, sp) {
      root.rotation.y = yaw + Math.sin(t * 0.22) * 0.3 + ay * 0.3 + (sp - 0.5) * 0.9;
      root.rotation.x = 0.3 + ax * 0.15 + Math.sin(t * 0.2) * 0.03;
      const blink = 0.5 + 0.5 * Math.sin(t * 5.2);                          // about every 1.2 seconds
      dot.material.opacity = 0.35 + 0.65 * blink; dot.scale.setScalar(0.8 + 0.5 * blink);
      rings.forEach((m, i) => { const k = ((t * 0.7) + i * 0.5) % 1; m.scale.setScalar(1 + k * 3.2); m.material.opacity = (1 - k) * 0.85; });
      arc.material.dashOffset = -t * 0.3;
      if (!reduce) starsUpdate(t);
    }
  };
}

/* ── the footer name: the word is drawn into a texture and shown through a shader. GSAP lifts the letters in band by band,
   follows the pointer with eased values and feeds scroll speed in; the shader bends the letters around the pointer and leaves a
   soft grey echo. The real text stays in the page for everyone else (and until this runs). ── */
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FRAG = 'precision highp float; uniform sampler2D uTex; uniform float uTime, uVel, uProg, uAspect; uniform vec2 uMouse; varying vec2 vUv;' +
  'float A(vec2 p){ return texture2D(uTex, p).a; }' +
  'void main(){ vec2 uv = vUv;' +
  ' float id = floor(uv.x * 9.0); float p = clamp((uProg - id * 0.06) / 0.52, 0.0, 1.0); p = 1.0 - pow(1.0 - p, 3.0);' +
  ' uv.y += (1.0 - p) * 0.95;' +
  ' uv.y += sin(uv.x * 7.0 + uTime * 1.1) * 0.005 * p;' +
  ' vec2 d = uv - uMouse; d.x *= uAspect; float r = length(d);' +
  ' float inf = smoothstep(0.32, 0.0, r) * uVel;' +
  ' uv += normalize(d + 1e-4) * inf * 0.035 * sin(r * 24.0 - uTime * 5.0); uv.x += inf * 0.008;' +
  ' float m = A(uv); float o = 0.0015 + 0.014 * inf; float g = max(A(uv + vec2(o, 0.0)), A(uv - vec2(o, 0.0))) * (0.2 + inf * 0.5);' +
  ' float alpha = clamp(max(m, g), 0.0, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);' +
  ' vec3 col = mix(vec3(0.58), vec3(0.067), smoothstep(0.2, 0.9, m));' +
  ' gl_FragColor = vec4(col, alpha); }';

export function mountWordmark(box) {
  const span = box.querySelector('span'); if (!span) return false;
  let renderer; try { renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' }); } catch (e) { return false; }
  renderer.setClearColor(0xffffff, 0);
  const cv = renderer.domElement; cv.className = 'fm-canvas'; cv.setAttribute('aria-hidden', 'true'); box.appendChild(cv);
  const scene = new Scene(), cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const u = { uTex: { value: null }, uTime: { value: 0 }, uMouse: { value: new Vector2(0.5, 0.5) }, uVel: { value: 0 }, uProg: { value: reduce || !gsap ? 1 : 0 }, uAspect: { value: 1 } };
  scene.add(new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true })));
  let tex = null, visible = true, ready = false;

  function build() {
    const bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(bw, bh, false); cv.style.width = '100%'; cv.style.height = '100%';
    const c = document.createElement('canvas'); c.width = Math.round(bw * dpr); c.height = Math.round(bh * dpr);
    const x = c.getContext('2d'), cs = getComputedStyle(span), fs = parseFloat(cs.fontSize) * dpr;
    x.font = cs.fontWeight + ' ' + fs + 'px ' + cs.fontFamily; if ('letterSpacing' in x) x.letterSpacing = (parseFloat(cs.letterSpacing) || 0) * dpr + 'px';
    x.fillStyle = '#111'; x.textBaseline = 'alphabetic';
    const m = x.measureText(span.textContent), asc = m.fontBoundingBoxAscent || fs * 0.9, desc = m.fontBoundingBoxDescent || fs * 0.25;
    x.fillText(span.textContent, span.offsetLeft * dpr, span.offsetTop * dpr + (span.offsetHeight * dpr - (asc + desc)) / 2 + asc);
    if (tex) tex.dispose();
    tex = new CanvasTexture(c); tex.minFilter = LinearFilter; tex.generateMipmaps = false; u.uTex.value = tex; u.uAspect.value = bw / bh;
    ready = true; box.classList.add('gl-on'); renderer.render(scene, cam);
  }
  function start() { build(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); }
  start();
  if (!ready && !tex) { /* not laid out yet: the observer below builds it */ }

  if (!reduce) {
    const tick = () => { if (!visible || !ready) return; u.uTime.value = performance.now() / 1000; renderer.render(scene, cam); };
    if (gsap) gsap.ticker.add(tick);
    new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: '60px' }).observe(box);
    if (gsap && ST) {
      ST.create({ trigger: box, start: 'top 98%', once: true, onEnter: () => gsap.to(u.uProg, { value: 1, duration: 1.9, ease: 'expo.out' }) });
      const mx = gsap.quickTo(u.uMouse.value, 'x', { duration: 0.55, ease: 'power3' }), my = gsap.quickTo(u.uMouse.value, 'y', { duration: 0.55, ease: 'power3' });
      let lx = 0, ly = 0, lt = 0;
      const kick = v => { v = Math.min(1, v); if (v <= u.uVel.value) return; gsap.killTweensOf(u.uVel); gsap.to(u.uVel, { value: v, duration: 0.2, onComplete: () => gsap.to(u.uVel, { value: 0, duration: 1.4, ease: 'power3.out' }) }); };
      box.addEventListener('pointermove', e => {
        const r = box.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width, ny = 1 - (e.clientY - r.top) / r.height, now = performance.now();
        mx(nx); my(ny);
        const sp = Math.hypot(nx - lx, ny - ly) / Math.max(16, now - lt) * 90; lx = nx; ly = ny; lt = now;
        kick(sp);
      });
      // scrolling shakes the letters a little, in proportion to the speed
      ST.create({ start: 0, end: 'max', onUpdate: self => { kick(Math.min(0.5, Math.abs(self.getVelocity()) / 5000)); } });
    }
  }
  new ResizeObserver(() => build()).observe(box);
  return true;
}

/* ── one box → one renderer, one scene ── */
export function mount(box) {
  const kind = box.getAttribute('data-shape');
  let renderer;
  try { renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { return false; }
  renderer.setClearColor(BG, 0); renderer.domElement.setAttribute('aria-hidden', 'true');
  box.appendChild(renderer.domElement);
  const scene = new Scene(), cam = new PerspectiveCamera(34, 1, 0.1, 60);
  const sh = kind === 'layers' ? buildLayers() : kind === 'globe' ? buildGlobe() : kind === 'person' ? buildPerson() : buildPen(scene);
  scene.add(sh.root); if (sh.extra) scene.add(sh.extra);
  let on = true, raf = 0, mx = 0, my = 0, tx = 0, ty = 0, t0 = performance.now(), visible = true, sp = 0.5;
  const intro = { k: reduce || !gsap ? 1 : 0 };

  function size() {
    const r = box.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)), dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    cam.aspect = w / h; cam.fov = sh.fov;
    // fit: the drawing always fits both the width and the height of its box
    const need = kind === 'layers' ? 3.05 : kind === 'globe' ? 3.9 : kind === 'person' ? 4.1 : 3.7, vfov = sh.fov * Math.PI / 180, dh = need / 2 / Math.tan(vfov / 2), dw = (need * 0.92) / 2 / (Math.tan(vfov / 2) * cam.aspect);
    cam.position.set(0, 0, Math.max(dh, dw)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    mats.forEach(m => m.resolution.set(w * dpr, h * dpr));
  }
  function draw() { tx += (mx - tx) * 0.05; ty += (my - ty) * 0.05; sh.update(reduce ? (kind === 'pen' ? 0.7 : 0) : (performance.now() - t0) / 1000, ty, tx, sp); const k = 0.55 + 0.45 * intro.k; sh.root.scale.setScalar(k); placeTag(); renderer.render(scene, cam); }
  function frame() { raf = 0; if (!on || !visible) return; draw(); raf = requestAnimationFrame(frame); }
  function run() { if (!raf && !reduce && on && visible) raf = requestAnimationFrame(frame); }

  // a small label that follows a point of the scene (Chennai on the globe) and hides when it turns away
  let tagEl = null; const tv = new Vector3(), tn = new Vector3();
  if (sh.tag) { tagEl = document.createElement('span'); tagEl.className = 'globe-tag'; tagEl.textContent = sh.tag.text; tagEl.setAttribute('aria-hidden', 'true'); box.appendChild(tagEl); }
  function placeTag() {
    if (!tagEl) return;
    sh.tag.obj.getWorldPosition(tv); tn.copy(tv).normalize();
    const facing = tn.dot(new Vector3(0, 0, 1)) > 0.12;
    tv.project(cam); const r = box.getBoundingClientRect();
    tagEl.style.opacity = facing ? '1' : '0';
    const px = (tv.x * 0.5 + 0.5) * r.width, w = tagEl.offsetWidth, left = px + 14 + w > r.width - 6;   // flips to the other side near the edge
    tagEl.style.transform = 'translate(' + Math.round(left ? px - 14 - w : px + 14) + 'px,' + Math.round((-tv.y * 0.5 + 0.5) * r.height - 12) + 'px)';
  }
  size(); draw();
  if (!reduce) {
    new IntersectionObserver(es => { on = es[0].isIntersecting; if (on) run(); }, { rootMargin: '100px' }).observe(box);
    document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) run(); });
    box.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = box.getBoundingClientRect(); mx = ((e.clientX - r.left) / r.width - 0.5) * 2; my = ((e.clientY - r.top) / r.height - 0.5) * 2; });
    box.addEventListener('pointerleave', () => { mx = my = 0; });
    run();
  }
  new ResizeObserver(() => { size(); draw(); }).observe(box);
  if (gsap && ST && !reduce) {
    gsap.to(intro, { k: 1, duration: 1.4, ease: 'expo.out' });                       // the drawing grows into place
    ST.create({ trigger: box, start: 'top bottom', end: 'bottom top', onUpdate: self => { sp = self.progress; } }); // and turns with the scroll
  }
  box.setAttribute('data-ready', '');
  return true;
}
