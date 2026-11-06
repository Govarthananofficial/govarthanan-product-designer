/* Source of assets/shape3d.bundle.js (three.js r187, only the parts used, minified). Build: see src/README.txt.
   Two WebGL scenes for the black statement sections, white on black:
   - "layers": four app screens floating one behind another (the product designer's work).
   - "pen": a looping curve with anchor points and handles (the pen tool, the craft behind every screen).
   They turn slowly, lean toward the pointer, pause off screen and in a hidden tab, and show one still frame for reduced motion. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Shape, ShapeGeometry, DoubleSide,
  CatmullRomCurve3, TubeGeometry, BoxGeometry, EdgesGeometry, LineSegments, LineBasicMaterial, SphereGeometry, GridHelper, AmbientLight, DirectionalLight, Vector2, Vector3, MathUtils
} from 'three';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';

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
      root.rotation.y = -0.62 + Math.sin(t * 0.32) * 0.3 + ay * 0.3;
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
      root.rotation.y = t * 0.2 + ay * 0.3; root.rotation.x = 0.36 + Math.sin(t * 0.3) * 0.07 + ax * 0.16;
    }
  };
}

/* ── one box → one renderer, one scene ── */
export function mount(box) {
  const kind = box.getAttribute('data-shape');
  let renderer;
  try { renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch (e) { return false; }
  renderer.setClearColor(BG, 0); renderer.domElement.setAttribute('aria-hidden', 'true');
  box.appendChild(renderer.domElement);
  const scene = new Scene(), cam = new PerspectiveCamera(34, 1, 0.1, 60);
  const sh = kind === 'layers' ? buildLayers() : buildPen(scene);
  scene.add(sh.root);
  let on = true, raf = 0, mx = 0, my = 0, tx = 0, ty = 0, t0 = performance.now(), visible = true;

  function size() {
    const r = box.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height)), dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    cam.aspect = w / h; cam.fov = sh.fov;
    // fit: the drawing always fits both the width and the height of its box
    const need = kind === 'layers' ? 3.05 : 3.7, vfov = sh.fov * Math.PI / 180, dh = need / 2 / Math.tan(vfov / 2), dw = (need * 0.92) / 2 / (Math.tan(vfov / 2) * cam.aspect);
    cam.position.set(0, 0, Math.max(dh, dw)); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
    mats.forEach(m => m.resolution.set(w * dpr, h * dpr));
  }
  function draw() { tx += (mx - tx) * 0.05; ty += (my - ty) * 0.05; sh.update(reduce ? (kind === 'pen' ? 0.7 : 0) : (performance.now() - t0) / 1000, ty, tx); renderer.render(scene, cam); }
  function frame() { raf = 0; if (!on || !visible) return; draw(); raf = requestAnimationFrame(frame); }
  function run() { if (!raf && !reduce && on && visible) raf = requestAnimationFrame(frame); }

  size(); draw();
  if (!reduce) {
    new IntersectionObserver(es => { on = es[0].isIntersecting; if (on) run(); }, { rootMargin: '100px' }).observe(box);
    document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) run(); });
    box.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const r = box.getBoundingClientRect(); mx = ((e.clientX - r.left) / r.width - 0.5) * 2; my = ((e.clientY - r.top) / r.height - 0.5) * 2; });
    box.addEventListener('pointerleave', () => { mx = my = 0; });
    run();
  }
  new ResizeObserver(() => { size(); draw(); }).observe(box);
  box.setAttribute('data-ready', '');
  return true;
}
