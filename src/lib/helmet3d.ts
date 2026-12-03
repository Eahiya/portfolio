// Real-time 3D #13 helmet, built entirely in code (no model files).
// Proportions follow a modern closed-face F1 helmet: a long egg-shaped crown that
// drops almost straight down to a level bottom edge, a big clear visor that wraps
// round the sides and tapers into carbon pivot plates, a sun strip and a forehead
// band, a chin bar that juts forward with vent slots and a spoiler underneath,
// HANS anchor posts, a smoked rear spoiler and a neck roll. The livery is original,
// in the #13 colours, with flake in the paint and the small labels a real one carries.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bell = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

/** Bottom edge height for a direction: nearly level, a touch lower at the nape and the chin. */
const edgeY = (dz: number) => -0.7 - 0.1 * dz * dz - 0.04 * Math.max(0, -dz);

/** Unit direction on the base sphere -> helmet surface point. Front = +Z. */
function shape(d: THREE.Vector3, out = new THREE.Vector3()) {
  const back = Math.max(0, -d.z);
  const low = smooth(-0.1, -0.9, d.y);
  const face = smooth(0.25, 0.95, d.z);
  // Below the ears a sphere tucks under like a ball; a helmet drops almost straight
  // down to a wide, level bottom edge. Push the lower half back out.
  const r = Math.max(0.3, Math.hypot(d.x, d.z));
  const fill = 1 + (Math.pow(r, -0.62) - 1) * smooth(0, -0.45, d.y);
  const x = d.x * fill * (0.86 - 0.1 * low * smooth(0.1, 0.9, d.z)); // narrower at the chin
  let y = d.y * (d.y > 0 ? 1.04 : 1.02);
  let z = d.z * fill * 1.13;
  z -= 0.06 * back * smooth(0.1, 0.9, d.y); // crown runs long, then the back drops
  z -= 0.08 * face * face * bell(d.y, 0.1, 0.32); // flatter face behind the visor
  z += 0.2 * face * bell(d.y, -0.5, 0.25); // the chin bar juts forward
  y -= 0.05 * face * low; // ...and runs low
  return out.set(x, y, z);
}
const deform = shape;

const dirFrom = (phi: number, theta: number) =>
  new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));

/** Polar angle of the bottom edge at a given azimuth. */
function edgeTheta(phi: number) {
  let lo = Math.PI / 2,
    hi = Math.PI;
  for (let k = 0; k < 30; k++) {
    const m = (lo + hi) / 2;
    const d = dirFrom(phi, m);
    if (d.y > edgeY(d.z)) lo = m;
    else hi = m;
  }
  return lo;
}
const edgePoint = (phi: number) => shape(dirFrom(phi, edgeTheta(phi)));

// Visor / eye port, in (u: rear-left -> rear-right, v: top -> bottom) over the face.
// The lens wraps well round the sides and tapers into the pivots, as a real one does:
// towards each end its top and bottom edges close in on the pivot height V_PIV.
const V_PHI = 2.8;
const V_TOP = Math.acos(0.5);
const V_BOT = Math.acos(-0.27);
const V_PIV = 0.3;
const taper = (rel: number) => 1 - 0.72 * smooth(0.5, 1, Math.abs(rel));
const vSpan = (rel: number) => (V_BOT - V_TOP) * (1 + 0.1 * (1 - rel * rel));
function visorDir(u: number, v: number) {
  const rel = u * 2 - 1;
  const phi = Math.PI / 2 + rel * (V_PHI / 2);
  const vt = V_PIV + (v - V_PIV) * taper(rel);
  return dirFrom(phi, V_TOP + vt * vSpan(rel));
}
/** Is this direction inside the open eye port (behind the clear part of the lens)? */
function inEyePort(phi: number, theta: number, open = true) {
  const rel = (phi - Math.PI / 2) / (V_PHI / 2);
  const [v0, v1, w] = open ? [0.4, 0.9, 0.7] : [0.35, 0.95, 0.75]; // closed = with the rubber gasket
  if (Math.abs(rel) > w) return false;
  const v = V_PIV + ((theta - V_TOP) / vSpan(rel) - V_PIV) / taper(rel);
  if (v < v0 || v > v1) return false;
  // rounded corners at the rear of the port
  const e = (Math.abs(rel) - (w - 0.12)) / 0.12;
  const m = Math.abs(v - (v0 + v1) / 2) / ((v1 - v0) / 2);
  return e <= 0 || e * e + m ** 6 <= 1;
}

