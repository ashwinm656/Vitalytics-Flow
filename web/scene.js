import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// One shared mesh for the static architecture. Moving figures use instanced poses.
const white = 0xfafcfc,
  teal = 0x008879,
  blue = 0x377dba,
  navy = 0x253e52,
  steel = 0x85a2ad,
  pale = 0xb5e2e2,
  oak = 0xd9ac79,
  light = 0xe2eff0,
  coral = 0xff7955,
  leaf = 0x2f9876;
let parts = [],
  cache = new Map();
function geom(type) {
  if (!cache.has(type))
    cache.set(
      type,
      type === "ball"
        ? new T.SphereGeometry(0.5, 12, 9)
        : type === "round"
          ? new RoundedBoxGeometry(1, 1, 1, 1, 0.16)
          : type === "cyl"
            ? new T.CylinderGeometry(0.5, 0.5, 1, 16)
            : new T.BoxGeometry(),
    );
  return cache.get(type);
}
function piece(type, x, y, z, w, h, d, color, r = 0, a = 0, t = 0) {
  const g = geom(type);
  const shape = g.index ? g.toNonIndexed() : g.clone();
  shape.deleteAttribute("uv");
  shape.scale(w, h, d);
  shape.rotateZ(t);
  shape.rotateX(a);
  shape.rotateY(r);
  shape.translate(x, y, z);
  const co = new T.Color(color),
    nc = shape.getAttribute("position").count;
  const rgb = new Float32Array(nc * 3);
  for (let k = 0; k < nc; k++) co.toArray(rgb, 3 * k);
  shape.setAttribute("color", new T.BufferAttribute(rgb, 3));
  parts.push(shape);
}
const box = (...p) => piece("box", ...p),
  ball = (...p) => piece("ball", ...p),
  soft = (...p) => piece("round", ...p),
  rod = (...p) => piece("cyl", ...p);
