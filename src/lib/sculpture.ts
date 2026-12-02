// "Telemetry sculpture": the simulated lap of Circuito 13 rendered in 3D.
// A wall runs along the inside of the track; its height is the car's speed,
// its colour is the driver input (white = full throttle, red = braking,
// grey = lift/partial). Constant-speed contour lines every 20 km/h.
// Scroll progress drives a chase camera around the lap, then pulls out to an
// orbiting overview while the car keeps lapping in real time.

import * as THREE from "three";
import type { Lap, Sample } from "./telemetry";

const S = 0.1; // world units per metre
const WALL_H = 16; // height at 340 km/h
const TRACK_W = 1.3;
const CHASE_END = 0.62; // scroll fraction where the chase cam hands over

export type SculptureFrame = { sample: Sample; mode: "chase" | "overview" };

export function createSculpture(
  canvas: HTMLCanvasElement,
  lap: Lap,
  opts: { reducedMotion: boolean; onFrame?: (f: SculptureFrame) => void }
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.setClearColor(0x0e0e11, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0e0e11, 0.0045);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 800);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(40, 80, 30);
  scene.add(sun);

  // ---------- track geometry in world space ----------
  const { samples, bounds } = lap;
  const N = samples.length;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * S;

  const P = samples.map((s) => new THREE.Vector3((s.x - cx) * S, 0, -(s.y - cy) * S));
  const at = (i: number) => P[((i % N) + N) % N];
  const tangent = (i: number, ahead = 2, behind = 2) => at(i + ahead).clone().sub(at(i - behind)).setY(0).normalize();
  // left normal in the XZ plane (the lap is anticlockwise, so left = inside)
  const leftOf = (t: THREE.Vector3) => new THREE.Vector3(t.z, 0, -t.x);

  const colourFor = (s: Sample) =>
    s.brake > 0 ? new THREE.Color(0xd40000) : s.throttle >= 99 ? new THREE.Color(0xf5f3ef) : new THREE.Color(0x6b6b75);

  // floor + grid
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(800, 800), new THREE.MeshBasicMaterial({ color: 0x0e0e11 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  scene.add(floor);
  const grid = new THREE.GridHelper(400, 80, 0x26262d, 0x1a1a20);
  grid.position.y = -0.01;
  scene.add(grid);

  // tarmac ribbon + white edge lines
  {
    const pos: number[] = [];
    const idx: number[] = [];
    const edgeA: THREE.Vector3[] = [];
    const edgeB: THREE.Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      const p = at(i);
      const l = leftOf(tangent(i)).multiplyScalar(TRACK_W / 2);
      const a = p.clone().add(l);
      const b = p.clone().sub(l);
      pos.push(a.x, 0.01, a.z, b.x, 0.01, b.z);
      edgeA.push(new THREE.Vector3(a.x, 0.03, a.z));
      edgeB.push(new THREE.Vector3(b.x, 0.03, b.z));
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x2a2a31, side: THREE.DoubleSide })));
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xf5f3ef, transparent: true, opacity: 0.35 });
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(edgeA), edgeMat));
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(edgeB), edgeMat));

    // start / finish line
    const sf = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_W, 0.18), new THREE.MeshBasicMaterial({ color: 0xf5f3ef }));
    sf.rotation.x = -Math.PI / 2;
    sf.position.copy(at(0)).setY(0.02);
    sf.rotation.z = Math.atan2(tangent(0).x, tangent(0).z);
    scene.add(sf);
  }

  // speed wall
  const wallBase = (i: number) => at(i).clone().add(leftOf(tangent(i)).multiplyScalar(TRACK_W / 2 + 0.25));
  const heightAt = (i: number) => (samples[((i % N) + N) % N].speed / 340) * WALL_H;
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
      const c = colourFor(samples[i % N]);
      pos.push(b.x, 0, b.z, b.x, h, b.z);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      vh.push(0, 1);
      top.push(new THREE.Vector3(b.x, h, b.z));
      topCol.push(c.r, c.g, c.b);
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
          float a = mix(0.03, 0.55, pow(vH, 1.8));
          // contour line every 20 km/h (340 / 20 = 17 bands)
          float band = fract(vY / uH * 17.0);
          float line = smoothstep(0.90, 0.97, band) * (1.0 - smoothstep(0.97, 1.0, band));
          gl_FragColor = vec4(vC * (0.6 + 0.5 * vH) + line * 0.18, a + line * 0.25);
        }`,
    });
    scene.add(new THREE.Mesh(g, mat));
    const tg = new THREE.BufferGeometry().setFromPoints(top);
    tg.setAttribute("color", new THREE.Float32BufferAttribute(topCol, 3));
    scene.add(new THREE.Line(tg, new THREE.LineBasicMaterial({ vertexColors: true })));
  }

  // corner labels: name + apex speed, floating above the wall
  const fontFamily = getComputedStyle(document.body).fontFamily || "system-ui";
  const labels: THREE.Sprite[] = [];
  for (const c of lap.corners) {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 128;
    const g = cv.getContext("2d")!;
    g.fillStyle = "rgba(20,20,23,0.85)";
    g.fillRect(8, 20, 240, 88);
    g.fillStyle = "#d40000";
    g.fillRect(8, 20, 8, 88);
    g.fillStyle = "#f5f3ef";
    g.font = `900 46px ${fontFamily}`;
    g.fillText(c.name, 30, 68);
    g.font = `600 24px ${fontFamily}`;
    g.fillStyle = "#a7a7b0";
    g.fillText(`${Math.round(c.minSpeed)} KM/H`, 30, 98);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    const i = Math.round(c.d / (lap.length / N));
    const b = wallBase(i);
    sp.position.set(b.x, heightAt(i) + 5, b.z);
    sp.scale.set(11, 5.5, 1);
    scene.add(sp);
    labels.push(sp);
  }

  // ---------- the car ----------
  const car = new THREE.Group();
  {
    const red = new THREE.MeshStandardMaterial({ color: 0xd40000, roughness: 0.35, metalness: 0.3 });
    const black = new THREE.MeshStandardMaterial({ color: 0x141417, roughness: 0.7 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf5f3ef, roughness: 0.5 });
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      car.add(mesh);
      return mesh;
    };
    box(0.24, 0.12, 1.1, red, 0, 0.16, 0); // tub
    box(0.12, 0.08, 0.5, red, 0, 0.13, 0.75); // nose
    box(0.46, 0.13, 0.45, red, 0, 0.15, -0.08); // sidepods
    box(0.16, 0.16, 0.3, black, 0, 0.26, -0.05); // cockpit / airbox
    box(0.72, 0.025, 0.14, black, 0, 0.06, 0.98); // front wing
    box(0.74, 0.02, 0.1, white, 0, 0.09, 1.0); // front wing flap
    box(0.58, 0.14, 0.05, black, 0, 0.42, -0.62); // rear wing
    box(0.02, 0.3, 0.2, red, 0.29, 0.32, -0.6); // endplates
    box(0.02, 0.3, 0.2, red, -0.29, 0.32, -0.6);
    box(0.06, 0.24, 0.06, black, 0, 0.3, -0.52); // pylon
    const rain = box(0.08, 0.05, 0.02, new THREE.MeshBasicMaterial({ color: 0xff2a1a }), 0, 0.2, -0.66); // rain light
    rain.name = "rain";
    const wheel = new THREE.CylinderGeometry(0.15, 0.15, 0.16, 20);
    for (const [x, z, r] of [
      [0.33, 0.5, 0.13],
      [-0.33, 0.5, 0.13],
      [0.34, -0.45, 0.15],
      [-0.34, -0.45, 0.15],
    ]) {
      const w = new THREE.Mesh(wheel, black);
      w.rotation.z = Math.PI / 2;
      w.scale.set(r / 0.15, 1, r / 0.15);
      w.position.set(x, r, z);
      car.add(w);
    }
    car.scale.setScalar(0.62);
  }
  scene.add(car);

  // glowing "now" pillar: car → current speed on the wall
  const pillarGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
  const pillar = new THREE.Line(pillarGeo, new THREE.LineBasicMaterial({ color: 0xff2a1a }));
  scene.add(pillar);
  const pip = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff2a1a }));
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
  const camPos = new THREE.Vector3(0, span * 0.6, span * 0.8);
  const camTarget = new THREE.Vector3();
  let first = true;

  const smooth = (x: number) => x * x * (3 - 2 * x);

  function frame(now: number) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // rAF time can precede start()'s timestamp
    last = now;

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
    const p = at(i).clone().lerp(at(i + 1), frac);
    const dir = tangent(i, 3, 1);
    car.position.copy(p);
    car.lookAt(p.clone().add(dir));
    const sample = samples[((i % N) + N) % N];
    (car.getObjectByName("rain") as THREE.Mesh).visible = sample.brake > 0 || Math.floor(now / 120) % 2 === 0;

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
      const q = at(i - k);
      tp.setXYZ(k, q.x, 0.12, q.z);
    }
    tp.needsUpdate = true;

    // cameras
    const lookDir = tangent(i, 14, 2);
    const right = leftOf(lookDir).negate();
    const chasePos = p.clone().addScaledVector(lookDir, -3.4).addScaledVector(right, 0.9).setY(1.5);
    const chaseTarget = p.clone().addScaledVector(lookDir, 5).setY(0.9);

    if (!opts.reducedMotion) orbit += dt * 0.05 * e;
    const R = span * (camera.aspect < 1 ? 1.35 : 0.95);
    const overPos = new THREE.Vector3(Math.cos(orbit) * R, span * (camera.aspect < 1 ? 1.2 : 0.85), Math.sin(orbit) * R);
    const overTarget = new THREE.Vector3(0, -4, 0);

    const wantPos = chasePos.lerp(overPos, e);
    const wantTarget = chaseTarget.lerp(overTarget, e);
    const k = first ? 1 : 1 - Math.pow(0.0008, dt); // frame-rate independent smoothing
    first = false;
    camPos.lerp(wantPos, k);
    camTarget.lerp(wantTarget, k);
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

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
      camera.fov = w < 640 ? 70 : 55;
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
      renderer.dispose();
    },
  };
}