/** The shell as a grid from the crown down to the bottom edge. UVs are the sphere's
 * equirectangular ones, so the livery can be painted per direction. */
function shellGeometry(scale: number, port: boolean) {
  const cols = 256,
    rows = 150;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const ang: [number, number][] = [];
  const o = new THREE.Vector3();
  for (let i = 0; i <= cols; i++) {
    const phi = (i / cols) * Math.PI * 2;
    const te = edgeTheta(phi);
    for (let j = 0; j <= rows; j++) {
      const theta = (j / rows) * te;
      shape(dirFrom(phi, theta), o).multiplyScalar(scale);
      pos.push(o.x, o.y, o.z);
      uv.push(i / cols, 1 - theta / Math.PI);
      ang.push([phi, theta]);
    }
  }
  const at = (i: number, j: number) => i * (rows + 1) + j;
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < rows; j++) {
      const a = at(i, j),
        b = at(i + 1, j),
        c = at(i, j + 1),
        d = at(i + 1, j + 1);
      if (port) {
        const m = (k: number) => ang[k];
        const phi = (m(a)[0] + m(d)[0]) / 2,
          theta = (m(a)[1] + m(d)[1]) / 2;
        if (inEyePort(phi, theta)) continue;
      }
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Position + orientation (x along the azimuth, y up the surface, z out) on the shell. */
function frameAt(phi: number, theta: number, lift = 0) {
  const p = shape(dirFrom(phi, theta));
  const tp = shape(dirFrom(phi + 0.002, theta)).sub(p).normalize();
  const tt = shape(dirFrom(phi, theta - 0.002)).sub(p).normalize();
  const n = new THREE.Vector3().crossVectors(tp, tt).normalize();
  if (n.dot(p) < 0) n.negate();
  const up = new THREE.Vector3().crossVectors(n, tp).normalize();
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(tp, up, n));
  return { p: p.addScaledVector(n, lift), q, n };
}


