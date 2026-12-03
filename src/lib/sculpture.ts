// "Telemetry sculpture": the simulated lap of Circuito 13 rendered in 3D, in metres.
// A wall runs along the inside of the track; its height is the car's speed and its
// colour blends the driver inputs (white = full throttle, grey = lift, red = braking),
// with height lines every 20 km/h and labelled ones at 100 / 200 / 300 km/h.
// Around it: the detailed car from the Hot Lap, kerbs, gravel, grid boxes, brake
// boards, barriers, tyre walls and floodlights. Scroll drives a chase camera round
// the lap, then pulls out to an orbiting overview while the car keeps lapping.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createCar } from "./f1car";
import type { Lap, Sample } from "./telemetry";

const W = 13; // track width
const KERB = 1.4;
const WALL_OFF = W / 2 + 2.6; // speed wall, inside (left) of the track
const BARRIER = W / 2 + 15; // outer barrier, right of the track
const WALL_H = 160; // wall height at 340 km/h
const CAR_SCALE = 1.5; // a little larger than life so it reads from the chase cam
const CHASE_END = 0.62; // scroll fraction where the chase cam hands over

export type SculptureFrame = { sample: Sample; mode: "chase" | "overview" };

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
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < w * h; i++) {
    const n = (r() - 0.5) * amp + (r() < 0.02 ? amp * 0.8 : 0);
    img.data[i * 4] = base[0] + n;
    img.data[i * 4 + 1] = base[1] + n;
    img.data[i * 4 + 2] = base[2] + n;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

export function createSculpture(
  canvas: HTMLCanvasElement,
  lap: Lap,
  opts: { reducedMotion: boolean; onFrame?: (f: SculptureFrame) => void }
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setClearColor(0x0e0e11, 1);
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0e0e11, 0.0007);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 9000);

  scene.add(new THREE.HemisphereLight(0xb8bccf, 0x1a1414, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(400, 800, 300);
  scene.add(sun);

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
  // left normal in the XZ plane (the lap is anticlockwise, so left = inside)
  const leftOf = (t: THREE.Vector3) => new THREE.Vector3(t.z, 0, -t.x);
  const turn = P.map((_, i) => {
    const a = tan(i - 2),
      b = tan(i + 2);
    return -(a.x * b.z - a.z * b.x); // + = left
  });
  const turnAt = (i: number) => turn[wrap(i)];
  const inCorner = P.map((_, i) => {
    for (let k = -3; k <= 3; k++) if (Math.abs(turnAt(i + k)) > 0.025) return true;
    return false;
  });
  const smoothArr = (arr: number[], sigma: number) => {
    const r = Math.ceil(sigma * 3);
    const w = Array.from({ length: 2 * r + 1 }, (_, k) => Math.exp(-((k - r) ** 2) / (2 * sigma * sigma)));
    const ws = w.reduce((a, b) => a + b, 0);
    return arr.map((_, i) => w.reduce((acc, wk, k) => acc + wk * arr[wrap(i + k - r)], 0) / ws);
  };

  // racing line: outside -> apex -> outside
  const sN = smoothArr(turn, 3);
  const sW = smoothArr(turn, 11);
  const LAT = smoothArr(
    sN.map((n, i) => Math.max(-(W / 2 - 1.6), Math.min(W / 2 - 1.6, 34 * (1.7 * n - 0.9 * sW[i])))),
    2.5
  );
  const L = P.map((p, i) => p.clone().addScaledVector(leftOf(tan(i)), LAT[i]));

  // ---------- ribbons along the track ----------
  type RibbonOpts = { mat: THREE.Material; yA?: number; yB?: number; h?: number; along?: number; across?: number; filter?: (i: number) => boolean; flipU?: boolean };
  const ribbon = (a: number, b: number, o: RibbonOpts) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const yA = o.yA ?? 0;
    const yB = o.yB ?? yA;
    const along = o.along ?? 10;
    const across = o.across ?? 1;
    for (let j = 0; j < N; j++) {
      const i = wrap(j),
        n = wrap(j + 1);
      if (o.filter && !o.filter(i)) continue;
      const l0 = leftOf(tan(i)),
        l1 = leftOf(tan(n));
      const v0 = (j * STEP) / along,
        v1 = ((j + 1) * STEP) / along;
      const A0 = at(i).clone().addScaledVector(l0, a),
        A1 = at(n).clone().addScaledVector(l1, a);
      let q: (readonly [THREE.Vector3, number, number, number])[];
      if (o.h) {
        q = [
          [A0, yA, v0, 0],
          [A1, yA, v1, 0],
          [A0, yA + o.h, v0, 1],
          [A1, yA, v1, 0],
          [A1, yA + o.h, v1, 1],
          [A0, yA + o.h, v0, 1],
        ];
        for (const [p, y, u, v] of q) {
          pos.push(p.x, y, p.z);
          uv.push(o.flipU ? -u : u, v * across);
        }
      } else {
        const B0 = at(i).clone().addScaledVector(l0, b),
          B1 = at(n).clone().addScaledVector(l1, b);
        q = [
          [A0, yA, 0, v0],
          [B0, yB, 1, v0],
          [A1, yA, 0, v1],
          [B0, yB, 1, v0],
          [B1, yB, 1, v1],
          [A1, yA, 0, v1],
        ];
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
    scene.add(m);
    return m;
  };

  // ---------- ground ----------
  {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(9000, 9000),
      new THREE.MeshStandardMaterial({ color: 0x101014, roughness: 0.55, metalness: 0.35 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.3;
    scene.add(floor);
    const grid = new THREE.GridHelper(4000, 80, 0x26262d, 0x1a1a20);
    grid.position.y = -0.28;
    scene.add(grid);
  }

  // ---------- track surface ----------
  const asphaltTex = canvasTex(256, 256, (g) => {
    noise(g, 256, 256, [44, 44, 50], 22, 3);
    g.fillStyle = "rgba(0,0,0,0.12)";
    for (let k = 0; k < 14; k++) g.fillRect(0, (k * 97) % 256, 256, 1 + (k % 3));
  });
  const kerbTex = canvasTex(32, 64, (g) => {
    g.fillStyle = "#c8000a";
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = "#eeebe4";
    g.fillRect(0, 32, 32, 32);
  });
  const gravelTex = canvasTex(128, 128, (g) => noise(g, 128, 128, [86, 78, 66], 50, 9));
  const runoffTex = canvasTex(64, 64, (g) => noise(g, 64, 64, [28, 34, 31], 12, 11));

  ribbon(-W / 2, W / 2, { mat: new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide }), yA: 0.02, along: 7, across: 2 });
  // rubbered-in racing line
  {
    const pos: number[] = [];
    for (let i = 0; i < N; i++) {
      const n = wrap(i + 1);
      const l0 = leftOf(tan(i)),
        l1 = leftOf(tan(n));
      const a0 = L[i].clone().addScaledVector(l0, -1.1),
        b0 = L[i].clone().addScaledVector(l0, 1.1);
      const a1 = L[n].clone().addScaledVector(l1, -1.1),
        b1 = L[n].clone().addScaledVector(l1, 1.1);
      for (const p of [a0, b0, a1, b0, b1, a1]) pos.push(p.x, 0.03, p.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })));
  }
  // braking zones darken where the tyres lock and scrub
  ribbon(-W / 2 + 0.4, W / 2 - 0.4, {
    mat: new THREE.MeshBasicMaterial({ color: 0x1a0608, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
    yA: 0.035,
    filter: (i) => samples[i].brake > 0,
  });
  const paint = new THREE.MeshStandardMaterial({ color: 0xeeebe4, roughness: 0.6, side: THREE.DoubleSide });
  for (const sd of [-1, 1]) ribbon(sd * (W / 2 - 0.45), sd * (W / 2 - 0.15), { mat: paint, yA: 0.04 });
  const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.55, side: THREE.DoubleSide });
  for (const sd of [-1, 1]) ribbon(sd * (W / 2), sd * (W / 2 + KERB), { mat: kerbMat, yA: 0.05, yB: 0.14, along: 2.2, filter: (i) => inCorner[i] });
  // inside: short run-off up to the speed wall. Outside: gravel at corners, run-off on straights.
  const runoffMat = new THREE.MeshStandardMaterial({ map: runoffTex, roughness: 0.9, side: THREE.DoubleSide });
  const gravelMat = new THREE.MeshStandardMaterial({ map: gravelTex, roughness: 1, side: THREE.DoubleSide });
  ribbon(W / 2, WALL_OFF, { mat: runoffMat, along: 6, across: 1, filter: (i) => !inCorner[i] });
  ribbon(W / 2 + KERB, WALL_OFF, { mat: runoffMat, along: 6, across: 1, filter: (i) => inCorner[i] });
  ribbon(-W / 2 - KERB, -BARRIER, { mat: gravelMat, along: 4, across: 3, filter: (i) => inCorner[i] });
  ribbon(-W / 2, -BARRIER, { mat: runoffMat, along: 6, across: 2, filter: (i) => !inCorner[i] });

  // ---------- start / finish and the grid ----------
  {
    const chequer = canvasTex(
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
    const yaw = Math.atan2(t0.x, t0.z);
    // long side across the track
    const sf = new THREE.Mesh(new THREE.PlaneGeometry(W, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: chequer }));
    sf.rotation.y = yaw;
    sf.position.copy(at(0)).setY(0.05);
    scene.add(sf);

    // grid boxes: staggered slots behind the line, each a bracket open toward the rear
    const white = new THREE.MeshBasicMaterial({ color: 0xeeebe4 });
    const bar = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    for (let k = 0; k < 10; k++) {
      const back = 12 + k * 8;
      const i = wrap(Math.round(-back / STEP));
      const t = tan(i);
      const side = k % 2 ? -1 : 1;
      const g = new THREE.Group();
      const front = new THREE.Mesh(bar(3, 0.25), white);
      g.add(front);
      for (const sx of [-1, 1]) {
        const leg = new THREE.Mesh(bar(0.25, 1.6), white);
        leg.position.set(sx * 1.37, 0, -0.8);
        g.add(leg);
      }
      g.position.copy(at(i)).addScaledVector(leftOf(t), side * (W / 4)).setY(0.045);
      g.rotation.y = Math.atan2(t.x, t.z);
      scene.add(g);
    }
  }

  // ---------- speed wall ----------
  const wallBase = (i: number) => at(i).clone().add(leftOf(tan(i)).multiplyScalar(WALL_OFF));
  const heightAt = (i: number) => (samples[wrap(i)].speed / 340) * WALL_H;
  const GREY = new THREE.Color(0x6b6b75);
  const WHITE = new THREE.Color(0xf5f3ef);
  const RED = new THREE.Color(0xd40000);
  // blend the inputs, then soften the hand-over between them
  const raw = samples.map((s) => GREY.clone().lerp(WHITE, s.throttle / 100).lerp(RED, Math.min(1, (s.brake / 100) * 1.6)));
  const rs = smoothArr(raw.map((c) => c.r), 1.6);
  const gs = smoothArr(raw.map((c) => c.g), 1.6);
  const bs = smoothArr(raw.map((c) => c.b), 1.6);
  {
    const pos: number[] = [];
    const col: number[] = [];
    const vh: number[] = [];
    const idx: number[] = [];
    const top: THREE.Vector3[] = [];
    const topCol: number[] = [];
    for (let i = 0; i <= N; i++) {
      const b = wallBase(i);
      const h = heightAt(i);
      const k = wrap(i);
      pos.push(b.x, 0, b.z, b.x, h, b.z);
      col.push(rs[k], gs[k], bs[k], rs[k], gs[k], bs[k]);
      vh.push(0, 1);
      top.push(new THREE.Vector3(b.x, h, b.z));
      topCol.push(rs[k], gs[k], bs[k]);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("acol", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("vh", new THREE.Float32BufferAttribute(vh, 1));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uH: { value: WALL_H } },
      vertexShader: /* glsl */ `
        attribute vec3 acol; attribute float vh;
        varying vec3 vC; varying float vH; varying float vY;
        void main() {
          vC = acol; vH = vh; vY = position.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uH;
        varying vec3 vC; varying float vH; varying float vY;
        void main() {
          float kmh = vY / uH * 340.0;
          float aa = max(fwidth(kmh), 0.001);
          float d20 = abs(mod(kmh + 10.0, 20.0) - 10.0);
          float d100 = abs(mod(kmh + 50.0, 100.0) - 50.0);
          float minor = (1.0 - smoothstep(0.0, aa * 1.2, d20)) * step(4.0, kmh);
          float major = (1.0 - smoothstep(0.0, aa * 2.2, d100)) * step(50.0, kmh);
          float a = mix(0.03, 0.55, pow(vH, 1.8));
          vec3 c = vC * (0.6 + 0.5 * vH) + minor * 0.14 + major * 0.5;
          gl_FragColor = vec4(c, a + minor * 0.2 + major * 0.5);
        }`,
    });
    scene.add(new THREE.Mesh(g, mat));
    const tg = new THREE.BufferGeometry().setFromPoints(top);
    tg.setAttribute("color", new THREE.Float32BufferAttribute(topCol, 3));
    scene.add(new THREE.Line(tg, new THREE.LineBasicMaterial({ vertexColors: true })));
  }

  const fontFamily = getComputedStyle(document.body).fontFamily || "system-ui";
  const spriteTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const t = canvasTex(w, h, draw, false);
    return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false });
  };

  // height labels on the wall: 100 / 200 / 300 km/h, at four points round the lap
  {
    const mats = new Map<number, THREE.SpriteMaterial>();
    for (const level of [100, 200, 300])
      mats.set(
        level,
        spriteTex(192, 64, (g) => {
          g.font = `800 40px ${fontFamily}`;
          g.fillStyle = "#f5f3ef";
          g.textBaseline = "middle";
          g.fillText(String(level), 6, 34);
          const w = g.measureText(String(level)).width;
          g.font = `600 20px ${fontFamily}`;
          g.fillStyle = "#a7a7b0";
          g.fillText("KM/H", 14 + w, 38);
        })
      );
    for (let q = 0; q < 4; q++) {
      // the fastest point in each quarter of the lap
      let best = Math.floor((q * N) / 4);
      for (let i = best; i < ((q + 1) * N) / 4; i++) if (samples[i].speed > samples[best].speed) best = i;
      for (const level of [100, 200, 300]) {
        if (samples[best].speed < level + 12) continue;
        const sp = new THREE.Sprite(mats.get(level)!);
        const b = wallBase(best).addScaledVector(leftOf(tan(best)), -1.5);
        sp.position.set(b.x, (level / 340) * WALL_H + 3, b.z);
        sp.scale.set(15, 5, 1);
        sp.center.set(0, 0.5);
        scene.add(sp);
      }
    }
  }

  // corner apexes: a marker on the wall top and a tag with the slowest speed
  const labels: THREE.Sprite[] = [];
  for (const c of lap.corners) {
    const i = Math.round(c.d / STEP);
    const b = wallBase(i);
    const h = heightAt(i);
    const mat = spriteTex(384, 96, (g) => {
      g.fillStyle = "rgba(20,20,23,0.88)";
      g.fillRect(6, 10, 372, 76);
      g.fillStyle = "#d40000";
      g.fillRect(6, 10, 8, 76);
      g.font = `900 46px ${fontFamily}`;
      g.fillStyle = "#f5f3ef";
      g.textBaseline = "middle";
      g.fillText(c.name, 30, 50);
      const w = g.measureText(c.name).width;
      g.font = `700 30px ${fontFamily}`;
      g.fillStyle = "#a7a7b0";
      g.fillText(`·  ${Math.round(c.minSpeed)} km/h`, 42 + w, 52);
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(b.x, h + 38, b.z);
    sp.scale.set(140, 35, 1);
    scene.add(sp);
    labels.push(sp);
    const stem = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(b.x, h, b.z), new THREE.Vector3(b.x, h + 22, b.z)]),
      new THREE.LineBasicMaterial({ color: 0xd40000, transparent: true, opacity: 0.8 })
    );
    scene.add(stem);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), new THREE.MeshBasicMaterial({ color: 0xd40000 }));
    dot.position.set(b.x, h, b.z);
    scene.add(dot);
  }

  // ---------- brake boards: 150 / 100 / 50 m before each braking point ----------
  {
    const boardMat = (text: string, red: boolean) =>
      new THREE.MeshBasicMaterial({
        map: canvasTex(
          128,
          160,
          (g) => {
            g.fillStyle = red ? "#c8000a" : "#f5f3ef";
            g.fillRect(0, 0, 128, 160);
            g.strokeStyle = "#141417";
            g.lineWidth = 8;
            g.strokeRect(4, 4, 120, 152);
            g.fillStyle = red ? "#f5f3ef" : "#141417";
            g.font = `900 ${text.length > 2 ? 64 : 84}px ${fontFamily}`;
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(text, 64, 84);
          },
          false
        ),
        side: THREE.DoubleSide,
      });
    const mats: [number, THREE.MeshBasicMaterial][] = [
      [150, boardMat("150", false)],
      [100, boardMat("100", false)],
      [50, boardMat("50", true)],
    ];
    const post = new THREE.MeshStandardMaterial({ color: 0x2b2b31 });
    const boardGeo = new THREE.PlaneGeometry(1.6, 2);
    const poleGeo = new THREE.BoxGeometry(0.12, 1.7, 0.12);
    for (let i = 1; i < N; i++) {
      if (!(samples[i].brake > 0 && samples[i - 1].brake === 0)) continue;
      for (const [m, mat] of mats) {
        const j = i - Math.round(m / STEP);
        const t = tan(j);
        const g = new THREE.Group();
        const board = new THREE.Mesh(boardGeo, mat);
        board.position.y = 2.7;
        g.add(board);
        const pole = new THREE.Mesh(poleGeo, post);
        pole.position.y = 0.85;
        g.add(pole);
        g.position.copy(at(j)).addScaledVector(leftOf(t), -(W / 2 + KERB + 2.5));
        g.rotation.y = Math.atan2(-t.x, -t.z);
        scene.add(g);
      }
    }
  }

  // ---------- outer barrier, tyre walls, floodlights ----------
  {
    const boards = ["EAHIYA", "#13", "DATA · DRIVEN", "TELEMETRY", "EAHIYA", "PIT WALL", "#13", "FULL STACK"];
    const barrierTex = canvasTex(2048, 96, (g) => {
      const bw = 2048 / boards.length;
      boards.forEach((txt, k) => {
        g.fillStyle = k % 3 === 0 ? "#3a0a0c" : "#1c1c21";
        g.fillRect(k * bw, 0, bw, 96);
        g.fillStyle = k % 3 === 0 ? "#f5f3ef" : "#8a8a94";
        g.font = `900 48px ${fontFamily}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(txt, k * bw + bw / 2, 50);
      });
    });
    ribbon(-BARRIER, 0, { mat: new THREE.MeshStandardMaterial({ map: barrierTex, roughness: 0.7, side: THREE.DoubleSide }), h: 1.1, along: 180, flipU: true });
    ribbon(-BARRIER, 0, { mat: new THREE.MeshStandardMaterial({ color: 0xc9c9cf, roughness: 0.3, metalness: 0.8, side: THREE.DoubleSide }), h: 0.12, yA: 1.1 });

    // tyre walls in front of the barrier at the corners: three high, with a red/white belt
    const tyrePts: THREE.Vector3[] = [];
    let acc = 0;
    for (let i = 0; i < N; i++) {
      acc += STEP;
      if (!inCorner[i]) continue;
      for (; acc >= 0.8; acc -= 0.8) tyrePts.push(at(i).clone().addScaledVector(leftOf(tan(i)), -(BARRIER - 0.6)));
    }
    const tyres = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.95 }),
      tyrePts.length * 3
    );
    const m4 = new THREE.Matrix4();
    tyrePts.forEach((p, k) => {
      for (let r = 0; r < 3; r++) tyres.setMatrixAt(k * 3 + r, m4.makeTranslation(p.x, 0.13 + r * 0.25, p.z));
    });
    scene.add(tyres);
    const beltTex = canvasTex(64, 16, (g) => {
      g.fillStyle = "#c8000a";
      g.fillRect(0, 0, 32, 16);
      g.fillStyle = "#eeebe4";
      g.fillRect(32, 0, 32, 16);
    });
    ribbon(-(BARRIER - 1.0), 0, { mat: new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.6, side: THREE.DoubleSide }), h: 0.8, along: 3, filter: (i) => inCorner[i] });

    // floodlights outside the barrier
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3a42, roughness: 0.5, metalness: 0.6 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff6e8 });
    const glowMat = new THREE.SpriteMaterial({
      map: canvasTex(
        64,
        64,
        (g) => {
          const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
          grd.addColorStop(0, "rgba(255,246,232,0.9)");
          grd.addColorStop(0.3, "rgba(255,236,210,0.25)");
          grd.addColorStop(1, "rgba(255,236,210,0)");
          g.fillStyle = grd;
          g.fillRect(0, 0, 64, 64);
        },
        false
      ),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    const poleGeo = new THREE.CylinderGeometry(0.25, 0.4, 22, 8).translate(0, 11, 0);
    const headGeo = new THREE.BoxGeometry(3.2, 1.2, 0.5);
    const every = Math.max(1, Math.round(220 / STEP));
    for (let i = 0; i < N; i += every) {
      const t = tan(i);
      const p = at(i).clone().addScaledVector(leftOf(t), -(BARRIER + 5));
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.copy(p);
      scene.add(pole);
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.copy(p).setY(22.5);
      head.lookAt(at(i).clone().setY(0));
      scene.add(head);
      const glow = new THREE.Sprite(glowMat);
      glow.position.copy(head.position);
      glow.scale.setScalar(16);
      scene.add(glow);
    }
  }

  // ---------- the car ----------
  const car = createCar();
  car.group.scale.setScalar(CAR_SCALE);
  scene.add(car.group);
  // its lights spill onto the track: rain light behind, a cool fill ahead
  const rearLight = new THREE.PointLight(0xff2a1a, 0, 30, 2);
  const frontLight = new THREE.PointLight(0xdfe6ff, 40, 26, 2);
  scene.add(rearLight, frontLight);
  let drs = 0;

  // glowing "now" pillar: car -> current speed on the wall
  const pillarGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
  const pillar = new THREE.Line(pillarGeo, new THREE.LineBasicMaterial({ color: 0xff2a1a }));
  scene.add(pillar);
  const pip = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
  scene.add(pip);

  // light trail behind the car
  const TRAIL = 90;
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(TRAIL * 3), 3));
  const trailCol = new Float32Array(TRAIL * 3);
  for (let k = 0; k < TRAIL; k++) {
    const f = 1 - k / TRAIL;
    trailCol.set([0.83 * f + 0.05, 0.02 * f, 0.02 * f], k * 3);
  }
  trailGeo.setAttribute("color", new THREE.Float32BufferAttribute(trailCol, 3));
  const trail = new THREE.Line(trailGeo, new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true }));
  scene.add(trail);

  // ---------- animation state ----------
  let progress = 0;
  let autoDist = 0;
  let orbit = 0.6;
  let running = false;
  let raf = 0;
  let last = performance.now();
  let lastDist = 0;
  let roll = 0;
  let fovBase = 55;
  let fov = 55;
  let time = 0;
  const camPos = new THREE.Vector3(0, span * 0.6, span * 0.8);
  const camTarget = new THREE.Vector3();
  let first = true;

  const smooth = (x: number) => x * x * (3 - 2 * x);

  function frame(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // rAF time can precede start()'s timestamp
    last = now;
    time += dt;

    const chase = Math.min(1, progress / CHASE_END);
    const e = smooth(Math.min(1, Math.max(0, (progress - CHASE_END) / (1 - CHASE_END - 0.08))));

    // where is the car?
    let dist: number;
    if (e <= 0) {
      dist = chase * lap.length * 0.999;
      autoDist = 0;
    } else {
      const sNow = samples[Math.floor((autoDist / lap.length) * N) % N];
      autoDist = (autoDist + (sNow.speed / 3.6) * dt) % lap.length;
      dist = autoDist;
    }
    const fi = (dist / lap.length) * N;
    const i = Math.floor(fi);
    const frac = fi - i;
    const sample = samples[wrap(i)];
    const p = L[wrap(i)].clone().lerp(L[wrap(i + 1)], frac);
    const ahead = L[wrap(i + 3)].clone().sub(L[wrap(i - 1)]).setY(0).normalize();
    car.group.position.copy(p);
    car.group.lookAt(p.clone().add(ahead));

    // wheels turn with the distance actually covered (scroll can go backwards)
    let moved = dist - lastDist;
    if (moved < -lap.length / 2) moved += lap.length;
    if (moved > lap.length / 2) moved -= lap.length;
    lastDist = dist;
    car.spin.forEach((w) => (w.rotation.x += moved / car.wheelRadius));
    const steer = Math.max(-0.35, Math.min(0.35, Math.atan(3.6 * sN[wrap(i)]) * 1.6));
    car.steer.forEach((g) => (g.rotation.y = steer));
    car.brakeGlow.opacity = Math.min(1, sample.brake / 70) * 0.9;
    const braking = sample.brake > 0;
    car.rainLight.color.setHex(braking || Math.floor(time * 6) % 2 === 0 ? 0xff1a10 : 0x330000);
    const drsWant = sample.throttle >= 99 && sample.speed > 250 && Math.abs(sN[wrap(i)]) < 0.01 ? 1 : 0;
    drs += (drsWant - drs) * Math.min(1, dt * 8);
    car.drsFlap.rotation.x = -0.5 * drs;

    const back = ahead.clone().negate();
    rearLight.position.copy(p).addScaledVector(back, 4).setY(1.2);
    rearLight.intensity = braking ? 120 : 25;
    frontLight.position.copy(p).addScaledVector(ahead, 7).setY(2);

    // pillar + pip at current wall height
    const wb = wallBase(i);
    const h = heightAt(i);
    pillarGeo.attributes.position.setXYZ(0, wb.x, 0, wb.z);
    pillarGeo.attributes.position.setXYZ(1, wb.x, h, wb.z);
    pillarGeo.attributes.position.needsUpdate = true;
    pip.position.set(wb.x, h, wb.z);

    // trail
    const tp = trailGeo.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < TRAIL; k++) {
      const q = L[wrap(i - k)];
      tp.setXYZ(k, q.x, 0.6, q.z);
    }
    tp.needsUpdate = true;

    // cameras
    const lookDir = tan(i + 6).clone().add(tan(i)).normalize();
    const right = leftOf(lookDir).negate();
    const chasePos = p.clone().addScaledVector(lookDir, -20).addScaledVector(right, 4).setY(7.5);
    const chaseTarget = p.clone().addScaledVector(lookDir, 30).setY(2.5);

    if (!opts.reducedMotion) orbit += dt * 0.05 * e;
    const R = span * (camera.aspect < 1 ? 1.35 : 0.95);
    const overPos = new THREE.Vector3(Math.cos(orbit) * R, span * (camera.aspect < 1 ? 1.2 : 0.85), Math.sin(orbit) * R);
    const overTarget = new THREE.Vector3(0, -40, 0);

    const wantPos = chasePos.lerp(overPos, e);
    const wantTarget = chaseTarget.lerp(overTarget, e);
    const k = first ? 1 : 1 - Math.pow(0.0008, dt); // frame-rate independent smoothing
    first = false;
    camPos.lerp(wantPos, k);
    camTarget.lerp(wantTarget, k);
    camera.position.copy(camPos);

    // the chase cam breathes with speed: wider view, a little shake flat out, a lean into corners
    const near = 1 - e;
    const speedK = sample.speed / 340;
    if (!opts.reducedMotion && near > 0) {
      const shake = Math.max(0, (sample.speed - 270) / 70) * 0.12 * near;
      camera.position.x += Math.sin(time * 37) * shake;
      camera.position.y += Math.sin(time * 53 + 1.3) * shake;
    }
    camera.lookAt(camTarget);
    const wantRoll = opts.reducedMotion ? 0 : Math.max(-0.1, Math.min(0.1, -sN[wrap(i + 4)] * 1.6)) * near;
    roll += (wantRoll - roll) * Math.min(1, dt * 3);
    camera.rotateZ(roll);
    const wantFov = fovBase + (opts.reducedMotion ? 0 : speedK * 12 * near);
    fov += (wantFov - fov) * Math.min(1, dt * 2.5);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // labels fade in as we pull out
    for (const l of labels) (l.material as THREE.SpriteMaterial).opacity = 0.35 + 0.65 * e;

    renderer.render(scene, camera);
    opts.onFrame?.({ sample, mode: e > 0.5 ? "overview" : "chase" });
    if (running) raf = requestAnimationFrame(frame);
  }

  return {
    setProgress(p: number) {
      progress = Math.min(1, Math.max(0, p));
    },
    resize(w: number, h: number) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      fovBase = w < 640 ? 70 : 55;
      fov = fovBase;
      camera.fov = fov;
      camera.updateProjectionMatrix();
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
          (x as THREE.SpriteMaterial).map?.dispose();
          x.dispose();
        });
      });
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
