// Real-time 3D #13 helmet, built entirely in code (no model files).
// Proportions follow a classic closed-face F1 helmet: round crown, tall face,
// a large near-flush visor with a sun strip and side pivots, a flat bottom
// edge that rises toward the chin, and a rubber neck roll. The livery uses the
// F1 convention of stripe bands framing the visor, painted in the #13 colours.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Height of the bottom edge for a direction: higher at the chin, lower at the nape. */
const cutY = (dz: number) => -0.7 + 0.2 * dz;

/** Unit direction on the base sphere -> helmet surface point (before the bottom cut). Front = +Z. */
function shape(d: THREE.Vector3, out = new THREE.Vector3()) {
  const low = smooth(0.05, -0.7, d.y);
  const front = Math.max(0, d.z);
  const back = Math.max(0, -d.z);
  out.set(d.x * 0.9, d.y, d.z * 1.07);
  out.z -= 0.05 * smooth(0.1, 0.9, d.y) * back; // crown runs a little long at the back
  out.z -= 0.07 * front ** 4 * (1 - low); // flatter face behind the visor
  out.z += 0.1 * low * front * front; // rounded chin bar
  return out;
}

function deform(d: THREE.Vector3, out = new THREE.Vector3()) {
  shape(d, out);
  const c = cutY(d.z);
  if (out.y < c) out.y = c; // flat underside (the neck opening, dark)
  return out;
}

function deformGeometry(g: THREE.BufferGeometry, scale = 1) {
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  const o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    deform(v, o).multiplyScalar(scale);
    p.setXYZ(i, o.x, o.y, o.z);
  }
  g.computeVertexNormals();
  return g;
}

const dirFrom = (phi: number, theta: number) =>
  new THREE.Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));

/** The point on the bottom edge at a given azimuth. */
function edgePoint(phi: number) {
  let lo = Math.PI / 2,
    hi = Math.PI;
  for (let k = 0; k < 30; k++) {
    const m = (lo + hi) / 2;
    const d = dirFrom(phi, m);
    if (d.y > cutY(d.z)) lo = m;
    else hi = m;
  }
  return shape(dirFrom(phi, lo));
}