/** Paint the shell livery per pixel from 3D direction (equirectangular UVs of a full sphere). */
function paintLivery(fontFamily: string) {
  const W = 2048,
    H = 1024;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const img = g.createImageData(W, H);
  const px = img.data;

  const RED: [number, number, number] = [212, 0, 0];
  const WHITE: [number, number, number] = [245, 243, 239];
  const INK: [number, number, number] = [20, 20, 23];
  const RED_DEEP: [number, number, number] = [150, 0, 0];
  const d = new THREE.Vector3();

  for (let y = 0; y < H; y++) {
    const theta = ((y + 0.5) / H) * Math.PI;
    for (let x = 0; x < W; x++) {
      const phi = ((x + 0.5) / W) * Math.PI * 2;
      d.set(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
      const carbon = ((x >> 3) + (y >> 3)) & 1 ? 30 : 21;
      const CARBON: [number, number, number] = [carbon, carbon, carbon + 4];
      let c: [number, number, number] = RED;

      // Modern livery: red top, a dark lower rear that sweeps up toward the back of the
      // helmet, outlined in white, and a white flash running back from the visor over the crown.
      const sweep = d.y + 0.32 * d.z - 0.18 * Math.max(0, -d.z) ** 2;
      if (sweep < -0.36) c = CARBON;
      else if (sweep < -0.32) c = WHITE;
      else if (sweep < -0.3) c = INK;
      const flash = d.y - 0.55 * d.z;
      if (d.z < 0.35 && flash > 0.78 && flash < 0.86 && Math.abs(d.x) < 0.75) c = WHITE;
      if (d.z < 0.35 && flash >= 0.86 && flash < 0.88 && Math.abs(d.x) < 0.75) c = INK;
      // centre line over the crown
      if (Math.abs(d.x) < 0.012 && d.y > 0.55) c = WHITE;

      // forehead band above the lens, the slot a sponsor would take, with a red pinstripe on top
      const dphi = (phi - Math.PI / 2) / 0.95;
      const bandTop = V_TOP - 0.21 + 0.07 * dphi * dphi;
      if (Math.abs(dphi) < 1 && theta > bandTop && theta < V_TOP - 0.02) c = theta < bandTop + 0.014 ? RED_DEEP : INK;

      // metallic flake in the paint
      if (c === RED) {
        const n = (Math.imul(x * 73856093 ^ y * 19349663, 83492791) >>> 24) / 255;
        c = [RED[0] + Math.round((n - 0.5) * 18), 0, Math.round(n * 6)];
      }

      // the eye port (dark, seen through the lens) inside a black rubber gasket
      if (inEyePort(phi, theta, false)) c = inEyePort(phi, theta) ? [9, 9, 11] : [30, 30, 34];

      const i = (y * W + x) * 4;
      px[i] = c[0];
      px[i + 1] = c[1];
      px[i + 2] = c[2];
      px[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  // text: equirect pixels are not square on the sphere, compensate horizontally
  const sx = W / (Math.PI * 2) / (H / Math.PI);
  const text = (s: string, phi: number, theta: number, size: number, weight: number, color: string, spacing = 0, italic = false) => {
    for (const wrap of [0, W, -W]) {
      g.save();
      g.translate((phi / (Math.PI * 2)) * W + wrap, (theta / Math.PI) * H);
      g.scale(sx, 1);
      if (italic) g.transform(1, 0, -0.22, 1, 0, 0);
      g.font = `${italic ? "italic " : ""}${weight} ${size}px ${fontFamily}`;
      g.fillStyle = color;
      g.textAlign = "center";
      g.textBaseline = "middle";
      if (spacing) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
      g.fillText(s, 0, 0);
      g.restore();
    }
  };
  // italic race number on each side, behind the visor pivot, with a drop shadow
  for (const phi of [-0.55, Math.PI + 0.55]) {
    const th = Math.PI / 2 - 0.12;
    text("13", phi + 0.012, th + 0.012, 150, 900, "#141417", 0, true);
    text("13", phi, th, 150, 900, "#f5f3ef", 0, true);
  }
  text("#13", Math.PI * 1.5, Math.acos(-0.05), 70, 900, "#f5f3ef", 4, true);
  text("EAHIYA", Math.PI * 1.5, Math.acos(0.42), 30, 800, "#141417", 10);
  // the band over the lens
  text("EVERY TENTH COUNTS", Math.PI / 2, V_TOP - 0.11, 26, 800, "#f5f3ef", 8);

  // small rectangular decals, as a helmet carries its maker's and safety labels
  const decal = (phi: number, theta: number, w: number, h: number, bg: string, label: string, fg: string, size: number) => {
    for (const wrap of [0, W, -W]) {
      g.save();
      g.translate((phi / (Math.PI * 2)) * W + wrap, (theta / Math.PI) * H);
      g.scale(sx, 1);
      g.fillStyle = bg;
      g.beginPath();
      g.roundRect(-w / 2, -h / 2, w, h, h * 0.18);
      g.fill();
      g.font = `800 ${size}px ${fontFamily}`;
      g.fillStyle = fg;
      g.textAlign = "center";
      g.textBaseline = "middle";
      (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "3px";
      g.fillText(label, 0, 1);
      g.restore();
    }
  };
  for (const side of [-1, 1]) {
    // on the cheek, below the pivot
    decal(Math.PI / 2 + side * 0.95, Math.acos(-0.3), 96, 30, "#f5f3ef", "AERO·13", "#141417", 17);
    // on the carbon, behind the number
    decal(Math.PI / 2 + side * 2.2, Math.acos(-0.42), 110, 26, "#d40000", "CARBON", "#f5f3ef", 15);
  }
  // homologation label low on the back
  decal(Math.PI * 1.5, Math.acos(-0.5), 74, 22, "#c9ccd2", "8860·2018", "#141417", 12);

  // crown vents: two short slots each side of the centre line
  for (const side of [-1, 1])
    for (const k of [0, 1]) {
      const phi = Math.PI / 2 + side * (0.16 + k * 0.17);
      for (const wrap of [0, W, -W]) {
        g.save();
        g.translate((phi / (Math.PI * 2)) * W + wrap, ((0.62 + k * 0.05) / Math.PI) * H);
        g.scale(sx, 1);
        g.fillStyle = "#0b0b0d";
        g.beginPath();
        g.roundRect(-22, -7, 44, 14, 7);
        g.fill();
        g.fillStyle = "rgba(255,255,255,0.35)";
        g.fillRect(-18, -7, 36, 2);
        g.restore();
      }
    }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Visor texture: smoked, see-through lens with an opaque sun strip across the top and a
 * printed black border that hides the eye-port edge. u: left->right end, v: top->bottom. */
function paintVisor(fontFamily: string) {
  const W = 1024,
    H = 320;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  // a clear lens with a light smoke: the paint shows through, the open eye port reads dark
  const lens = g.createLinearGradient(0, 0, 0, H);
  lens.addColorStop(0, "rgba(30,34,44,0.3)");
  lens.addColorStop(1, "rgba(30,34,44,0.16)");
  g.fillStyle = lens;
  g.fillRect(0, 0, W, H);
  // the lens edge catches a little light
  g.fillStyle = "rgba(20,20,24,0.45)";
  g.fillRect(0, 0, W * 0.012, H);
  g.fillRect(W * 0.988, 0, W * 0.012, H);
  g.fillRect(0, H * 0.985, W, H * 0.015);
  g.fillStyle = "#121214";
  // sun strip
  const strip = H * 0.28;
  g.fillRect(0, 0, W, strip);
  g.fillStyle = "#d40000";
  g.fillRect(0, strip - 7, W, 7);
  g.font = `900 ${Math.round(strip * 0.55)}px ${fontFamily}`;
  g.fillStyle = "#f5f3ef";
  g.textAlign = "center";
  g.textBaseline = "middle";
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "10px";
  g.fillText("EAHIYA", W / 2, strip / 2);
  g.fillStyle = "#d40000";
  g.font = `900 ${Math.round(strip * 0.45)}px ${fontFamily}`;
  g.fillText("13", W * 0.3, strip / 2);
  g.fillText("13", W * 0.7, strip / 2);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createHelmet(canvas: HTMLCanvasElement, opts: { reducedMotion: boolean; onReady?: () => void }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.3, 6.2);
  camera.lookAt(0, -0.02, 0);

  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffe2da, 1.1);
  rim.position.set(4, 2, -4);
  scene.add(rim);

  const fontFamily = getComputedStyle(document.body).fontFamily || "system-ui";

  const paint = new THREE.MeshPhysicalMaterial({
    map: paintLivery(fontFamily),
    roughness: 0.3,
    metalness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.1,
  });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.85 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xd0d0d6, metalness: 1, roughness: 0.18 });
  const visorMat = new THREE.MeshPhysicalMaterial({
    map: paintVisor(fontFamily),
    transparent: true,
    roughness: 0.04,
    metalness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6,
  });
  const liner = new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 1, side: THREE.BackSide });
  const carbon = new THREE.MeshPhysicalMaterial({ color: 0x1b1b1f, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });

  const helmet = new THREE.Group();
  helmet.add(new THREE.Mesh(shellGeometry(1, false), paint));
  // padded liner, seen through the eye port and the neck opening
  helmet.add(new THREE.Mesh(shellGeometry(0.94, false), liner));

  // rubber neck roll, tucked under the bottom edge
  {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 200; i++) {
      const p = edgePoint((i / 200) * Math.PI * 2);
      pts.push(new THREE.Vector3(p.x * 0.97, p.y + 0.005, p.z * 0.97));
    }
    helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 400, 0.05, 14, true), rubber));
  }

  // visor: a large lens standing proud of the shell, wrapping the face
  const visorAt = (u: number, v: number, lift = 1.025) => deform(visorDir(u, v)).multiplyScalar(lift);
  {
    const cols = 160,
      rows = 48;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const p = visorAt(i / cols, j / rows);
        pos.push(p.x, p.y, p.z);
        uv.push(i / cols, 1 - j / rows);
        if (i < cols && j < rows) {
          const a = j * (cols + 1) + i;
          const b = a + cols + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    helmet.add(new THREE.Mesh(geo, visorMat));

    // lens edge: a rubber rim gives it visible thickness
    const loop: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) loop.push(visorAt(i / 48, 0, 1.026));
    for (let k = 1; k < 12; k++) loop.push(visorAt(1, k / 12, 1.026));
    for (let i = 48; i >= 0; i--) loop.push(visorAt(i / 48, 1, 1.026));
    for (let k = 11; k > 0; k--) loop.push(visorAt(0, k / 12, 1.026));
    helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 320, 0.006, 6, true), rubber));
    // eye-port seal along the bottom of the lens
    const seal: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) seal.push(visorAt(0.08 + (0.84 * i) / 48, 0.9, 1.004));
    helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seal), 200, 0.016, 8), rubber));
  }

  // visor pivots: a carbon plate with a chrome pivot screw and a ratchet screw
  for (const side of [-1, 1]) {
    const phi = Math.PI / 2 + side * (V_PHI / 2 + 0.04);
    const f = frameAt(phi, V_TOP + 0.3 * (V_BOT - V_TOP), 0.025);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.105, 0.022, 40), carbon);
    plate.position.copy(f.p);
    plate.quaternion.copy(f.q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    plate.scale.set(1.3, 1, 0.8);
    helmet.add(plate);
    for (const [r, off] of [
      [0.034, 0],
      [0.02, 0.075],
    ] as const) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, 0.03, 32), chrome);
      screw.position.copy(f.p).addScaledVector(f.n, 0.022);
      const down = new THREE.Vector3(0, -1, 0).applyQuaternion(f.q);
      screw.position.addScaledVector(down, off);
      screw.quaternion.copy(plate.quaternion);
      helmet.add(screw);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(r * 1.5, 0.008, 0.01), rubber);
      slot.position.copy(screw.position).addScaledVector(f.n, 0.016);
      slot.quaternion.copy(f.q);
      slot.rotateZ(0.7);
      helmet.add(slot);
    }
  }

  // tear-off posts at the top corners of the lens
  for (const u of [0.1, 0.9]) {
    const p = visorAt(u, 0.12, 1.03);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 16), chrome);
    post.position.copy(p);
    post.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
    helmet.add(post);
  }

  // visor lock tab, lower left of the lens
  {
    const p = visorAt(0.14, 1.04, 1.03);
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.03), rubber);
    tab.position.copy(p);
    tab.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), p.clone().normalize());
    helmet.add(tab);
  }

  // chin-bar vents: two rows of slots on the front of the chin
  {
    const slotGeo = new THREE.CapsuleGeometry(0.02, 0.1, 4, 12).rotateZ(Math.PI / 2);
    const rowsSpec = [
      { y: -0.47, n: 4, gap: 0.15 },
      { y: -0.57, n: 3, gap: 0.15 },
    ];
    for (const r of rowsSpec)
      for (let k = 0; k < r.n; k++) {
        const phi = Math.PI / 2 + (k - (r.n - 1) / 2) * r.gap;
        const theta = Math.acos(r.y);
        const f = frameAt(phi, theta, 0.004);
        const m = new THREE.Mesh(slotGeo, rubber);
        m.position.copy(f.p);
        m.quaternion.copy(f.q);
        m.scale.set(1, 1, 0.5);
        helmet.add(m);
      }
  }

  // ---- aero parts that make it a racing helmet ----
  // A strip of surface along the shell, standing out along its normal: rows of
  // (phi, theta) points, pushed out by `out(t)` across the strip (t: 0 at the shell -> 1 at the lip).
  const strip = (pts: [number, number][], out: (t: number) => [number, number], mat: THREE.Material) => {
    const pos: number[] = [];
    const idx: number[] = [];
    const steps = 4;
    pts.forEach(([phi, theta], k) => {
      const f = frameAt(phi, theta);
      const upDir = new THREE.Vector3(0, 1, 0).applyQuaternion(f.q);
      for (let j = 0; j <= steps; j++) {
        const [n, u] = out(j / steps);
        const p = f.p.clone().addScaledVector(f.n, n).addScaledVector(upDir, u);
        pos.push(p.x, p.y, p.z);
        if (k < pts.length - 1 && j < steps) {
          const a = k * (steps + 1) + j;
          const b = a + steps + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    helmet.add(m);
    return m;
  };
  const carbonDS = carbon.clone();
  carbonDS.side = THREE.DoubleSide;
  const carbonMatte = new THREE.MeshStandardMaterial({ color: 0x151518, roughness: 0.7, side: THREE.DoubleSide });
  // rear spoiler: a wide lip of smoked polycarbonate across the back of the crown,
  // kicking up and out, with a carbon root where it is bonded to the shell
  {
    const smoked = new THREE.MeshPhysicalMaterial({
      color: 0x2a2a30,
      transparent: true,
      opacity: 0.45,
      roughness: 0.05,
      clearcoat: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pts: [number, number][] = [];
    for (let k = 0; k <= 48; k++) {
      const t = (k / 48 - 0.5) * 2;
      pts.push([Math.PI * 1.5 + t * 1.05, Math.acos(0.4 - 0.16 * t * t)]);
    }
    strip(pts, (t) => [0.1 * t, 0.06 * t * t], smoked);
    strip(pts, (t) => [0.02 * t, 0.002 * t], carbonDS);
  }
  // chin strake: a thin splitter under the chin bar
  {
    const pts: [number, number][] = [];
    for (let k = 0; k <= 30; k++) {
      const phi = Math.PI / 2 + (k / 30 - 0.5) * 1.3;
      pts.push([phi, edgeTheta(phi) - 0.06]);
    }
    strip(pts, (t) => [0.06 * t, -0.015 * t], carbonMatte);
  }

  // HANS anchors: the posts low on each side that tether the helmet to the shoulders
  for (const side of [-1, 1]) {
    const phi = Math.PI / 2 + side * 1.95;
    const f = frameAt(phi, edgeTheta(phi) - 0.3, 0.012);
    const toAxis = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    const parts: [number, number, number, THREE.Material][] = [
      [0.078, 0.03, 0, rubber],
      [0.04, 0.02, 0.022, chrome],
      [0.018, 0.012, 0.034, rubber],
    ];
    for (const [r, h, off, mat] of parts) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 32), mat);
      m.position.copy(f.p).addScaledVector(f.n, off);
      m.quaternion.copy(f.q).multiply(toAxis);
      helmet.add(m);
    }
  }

  scene.add(helmet);

  // soft contact shadow
  {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const g = cv.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(20,20,23,0.45)");
    grd.addColorStop(1, "rgba(20,20,23,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.05;
    scene.add(shadow);
  }

  // ---------- motion ----------
  const BASE_YAW = Math.PI / 2 - 0.62; // three-quarter view, visor toward the right
  let yaw = BASE_YAW + Math.PI * 2; // starts a full turn away for the spin-in
  let pitch = 0;
  let spinVel = 0;
  let dragOffset = 0;
  let pointerX = 0;
  let pointerY = 0;
  let dragging = false;
  let lastDragX = 0;
  let introPlayed = false;
  let raf = 0;
  let running = false;
  let last = performance.now();
  let t = 0;

  function frame(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;

    if (!dragging) {
      dragOffset += spinVel * dt;
      spinVel *= Math.pow(0.04, dt); // inertia decay
    }
    const targetYaw = (introPlayed ? BASE_YAW : BASE_YAW + Math.PI * 2) + pointerX * 0.55 + dragOffset;
    const targetPitch = pointerY * 0.22;
    const k = 1 - Math.pow(introPlayed ? 0.02 : 1, dt);
    yaw += (targetYaw - yaw) * (opts.reducedMotion ? 1 : Math.min(1, k * (introPlayed ? 2.2 : 1)));
    pitch += (targetPitch - pitch) * Math.min(1, 1 - Math.pow(0.01, dt));

    helmet.rotation.set(pitch, yaw, Math.sin(t * 0.8) * 0.02);
    helmet.position.y = opts.reducedMotion ? 0 : Math.sin(t * 1.4) * 0.04;

    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }

  // render one frame synchronously so the canvas isn't blank when it fades in
  if (opts.reducedMotion) yaw = BASE_YAW;
  frame(performance.now());
  opts.onReady?.();

  return {
    resize(w: number, h: number) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    /** -1..1 pointer position over the hero */
    point(x: number, y: number) {
      pointerX = x;
      pointerY = y;
    },
    spinIn() {
      if (introPlayed) return;
      introPlayed = true;
    },
    dragStart(x: number) {
      dragging = true;
      lastDragX = x;
      spinVel = 0;
    },
    dragMove(x: number) {
      if (!dragging) return;
      const dx = (x - lastDragX) * 0.012;
      lastDragX = x;
      dragOffset += dx;
      spinVel = dx / 0.016;
    },
    dragEnd() {
      dragging = false;
    },
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
          (x as THREE.MeshStandardMaterial).map?.dispose();
          x.dispose();
        });
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
