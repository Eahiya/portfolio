// "Telemetry sculpture": the simulated lap of Circuito 13 rendered in 3D, in metres.
// A wall runs along the inside of the track; its height is the car's speed and its
// colour blends the driver inputs (white = full throttle, grey = lift, red = braking),
// with height lines every 20 km/h and labelled ones at 100 / 200 / 300 km/h.
// Around it: the detailed F1 car, kerbs, gravel, grid boxes, brake
// boards, barriers, tyre walls and floodlights. Scroll drives a chase camera round
// the lap, then pulls out to an orbiting overview while the car keeps lapping.

import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createCar } from "./f1car";
import { distAt, ghostTimes, timeAt, type Lap, type Sample } from "./telemetry";

const W = 13; // track width
const KERB = 1.4;
const WALL_OFF = W / 2 + 2.6; // speed wall, inside (left) of the track
const BARRIER = W / 2 + 15; // outer barrier, right of the track
const WALL_H = 160; // wall height at 340 km/h
const CAR_SCALE = 1.5; // a little larger than life so it reads from the chase cam
const CHASE_END = 0.62; // scroll fraction where the chase cam hands over

const BUILD = 18; // metres behind the car over which the freshly sculpted wall rises to full height

export type CamKind = "chase" | "onboard" | "trackside" | "heli";
export type SculptureFrame = {
  sample: Sample;
  mode: "chase" | "overview";
  cam: { kind: CamKind; label: string; id: number };
  /** Seconds behind (+) or ahead (−) of the ghost's best lap at this point of the lap. */
  delta: number;
};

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
  const HAZE = 0x15121a; // the night sky at the horizon; fog and clear colour match it
  renderer.setClearColor(HAZE, 1);
  renderer.toneMapping = THREE.NeutralToneMapping;
  // Bloom, shadows and heat haze on larger screens; phones get the plain render.
  const rich = window.matchMedia("(min-width: 768px)").matches;
  if (rich) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(HAZE, 0.0007);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.5, 9000);

  // Night race: a dim cool sky fill, and a key light from the floodlight banks that
  // follows the car so it casts a crisp shadow wherever it is.
  scene.add(new THREE.HemisphereLight(0x8d96b8, 0x140f12, 0.5));
  const key = new THREE.DirectionalLight(0xfff1de, 1.1);
  key.position.set(400, 800, 300);
  if (rich) {
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = key.shadow.camera.bottom = -22;
    key.shadow.camera.right = key.shadow.camera.top = 22;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 160;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 3;
  }
  scene.add(key, key.target);
  const KEY_DIR = new THREE.Vector3(0.45, 1, 0.3).normalize();

  // sky dome: deep blue overhead, warm city haze at the horizon, and stars
  {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(8000, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { uHaze: { value: new THREE.Color(HAZE) } },
        vertexShader: /* glsl */ `
          varying vec3 vDir;
          void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uHaze; varying vec3 vDir;
          void main() {
            float h = max(vDir.y, 0.0);
            vec3 zenith = vec3(0.012, 0.016, 0.04);
            vec3 c = mix(uHaze, zenith, smoothstep(0.0, 0.45, h));
            c += vec3(0.07, 0.04, 0.03) * exp(-h * 18.0); // sodium glow of the city on the horizon
            gl_FragColor = vec4(c, 1.0);
          }`,
      })
    );
    sky.renderOrder = -10;
    scene.add(sky);
    const n = 1400;
    const pos = new Float32Array(n * 3);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < n; k++) {
      const u = rnd() * Math.PI * 2;
      const y = 0.12 + rnd() * 0.88;
      const r = Math.sqrt(1 - y * y);
      pos.set([Math.cos(u) * r * 7000, y * 7000, Math.sin(u) * r * 7000], k * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd6ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.55, fog: false, depthWrite: false })));
  }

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
    m.receiveShadow = !o.h;
    m.castShadow = !!o.h;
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
    floor.receiveShadow = true;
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
  // The wall is drawn by the lap: during the chase it only exists behind the car,
  // rising out of the ground over BUILD metres with a hot leading edge; pulling out,
  // the rest of it sweeps up round the circuit. Both shaders share these uniforms.
  const wallU = { uDist: { value: 0 }, uAll: { value: 0 }, uLen: { value: lap.length }, uBuild: { value: BUILD } };
  const growGLSL = /* glsl */ `
    uniform float uDist; uniform float uAll; uniform float uLen; uniform float uBuild;
    attribute float ad;
    float behind() { return uDist - ad; }
    float grow() {
      float built = smoothstep(-1.0, uBuild, behind());
      float sweep = smoothstep(0.0, 1.0, clamp(uAll * 1.35 - (ad / uLen) * 0.35, 0.0, 1.0));
      return max(built, sweep);
    }`;
  const raw = samples.map((s) => GREY.clone().lerp(WHITE, s.throttle / 100).lerp(RED, Math.min(1, (s.brake / 100) * 1.6)));
  const rs = smoothArr(raw.map((c) => c.r), 1.6);
  const gs = smoothArr(raw.map((c) => c.g), 1.6);
  const bs = smoothArr(raw.map((c) => c.b), 1.6);
  {
    const pos: number[] = [];
    const col: number[] = [];
    const vh: number[] = [];
    const ad: number[] = [];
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
      ad.push(i * STEP, i * STEP);
      top.push(new THREE.Vector3(b.x, h, b.z));
      topCol.push(rs[k], gs[k], bs[k]);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("acol", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("vh", new THREE.Float32BufferAttribute(vh, 1));
    g.setAttribute("ad", new THREE.Float32BufferAttribute(ad, 1));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uH: { value: WALL_H }, ...wallU },
      vertexShader: /* glsl */ `
        attribute vec3 acol; attribute float vh;
        varying vec3 vC; varying float vH; varying float vY; varying float vG; varying float vFresh;
        ${growGLSL}
        void main() {
          float g = grow();
          vec3 p = vec3(position.x, position.y * g, position.z);
          vC = acol; vH = vh; vY = p.y; vG = g;
          float b = behind();
          vFresh = (1.0 - smoothstep(0.0, 70.0, b)) * step(-1.0, b) * (1.0 - uAll);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uH;
        varying vec3 vC; varying float vH; varying float vY; varying float vG; varying float vFresh;
        void main() {
          if (vG < 0.004) discard;
          float kmh = vY / uH * 340.0;
          float aa = max(fwidth(kmh), 0.001);
          float d20 = abs(mod(kmh + 10.0, 20.0) - 10.0);
          float d100 = abs(mod(kmh + 50.0, 100.0) - 50.0);
          float minor = (1.0 - smoothstep(0.0, aa * 1.2, d20)) * step(4.0, kmh);
          float major = (1.0 - smoothstep(0.0, aa * 2.2, d100)) * step(50.0, kmh);
          float a = mix(0.03, 0.55, pow(vH, 1.8));
          vec3 c = vC * (0.6 + 0.5 * vH) + minor * 0.14 + major * 0.5;
          c += vFresh * (vC * 0.25 + vec3(0.3, 0.04, 0.02) * (1.0 - vH));
          gl_FragColor = vec4(c, a + minor * 0.2 + major * 0.5 + vFresh * 0.08);
        }`,
    });
    scene.add(new THREE.Mesh(g, mat));
    const tg = new THREE.BufferGeometry().setFromPoints(top);
    tg.setAttribute("acol", new THREE.Float32BufferAttribute(topCol, 3));
    tg.setAttribute("ad", new THREE.Float32BufferAttribute(top.map((_, i) => i * STEP), 1));
    scene.add(
      new THREE.Line(
        tg,
        new THREE.ShaderMaterial({
          uniforms: wallU,
          transparent: true,
          vertexShader: /* glsl */ `
            attribute vec3 acol; varying vec3 vC; varying float vG;
            ${growGLSL}
            void main() {
              vG = grow(); vC = acol * (1.0 + 0.8 * (1.0 - smoothstep(0.0, 70.0, behind())) * (1.0 - uAll));
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y * vG, position.z, 1.0);
            }`,
          fragmentShader: /* glsl */ `
            varying vec3 vC; varying float vG;
            void main() { if (vG < 0.004) discard; gl_FragColor = vec4(vC, 1.0); }`,
        })
      )
    );
  }

  // things that sit on the wall appear once the wall under them exists
  const onWall: { obj: THREE.Object3D; d: number }[] = [];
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
        onWall.push({ obj: sp, d: best * STEP });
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
    onWall.push({ obj: sp, d: i * STEP });
    const stem = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(b.x, h, b.z), new THREE.Vector3(b.x, h + 22, b.z)]),
      new THREE.LineBasicMaterial({ color: 0xd40000, transparent: true, opacity: 0.8 })
    );
    scene.add(stem);
    onWall.push({ obj: stem, d: i * STEP });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12), new THREE.MeshBasicMaterial({ color: 0xd40000 }));
    dot.position.set(b.x, h, b.z);
    scene.add(dot);
    onWall.push({ obj: dot, d: i * STEP });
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
  const floods: { head: THREE.Vector3; pool: THREE.Vector3; i: number }[] = [];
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
    headMat.color.setScalar(2.2); // brighter than white, so the bloom picks the lamps out
    // a faint beam down to the track and a warm pool of light where it lands
    const beamMat = new THREE.MeshBasicMaterial({
      map: canvasTex(
        4,
        64,
        (g) => {
          const grd = g.createLinearGradient(0, 0, 0, 64);
          grd.addColorStop(0, "rgba(255,240,215,1)");
          grd.addColorStop(1, "rgba(255,240,215,0)");
          g.fillStyle = grd;
          g.fillRect(0, 0, 4, 64);
        },
        false
      ),
      transparent: true,
      opacity: 0.075,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    });
    const poolMat = new THREE.MeshBasicMaterial({
      map: glowMat.map,
      color: 0xffe2bd,
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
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

      const target = at(i).clone().addScaledVector(leftOf(t), -2).setY(0.07);
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.position.copy(target);
      pool.scale.set(34, 1, 34);
      scene.add(pool);
      const dir = head.position.clone().sub(target);
      const len = dir.length();
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 13, len, 24, 1, true), beamMat);
      beam.position.copy(target).addScaledVector(dir, 0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      scene.add(beam);
      floods.push({ head: head.position.clone(), pool: target, i });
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

  // ---------- the ghost: the best lap, raced alongside ----------
  // A see-through car where the reference lap is at the same moment, ahead or behind.
  const ghost = createCar({ ghost: true });
  ghost.group.scale.setScalar(CAR_SCALE);
  scene.add(ghost.group);
  const ghostT = ghostTimes(lap);
  const ghostMats = new Set<THREE.Material>();
  ghost.group.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m && m !== ghost.brakeGlow && m !== ghost.rainLight) ghostMats.add(m);
  });
  const ghostBase = new Map([...ghostMats].map((m) => [m, m.opacity]));
  ghost.rainLight.color.setRGB(0.5, 0.6, 0.9);
  let ghostLastDist = 0;

  // two real spotlights borrowed from the floodlights nearest the car
  const spots = [0, 1].map(() => {
    const sp = new THREE.SpotLight(0xfff0d8, 0, 0, 0.55, 0.7, 2);
    scene.add(sp, sp.target);
    return sp;
  });

  // ---------- particles: sparks from the plank, smoke from locked tyres ----------
  const particles = (max: number, additive: boolean) => {
    const pos = new Float32Array(max * 3);
    const col = new Float32Array(max * 3);
    const alpha = new Float32Array(max);
    const size = new Float32Array(max);
    const vel = new Float32Array(max * 3);
    const life = new Float32Array(max);
    const age = new Float32Array(max);
    const base = new Float32Array(max * 2); // start alpha, start size
    const grow = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aCol", new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aA", new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute("aS", new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { uScale: { value: 800 } },
      vertexShader: /* glsl */ `
        uniform float uScale; attribute vec3 aCol; attribute float aA; attribute float aS;
        varying vec3 vC; varying float vA;
        void main() {
          vC = aCol; vA = aA;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aA > 0.0 ? aS * uScale / -mv.z : 0.0;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC; varying float vA;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, r) * vA;
          if (a < 0.003) discard;
          gl_FragColor = vec4(vC, a);
        }`,
    });
    const pts = new THREE.Points(g, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    let next = 0;
    return {
      mat,
      spawn(p: THREE.Vector3, v: THREE.Vector3, lifeS: number, sz: number, a: number, c: THREE.Color, growBy = 0) {
        const k = next;
        next = (next + 1) % max;
        pos.set([p.x, p.y, p.z], k * 3);
        vel.set([v.x, v.y, v.z], k * 3);
        col.set([c.r, c.g, c.b], k * 3);
        life[k] = lifeS;
        age[k] = 0;
        base[k * 2] = a;
        base[k * 2 + 1] = sz;
        grow[k] = growBy;
        alpha[k] = a;
        size[k] = sz;
      },
      update(dt: number, gravity: number, drag: number) {
        for (let k = 0; k < max; k++) {
          if (alpha[k] <= 0) continue;
          age[k] += dt;
          const f = age[k] / life[k];
          if (f >= 1) {
            alpha[k] = 0;
            continue;
          }
          vel[k * 3 + 1] += gravity * dt;
          const dg = Math.max(0, 1 - drag * dt);
          for (let a = 0; a < 3; a++) {
            vel[k * 3 + a] *= dg;
            pos[k * 3 + a] += vel[k * 3 + a] * dt;
          }
          if (pos[k * 3 + 1] < 0.05 && vel[k * 3 + 1] < 0) {
            pos[k * 3 + 1] = 0.05;
            vel[k * 3 + 1] *= -0.3; // sparks skip off the tarmac
          }
          alpha[k] = base[k * 2] * (1 - f) * (1 - f);
          size[k] = base[k * 2 + 1] * (1 + grow[k] * f);
        }
        for (const n of ["position", "aCol", "aA", "aS"]) g.attributes[n].needsUpdate = true;
      },
    };
  };
  const sparks = particles(500, true);
  const smoke = particles(260, false);
  const SPARK = new THREE.Color(2.4, 1.15, 0.35);
  const SMOKE = new THREE.Color(0.62, 0.62, 0.66);
  let discHeat = 0;
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  let rnd = 11;
  const rand = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;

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

  // ---------- post: heat haze behind the car, bloom, tone mapping ----------
  let composer: EffectComposer | null = null;
  let haze: ShaderPass | null = null;
  if (rich) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.addPass(new RenderPass(scene, camera));
    haze = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uC: { value: new THREE.Vector2(0.5, 0.5) },
        uR: { value: new THREE.Vector2(0.05, 0.05) },
        uT: { value: 0 },
        uAmt: { value: 0 },
      },
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; uniform vec2 uC; uniform vec2 uR; uniform float uT; uniform float uAmt; varying vec2 vUv;
        void main() {
          vec2 d = (vUv - uC) / uR;
          float m = exp(-dot(d, d)) * uAmt;
          vec2 off = vec2(sin(vUv.y * 150.0 + uT * 23.0) + sin(vUv.y * 63.0 - uT * 17.0), cos(vUv.x * 120.0 + uT * 29.0)) * 0.0016 * m;
          gl_FragColor = texture2D(tDiffuse, vUv + off);
        }`,
    });
    composer.addPass(haze);
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.45, 0.45, 0.92));
    composer.addPass(new OutputPass());
  }
  car.brakeGlow.color.setRGB(2.4, 0.75, 0.18);

  // ---------- broadcast cameras ----------
  // Chase by default; a trackside camera at each corner (from the braking zone to
  // the exit); on long straights an onboard T-cam, and a helicopter shot on the
  // longest one. Each change is a hard cut, like a TV feed.
  type Seg = { kind: CamKind; label: string; id: number; ci: number };
  const chaseSeg: Seg = { kind: "chase", label: "Chase cam", id: 0, ci: 0 };
  const segAt: Seg[] = new Array(N).fill(chaseSeg);
  {
    let id = 1;
    const open = Math.round(140 / STEP); // the opening shot stays on the chase cam
    for (const c of [...lap.corners].sort((a, b) => a.d - b.d)) {
      const ci = Math.round(c.d / STEP);
      const seg: Seg = { kind: "trackside", label: `Trackside · ${c.name}`, id: id++, ci };
      for (let j = ci - Math.round(110 / STEP); j <= ci + Math.round(45 / STEP); j++) if (j >= open && j < N) segAt[j] = seg;
    }
    const runs: [number, number][] = [];
    for (let j = 0; j < N; ) {
      if (segAt[j] !== chaseSeg) {
        j++;
        continue;
      }
      let k = j;
      while (k < N && segAt[k] === chaseSeg) k++;
      runs.push([j, k]);
      j = k;
    }
    const longest = runs.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a), [0, 0]);
    for (const [a, b] of runs) {
      const len = b - a;
      if (len * STEP < 420) continue;
      const on: Seg = { kind: "onboard", label: "Onboard · T-cam", id: id++, ci: 0 };
      for (let j = a + Math.round(len * 0.3); j < a + Math.round(len * 0.62); j++) segAt[j] = on;
      if (a === longest[0] && len * STEP > 600) {
        const heli: Seg = { kind: "heli", label: "Heli cam", id: id++, ci: 0 };
        for (let j = a + Math.round(len * 0.7); j < a + Math.round(len * 0.95); j++) segAt[j] = heli;
      }
    }
  }
  // where the fronts lock: the first 70 m of each big stop
  const lockAt = samples.map((smp, i) => {
    if (smp.brake < 90 || smp.speed < 140) return false;
    for (let k = 1; k * STEP <= 70; k++) if (samples[wrap(i - k)].brake === 0) return true;
    return false;
  });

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
  let lastSeg = -1;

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
    // brake discs heat up under braking and take a moment to cool
    discHeat = Math.max(discHeat - dt * 0.6, Math.min(1, sample.brake / 70));
    car.brakeGlow.opacity = discHeat * 0.95;
    const braking = sample.brake > 0;
    if (braking || Math.floor(time * 6) % 2 === 0) car.rainLight.color.setRGB(2.6, 0.12, 0.06);
    else car.rainLight.color.setRGB(0.2, 0, 0);

    // the ghost: same elapsed time on the best lap; fades as we pull out to the overview
    const carT = timeAt(lap, null, dist);
    const delta = carT - timeAt(lap, ghostT, dist);
    const gDist = distAt(lap, ghostT, carT) % lap.length;
    const gf = (gDist / lap.length) * N;
    const gi = Math.floor(gf);
    const gp = L[wrap(gi)].clone().lerp(L[wrap(gi + 1)], gf - gi);
    const gAhead = L[wrap(gi + 3)].clone().sub(L[wrap(gi - 1)]).setY(0).normalize();
    ghost.group.position.copy(gp);
    ghost.group.lookAt(gp.clone().add(gAhead));
    let gMoved = gDist - ghostLastDist;
    if (gMoved < -lap.length / 2) gMoved += lap.length;
    if (gMoved > lap.length / 2) gMoved -= lap.length;
    ghostLastDist = gDist;
    ghost.spin.forEach((w) => (w.rotation.x += gMoved / ghost.wheelRadius));
    const gSteer = Math.max(-0.35, Math.min(0.35, Math.atan(3.6 * sN[wrap(gi)]) * 1.6));
    ghost.steer.forEach((g) => (g.rotation.y = gSteer));
    // fade with the overview, and when the two cars overlap so they don't z-fight
    const overlap = Math.min(1, gp.distanceTo(p) / 6);
    const gFade = (1 - e) * (0.35 + 0.65 * overlap);
    ghost.group.visible = gFade > 0.02;
    for (const [m, o] of ghostBase) m.opacity = o * gFade;

    // the wall exists behind the car
    const wallDist = chase * lap.length * 0.999;
    wallU.uDist.value = wallDist;
    wallU.uAll.value = e;
    for (const w of onWall) w.obj.visible = e > 0.3 || wallDist - w.d > BUILD * 0.6;
    const drsWant = sample.throttle >= 99 && sample.speed > 250 && Math.abs(sN[wrap(i)]) < 0.01 ? 1 : 0;
    drs += (drsWant - drs) * Math.min(1, dt * 8);
    car.drsFlap.rotation.x = -0.5 * drs;

    const back = ahead.clone().negate();
    rearLight.position.copy(p).addScaledVector(back, 4).setY(1.2);
    rearLight.intensity = braking ? 120 : 25;
    frontLight.position.copy(p).addScaledVector(ahead, 7).setY(2);

    // the key light and two floodlights follow the car
    const near0 = 1 - e;
    key.target.position.copy(p);
    key.position.copy(p).addScaledVector(KEY_DIR, 80);
    const nearest = floods
      .map((f) => ({ f, d: f.pool.distanceToSquared(p) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    spots.forEach((sp, k) => {
      const f = nearest[k]?.f;
      if (!f) return;
      sp.position.copy(f.head);
      sp.target.position.copy(f.pool);
      sp.intensity = 2600 * near0;
    });

    // sparks off the plank flat out and over the bumps; smoke when the fronts lock
    if (!opts.reducedMotion && near0 > 0.5 && moved > 0) {
      const flat = sample.speed > 280 && sample.throttle > 95;
      const bump = Math.sin(dist * 0.11) + Math.sin(dist * 0.047 + 1) > 1.1;
      const dive = braking && sample.speed > 230;
      const n = Math.min(40, Math.round(moved * ((flat ? (bump ? 3.5 : 0.5) : 0) + (dive ? 2.5 : 0)) + (rand() < 0.3 ? 0.5 : 0)));
      for (let k = 0; k < n; k++) {
        car.group.localToWorld(tmpV.set((rand() - 0.5) * 0.5, 0.05, -0.6 - rand() * 1.4));
        tmpV2.copy(ahead).multiplyScalar(-(2 + rand() * 7)).add(leftOf(ahead).multiplyScalar((rand() - 0.5) * 4));
        tmpV2.y = 1.2 + rand() * 4.5;
        sparks.spawn(tmpV, tmpV2, 0.25 + rand() * 0.35, 0.07, 1, SPARK);
      }
      if (lockAt[wrap(i)]) {
        const m = Math.min(12, Math.round(moved * 0.9) + 1);
        for (const sx of [-0.82, 0.82])
          for (let k = 0; k < m; k++) {
            car.group.localToWorld(tmpV.set(sx, 0.18, 1.78 - rand() * 0.4));
            tmpV2.set((rand() - 0.5) * 1.2, 0.4 + rand() * 0.9, (rand() - 0.5) * 1.2).addScaledVector(ahead, -1);
            smoke.spawn(tmpV, tmpV2, 1.3 + rand() * 0.9, 0.9, 0.3, SMOKE, 3.2);
          }
      }
    }
    sparks.update(dt, -9.8, 1.4);
    smoke.update(dt, 0.3, 1.1);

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
    const seg = e > 0 ? chaseSeg : segAt[wrap(i)];
    const cut = seg.id !== lastSeg;
    lastSeg = seg.id;
    const lookDir = tan(i + 6).clone().add(tan(i)).normalize();
    const right = leftOf(lookDir).negate();
    let wantPos: THREE.Vector3;
    let wantTarget: THREE.Vector3;
    let wantFov: number;
    let snap = false;
    const speedK = sample.speed / 340;
    const near = 1 - e;
    if (seg.kind === "onboard") {
      wantPos = car.group.localToWorld(new THREE.Vector3(0, 1.42, -1.35));
      wantTarget = car.group.localToWorld(new THREE.Vector3(0, 0.4, 30));
      wantFov = 72 + speedK * 6;
      snap = true;
    } else if (seg.kind === "trackside") {
      const ci = seg.ci;
      wantPos = at(ci).clone().addScaledVector(leftOf(tan(ci)), -(BARRIER + 6)).addScaledVector(tan(ci), -35).setY(5.5);
      wantTarget = p.clone().setY(1);
      const d = wantPos.distanceTo(wantTarget);
      const fit = camera.aspect < 1 ? 7.5 / camera.aspect : 7.5; // keep the whole car in frame on tall screens
      wantFov = Math.max(7, Math.min(70, ((2 * Math.atan(fit / d)) * 180) / Math.PI));
    } else if (seg.kind === "heli") {
      wantPos = p.clone().addScaledVector(lookDir, -70).addScaledVector(right, 45).setY(75);
      wantTarget = p.clone().addScaledVector(lookDir, 10);
      wantFov = 30;
    } else {
      wantPos = p.clone().addScaledVector(lookDir, -20).addScaledVector(right, 4).setY(7.5);
      wantTarget = p.clone().addScaledVector(lookDir, 30).setY(2.5);
      wantFov = fovBase + (opts.reducedMotion ? 0 : speedK * 12 * near);
    }

    if (!opts.reducedMotion) orbit += dt * 0.05 * e;
    const R = span * (camera.aspect < 1 ? 1.35 : 0.95);
    const overPos = new THREE.Vector3(Math.cos(orbit) * R, span * (camera.aspect < 1 ? 1.2 : 0.85), Math.sin(orbit) * R);
    const overTarget = new THREE.Vector3(0, -40, 0);
    wantPos.lerp(overPos, e);
    wantTarget.lerp(overTarget, e);
    wantFov = wantFov + (fovBase - wantFov) * e;

    const k = first || cut || snap ? 1 : 1 - Math.pow(0.0008, dt); // frame-rate independent smoothing
    first = false;
    camPos.lerp(wantPos, k);
    camTarget.lerp(wantTarget, k);
    camera.position.copy(camPos);

    // the chase and onboard cams breathe with speed: a little shake flat out, a lean into corners
    const handheld = seg.kind === "chase" || seg.kind === "onboard";
    if (!opts.reducedMotion && near > 0 && handheld) {
      const shake = (Math.max(0, (sample.speed - 270) / 70) * 0.12 + (seg.kind === "onboard" ? 0.012 : 0)) * near;
      camera.position.x += Math.sin(time * 37) * shake;
      camera.position.y += Math.sin(time * 53 + 1.3) * shake;
    }
    camera.lookAt(camTarget);
    const lean = seg.kind === "onboard" ? 2.6 : seg.kind === "chase" ? 1.6 : 0;
    const wantRoll = opts.reducedMotion ? 0 : Math.max(-0.12, Math.min(0.12, -sN[wrap(i + 4)] * lean)) * near;
    roll = cut ? wantRoll : roll + (wantRoll - roll) * Math.min(1, dt * 3);
    camera.rotateZ(roll);
    fov = cut || first ? wantFov : fov + (wantFov - fov) * Math.min(1, dt * (seg.kind === "trackside" ? 6 : 2.5));
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    const pxScale = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    sparks.mat.uniforms.uScale.value = pxScale;
    smoke.mat.uniforms.uScale.value = pxScale;

    // heat haze over the engine cover and exhaust, strongest on the throttle
    if (haze) {
      const u = haze.uniforms;
      const amt = seg.kind === "onboard" || opts.reducedMotion ? 0 : near * (0.35 + 0.65 * (sample.throttle / 100));
      u.uAmt.value = amt;
      u.uT.value = time;
      if (amt > 0) {
        const c = car.group.localToWorld(tmpV.set(0, 1.0, -3.2)).project(camera);
        const edge = tmpV2.copy(car.group.localToWorld(new THREE.Vector3(0, 1.0, -3.2))).addScaledVector(right, 1.3).project(camera);
        const r = Math.max(0.01, Math.abs(edge.x - c.x) / 2);
        u.uC.value.set(c.x * 0.5 + 0.5, c.y * 0.5 + 0.5);
        u.uR.value.set(r, r * camera.aspect);
        if (c.z > 1) u.uAmt.value = 0;
      }
    }

    // labels fade in as we pull out
    for (const l of labels) (l.material as THREE.SpriteMaterial).opacity = 0.35 + 0.65 * e;

    if (composer) composer.render(dt);
    else renderer.render(scene, camera);
    opts.onFrame?.({
      sample,
      mode: e > 0.5 ? "overview" : "chase",
      cam: { kind: seg.kind, label: e > 0.5 ? "Overview · live lap" : seg.label, id: e > 0.5 ? -1 : seg.id },
      delta,
    });
    if (running) raf = requestAnimationFrame(frame);
  }

  return {
    setProgress(p: number) {
      progress = Math.min(1, Math.max(0, p));
    },
    resize(w: number, h: number) {
      renderer.setSize(w, h, false);
      composer?.setSize(w, h);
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
      composer?.dispose();
      renderer.dispose();
    },
  };
}
