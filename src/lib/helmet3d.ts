// Real-time 3D #13 helmet, built entirely in code (no model files).
// Shell = a deformed sphere (chin bar, jaw arch, nape), livery painted
// per-pixel into a canvas texture from 3D direction, glossy clear-coat paint,
// iridescent wraparound visor, spoiler, intakes, visor pivots, neck roll.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const TL = Math.PI * 0.82; // shell theta length (open at the neck)
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Unit direction on the base sphere -> helmet surface point. Front = +Z, up = +Y. */
function deform(d: THREE.Vector3, out = new THREE.Vector3()) {
  const low = smooth(0, -0.78, d.y);
  const front = Math.max(0, d.z);
  const back = Math.max(0, -d.z);
  out.set(d.x * 0.86, d.y * 0.97, d.z * 1.2);
  // flatter face where the visor sits
  out.z -= 0.07 * front * front * front * (1 - low);
  // chin bar juts forward and down
  out.z += 0.32 * low * front * front;
  out.y -= 0.1 * low * front * front;
  // jaw arch: the sides of the opening ride up
  out.y += 0.26 * low * low * d.x * d.x * (1 - front);
  // nape reaches lower, back of the crown stretches into a tail
  out.y -= 0.1 * low * back * back;
  out.z -= 0.06 * smooth(0.2, 0.8, d.y) * back;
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

/** Paint the livery: base red, centre stripe, carbon jaw with pinstripes, roundels, name. */
function paintLivery(fontFamily: string) {
  const W = 2048,
    H = 1024;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d")!;
  const img = g.createImageData(W, H);
  const px = img.data;

  // roundel centres (unit dirs): left and right side, slightly behind centre
  const rL = dirFrom(-0.32, Math.PI * 0.47);
  const rR = dirFrom(Math.PI + 0.32, Math.PI * 0.47);
  const d = new THREE.Vector3();

  for (let y = 0; y < H; y++) {
    const theta = ((y + 0.5) / H) * TL;
    for (let x = 0; x < W; x++) {
      const phi = ((x + 0.5) / W) * Math.PI * 2;
      d.set(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
      let r = 212,
        gg = 0,
        b = 0;

      // subtle two-tone: deeper red toward the bottom
      const shade = 1 - 0.18 * smooth(0.1, -0.6, d.y);
      r *= shade;

      // centre stripe over the crown: black outline, white, red core
      const ax = Math.abs(d.x);
      if (d.y > -0.25 && d.z < 0.97) {
        if (ax < 0.022) [r, gg, b] = [212, 0, 0];
        else if (ax < 0.085) [r, gg, b] = [245, 243, 239];
        else if (ax < 0.1) [r, gg, b] = [20, 20, 23];
      }

      // carbon jaw band, sweeping up into the chin bar
      const edge = -0.36 + 0.22 * Math.max(0, d.z) * Math.max(0, d.z);
      if (d.y < edge) {
        const c = ((x >> 3) + (y >> 3)) & 1 ? 30 : 20;
        [r, gg, b] = [c, c, c + 4];
      } else if (d.y < edge + 0.028) [r, gg, b] = [245, 243, 239];
      else if (d.y < edge + 0.045) [r, gg, b] = [r, gg, b];
      else if (d.y < edge + 0.062) [r, gg, b] = [20, 20, 23];

      // roundels
      for (const c of [rL, rR]) {
        const a = Math.acos(Math.min(1, d.dot(c)));
        if (a < 0.3) [r, gg, b] = [245, 243, 239];
        if (a > 0.255 && a < 0.268) [r, gg, b] = [212, 0, 0];
        if (a >= 0.3 && a < 0.33) [r, gg, b] = [20, 20, 23];
      }

      const i = (y * W + x) * 4;
      px[i] = r;
      px[i + 1] = gg;
      px[i + 2] = b;
      px[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);

  // text: compensate for the equirect stretch (px per radian differs on each axis)
  const pxPerRadX = W / (Math.PI * 2);
  const pxPerRadY = H / TL;
  const text = (s: string, phi: number, theta: number, size: number, weight: number, color: string, spacing = 0) => {
    for (const wrap of [0, W, -W]) {
      g.save();
      g.translate((phi / (Math.PI * 2)) * W + wrap, (theta / TL) * H);
      g.scale(pxPerRadX / pxPerRadY, 1);
      g.font = `${weight} ${size}px ${fontFamily}`;
      g.fillStyle = color;
      g.textAlign = "center";
      g.textBaseline = "middle";
      if (spacing) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
      g.fillText(s, 0, 0);
      g.restore();
    }
  };
  text("13", -0.32, Math.PI * 0.475, 150, 900, "#141417");
  text("13", Math.PI + 0.32, Math.PI * 0.475, 150, 900, "#141417");
  // name on the carbon, both sides (reads front-to-back on the left, back-to-front mirrored correctly on the right)
  text("EAHIYA", 0.45, Math.PI * 0.7, 40, 700, "#f5f3ef", 14);
  text("EAHIYA", Math.PI - 0.45, Math.PI * 0.7, 40, 700, "#f5f3ef", 14);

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
  camera.position.set(0, 0.25, 6.2);
  camera.lookAt(0, -0.05, 0);

  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd9cf, 1.2);
  rim.position.set(4, 2, -4);
  scene.add(rim);

  const fontFamily = getComputedStyle(document.body).fontFamily || "system-ui";
  const livery = paintLivery(fontFamily);

  const paint = new THREE.MeshPhysicalMaterial({
    map: livery,
    roughness: 0.32,
    metalness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.1,
  });
  const black = new THREE.MeshPhysicalMaterial({ color: 0x111114, roughness: 0.55, metalness: 0.2, clearcoat: 0.4 });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0c0a0a,
    roughness: 0.05,
    metalness: 0.7,
    iridescence: 0.55,
    iridescenceIOR: 1.5,
    iridescenceThicknessRange: [420, 560],
    envMapIntensity: 1.5,
  });

  const helmet = new THREE.Group();

  // shell + dark liner
  const shellGeo = deformGeometry(new THREE.SphereGeometry(1, 160, 96, 0, Math.PI * 2, 0, TL));
  helmet.add(new THREE.Mesh(shellGeo, paint));
  const liner = new THREE.Mesh(deformGeometry(new THREE.SphereGeometry(1, 64, 40, 0, Math.PI * 2, 0, TL), 0.975), new THREE.MeshStandardMaterial({ color: 0x0b0b0d, side: THREE.BackSide, roughness: 1 }));
  helmet.add(liner);

  // neck roll along the deformed bottom edge
  {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 128; i++) pts.push(deform(dirFrom((i / 128) * Math.PI * 2, TL)).multiplyScalar(0.99));
    helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 256, 0.045, 12, true), black));
  }

  // visor: a band of the same surface, lifted slightly, wrapping the front.
  // (u, v) in [0,1]² -> direction; ends are rounded and the lens is deeper at the front.
  const V_PHI0 = Math.PI / 2 - 1.1,
    V_PHI = 2.2,
    V_TH0 = Math.PI * 0.375,
    V_TH = Math.PI * 0.17;
  const visorDir = (u: number, v: number) => {
    const rel = u * 2 - 1; // -1 (left end) .. 1 (right end)
    const e = Math.abs(v * 2 - 1); // 0 mid-height, 1 top/bottom edge
    const phi = Math.PI / 2 + rel * (V_PHI / 2) * (1 - 0.13 * e * e * e);
    const theta = V_TH0 + v * V_TH * (1 + 0.32 * (1 - rel * rel));
    return dirFrom(phi, theta);
  };
  {
    const cols = 120,
      rows = 36;
    const pos: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const p = deform(visorDir(i / cols, j / rows)).multiplyScalar(1.022);
        pos.push(p.x, p.y, p.z);
        if (i < cols && j < rows) {
          const a = j * (cols + 1) + i;
          const b = a + cols + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    helmet.add(new THREE.Mesh(g, visorMat));
  }
  // visor seal: a closed loop around the lens, thicker along the brow
  const edge = (pts: THREE.Vector3[], r: number, closed = false) =>
    helmet.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 160, r, 8, closed), black));
  const loop: THREE.Vector3[] = [];
  const at = (u: number, v: number) => deform(visorDir(u, v)).multiplyScalar(1.028);
  for (let i = 0; i <= 40; i++) loop.push(at(i / 40, 0));
  for (let j = 1; j < 10; j++) loop.push(at(1, j / 10));
  for (let i = 40; i >= 0; i--) loop.push(at(i / 40, 1));
  for (let j = 9; j > 0; j--) loop.push(at(0, j / 10));
  edge(loop, 0.016, true);
  const brow: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i++) brow.push(at(i / 40, 0).multiplyScalar(1.004));
  edge(brow, 0.032);
  // visor pivots
  for (const phi of [V_PHI0 - 0.015, V_PHI0 + V_PHI + 0.015]) {
    const d = dirFrom(phi, V_TH0 + V_TH * 0.5);
    const p = deform(d).multiplyScalar(1.03);
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 32), black);
    pivot.position.copy(p);
    pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
    helmet.add(pivot);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 20), new THREE.MeshStandardMaterial({ color: 0xd40000, roughness: 0.3 }));
    cap.position.copy(p.clone().multiplyScalar(1.012));
    cap.quaternion.copy(pivot.quaternion);
    helmet.add(cap);
  }

  // rear spoiler
  {
    const d = new THREE.Vector3(0, 0.6, -0.8).normalize();
    const base = deform(d);
    const n = base.clone().normalize();
    const g = new THREE.Group();
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.022, 0.22), black);
    wing.position.y = 0.06;
    wing.rotation.x = -0.12;
    g.add(wing);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.035, 0.018), new THREE.MeshStandardMaterial({ color: 0xd40000, roughness: 0.35 }));
    lip.position.set(0, 0.085, -0.11);
    g.add(lip);
    for (const x of [-0.28, 0.28]) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.1, 0.24), black);
      plate.position.set(x, 0.04, 0);
      g.add(plate);
    }
    g.position.copy(base);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    helmet.add(g);
  }

  // top air intakes
  for (const x of [-0.16, 0.16]) {
    const d = new THREE.Vector3(x, 0.86, 0.48).normalize();
    const p = deform(d);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.22), black);
    intake.position.copy(p);
    intake.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().normalize());
    helmet.add(intake);
  }

  // chin vents (silver slots on the carbon)
  for (const x of [-0.12, 0, 0.12]) {
    const d = new THREE.Vector3(x, -0.5, 0.86).normalize();
    const p = deform(d).multiplyScalar(1.005);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.02), new THREE.MeshStandardMaterial({ color: 0x9a9aa3, metalness: 0.9, roughness: 0.3 }));
    vent.position.copy(p);
    vent.lookAt(p.clone().multiplyScalar(2));
    helmet.add(vent);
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
    shadow.position.y = -1.22;
    scene.add(shadow);
  }

  // ---------- motion ----------
  const BASE_YAW = Math.PI / 2 - 0.55; // three-quarter view, visor toward the right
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

    helmet.rotation.set(pitch - 0.06, yaw, Math.sin(t * 0.8) * 0.02);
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
