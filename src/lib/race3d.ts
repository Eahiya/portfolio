// 3D view for the Hot Lap game. Physics stay in DriveGame (1-D along the
// racing line, auto-steer); this module only draws the world from that state.
// Units are metres. Front of the car = +Z in its local space.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { Lap } from "./telemetry";

export type RaceState = {
  s: number; // player distance (m)
  v: number; // player speed (m/s)
  ghostS: number; // ghost distance (m)
  flash: number; // >0 while running wide (seconds left)
  phase: "idle" | "countdown" | "running" | "done";
  lights: number; // countdown lights lit (0-3)
  dt: number;
};

const W = 13; // track width
const KERB = 1.6;
const RUNOFF = 11;

export function createRace(canvas: HTMLCanvasElement, lap: Lap, opts: { reducedMotion: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x17141a, 0.0019);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 4000);

  // sky: dusk gradient with a red glow at the horizon
  {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(3000, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vP;
          void main(){
            float h = vP.y;
            vec3 top = vec3(0.04,0.04,0.055);
            vec3 hor = vec3(0.32,0.07,0.06);
            vec3 low = vec3(0.06,0.055,0.065);
            vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h*3.2,0.0,1.0),0.6)) : mix(hor, low, clamp(-h*8.0,0.0,1.0));
            gl_FragColor = vec4(c,1.0);
          }`,
      })
    );
    scene.add(sky);
  }

  scene.add(new THREE.HemisphereLight(0xc9cdd8, 0x1a1a1e, 0.9));
  const sun = new THREE.DirectionalLight(0xffe4d2, 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 300 });
  sun.shadow.bias = -0.0005;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);

  // ---------- track geometry ----------
  const { samples, bounds } = lap;
  const N = samples.length;
  const STEP = lap.length / N;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const P = samples.map((s) => new THREE.Vector3(s.x - cx, 0, -(s.y - cy)));
  const at = (i: number) => P[((i % N) + N) % N];
  const T = P.map((_, i) => at(i + 1).clone().sub(at(i - 1)).normalize());
  const tan = (i: number) => T[((i % N) + N) % N];
  const leftOf = (t: THREE.Vector3) => new THREE.Vector3(t.z, 0, -t.x);
  // signed turn per sample (+ = left)
  const turn = P.map((_, i) => {
    const a = tan(i - 2),
      b = tan(i + 2);
    return -(a.x * b.z - a.z * b.x);
  });
  const turnAt = (i: number) => turn[((i % N) + N) % N];
  const inCorner = P.map((_, i) => {
    for (let k = -3; k <= 3; k++) if (Math.abs(turnAt(i + k)) > 0.025) return true;
    return false;
  });

  /** Interpolated frame at distance s with lateral offset (m, + = left). */
  const frame = (s: number, lat = 0) => {
    const f = (((s / STEP) % N) + N) % N;
    const i = Math.floor(f);
    const k = f - i;
    const pos = at(i).clone().lerp(at(i + 1), k);
    const t = tan(i).clone().lerp(tan(i + 1), k).normalize();
    const l = leftOf(t);
    pos.addScaledVector(l, lat);
    return { pos, t, l, i };
  };

  /** A strip between two lateral offsets, one quad per sample, coloured per sample. */
  const strip = (a: number, b: number, y: number, colour: (i: number) => THREE.Color | null, opts: { h?: number } = {}) => {
    const pos: number[] = [];
    const col: number[] = [];
    for (let i = 0; i < N; i++) {
      const c = colour(i);
      if (!c) continue;
      const p0 = at(i),
        p1 = at(i + 1);
      const l0 = leftOf(tan(i)),
        l1 = leftOf(tan(i + 1));
      const A0 = p0.clone().addScaledVector(l0, a),
        B0 = p0.clone().addScaledVector(l0, b);
      const A1 = p1.clone().addScaledVector(l1, a),
        B1 = p1.clone().addScaledVector(l1, b);
      const h = opts.h ?? 0;
      // flat strip, or a vertical wall when h > 0 (a === b)
      const quad = h
        ? [A0.setY(y), A1.clone().setY(y), A0.clone().setY(y + h), A1.clone().setY(y), A1.clone().setY(y + h), A0.clone().setY(y + h)]
        : [A0.setY(y), B0.setY(y), A1.setY(y), B0.clone(), B1.setY(y), A1.clone()];
      for (const q of quad) {
        pos.push(q.x, q.y, q.z);
        col.push(c.r, c.g, c.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  // ground
  {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.MeshStandardMaterial({ color: 0x141417, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    scene.add(ground);
  }

  const C = (hex: number) => new THREE.Color(hex);
  const asphalt = C(0x2e2e34);
  const brakeTint = C(0x5a1f22);
  let seed = 13;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // asphalt, with the ghost's braking zones faintly tinted and per-slab grain for a sense of speed
  strip(-W / 2, W / 2, 0.02, (i) => {
    const c = asphalt.clone().multiplyScalar(0.9 + rnd() * 0.2);
    if (samples[i].brake > 0) c.lerp(brakeTint, 0.55);
    return c;
  });
  // white edge lines
  for (const side of [-1, 1]) strip(side * (W / 2 - 0.5), side * (W / 2 - 0.2), 0.03, () => C(0xe9e7e2));
  // kerbs: red/white at corners
  for (const side of [-1, 1])
    strip(side * (W / 2), side * (W / 2 + KERB), 0.06, (i) => (inCorner[i] ? (i % 2 ? C(0xd40000) : C(0xf2f0ea)) : null));
  // run-off
  for (const side of [-1, 1]) strip(side * (W / 2 + (side > 0 ? 0 : 0)), side * (W / 2 + RUNOFF), 0.0, (i) => (inCorner[i] ? C(0x3a352d) : C(0x1d1d22)));
  // barriers: red/white panels at corners, dark elsewhere, with a white top rail
  for (const side of [-1, 1]) {
    const o = side * (W / 2 + RUNOFF);
    strip(o, o, 0, (i) => (inCorner[i] ? (Math.floor(i / 2) % 2 ? C(0xd40000) : C(0xe9e7e2)) : C(0x2a2a30)), { h: 1.1 });
    strip(o, o, 1.1, () => C(0xf5f3ef), { h: 0.12 });
  }

  // start / finish: chequered line + gantry with five start lights
  const gantryLights: THREE.Mesh[] = [];
  {
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 16;
    const g = cv.getContext("2d")!;
    for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) {
      g.fillStyle = (x + y) % 2 ? "#141417" : "#f5f3ef";
      g.fillRect(x * 8, y * 8, 8, 8);
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const f = frame(0);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    line.rotation.x = -Math.PI / 2;
    line.rotation.z = Math.atan2(f.t.x, f.t.z);
    line.position.copy(f.pos).setY(0.04);
    line.receiveShadow = true;
    scene.add(line);

    const gantry = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1b20, roughness: 0.6, metalness: 0.4 });
    for (const x of [-(W / 2 + 2), W / 2 + 2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8, 0.6), dark);
      post.position.set(x, 4, 0);
      post.castShadow = true;
      gantry.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W + 5, 1.6, 0.8), dark);
    beam.position.set(0, 7.6, 0);
    gantry.add(beam);
    for (let k = 0; k < 5; k++)
      for (const y of [7.95, 7.25]) {
        const l = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), new THREE.MeshBasicMaterial({ color: 0x2a0606 }));
        l.position.set(-2.4 + k * 1.2, y, -0.41);
        l.rotation.y = Math.PI;
        gantry.add(l);
        gantryLights.push(l);
      }
    // 30 m past the line so the chase cam sees the lights during the countdown
    const gf = frame(30);
    gantry.position.copy(gf.pos);
    gantry.lookAt(gantry.position.clone().add(gf.t));
    scene.add(gantry);
  }

  // floodlight posts on both sides (motion parallax)
  {
    const posts: THREE.Matrix4[] = [];
    const caps: THREE.Matrix4[] = [];
    for (let i = 0; i < N; i += 7)
      for (const side of [-1, 1]) {
        const p = at(i).clone().addScaledVector(leftOf(tan(i)), side * (W / 2 + RUNOFF + 3));
        posts.push(new THREE.Matrix4().makeTranslation(p.x, 4, p.z));
        caps.push(new THREE.Matrix4().makeTranslation(p.x, 8.1, p.z));
      }
    const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 8, 0.25), new THREE.MeshStandardMaterial({ color: 0x2b2b31 }), posts.length);
    const cm = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.35, 0.5), new THREE.MeshBasicMaterial({ color: 0xffe2b8 }), caps.length);
    posts.forEach((m, k) => pm.setMatrixAt(k, m));
    caps.forEach((m, k) => cm.setMatrixAt(k, m));
    scene.add(pm, cm);
  }

  // braking countdown boards (3·2·1) before each of the ghost's braking points, and corner signs
  {
    const boardTex = (label: string, red = false) => {
      const cv = document.createElement("canvas");
      cv.width = 128;
      cv.height = 160;
      const g = cv.getContext("2d")!;
      g.fillStyle = red ? "#d40000" : "#f5f3ef";
      g.fillRect(0, 0, 128, 160);
      g.strokeStyle = "#141417";
      g.lineWidth = 8;
      g.strokeRect(4, 4, 120, 152);
      g.fillStyle = red ? "#f5f3ef" : "#141417";
      g.font = "900 96px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(label, 64, 84);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const tex = { "3": boardTex("3"), "2": boardTex("2"), "1": boardTex("1", true) };
    const post = new THREE.MeshStandardMaterial({ color: 0x2b2b31 });
    const placeBoard = (i: number, label: "3" | "2" | "1", side: number) => {
      const t = tan(i);
      const p = at(i).clone().addScaledVector(leftOf(t), side * (W / 2 + KERB + 2.5));
      const g = new THREE.Group();
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2), new THREE.MeshBasicMaterial({ map: tex[label] }));
      board.position.y = 2.6;
      g.add(board);
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), post);
      pole.position.y = 0.8;
      g.add(pole);
      g.position.copy(p);
      g.rotation.y = Math.atan2(-t.x, -t.z);
      scene.add(g);
    };
    for (let i = 1; i < N; i++) {
      if (samples[i].brake > 0 && samples[i - 1].brake === 0) {
        // boards go on the outside of the coming corner
        let dir = 0;
        for (let k = 0; k < 30 && !dir; k++) if (Math.abs(turnAt(i + k)) > 0.025) dir = Math.sign(turnAt(i + k));
        const side = dir > 0 ? -1 : 1;
        placeBoard(i - 15, "3", side);
        placeBoard(i - 10, "2", side);
        placeBoard(i - 5, "1", side);
      }
    }
    for (const c of lap.corners) {
      const cv = document.createElement("canvas");
      cv.width = 256;
      cv.height = 128;
      const g = cv.getContext("2d")!;
      g.fillStyle = "#141417";
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = "#d40000";
      g.fillRect(0, 0, 12, 128);
      g.fillStyle = "#f5f3ef";
      g.font = "900 72px system-ui, sans-serif";
      g.textBaseline = "middle";
      g.fillText(c.name, 32, 52);
      g.font = "600 26px system-ui, sans-serif";
      g.fillStyle = "#a7a7b0";
      g.fillText(`${Math.round(c.minSpeed)} KM/H`, 34, 102);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t }));
      const i = Math.round(c.d / STEP);
      const side = turnAt(i) > 0 ? -1 : 1;
      sp.position.copy(at(i).clone().addScaledVector(leftOf(tan(i)), side * (W / 2 + RUNOFF + 1))).setY(5.5);
      sp.scale.set(8, 4, 1);
      scene.add(sp);
    }
  }

  // ---------- cars ----------
  const makeCar = (ghost: boolean) => {
    const car = new THREE.Group();
    const mats = ghost
      ? (() => {
          const m = new THREE.MeshStandardMaterial({ color: 0xf5f3ef, transparent: true, opacity: 0.28, depthWrite: false, emissive: 0x666666 });
          return { red: m, black: m, white: m, rain: m };
        })()
      : {
          red: new THREE.MeshPhysicalMaterial({ color: 0xd40000, roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }),
          black: new THREE.MeshStandardMaterial({ color: 0x141417, roughness: 0.6 }),
          white: new THREE.MeshStandardMaterial({ color: 0xf5f3ef, roughness: 0.5 }),
          rain: new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
        };
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      mesh.castShadow = !ghost;
      car.add(mesh);
      return mesh;
    };
    box(0.24, 0.12, 1.1, mats.red, 0, 0.16, 0);
    box(0.12, 0.08, 0.5, mats.red, 0, 0.13, 0.75);
    box(0.46, 0.13, 0.45, mats.red, 0, 0.15, -0.08);
    box(0.16, 0.16, 0.3, mats.black, 0, 0.26, -0.05);
    box(0.72, 0.025, 0.14, mats.black, 0, 0.06, 0.98);
    box(0.74, 0.02, 0.1, mats.white, 0, 0.09, 1.0);
    box(0.58, 0.14, 0.05, mats.black, 0, 0.42, -0.62);
    box(0.02, 0.3, 0.2, mats.red, 0.29, 0.32, -0.6);
    box(0.02, 0.3, 0.2, mats.red, -0.29, 0.32, -0.6);
    box(0.06, 0.24, 0.06, mats.black, 0, 0.3, -0.52);
    const rain = box(0.08, 0.05, 0.02, mats.rain, 0, 0.2, -0.66);
    // halo
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 24, Math.PI), mats.black);
    halo.position.set(0, 0.33, 0.05);
    halo.rotation.set(-Math.PI / 2, 0, 0);
    car.add(halo);
    const wheels: THREE.Group[] = [];
    const wheelGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.16, 24);
    for (const [x, z, r] of [
      [0.33, 0.5, 0.13],
      [-0.33, 0.5, 0.13],
      [0.34, -0.45, 0.15],
      [-0.34, -0.45, 0.15],
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, r, z);
      const w = new THREE.Mesh(wheelGeo, mats.black);
      w.rotation.z = Math.PI / 2;
      w.scale.set(r / 0.15, 1, r / 0.15);
      w.castShadow = !ghost;
      pivot.add(w);
      // rim stripe so the spin reads
      if (!ghost) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, r * 1.4), mats.white);
        pivot.add(s);
      }
      car.add(pivot);
      wheels.push(pivot);
    }
    car.scale.setScalar(4.3); // ≈ 5.6 m long
    scene.add(car);
    return { car, wheels, rain };
  };
  const player = makeCar(false);
  const ghost = makeCar(true);

  // ---------- camera + animation ----------
  let mode: "chase" | "onboard" = "chase";
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  let first = true;
  let time = 0;
  let lastV = 0;
  let pitch = 0;
  let lastFlash = 0;
  let wideSide = 0;

  function render(st: RaceState) {
    const dt = Math.max(0.001, st.dt);
    time += dt;

    // running wide: slide toward the outside of the corner, then recover
    if (st.flash > lastFlash + 0.5) {
      const i = Math.floor(st.s / STEP);
      wideSide = turnAt(i) > 0 ? -1 : 1;
    }
    lastFlash = st.flash;
    const wideAmt = st.flash > 0 ? Math.sin(Math.PI * Math.min(1, 1 - st.flash / 1.2)) : 0;
    const lat = -1.6 + wideSide * wideAmt * (W / 2 + 3);

    const pf = frame(st.s, lat);
    player.car.position.copy(pf.pos);
    player.car.lookAt(pf.pos.clone().add(pf.t));
    const accel = (st.v - lastV) / dt;
    lastV = st.v;
    pitch += ((-accel / 400) - pitch) * Math.min(1, dt * 6);
    player.car.rotateX(Math.max(-0.03, Math.min(0.03, pitch)));
    if (wideAmt > 0) player.car.rotateY(wideSide * 0.35 * wideAmt);
    for (const w of player.wheels) w.rotation.x += (st.v * dt) / (0.15 * 4.3);
    player.rain.visible = Math.floor(time * 8) % 2 === 0 || accel < -15;

    const showGhost = st.phase !== "idle";
    ghost.car.visible = showGhost;
    if (showGhost) {
      const gf = frame(st.ghostS, 1.6);
      ghost.car.position.copy(gf.pos);
      ghost.car.lookAt(gf.pos.clone().add(gf.t));
    }

    // sun + shadow camera follow the car
    sun.position.copy(pf.pos).add(new THREE.Vector3(60, 110, 40));
    sun.target.position.copy(pf.pos);

    // gantry lights
    const lit = st.phase === "countdown" ? Math.ceil((st.lights / 3) * 5) : 0;
    gantryLights.forEach((l, k) => ((l.material as THREE.MeshBasicMaterial).color.setHex(Math.floor(k / 2) < lit ? 0xff1a0a : 0x2a0606)));

    // cameras
    let wantPos: THREE.Vector3, wantLook: THREE.Vector3;
    const speedK = Math.min(1, st.v / 90);
    if (st.phase === "idle" || st.phase === "done") {
      const a = time * 0.25;
      wantPos = pf.pos.clone().add(new THREE.Vector3(Math.cos(a) * 13, 3.6, Math.sin(a) * 13));
      wantLook = pf.pos.clone().setY(0.8);
    } else if (mode === "onboard") {
      // T-cam: above the airbox, looking down the nose
      wantPos = pf.pos.clone().addScaledVector(pf.t, 0.15).setY(1.78);
      wantLook = frame(st.s + 40, lat).pos.setY(0.9);
    } else {
      wantPos = pf.pos.clone().addScaledVector(pf.t, -8.6 + speedK * 1.2).setY(3.0 - speedK * 0.4);
      wantLook = frame(st.s + 14, lat * 0.5).pos.setY(1.1);
    }
    const k = first ? 1 : 1 - Math.pow(mode === "onboard" && st.phase === "running" ? 1e-9 : 2e-4, dt);
    first = false;
    camPos.lerp(wantPos, k);
    camLook.lerp(wantLook, Math.min(1, k * 1.5));
    camera.position.copy(camPos);
    if (!opts.reducedMotion && st.flash > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3, 0).multiplyScalar(st.flash));
    camera.lookAt(camLook);
    const fov = (mode === "onboard" ? 56 : 58) + (opts.reducedMotion ? 0 : speedK * (mode === "onboard" ? 10 : 16));
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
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
    },
    toggleCamera() {
      mode = mode === "chase" ? "onboard" : "chase";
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
