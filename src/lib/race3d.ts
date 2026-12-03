// 3D world for the Hot Lap. Physics stay in DriveGame (1-D along the racing
// line, auto-steer); this module draws the world from that state each frame.
// Units are metres. Front of a car = +Z in its local space.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Lap } from "./telemetry";
import { createCar } from "./f1car";

export type RaceState = {
  s: number; // player distance (m)
  v: number; // player speed (m/s)
  ghostS: number; // ghost distance (m)
  flash: number; // >0 while running wide (seconds left)
  phase: "idle" | "countdown" | "running" | "done";
  lights: number; // countdown lights lit (0-5)
  throttle: number; // 0..1
  brake: number; // 0..1
  drs: boolean;
  dt: number;
  /** manual steering: offset from the centreline (m, + = left), heading error (rad, + = left), wheel input (-1..1, + = left) */
  lat?: number;
  yaw?: number;
  steer?: number;
};

export type CamMode = "chase" | "tcam" | "tv";
const CAM_ORDER: CamMode[] = ["chase", "tcam", "tv"];

const W = 13; // track width
const KERB = 1.4;
const RUNOFF = 12;
const WALL = W / 2 + RUNOFF;

// ---------- small texture helpers ----------
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
function noise(g: CanvasRenderingContext2D, w: number, h: number, base: [number, number, number], amp: number, seed = 1) {
  const img = g.createImageData(w, h);
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < w * h; i++) {
    const n = (r() - 0.5) * amp + (r() < 0.02 ? amp * 0.8 : 0);
    img.data[i * 4] = base[0] + n;
    img.data[i * 4 + 1] = base[1] + n;
    img.data[i * 4 + 2] = base[2] + n;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

export function createRace(canvas: HTMLCanvasElement, lap: Lap, opts: { reducedMotion: boolean; drsZones: [number, number][] }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3b2a33, 0.0021);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 6000);
  scene.add(camera);

  // ---------- sky: dusk, low sun, a few stars ----------
  const sunDir = new THREE.Vector3(-0.55, 0.11, -0.83).normalize();
  {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(4500, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { uSun: { value: sunDir } },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vP; uniform vec3 uSun;
          float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
          void main(){
            float h = vP.y;
            vec3 top = vec3(0.05,0.05,0.13);
            vec3 mid = vec3(0.26,0.13,0.24);
            vec3 hor = vec3(0.95,0.42,0.22);
            vec3 c = mix(hor, mid, smoothstep(0.0, 0.16, h));
            c = mix(c, top, smoothstep(0.14, 0.6, h));
            if (h < 0.0) c = mix(vec3(0.23,0.16,0.2), vec3(0.08,0.07,0.09), clamp(-h*6.0,0.0,1.0));
            float d = max(dot(vP, uSun), 0.0);
            c += vec3(1.0,0.55,0.25) * pow(d, 18.0) * 0.8 + vec3(1.0,0.85,0.6) * pow(d, 900.0) * 3.0;
            float st = step(0.9975, hash(floor(vP * 400.0))) * smoothstep(0.25, 0.6, h);
            c += st * 0.8;
            gl_FragColor = vec4(c, 1.0);
          }`,
      })
    );
    sky.renderOrder = -1;
    scene.add(sky);
  }

  scene.add(new THREE.HemisphereLight(0x9aa0c8, 0x2e2420, 1.1));
  const sun = new THREE.DirectionalLight(0xffb78f, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 400 });
  sun.shadow.bias = -0.0004;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);

  // ---------- centreline ----------
  const { samples, bounds } = lap;
  const N = samples.length;
  const STEP = lap.length / N;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY);
  const wrap = (i: number) => ((i % N) + N) % N;
  const P = samples.map((s) => new THREE.Vector3(s.x - cx, 0, -(s.y - cy)));
  const at = (i: number) => P[wrap(i)];
  const T = P.map((_, i) => at(i + 1).clone().sub(at(i - 1)).normalize());
  const tan = (i: number) => T[wrap(i)];
  const leftOf = (t: THREE.Vector3) => new THREE.Vector3(t.z, 0, -t.x);
  const turn = P.map((_, i) => {
    const a = tan(i - 2),
      b = tan(i + 2);
    return -(a.x * b.z - a.z * b.x); // + = left, per ~20 m
  });
  const turnAt = (i: number) => turn[wrap(i)];
  const inCorner = P.map((_, i) => {
    for (let k = -3; k <= 3; k++) if (Math.abs(turnAt(i + k)) > 0.025) return true;
    return false;
  });
  const smooth = (arr: number[], sigma: number) => {
    const r = Math.ceil(sigma * 3);
    const w = Array.from({ length: 2 * r + 1 }, (_, k) => Math.exp(-((k - r) ** 2) / (2 * sigma * sigma)));
    const ws = w.reduce((a, b) => a + b, 0);
    return arr.map((_, i) => w.reduce((acc, wk, k) => acc + wk * arr[wrap(i + k - r)], 0) / ws);
  };

  // ---------- racing line: outside → apex → outside ----------
  const sN = smooth(turn, 3);
  const sW = smooth(turn, 11);
  const latRaw = sN.map((n, i) => Math.max(-(W / 2 - 1.4), Math.min(W / 2 - 1.4, 34 * (1.7 * n - 0.9 * sW[i]))));
  const LAT = smooth(latRaw, 2.5);
  const L = P.map((p, i) => p.clone().addScaledVector(leftOf(tan(i)), LAT[i]));
  /** racing-line offset from the centreline at distance s */
  const latAt = (s: number) => {
    const f = (((s / STEP) % N) + N) % N;
    const i = Math.floor(f);
    return LAT[i] + (LAT[wrap(i + 1)] - LAT[i]) * (f - i);
  };
  const LT = L.map((_, i) => L[wrap(i + 1)].clone().sub(L[wrap(i - 1)]).normalize());

  /** Interpolated pose on the racing line at distance s, with extra lateral offset (+ = left). */
  const pose = (s: number, extra = 0) => {
    const f = (((s / STEP) % N) + N) % N;
    const i = Math.floor(f);
    const k = f - i;
    const pos = L[i].clone().lerp(L[wrap(i + 1)], k);
    const t = LT[i].clone().lerp(LT[wrap(i + 1)], k).normalize();
    const l = leftOf(t);
    pos.addScaledVector(l, extra);
    return { pos, t, l, i };
  };

  // ---------- textures ----------
  const asphaltTex = canvasTex(256, 256, (g) => {
    noise(g, 256, 256, [52, 52, 57], 26, 3);
    g.fillStyle = "rgba(0,0,0,0.12)";
    for (let k = 0; k < 14; k++) g.fillRect(0, Math.random() * 256, 256, 1 + Math.random() * 2);
  });
  const kerbTex = canvasTex(32, 64, (g) => {
    g.fillStyle = "#d5121b";
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = "#f1eee8";
    g.fillRect(0, 32, 32, 32);
  });
  const grassTex = canvasTex(256, 256, (g) => {
    noise(g, 256, 256, [44, 64, 38], 22, 5);
    g.fillStyle = "rgba(255,255,255,0.035)";
    g.fillRect(0, 0, 128, 256);
  });
  const gravelTex = canvasTex(128, 128, (g) => noise(g, 128, 128, [128, 112, 88], 60, 9));
  const runoffTex = canvasTex(64, 64, (g) => noise(g, 64, 64, [46, 74, 52], 14, 11));
  const boards = ["EAHIYA", "#13", "DATA · DRIVEN", "FULL STACK", "EAHIYA", "PIT WALL", "FAST CODE", "#13"];
  const billboardTex = canvasTex(2048, 96, (g) => {
    const bw = 2048 / boards.length;
    boards.forEach((txt, k) => {
      const sch = [
        ["#c8000a", "#f2f0ea"],
        ["#f2f0ea", "#141417"],
        ["#141417", "#f2f0ea"],
      ][k % 3];
      g.fillStyle = sch[0];
      g.fillRect(k * bw, 0, bw, 96);
      g.fillStyle = sch[1];
      g.font = "900 52px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(txt, k * bw + bw / 2, 52);
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(k * bw, 0, 3, 96);
    });
  });
  const fenceTex = canvasTex(64, 64, (g) => {
    g.strokeStyle = "rgba(190,190,200,0.9)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(64, 64);
    g.moveTo(64, 0);
    g.lineTo(0, 64);
    g.stroke();
  });
  const garageTex = canvasTex(1024, 256, (g) => {
    g.fillStyle = "#1c1c21";
    g.fillRect(0, 0, 1024, 256);
    g.fillStyle = "#c8000a";
    g.fillRect(0, 0, 1024, 26);
    g.fillStyle = "#f2f0ea";
    g.font = "900 22px system-ui, sans-serif";
    g.fillText("EAHIYA RACING · #13", 20, 20);
    g.fillStyle = "#7fa6c9";
    g.fillRect(0, 40, 1024, 38);
    for (let k = 0; k < 4; k++) {
      const x = 20 + k * 252;
      const grd = g.createLinearGradient(0, 96, 0, 256);
      grd.addColorStop(0, "#fff2d8");
      grd.addColorStop(1, "#8e7a5c");
      g.fillStyle = grd;
      g.fillRect(x, 96, 220, 160);
      g.fillStyle = "rgba(20,20,23,0.55)";
      g.fillRect(x + 20, 200, 180, 56);
    }
  });
  garageTex.wrapT = THREE.ClampToEdgeWrapping;

  // ---------- ribbon builder: one quad per sample over a range ----------
  type RibbonOpts = {
    mat: THREE.Material;
    i0?: number;
    i1?: number;
    h?: number; // >0: vertical wall at lateral a (b ignored)
    yA?: number;
    yB?: number;
    along?: number; // texture metres per repeat along the track
    across?: number; // texture repeats across
    flipU?: boolean;
    filter?: (i: number) => boolean;
    shadow?: boolean;
  };
  const ribbon = (a: number, b: number, o: RibbonOpts) => {
    const i0 = o.i0 ?? 0;
    const i1 = o.i1 ?? N;
    const pos: number[] = [];
    const uv: number[] = [];
    const yA = o.yA ?? 0,
      yB = o.yB ?? yA;
    const along = o.along ?? 10;
    const across = o.across ?? 1;
    for (let j = i0; j < i1; j++) {
      const i = wrap(j),
        n = wrap(j + 1);
      if (o.filter && !o.filter(i)) continue;
      const l0 = leftOf(tan(i)),
        l1 = leftOf(tan(n));
      const v0 = (j * STEP) / along,
        v1 = ((j + 1) * STEP) / along;
      if (o.h) {
        const A0 = at(i).clone().addScaledVector(l0, a),
          A1 = at(n).clone().addScaledVector(l1, a);
        const q = [
          [A0, yA, v0, 0],
          [A1, yA, v1, 0],
          [A0, yA + o.h, v0, 1],
          [A1, yA, v1, 0],
          [A1, yA + o.h, v1, 1],
          [A0, yA + o.h, v0, 1],
        ] as const;
        for (const [p, y, u, v] of q) {
          pos.push(p.x, y, p.z);
          uv.push(o.flipU ? -u : u, v * across);
        }
      } else {
        const A0 = at(i).clone().addScaledVector(l0, a),
          B0 = at(i).clone().addScaledVector(l0, b);
        const A1 = at(n).clone().addScaledVector(l1, a),
          B1 = at(n).clone().addScaledVector(l1, b);
        const q = [
          [A0, yA, 0, v0],
          [B0, yB, 1, v0],
          [A1, yA, 0, v1],
          [B0, yB, 1, v0],
          [B1, yB, 1, v1],
          [A1, yA, 0, v1],
        ] as const;
        for (const [p, y, u, v] of q) {
          pos.push(p.x, y, p.z);
          uv.push(u * across, v);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, o.mat);
    m.receiveShadow = o.shadow ?? true;
    scene.add(m);
    return m;
  };

  // ---------- ground ----------
  {
    grassTex.repeat.set(900, 900);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.5; // well below the track layers to avoid depth fighting
    ground.receiveShadow = true;
    scene.add(ground);
  }

  // asphalt, rubbered-in racing line, braking zones, edge lines, kerbs, run-off
  ribbon(-W / 2, W / 2, { mat: new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.86, metalness: 0.05, side: THREE.DoubleSide }), yA: 0.02, along: 7, across: 2 });
  {
    const pos: number[] = [];
    for (let i = 0; i < N; i++) {
      const n = wrap(i + 1);
      const l0 = leftOf(LT[i]),
        l1 = leftOf(LT[n]);
      const a0 = L[i].clone().addScaledVector(l0, -1.1),
        b0 = L[i].clone().addScaledVector(l0, 1.1);
      const a1 = L[n].clone().addScaledVector(l1, -1.1),
        b1 = L[n].clone().addScaledVector(l1, 1.1);
      for (const p of [a0, b0, a1, b0, b1, a1]) pos.push(p.x, 0.026, p.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })));
  }
  ribbon(-W / 2 + 0.3, W / 2 - 0.3, {
    mat: new THREE.MeshBasicMaterial({ color: 0x120608, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }),
    yA: 0.027,
    filter: (i) => samples[i].brake > 0,
    shadow: false,
  });
  const paintMat = new THREE.MeshStandardMaterial({ color: 0xeeebe4, roughness: 0.6, side: THREE.DoubleSide });
  for (const sd of [-1, 1]) ribbon(sd * (W / 2 - 0.45), sd * (W / 2 - 0.15), { mat: paintMat, yA: 0.03 });
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.55, side: THREE.DoubleSide });
  for (const sd of [-1, 1]) ribbon(sd * (W / 2), sd * (W / 2 + KERB), { mat: kerbMat, yA: 0.04, yB: 0.11, along: 2.2, filter: (i) => inCorner[i] });
  const gravelMat = new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1, side: THREE.DoubleSide });
  const runoffMat = new THREE.MeshStandardMaterial({ map: runoffTex, roughness: 0.9, side: THREE.DoubleSide });
  for (const sd of [-1, 1]) {
    ribbon(sd * (W / 2), sd * WALL, { mat: gravelMat, along: 4, across: 3, filter: (i) => inCorner[i] });
    ribbon(sd * (W / 2), sd * WALL, { mat: runoffMat, along: 6, across: 2, filter: (i) => !inCorner[i] });
  }
  // barriers with billboards, steel rail, catch fence
  const billboardMat = new THREE.MeshStandardMaterial({ map: billboardTex, roughness: 0.6, side: THREE.DoubleSide });
  const railMat = new THREE.MeshStandardMaterial({ color: 0xc9c9cf, roughness: 0.3, metalness: 0.8, side: THREE.DoubleSide });
  const fenceMat = new THREE.MeshStandardMaterial({ map: fenceTex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.6 });
  for (const sd of [-1, 1]) {
    ribbon(sd * WALL, 0, { mat: billboardMat, h: 1.15, along: 180, flipU: sd < 0 });
    ribbon(sd * WALL, 0, { mat: railMat, h: 0.12, yA: 1.15 });
    ribbon(sd * WALL, 0, { mat: fenceMat, h: 3.4, yA: 1.27, along: 1.6, across: 2.1, shadow: false });
  }

  // ---------- start line, gantry, pit building, grandstands ----------
  const mainSide = 1; // pit building on the left of the start line, main grandstand on the right
  {
    const tex = canvasTex(
      256,
      32,
      (g) => {
        for (let x = 0; x < 16; x++)
          for (let y = 0; y < 2; y++) {
            g.fillStyle = (x + y) % 2 ? "#141417" : "#f5f3ef";
            g.fillRect(x * 16, y * 16, 16, 16);
          }
      },
      false
    );
    const t0 = tan(0);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.4), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    line.rotation.x = -Math.PI / 2;
    line.rotation.z = Math.atan2(t0.x, t0.z);
    line.position.copy(at(0)).setY(0.035);
    line.receiveShadow = true;
    scene.add(line);
    for (let k = 1; k <= 6; k++) {
      const p = at(-k * 2).clone().addScaledVector(leftOf(tan(-k * 2)), k % 2 ? -2.5 : 2.5);
      const slot = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.25), paintMat);
      slot.rotation.x = -Math.PI / 2;
      slot.rotation.z = Math.atan2(t0.x, t0.z);
      slot.position.copy(p).setY(0.033);
      scene.add(slot);
    }
  }
  const gantryLights: THREE.MeshBasicMaterial[] = [];
  {
    const gantry = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1b20, roughness: 0.5, metalness: 0.5 });
    for (const x of [-(W / 2 + 2), W / 2 + 2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8.6, 0.6), dark);
      post.position.set(x, 4.3, 0);
      post.castShadow = true;
      gantry.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 5, 1.9, 0.8), dark);
    beam.position.set(0, 7.9, 0);
    gantry.add(beam);
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(W + 5, 0.7),
      new THREE.MeshBasicMaterial({
        map: canvasTex(
          1024,
          48,
          (g) => {
            g.fillStyle = "#c8000a";
            g.fillRect(0, 0, 1024, 48);
            g.fillStyle = "#f2f0ea";
            g.font = "900 34px system-ui, sans-serif";
            g.textAlign = "center";
            g.fillText("CIRCUITO 13", 512, 36);
          },
          false
        ),
      })
    );
    banner.position.set(0, 9.2, -0.41);
    banner.rotation.y = Math.PI;
    gantry.add(banner);
    for (let k = 0; k < 5; k++) {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.3), new THREE.MeshStandardMaterial({ color: 0x0c0c0e }));
      pod.position.set(-2.8 + k * 1.4, 7.9, -0.5);
      gantry.add(pod);
      for (const y of [8.3, 7.5]) {
        const m = new THREE.MeshBasicMaterial({ color: 0x220404 });
        const l = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), m);
        l.position.set(-2.8 + k * 1.4, y, -0.66);
        l.rotation.y = Math.PI;
        gantry.add(l);
        gantryLights.push(m);
      }
    }
    const p = at(6);
    gantry.position.copy(p);
    gantry.lookAt(p.clone().add(tan(6)));
    scene.add(gantry);
  }
  {
    const i0 = -36,
      i1 = 30;
    const off = mainSide * (WALL + 5);
    const facade = ribbon(off, 0, {
      mat: new THREE.MeshStandardMaterial({ map: garageTex, roughness: 0.6, emissive: 0xffffff, emissiveMap: garageTex, emissiveIntensity: 0.35, side: THREE.DoubleSide }),
      h: 9,
      i0,
      i1,
      along: 40,
      flipU: mainSide < 0,
    });
    facade.castShadow = true;
    ribbon(off, mainSide * (WALL + 22), { mat: new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: 0.8, side: THREE.DoubleSide }), i0, i1, yA: 9, shadow: false });
    ribbon(mainSide * (WALL + 22), 0, { mat: new THREE.MeshStandardMaterial({ color: 0x232328, side: THREE.DoubleSide }), h: 9, i0, i1 });
    ribbon(mainSide * WALL, off, { mat: new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.9, side: THREE.DoubleSide }), i0, i1, yA: 0.015, along: 7 });
  }
  {
    const stands: { i0: number; i1: number; side: number }[] = [{ i0: -30, i1: 34, side: -mainSide }];
    [...lap.corners]
      .sort((a, b) => a.minSpeed - b.minSpeed)
      .slice(0, 3)
      .forEach((c) => {
        const i = Math.round(c.d / STEP);
        stands.push({ i0: i - 14, i1: i + 14, side: turnAt(i) > 0 ? -1 : 1 });
      });
    const tierM: THREE.Matrix4[] = [];
    const fanM: THREE.Matrix4[] = [];
    const roofM: THREE.Matrix4[] = [];
    const TIERS = 9;
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const st of stands)
      for (let j = st.i0; j < st.i1; j += 2) {
        const p = at(j);
        const t = tan(j);
        const l = leftOf(t).multiplyScalar(st.side);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(t.x, t.z), 0));
        const segLen = STEP * 2 + 0.4;
        for (let k = 0; k < TIERS; k++) {
          const hk = 0.9 * (k + 1);
          const c = p.clone().addScaledVector(l, WALL + 4 + k * 1.3);
          tierM.push(new THREE.Matrix4().compose(c.clone().setY(hk / 2), q, new THREE.Vector3(segLen, hk, 1.3)));
          for (let f = 0; f < 11; f++) {
            if (rnd() < 0.12) continue;
            const fp = c.clone().addScaledVector(t, -segLen / 2 + (f + 0.5) * (segLen / 11) + (rnd() - 0.5) * 0.3).setY(hk + 0.32);
            fanM.push(new THREE.Matrix4().compose(fp, q, new THREE.Vector3(0.45, 0.55 + rnd() * 0.2, 0.35)));
          }
        }
        const rc = p.clone().addScaledVector(l, WALL + 4 + ((TIERS - 1) * 1.3) / 2).setY(TIERS * 0.9 + 3.6);
        roofM.push(new THREE.Matrix4().compose(rc, q, new THREE.Vector3(segLen, 0.25, TIERS * 1.3 + 3)));
      }
    const tiers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x2c2c33, roughness: 0.85 }), tierM.length);
    tierM.forEach((mm, k) => tiers.setMatrixAt(k, mm));
    tiers.receiveShadow = true;
    const fans = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.9 }), fanM.length);
    const fanCols = [0xc8000a, 0xc8000a, 0xc8000a, 0xe6e3dc, 0xf2c200, 0x2d5bd1, 0x1e1e22, 0xff6a00];
    const col = new THREE.Color();
    fanM.forEach((mm, k) => {
      fans.setMatrixAt(k, mm);
      fans.setColorAt(k, col.setHex(fanCols[Math.floor(rnd() * fanCols.length)]));
    });
    const roofs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.6 }), roofM.length);
    roofM.forEach((mm, k) => roofs.setMatrixAt(k, mm));
    roofs.castShadow = true;
    scene.add(tiers, fans, roofs);
  }

  // floodlight posts with glow
  const glowTex = canvasTex(
    64,
    64,
    (g) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, "rgba(255,255,255,1)");
      r.addColorStop(0.25, "rgba(255,230,190,0.55)");
      r.addColorStop(1, "rgba(255,200,140,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    },
    false
  );
  {
    const posts: THREE.Matrix4[] = [];
    const glow: number[] = [];
    for (let i = 0; i < N; i += 9)
      for (const sd of [-1, 1]) {
        const p = at(i).clone().addScaledVector(leftOf(tan(i)), sd * (WALL + 3));
        posts.push(new THREE.Matrix4().makeTranslation(p.x, 6, p.z));
        glow.push(p.x, 12.2, p.z);
      }
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 12, 0.3), new THREE.MeshStandardMaterial({ color: 0x2b2b31 }), posts.length);
    posts.forEach((mm, k) => pm.setMatrixAt(k, mm));
    const gg = new THREE.BufferGeometry();
    gg.setAttribute("position", new THREE.Float32BufferAttribute(glow, 3));
    const gp = new THREE.Points(gg, new THREE.PointsMaterial({ map: glowTex, size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffe0b8 }));
    scene.add(pm, gp);
  }

  // trees, away from the track
  {
    const pts: THREE.Vector3[] = [];
    const far = WALL + 22;
    let seed = 77;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 2400 && pts.length < 650; k++) {
      const x = bounds.minX - cx - 220 + rnd() * (bounds.maxX - bounds.minX + 440);
      const z = -(bounds.minY - cy - 220 + rnd() * (bounds.maxY - bounds.minY + 440));
      let ok = true;
      for (let i = 0; i < N && ok; i += 3) if ((P[i].x - x) ** 2 + (P[i].z - z) ** 2 < far * far) ok = false;
      if (ok) pts.push(new THREE.Vector3(x, 0, z));
    }
    const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshStandardMaterial({ color: 0x1f3322, roughness: 0.95, flatShading: true }), pts.length);
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.3, 1, 5), new THREE.MeshStandardMaterial({ color: 0x3a2a20 }), pts.length);
    pts.forEach((p, k) => {
      const h = 7 + rnd() * 9;
      const r = 2 + rnd() * 2;
      crowns.setMatrixAt(k, new THREE.Matrix4().compose(p.clone().setY(2 + h / 2), new THREE.Quaternion(), new THREE.Vector3(r, h, r)));
      trunks.setMatrixAt(k, new THREE.Matrix4().compose(p.clone().setY(1.2), new THREE.Quaternion(), new THREE.Vector3(1, 2.4, 1)));
    });
    crowns.castShadow = true;
    scene.add(crowns, trunks);
  }
  // distant hills (silhouettes, unfogged)
  {
    const mat = new THREE.MeshBasicMaterial({ color: 0x2a1e2c, fog: false });
    const R = span * 0.8 + 1400;
    for (let k = 0; k < 46; k++) {
      const a = (k / 46) * Math.PI * 2 + Math.sin(k * 7.3) * 0.05;
      const h = 120 + Math.abs(Math.sin(k * 2.1)) * 260;
      const m = new THREE.Mesh(new THREE.ConeGeometry(260 + Math.abs(Math.cos(k * 3.7)) * 220, h, 5), mat);
      m.position.set(Math.cos(a) * R, h / 2 - 20, Math.sin(a) * R);
      m.rotation.y = k;
      scene.add(m);
    }
  }

  // braking boards (3·2·1), DRS boards and corner signs
  {
    const boardTex = (text: string, red = false) =>
      canvasTex(
        128,
        160,
        (g) => {
          g.fillStyle = red ? "#c8000a" : "#f5f3ef";
          g.fillRect(0, 0, 128, 160);
          g.strokeStyle = "#141417";
          g.lineWidth = 8;
          g.strokeRect(4, 4, 120, 152);
          g.fillStyle = red ? "#f5f3ef" : "#141417";
          g.font = "900 96px system-ui, sans-serif";
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(text, 64, 84);
        },
        false
      );
    const tex: Record<string, THREE.Texture> = { "3": boardTex("3"), "2": boardTex("2"), "1": boardTex("1", true) };
    const post = new THREE.MeshStandardMaterial({ color: 0x2b2b31 });
    const placeBoard = (i: number, t: THREE.Texture, side: number, w = 1.6, h = 2) => {
      const tt = tan(i);
      const p = at(i).clone().addScaledVector(leftOf(tt), side * (W / 2 + KERB + 2.2));
      const g = new THREE.Group();
      const board = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
      board.position.y = 1.7 + h / 2;
      g.add(board);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.7, 0.12), post);
      pole.position.y = 0.85;
      g.add(pole);
      g.position.copy(p);
      g.rotation.y = Math.atan2(-tt.x, -tt.z);
      scene.add(g);
    };
    for (let i = 1; i < N; i++) {
      if (samples[i].brake > 0 && samples[i - 1].brake === 0) {
        let dir = 0;
        for (let k = 0; k < 30 && !dir; k++) if (Math.abs(turnAt(i + k)) > 0.025) dir = Math.sign(turnAt(i + k));
        const side = dir > 0 ? -1 : 1;
        placeBoard(i - 15, tex["3"], side);
        placeBoard(i - 10, tex["2"], side);
        placeBoard(i - 5, tex["1"], side);
      }
    }
    const drsTex = canvasTex(
      256,
      128,
      (g) => {
        g.fillStyle = "#141417";
        g.fillRect(0, 0, 256, 128);
        g.fillStyle = "#22c55e";
        g.font = "900 70px system-ui, sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("DRS", 128, 56);
        g.font = "700 22px system-ui, sans-serif";
        g.fillStyle = "#f5f3ef";
        g.fillText("ZONE", 128, 104);
      },
      false
    );
    for (const [z0] of opts.drsZones) {
      const i = Math.round(z0 / STEP);
      placeBoard(i, drsTex, 1, 2.6, 1.3);
      placeBoard(i, drsTex, -1, 2.6, 1.3);
      const tt = tan(i);
      const line = new THREE.Mesh(new THREE.PlaneGeometry(W - 1, 0.3), new THREE.MeshBasicMaterial({ color: 0xeeebe4 }));
      line.rotation.x = -Math.PI / 2;
      line.rotation.z = Math.atan2(tt.x, tt.z);
      line.position.copy(at(i)).setY(0.034);
      scene.add(line);
    }
    for (const c of lap.corners) {
      const t = canvasTex(
        256,
        128,
        (g) => {
          g.fillStyle = "#141417";
          g.fillRect(0, 0, 256, 128);
          g.fillStyle = "#c8000a";
          g.fillRect(0, 0, 12, 128);
          g.fillStyle = "#f5f3ef";
          g.font = "900 72px system-ui, sans-serif";
          g.textBaseline = "middle";
          g.fillText(c.name, 32, 52);
          g.font = "600 26px system-ui, sans-serif";
          g.fillStyle = "#a7a7b0";
          g.fillText(`${Math.round(c.minSpeed)} KM/H`, 34, 102);
        },
        false
      );
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
      const i = Math.round(c.d / STEP);
      const side = turnAt(i) > 0 ? -1 : 1;
      sp.position.copy(at(i).clone().addScaledVector(leftOf(tan(i)), side * (WALL - 1))).setY(7.2);
      sp.scale.set(8, 4, 1);
      scene.add(sp);
    }
  }

  // ---------- cars ----------
  const player = createCar();
  const ghost = createCar({ ghost: true });
  scene.add(player.group, ghost.group);
  let ghostMat: THREE.MeshStandardMaterial | null = null;
  ghost.group.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!ghostMat && m && m.transparent) ghostMat = m;
  });

  // ---------- particles: sparks and tyre smoke ----------
  const makeParticles = (K: number, additive: boolean) => {
    const pos = new Float32Array(K * 3);
    const vel = new Float32Array(K * 3);
    const col = new Float32Array(K * 3);
    const size = new Float32Array(K);
    const alpha = new Float32Array(K);
    const life = new Float32Array(K);
    const max = new Float32Array(K).fill(1);
    const grow = new Float32Array(K);
    const base = new Float32Array(K * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: 400 } },
      vertexShader: `attribute vec3 aColor; attribute float aSize; attribute float aAlpha; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC = aColor; vA = aAlpha; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = aSize * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, ${additive ? "0.1" : "0.0"}, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC, a); }`,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    let head = 0;
    return {
      mat,
      emit(p: THREE.Vector3, v: THREE.Vector3, l: number, s0: number, s1: number, c: THREE.Color) {
        const k = head;
        head = (head + 1) % K;
        pos.set([p.x, p.y, p.z], k * 3);
        vel.set([v.x, v.y, v.z], k * 3);
        base.set([c.r, c.g, c.b], k * 3);
        life[k] = l;
        max[k] = l;
        size[k] = s0;
        grow[k] = (s1 - s0) / l;
      },
      update(dt: number, gravity: number, drag: number, fade: (t: number) => [number, number]) {
        for (let k = 0; k < K; k++) {
          if (life[k] <= 0) {
            alpha[k] = 0;
            continue;
          }
          life[k] -= dt;
          const t = 1 - Math.max(0, life[k]) / max[k];
          vel[k * 3 + 1] -= gravity * dt;
          const dd = Math.exp(-drag * dt);
          vel[k * 3] *= dd;
          vel[k * 3 + 2] *= dd;
          if (!additive) vel[k * 3 + 1] *= dd;
          pos[k * 3] += vel[k * 3] * dt;
          pos[k * 3 + 1] += vel[k * 3 + 1] * dt;
          pos[k * 3 + 2] += vel[k * 3 + 2] * dt;
          if (pos[k * 3 + 1] < 0.03) {
            pos[k * 3 + 1] = 0.03;
            vel[k * 3 + 1] *= -0.35;
          }
          size[k] += grow[k] * dt;
          const [a, hot] = fade(t);
          alpha[k] = a;
          col[k * 3] = base[k * 3];
          col[k * 3 + 1] = base[k * 3 + 1] * hot;
          col[k * 3 + 2] = base[k * 3 + 2] * hot * hot;
        }
        (["position", "aColor", "aSize", "aAlpha"] as const).forEach((n) => (g.attributes[n].needsUpdate = true));
      },
    };
  };
  const sparks = makeParticles(260, true);
  const smoke = makeParticles(140, false);
  const SPARK = new THREE.Color(1, 0.85, 0.6);
  const SMOKE = new THREE.Color(0.75, 0.74, 0.74);
  const DUST = new THREE.Color(0.62, 0.52, 0.4);

  // ---------- speed lines (camera space) ----------
  const LINES = 70;
  const streakMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.012, 2.6), streakMat, LINES);
  streaks.frustumCulled = false;
  const streakData = Array.from({ length: LINES }, () => {
    const a = Math.random() * Math.PI * 2;
    const r = 1.4 + Math.random() * 3.2;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.65, z: -4 - Math.random() * 40 };
  });
  camera.add(streaks);

  // ---------- TV cameras: trackside, on the outside of the coming corner ----------
  const tvCams: THREE.Vector3[] = [];
  for (let i = 0; i < N; i += 42) {
    let d = 0;
    for (let k = 0; k < 20 && !d; k++) if (Math.abs(turnAt(i + k)) > 0.02) d = Math.sign(turnAt(i + k));
    const side = d > 0 ? -1 : 1;
    tvCams.push(at(i).clone().addScaledVector(leftOf(tan(i)), side * (WALL + 10)).setY(9 + (i % 3) * 2.5));
  }
  let tvIdx = 0;

  // ---------- animation state ----------
  let mode: CamMode = "chase";
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  let first = true;
  let time = 0;
  let lastV = 0;
  let pitch = 0;
  let roll = 0;
  let lastFlash = 0;
  let wideSide = 0;
  let heat = 0;
  let drsOpen = 0;
  let burst = 0;
  const tmp = new THREE.Vector3();
  const mtx = new THREE.Matrix4();

  function placeCar(c: ReturnType<typeof createCar>, s: number, extra: number) {
    const p = pose(s, extra);
    c.group.position.copy(p.pos);
    c.group.lookAt(p.pos.clone().add(p.t));
    return p;
  }

  function render(st: RaceState) {
    const dt = Math.min(0.05, Math.max(0.001, st.dt));
    time += dt;
    const accel = (st.v - lastV) / dt;
    lastV = st.v;
    const kmh = st.v * 3.6;
    const speedK = Math.min(1, st.v / 90);
    const running = st.phase === "running";

    // manual steering places the car where the player put it; otherwise it rides the
    // racing line and, when it runs wide, slides to the outside of the corner and rejoins
    const manual = st.lat !== undefined;
    if (st.flash > lastFlash + 0.5) wideSide = turnAt(Math.floor(st.s / STEP)) > 0 ? -1 : 1;
    lastFlash = st.flash;
    const wideAmt = !manual && st.flash > 0 ? Math.sin(Math.PI * Math.min(1, 1 - st.flash / 1.2)) : 0;
    const extra = manual ? st.lat! - latAt(st.s) : wideSide * wideAmt * (W / 2 + 4);

    // ---- player car
    const pf = placeCar(player, st.s, extra);
    const i = pf.i;
    const curv = turnAt(i) / 20; // rad per metre, + = left
    pitch += (-accel / 600 - pitch) * Math.min(1, dt * 6);
    roll += (-curv * st.v * st.v * 0.00045 - roll) * Math.min(1, dt * 5);
    player.group.rotateX(Math.max(-0.025, Math.min(0.025, pitch)));
    player.group.rotateZ(Math.max(-0.03, Math.min(0.03, roll)));
    if (wideAmt > 0) player.group.rotateY(wideSide * 0.4 * wideAmt);
    if (manual) player.group.rotateY(st.yaw ?? 0);
    const steer = manual
      ? (st.steer ?? 0) * 0.35
      : Math.max(-0.35, Math.min(0.35, Math.atan(3.6 * curv) * 1.6 - (wideAmt > 0 ? wideSide * 0.25 * wideAmt : 0)));
    player.steer.forEach((g) => (g.rotation.y = steer));
    player.spin.forEach((w) => (w.rotation.x += (st.v * dt) / player.wheelRadius));
    heat = Math.min(1, Math.max(0, heat + (st.brake * (st.v / 60) * 1.8 - 0.55) * dt));
    player.brakeGlow.opacity = heat * 0.9;
    player.rainLight.color.setHex(st.brake > 0.2 || Math.floor(time * 6) % 2 === 0 ? 0xff1a10 : 0x330000);
    drsOpen += ((st.drs ? 1 : 0) - drsOpen) * Math.min(1, dt * 12);
    player.drsFlap.rotation.x = -0.5 * drsOpen;

    // ---- ghost
    const showGhost = st.phase !== "idle";
    ghost.group.visible = showGhost;
    if (showGhost) {
      const gp = placeCar(ghost, st.ghostS, 0);
      const gc = turnAt(gp.i) / 20;
      ghost.steer.forEach((g) => (g.rotation.y = Math.max(-0.35, Math.min(0.35, Math.atan(3.6 * gc) * 1.6))));
      ghost.spin.forEach((w) => (w.rotation.x += ((samples[gp.i].speed / 3.6) * dt) / ghost.wheelRadius));
      // fade the ghost when it overlaps the player so neither hides the other
      const d = gp.pos.distanceTo(pf.pos);
      if (ghostMat) (ghostMat as THREE.MeshStandardMaterial).opacity = d < 6 ? 0.08 + d * 0.023 : 0.22;
    }

    // ---- particles
    const fwd = pf.t;
    if (running && !opts.reducedMotion) {
      burst = Math.max(0, burst - dt);
      if (Math.random() < dt * 0.8) burst = 0.25 + Math.random() * 0.3; // kerbs and bumps
      const rate = (st.v > 68 ? (st.v - 68) * 9 : 0) * (burst > 0 ? 4 : 0.5) + (accel < -30 && st.v > 55 ? 90 : 0);
      let n = rate * dt;
      while (n > 0 && (n >= 1 || Math.random() < n)) {
        n -= 1;
        const side = Math.random() < 0.5 ? -1 : 1;
        player.group.localToWorld(tmp.set(side * (0.1 + Math.random() * 0.5), 0.04, -1.2 - Math.random() * 0.9));
        const v = fwd.clone().multiplyScalar(st.v * (0.55 + Math.random() * 0.3));
        v.addScaledVector(pf.l, (Math.random() - 0.5) * 6).setY(0.5 + Math.random() * 3);
        sparks.emit(tmp, v, 0.2 + Math.random() * 0.35, 0.07, 0.03, SPARK);
      }
      // lock-up puffs under heavy braking at speed, dust or smoke when running wide
      const lock = accel < -36 && st.v > 50 && Math.random() < dt * 14;
      if (lock || wideAmt > 0.05) {
        const dusty = wideAmt > 0.05 && inCorner[i];
        for (let k = 0; k < (wideAmt > 0.05 ? 3 : 1); k++) {
          const side = Math.random() < 0.5 ? -1 : 1;
          player.group.localToWorld(tmp.set(side * 0.8, 0.2, wideAmt > 0.05 ? -1.8 : 1.8));
          const v = fwd
            .clone()
            .multiplyScalar(st.v * 0.25)
            .add(new THREE.Vector3((Math.random() - 0.5) * 2, 0.6 + Math.random(), (Math.random() - 0.5) * 2));
          smoke.emit(tmp, v, 1.2 + Math.random() * 0.8, 0.6, 3.6, dusty ? DUST : SMOKE);
        }
      }
    }
    sparks.update(dt, 9.8, 1.4, (t) => [1 - t, 1 - t * 0.7]);
    smoke.update(dt, -0.4, 1.6, (t) => [0.35 * (1 - t) * Math.min(1, t * 8), 1]);

    // ---- sun + shadow camera follow the car
    sun.position.copy(pf.pos).addScaledVector(sunDir, 160);
    sun.target.position.copy(pf.pos);

    // ---- gantry lights (5 columns)
    const lit = st.phase === "countdown" ? st.lights : 0;
    gantryLights.forEach((m, k) => m.color.setHex(Math.floor(k / 2) < lit ? 0xff1a0a : 0x220404));

    // ---- cameras
    let wantPos: THREE.Vector3, wantLook: THREE.Vector3;
    let fov = 58;
    let snap = first;
    if (st.phase === "idle") {
      const a = time * 0.22;
      wantPos = pf.pos.clone().add(new THREE.Vector3(Math.cos(a) * 9.5, 2.4 + Math.sin(time * 0.3) * 0.6, Math.sin(a) * 9.5));
      wantLook = pf.pos.clone().setY(0.6);
      fov = 46;
    } else if (mode === "tv" || st.phase === "done") {
      let best = tvIdx,
        bd = tvCams[tvIdx].distanceTo(pf.pos);
      tvCams.forEach((c, k) => {
        const d = c.distanceTo(pf.pos);
        if (d < bd * 0.7) {
          bd = d;
          best = k;
        }
      });
      if (best !== tvIdx) {
        tvIdx = best;
        snap = true;
      }
      wantPos = tvCams[tvIdx].clone();
      wantLook = pf.pos.clone().addScaledVector(fwd, st.v * 0.08).setY(0.6);
      fov = Math.max(6, Math.min(48, (2 * Math.atan(9 / bd) * 180) / Math.PI));
    } else if (mode === "tcam") {
      wantPos = pf.pos.clone().addScaledVector(fwd, -0.42).setY(1.22);
      wantLook = pose(st.s + 45, extra).pos.setY(0.85);
      fov = 62 + (opts.reducedMotion ? 0 : speedK * 8);
      snap = snap || running;
    } else {
      wantPos = pf.pos.clone().addScaledVector(fwd, -7.4 + speedK * 1.1).setY(2.45 - speedK * 0.35);
      wantLook = pose(st.s + 12, extra * 0.6).pos.setY(0.95);
      fov = 56 + (opts.reducedMotion ? 0 : speedK * 14);
    }
    const k = snap ? 1 : 1 - Math.pow(mode === "tv" ? 1e-6 : 3e-4, dt);
    camPos.lerp(wantPos, k);
    camLook.lerp(wantLook, snap ? 1 : Math.min(1, k * 1.6));
    camera.position.copy(camPos);
    if (!opts.reducedMotion && running) {
      const shake = st.flash * 0.35 + Math.max(0, (kmh - 260) / 100) * 0.018;
      camera.position.add(tmp.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake * 0.6, 0));
    }
    camera.lookAt(camLook);
    if (mode === "chase" && running && !opts.reducedMotion) camera.rotateZ(roll * 1.6);
    if (snap || Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = snap || mode === "tv" ? fov : camera.fov + (fov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
    first = false;

    // ---- speed lines
    const lineOn = running && !opts.reducedMotion && mode !== "tv" ? Math.max(0, Math.min(1, (kmh - 210) / 110)) : 0;
    streakMat.opacity = lineOn * 0.32;
    streaks.visible = lineOn > 0;
    if (streaks.visible) {
      streakData.forEach((d, n) => {
        d.z += st.v * dt * 1.3;
        if (d.z > 1) d.z = -40 - Math.random() * 8;
        streaks.setMatrixAt(n, mtx.makeTranslation(d.x, d.y, d.z));
      });
      streaks.instanceMatrix.needsUpdate = true;
    }

    renderer.render(scene, camera);
  }

  return {
    render,
    resize(w: number, h: number) {
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const ph = h * renderer.getPixelRatio();
      sparks.mat.uniforms.uScale.value = ph * 0.9;
      smoke.mat.uniforms.uScale.value = ph * 0.9;
    },
    /** cycle chase → T-cam → TV */
    toggleCamera(): CamMode {
      mode = CAM_ORDER[(CAM_ORDER.indexOf(mode) + 1) % CAM_ORDER.length];
      first = true;
      return mode;
    },
    dispose() {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
          (x as THREE.MeshBasicMaterial).map?.dispose();
          x.dispose();
        });
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