function combine() {
  const g = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  parts = [];
  return g;
}
function plant(x, z, h = 1) {
  rod(x, 0.32, z, 0.58, 0.64, 0.58, white);
  rod(x, 0.635, z, 0.51, 0.035, 0.51, 0x795740);
  for (let j = 0; j < 8; j++) {
    const a = j * 2.4,
      d = 0.22 + (j % 2) * 0.1;
    ball(
      x + d * Math.sin(a),
      0.84 + (j % 3) * 0.15 * h,
      z + d * Math.cos(a),
      0.24,
      (0.7 + (j % 3) * 0.22) * h,
      0.32,
      [leaf, 0x59b98a, 0x23926e][j % 3],
      a,
      0.52,
    );
  }
}
function chair(x, z, clr, r = 1) {
  soft(x, 0.48, z, 0.77, 0.19, 0.75, clr);
  soft(x, 0.9, z + 0.35 * r, 0.77, 0.82, 0.15, clr);
  for (let i of [-0.29, 0.29]) {
    box(x + i, 0.23, z, 0.07, 0.48, 0.48, steel);
    box(x + i, 0.64, z, 0.05, 0.32, 0.05, steel);
    box(x + i, 0.78, z, 0.065, 0.06, 0.45, navy);
  }
}
function screen(x, z, y = 1.3) {
  box(x, y, z, 0.06, 0.48, 0.08, navy);
  soft(x, y + 0.28, z, 0.74, 0.49, 0.095, navy);
  box(x, y + 0.29, z + 0.05, 0.61, 0.34, 0.02, 0x12405d);
  for (let i = 0; i < 6; i++)
    box(
      x - 0.25 + i * 0.095,
      y + 0.32,
      z + 0.07,
      0.055,
      [0.04, 0.09, 0.23, 0.12, 0.05, 0.08][i],
      0.023,
      0x67ffe1,
    );
}
function desk(x, z, w) {
  soft(x, 0.52, z, w, 1.02, 0.91, white);
  box(x, 0.56, z + 0.459, w * 0.94, 0.73, 0.03, oak);
  soft(x, 1.06, z, w + 0.1, 0.12, 0.98, 0xf0dfce);
  screen(x - 0.33, z, 1.25);
  box(x + 0.62, 1.15, z, 0.39, 0.07, 0.38, teal);
}
function cross(x, y, z, c, s = 1) {
  box(x, y, z, 0.35 * s, 1.09 * s, 0.08, c);
  box(x, y, z, 1.09 * s, 0.35 * s, 0.09, c);
}
const bedPoint = (i) => [
  -1.65 + 3.64 * (i % 4),
  [-6.12, -2.77, 2.77, 6.12][Math.floor(i / 4)],
];
const triage = (i) => [-10.65 + i * 2.55, -5.1];
function build(n, nts) {
  // Open floor plate, treatment bays and service corridors.
  soft(0, -0.53, 0, 24.5, 0.93, 16.55, 0x7397a3);
  soft(0, -0.23, 0, 24.42, 0.46, 16.45, white);
  box(0, -0.04, 0, 24, 0.1, 16, 0xd4e4e7);
  for (let i = -11; i <= 11; i++) box(i, 0.012, 0, 0.013, 0.006, 16, 0xbcd1d6);
  for (let i = -7; i <= 7; i++) box(0, 0.012, i, 24, 0.006, 0.013, 0xbcd1d6);
  // Tall rear facade with individual transoms and a medical cross.
  box(0, 1.52, -8, 24.2, 3.1, 0.22, white);
  box(0, 0.45, -7.84, 24, 0.83, 0.15, 0x72c9c2);
  for (let i = -11; i <= 11; i += 2) {
    box(i, 1.98, -7.86, 1.82, 1.61, 0.1, 0x9fcddd);
    box(i, 1.98, -7.76, 0.06, 1.63, 0.1, white);
    box(i, 2.38, -7.74, 1.86, 0.045, 0.07, white);
    box(i, 1.14, -7.73, 1.88, 0.085, 0.2, white);
  }
  box(-8.05, 1.97, -7.61, 4.8, 2.16, 0.28, teal);
  cross(-8.05, 2, -7.41, white, 1.32);
  for (const x of [-12, 12]) {
    for (let i = 0; i < 8; i++) {
      let z = -7 + 2 * i,
        h = x < 0 && z < 0 ? 2.9 : 1.13;
      box(x, h / 2, z, 0.18, h, 1.99, white);
      box(x, h / 2 + 0.16, z, 0.204, h - 0.53, 1.85, 0x9acbd9);
      box(x, h + 0.03, z, 0.26, 0.1, 2, white);
    }
  }
  box(-3.6, 1.04, -4.65, 0.2, 2.02, 6.52, white);
  box(-3.6, 0.83, 4.65, 0.2, 1.62, 6.52, white);
  for (let z of [-4, 4]) {
    box(4, 0.03, z, 15, 0.03, 5.9, 0xe8f1f2);
    box(4, 0.06, z / 3.1, 14.9, 0.04, 0.07, teal);
  }
  box(-7.85, 0.028, 4.72, 7.8, 0.024, 6.08, 0xaed7d8);
  box(-7.82, 0.021, -4.45, 7.94, 0.016, 6.42, 0xc0e2de);
  for (let i = 0; i < 3; i++) {
    const [x, z] = triage(i);
    if (i) box(x - 1.3, 0.96, -5.47, 0.12, 1.92, 4.42, white);
    if (i < nts) {
      chair(x, z + 1.1, 0x278da5);
      desk(x, z - 0.13, 1.92);
      box(x, 0.82, -7.17, 1.65, 1.65, 0.6, 0x779ca8);
      for (let q = 0; q < 3; q++)
        box(x, q * 0.45 + 0.38, -6.83, 1.52, 0.4, 0.09, white);
    } else {
      chair(x, z + 0.5, steel);
      plant(x - 0.5, -6.63, 0.8);
    }
  }
  for (let row = 0; row < 3; row++)
    for (let k = 0; k < 6; k++) {
      if (k === 3) continue;
      chair(
        -10.95 + k * 1.17,
        3.08 + row * 1.74,
        [0x187b89, 0x398daf, 0x40759b][row],
      );
    }
  desk(-6.7, -1.5, 4.24);
  box(-6.6, 0.55, -0.99, 0.86, 0.84, 0.05, teal);
  cross(-6.6, 0.55, -0.93, white, 0.55);
  for (let i = 0; i < 16; i++) {
    const [x, z] = bedPoint(i);
    const r = z < 0 ? 1 : -1;
    if (i >= n) {
      box(x, 0.054, z, 3.3, 0.024, 2.91, 0xc5d6dc);
      box(x, 0.08, z, 1.1, 0.026, 0.09, white);
      continue;
    }
    box(x, 0.055, z, 3.48, 0.02, 3.22, 0xd7ebe8);
    box(x, 1.02, z - 1.57 * r, 3.49, 1.92, 0.12, white);
    box(x, 1.61, z - 1.56 * r, 3.27, 0.39, 0.18, 0x70c7bf);
    if (i % 4 !== 3) {
      box(x + 1.77, 0.86, z, 0.09, 1.68, 3.15, 0xfafcfe);
      box(x + 1.77, 1.76, z, 0.12, 0.18, 3.15, 0x86c7d0);
    }
    for (const off of [-0.55, 0.55])
      for (const dz of [-0.9, 0.9])
        rod(x + off, 0.24, z + dz, 0.145, 0.48, 0.145, navy);
    soft(x, 0.57, z, 1.59, 0.25, 2.74, steel);
    soft(x, 0.77, z, 1.56, 0.25, 2.66, white);
    soft(x, 0.945, z - 0.9 * r, 1.14, 0.18, 0.53, 0xe2edf6);
    soft(x, 0.938, z + 0.41 * r, 1.57, 0.14, 1.68, i % 3 ? 0x89c4de : 0x6dd2c7);
    box(x, 0.81, z + 1.34 * r, 1.51, 0.51, 0.11, white);
    box(x, 0.81, z + 1.404 * r, 1.12, 0.19, 0.025, teal);
    soft(x - 1.21, 0.53, z - 0.91, 0.65, 1, 0.71, white);
    screen(x - 1.21, z - 0.9, 1.25);
    rod(x + 1.13, 1.23, z - 0.97 * r, 0.046, 2.34, 0.046, steel);
    box(x + 1.13, 2.36, z - 0.97 * r, 0.45, 0.04, 0.05, navy);
    soft(x + 1.3, 2.1, z - 0.97 * r, 0.19, 0.46, 0.14, 0x73cced);
  }
  for (const [x, z] of [
    [-11.32, 7.28],
    [-4.22, 7.45],
    [-11.4, -1.95],
    [-4.17, -0.71],
    [11.2, 0.4],
  ])
    plant(x, z);
  for (let i = -3; i <= 6; i += 3) {
    box(i, 0.041, 0, 0.48, 0.02, 0.09, white, -0.63);
    box(i, 0.041, 0.28, 0.48, 0.02, 0.09, white, 0.63);
  }
  // Entrance, glass panels, information desk and curb.
  for (const x of [-10.7, -5.2]) {
    box(x, 0.56, 8, 2.6, 1.06, 0.15, white);
    box(x, 0.7, 8.05, 2.48, 0.64, 0.1, 0x78b2c6);
  }
  for (const x of [-9.5, -6.35]) box(x, 1.31, 8, 0.18, 2.62, 0.18, steel);
  box(-7.92, 2.69, 8, 3.8, 0.41, 0.95, teal);
  box(-7.92, 2.69, 8.51, 1.25, 0.43, 0.045, 0x047068);
  cross(-7.92, 2.69, 8.56, white, 0.28);
  for (let k = 0; k < 3; k++)
    box(-7.92, -0.15 - 0.22 * k, 8.39 + 0.46 * k, 3.28, 0.27, 0.65, 0xeef3f6);
  for (let x of [-1.6, 3.8, 9.2]) {
    box(x, 0.47, 8, 5.3, 0.95, 0.18, white);
    box(x, 0.54, 8.1, 5.1, 0.48, 0.06, 0x6ac7c4);
  }
  // Ambulance
  const ax = 1.9,
    az = 9.6;
  soft(ax, -0.86, az, 7, 0.14, 2.8, 0x7897a3);
  soft(ax, -0.04, az, 4.94, 0.93, 1.96, white);
  soft(ax + 0.79, 0.81, az, 3.4, 1.4, 1.96, white);
  soft(ax - 1.43, 0.45, az, 1.26, 1.23, 1.88, 0x3d6477);
  soft(ax - 1.38, 1.07, az, 1.4, 0.18, 2, white);
  soft(ax - 1.66, 1.25, az, 0.34, 0.21, 1.47, coral);
  for (let side of [-1, 1]) {
    box(ax, 0.14, az + side * 0.985, 4.85, 0.225, 0.035, coral);
    for (let x of [-1.57, 1.64]) {
      rod(
        ax + x,
        -0.4,
        az + 0.91 * side,
        0.82,
        0.28,
        0.82,
        navy,
        0,
        Math.PI / 2,
      );
      rod(
        ax + x,
        -0.4,
        az + 1.07 * side,
        0.4,
        0.05,
        0.4,
        white,
        0,
        Math.PI / 2,
      );
    }
    cross(ax + 0.86, 0.9, az + side * 1.01, coral, 0.74);
  }
  box(ax - 2.47, -0.02, az, 0.1, 0.25, 1.38, navy);
  return combine();
}
const skins = [0xbe805b, 0xf6c6a1, 0x875134, 0xe2a878];
const clothes = [0xef8858, 0x7372ad, 0x4085aa, 0xcf7187, 0xe4ae40];
function person(i, pose, staff = false) {
  const skin = skins[i % 4],
    shirt = staff ? (i % 2 ? teal : 0x26739c) : clothes[i % 5];
  const hair = [0x312c30, 0x503022, 0x201d20, 0x724430][i % 4];
  const seated = pose === 1,
    bed = pose === 2;
  if (bed) {
    ball(0, 1.19, -0.88, 0.49, 0.5, 0.52, skin);
    ball(0, 1.2, -1.04, 0.51, 0.5, 0.32, hair);
    soft(0, 1.095, -0.32, 0.64, 0.39, 0.68, shirt);
    soft(0, 1.12, 0.49, 1.19, 0.36, 1.46, 0x97d9e3);
    return combine();
  }
  const h = seated ? -0.24 : 0;
  for (let k of [-1, 1]) {
    const step = pose === 3 ? k * 0.16 : 0;
    soft(
      k * 0.125,
      0.31,
      -(seated ? 0.45 : step),
      0.205,
      seated ? 0.52 : 0.66,
      0.21,
      staff ? 0x17455d : 0x3c495e,
    );
    if (seated) soft(k * 0.125, 0.56, -0.21, 0.21, 0.2, 0.62, 0x344258);
    soft(
      k * 0.125,
      0.1,
      -0.064 - (seated ? 0.47 : step),
      0.23,
      0.16,
      0.35,
      staff ? white : navy,
    );
    soft(k * 0.345, 1.04 + h, step, 0.18, 0.38, 0.22, shirt, 0, 0, k * 0.15);
    soft(
      k * 0.37,
      0.78 + h,
      step - (seated ? 0.17 : 0),
      0.154,
      0.38,
      0.16,
      skin,
      0,
      seated ? 1.3 : 0,
    );
  }
  soft(0, 0.942 + h, 0, 0.58, 0.765, 0.375, shirt);
  rod(0, 1.29 + h, 0, 0.22, 0.25, 0.22, skin);
  ball(0, 1.55 + h, 0, 0.48, 0.555, 0.49, skin);
  ball(0, 1.72 + h, 0.04, 0.508, 0.29, 0.53, hair);
  ball(0, 1.575 + h, 0.176, 0.49, 0.43, 0.25, hair);
  if (staff) {
    box(0.12, 1.13 + h, -0.195, 0.125, 0.16, 0.025, white);
    box(0, 1.51 + h, -0.213, 0.33, 0.14, 0.075, pale);
  }
  return combine();
}
export function createScene(el, hero) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  el.append(renderer.domElement);
  const scene = new T.Scene();
  const cam = new T.OrthographicCamera(-18, 18, 15, -15, 0.1, 170);
  const controls = new OrbitControls(cam, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = false;
  controls.minZoom = 0.62;
  controls.maxZoom = 3.35;
  controls.minPolarAngle = 0.09;
  controls.maxPolarAngle = 1.43;
  controls.enableZoom = !hero;
  function reset() {
    cam.position.set(16, 29, 35);
    controls.target.set(0, 0.3, 0.64);
    cam.zoom = 1;
    controls.update();
  }
  reset();
  scene.add(new T.HemisphereLight(0xf8ffff, 0xc4d9eb, 1.94));
  const sun = new T.DirectionalLight(0xfff6ed, 2.1);
  sun.position.set(-12, 29, 16);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -19,
    right: 19,
    top: 19,
    bottom: -19,
    near: 1,
    far: 85,
  });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 3;
  scene.add(sun);
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
  });
  const meshes = new Map();
  let floor,
    source,
    cap,
    shape = "";
  const v = new T.Object3D();
  const shadow = document.createElement("canvas");
  shadow.width = shadow.height = 128;
  const ctx = shadow.getContext("2d"),
    grad = ctx.createRadialGradient(64, 64, 24, 64, 64, 64);
  grad.addColorStop(0, "#29465c66");
  grad.addColorStop(1, "#29465c00");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const shadowmat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(shadow),
    transparent: true,
    depthWrite: false,
  });
  const shadowmesh = new T.Mesh(new T.PlaneGeometry(42, 34), shadowmat);
  shadowmesh.position.y = -1.07;
  shadowmesh.rotation.x = -Math.PI / 2;
  scene.add(shadowmesh);
  function figure(i, pose, x, z, angle, staff = false) {
    const id = [i % 5, pose, staff].join(":");
    if (!meshes.has(id)) {
      const m = new T.InstancedMesh(person(i % 5, pose, staff), mat, 80);
      m.frustumCulled = false;
      m.castShadow = true;
      m.receiveShadow = true;
      m.count = 0;
      scene.add(m);
      meshes.set(id, m);
    }
    const m = meshes.get(id);
    v.position.set(x, 0.045, z);
    v.rotation.y = angle;
    v.updateMatrix();
    if (m.count < 80) m.setMatrixAt(m.count++, v.matrix);
  }
  function set(r, c) {
    source = r;
    cap = c;
    first = true;
    if (shape !== c.bays + ":" + c.nurses) {
      if (floor) {
        scene.remove(floor);
        floor.geometry.dispose();
      }
      floor = new T.Mesh(build(c.bays, c.nurses), mat);
      floor.castShadow = true;
      floor.receiveShadow = true;
      scene.add(floor);
      shape = c.bays + ":" + c.nurses;
    }
  }
  function resize() {
    const w = el.clientWidth,
      h = el.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    const a = w / h,
      half = Math.max(15.8 / a, hero ? 11.92 : 11.8);
    cam.top = half;
    cam.bottom = -half;
    cam.left = -half * a;
    cam.right = half * a;
    cam.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(el);
  resize();
  let prev = -100,
    first = true;
  function draw(minute) {
    if (!source) return;
    if (Math.abs(minute - prev) >= 0.08 || first) {
      prev = minute;
      first = false;
      for (const m of meshes.values()) m.count = 0;
      let waiting = 0;
      figure(1, 0, -6.6, -2.25, Math.PI, true);
      for (let i = 0; i < cap.nurses; i++)
        figure(i, 0, triage(i)[0], -6, Math.PI, true);
      const present = new Set();
      for (const e of source.events) {
        if (minute < e.arr || minute >= e.leave) continue;
        const [x, z] = bedPoint(e.bay);
        if (minute >= e.seen) {
          figure(e.id, 2, x, z, z > 0 ? Math.PI : 0);
          if (minute < e.done) {
            figure(e.provider, 0, x + 0.98, z + 0.32, Math.PI / 2, true);
            present.add(e.provider);
          }
        } else if (minute >= e.start && minute < e.ready)
          figure(e.id, 1, triage(e.nurse)[0], -3.98, 0);
        else {
          const k = waiting++;
          if (k >= 15) continue;
          const cx = -10.95 + ((k % 5) + Number(k % 5 > 2)) * 1.17,
            cz = 3.08 + Math.floor(k / 5) * 1.74;
          if (minute - e.arr < 1.2) {
            const f = (minute - e.arr) / 1.2;
            figure(e.id, 3, -7.95, 8.7 - f * 6.55, 0);
          } else if (e.seen - minute < 1.3 && minute >= e.ready) {
            const f = 1 - (e.seen - minute) / 1.3;
            figure(e.id, 3, -7.92 + (x + 7.92) * f, 0.15, -Math.PI / 2);
          } else figure(e.id, 1, cx, cz, 0);
        }
      }
      for (let i = 0; i < cap.providers; i++)
        if (!present.has(i))
          figure(
            i,
            0,
            -2.71 + i * 1.92,
            0.34 + Math.sin(minute / 4 + i) * 0.35,
            Math.PI * 0.75,
            true,
          );
      for (const m of meshes.values()) m.instanceMatrix.needsUpdate = true;
    }
    controls.update();
    renderer.render(scene, cam);
  }
  return {
    reset,
    set,
    draw,
    zoom: (f) => {
      cam.zoom = Math.max(0.62, Math.min(3.35, cam.zoom * f));
      cam.updateProjectionMatrix();
    },
    dispose: () => {
      observer.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.dispose?.();
        }
      });
      shadowmat.map.dispose();
      shadowmat.dispose();
      mat.dispose();
      sun.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