// stripe bands follow a slight forward rake, like the visor line
const bandY = (d: THREE.Vector3) => d.y + 0.05 * d.z;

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
  const rL = dirFrom(-0.36, Math.PI / 2);
  const rR = dirFrom(Math.PI + 0.36, Math.PI / 2);
  const d = new THREE.Vector3();

  for (let y = 0; y < H; y++) {
    const theta = ((y + 0.5) / H) * Math.PI;
    for (let x = 0; x < W; x++) {
      const phi = ((x + 0.5) / W) * Math.PI * 2;
      d.set(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
      const carbon = ((x >> 3) + (y >> 3)) & 1 ? 30 : 21;
      const CARBON: [number, number, number] = [carbon, carbon, carbon + 4];
      let c: [number, number, number] = RED;

      const yb = bandY(d);
      // upper band: white / carbon / white, framing the top of the visor
      if (yb > 0.285 && yb < 0.3) c = WHITE;
      else if (yb >= 0.3 && yb < 0.355) c = CARBON;
      else if (yb >= 0.355 && yb < 0.37) c = WHITE;
      // lower band: wraps the chin bar and the back of the helmet
      if (yb < -0.285 && yb > -0.3) c = WHITE;
      else if (yb <= -0.3 && yb > -0.46) c = CARBON;
      else if (yb <= -0.46 && yb > -0.475) c = WHITE;

      // centre stripe over the crown
      const ax = Math.abs(d.x);
      if (yb >= 0.37) {
        if (ax < 0.02) c = RED;
        else if (ax < 0.075) c = WHITE;
        else if (ax < 0.09) c = INK;
      }

      // side roundels
      for (const r of [rL, rR]) {
        const a = Math.acos(Math.min(1, d.dot(r)));
        if (a < 0.2) c = WHITE;
        if (a > 0.17 && a < 0.18) c = RED;
        if (a >= 0.2 && a < 0.225) c = INK;
      }

      // underside / neck opening
      if (d.y < cutY(d.z)) c = [14, 14, 16];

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
  const text = (s: string, phi: number, theta: number, size: number, weight: number, color: string, spacing = 0) => {
    for (const wrap of [0, W, -W]) {
      g.save();
      g.translate((phi / (Math.PI * 2)) * W + wrap, (theta / Math.PI) * H);
      g.scale(sx, 1);
      g.font = `${weight} ${size}px ${fontFamily}`;
      g.fillStyle = color;
      g.textAlign = "center";
      g.textBaseline = "middle";
      if (spacing) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
      g.fillText(s, 0, 0);
      g.restore();
    }
  };
  text("13", -0.36, Math.PI / 2 + 0.01, 92, 900, "#141417");
  text("13", Math.PI + 0.36, Math.PI / 2 + 0.01, 92, 900, "#141417");
  const thLow = Math.acos(-0.38);
  text("EAHIYA", -0.1, thLow, 34, 800, "#f5f3ef", 10);
  text("EAHIYA", Math.PI + 0.1, thLow, 34, 800, "#f5f3ef", 10);
  text("#13", Math.PI * 1.5, thLow, 40, 900, "#f5f3ef", 4);
  text("EAHIYA", Math.PI * 1.5, Math.acos(0.33), 22, 800, "#f5f3ef", 8);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** Visor texture: dark smoked lens with a sun strip across the top. u: left->right end, v: top->bottom. */
function paintVisor(fontFamily: string) {
  const W = 1024,
    H = 292;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const lens = g.createLinearGradient(0, 0, 0, H);
  lens.addColorStop(0, "#2a2e37");
  lens.addColorStop(1, "#14161b");
  g.fillStyle = lens;
  g.fillRect(0, 0, W, H);
  const strip = H * 0.26;
  g.fillStyle = "#141417";
  g.fillRect(0, 0, W, strip);
  g.fillStyle = "#d40000";
  g.fillRect(0, strip - 6, W, 6);
  g.font = `900 ${Math.round(strip * 0.62)}px ${fontFamily}`;
  g.fillStyle = "#f5f3ef";
  g.textAlign = "center";
  g.textBaseline = "middle";
  (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "10px";
  g.fillText("EAHIYA", W / 2, strip / 2);
  g.fillStyle = "#d40000";
  g.font = `900 ${Math.round(strip * 0.5)}px ${fontFamily}`;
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
    roughness: 0.05,
    metalness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.5,
  });

  const helmet = new THREE.Group();
  helmet.add(new THREE.Mesh(deformGeometry(new THREE.SphereGeometry(1, 192, 128)), paint));

  // rubber neck roll along the bottom edge
  {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 160; i++) pts.push(edgePoint((i / 160) * Math.PI * 2).multiplyScalar(0.985));
    helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 320, 0.045, 12, true), rubber));
  }

  // visor: large, near-flush lens wrapping the front, rounded rear ends, deeper at the centre
  const V_PHI = 2.5;
  const V_TOP = Math.acos(0.29);
  const V_BOT = Math.acos(-0.3);
  const visorDir = (u: number, v: number) => {
    const rel = u * 2 - 1;
    const e = Math.abs(v * 2 - 1);
    const phi = Math.PI / 2 + rel * (V_PHI / 2) * (1 - 0.16 * e ** 2.5);
    const theta = V_TOP + v * (V_BOT - V_TOP) * (1 + 0.1 * (1 - rel * rel));
    return dirFrom(phi, theta);
  };
  const visorAt = (u: number, v: number, lift = 1.012) => deform(visorDir(u, v)).multiplyScalar(lift);
  {
    const cols = 140,
      rows = 40;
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

    // thin rubber edge all round, a little heavier along the bottom (eye-port seal)
    const loop: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) loop.push(visorAt(i / 48, 0, 1.014));
    for (let k = 1; k < 12; k++) loop.push(visorAt(1, k / 12, 1.014));
    for (let i = 48; i >= 0; i--) loop.push(visorAt(i / 48, 1, 1.014));
    for (let k = 11; k > 0; k--) loop.push(visorAt(0, k / 12, 1.014));
    helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loop, true), 300, 0.01, 6, true), rubber));
    const seal: THREE.Vector3[] = [];
    for (let i = 0; i <= 48; i++) seal.push(visorAt(0.04 + (0.92 * i) / 48, 1, 1.0));
    helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seal), 200, 0.022, 8), rubber));
  }

  // chrome visor pivots at the rear ends of the lens
  for (const u of [0.015, 0.985]) {
    const p = visorAt(u, 0.45, 1.02);
    const n = p.clone().normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.03, 40), chrome);
    disc.position.copy(p);
    disc.quaternion.copy(q);
    helmet.add(disc);
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.014), rubber);
    slot.position.copy(p.clone().addScaledVector(n, 0.018));
    slot.quaternion.copy(q);
    slot.rotateY(0.6);
    helmet.add(slot);
  }

  // visor lock button, lower left of the lens
  {
    const p = visorAt(0.16, 1.02, 1.015);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 24), rubber);
    btn.position.copy(p);
    btn.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
    helmet.add(btn);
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
