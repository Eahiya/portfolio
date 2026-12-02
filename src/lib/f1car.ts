// Procedural Formula 1 car, real-world scale (metres). Front = +Z, up = +Y.
// Built from tapered elliptical tubes and thin plates, no model files.

import * as THREE from "three";

export type Car = {
  group: THREE.Group;
  /** steer group of each front wheel (rotate Y) */
  steer: THREE.Group[];
  /** spinning wheel groups (rotate X) */
  spin: THREE.Group[];
  drsFlap: THREE.Group;
  brakeGlow: THREE.MeshBasicMaterial;
  rainLight: THREE.MeshBasicMaterial;
  wheelRadius: number;
};

function label(text: string, w: number, h: number, bg: string, fg: string, font = "900 120px system-ui, sans-serif") {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, w / 2, h / 2 + h * 0.04);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * Tapered elliptical tube along Z from z0 (rear) to z1 (front).
 * r* are half-widths / half-heights; y* are centre heights at each end.
 */
function tube(z0: number, z1: number, rx0: number, ry0: number, rx1: number, ry1: number, y0: number, y1: number, seg = 18, flatBottom = 0) {
  const g = new THREE.CylinderGeometry(1, 1, 1, seg, 8, false);
  g.rotateX(Math.PI / 2); // axis along Z, top (+0.5) at front
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const t = p.getZ(i) + 0.5;
    const e = t * t * (3 - 2 * t);
    let x = p.getX(i) * (rx0 + (rx1 - rx0) * e);
    let y = p.getY(i) * (ry0 + (ry1 - ry0) * e);
    if (flatBottom && y < 0) y *= 1 - flatBottom; // flatter underside
    y += y0 + (y1 - y0) * e;
    x = Math.abs(x) < 1e-6 ? 0 : x;
    p.setXYZ(i, x, y, z0 + (z1 - z0) * t);
  }
  g.computeVertexNormals();
  return g;
}

export function createCar(opts: { ghost?: boolean } = {}): Car {
  const ghost = !!opts.ghost;
  const group = new THREE.Group();

  const ghostMat = new THREE.MeshStandardMaterial({
    color: 0xdfe6ff,
    emissive: 0x5a6a90,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    roughness: 0.4,
  });
  const red = ghost ? ghostMat : new THREE.MeshPhysicalMaterial({ color: 0xc8000a, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06 });
  const carbon = ghost
    ? ghostMat
    : (() => {
        const cv = document.createElement("canvas");
        cv.width = cv.height = 64;
        const g = cv.getContext("2d")!;
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            g.fillStyle = (x + y) % 2 ? "#1b1b20" : "#131317";
            g.fillRect(x * 8, y * 8, 8, 8);
          }
        const t = new THREE.CanvasTexture(cv);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(6, 6);
        t.colorSpace = THREE.SRGBColorSpace;
        return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.38, metalness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 });
      })();
  const white = ghost ? ghostMat : new THREE.MeshPhysicalMaterial({ color: 0xf2f0ea, roughness: 0.3, clearcoat: 1 });
  const tyre = ghost ? ghostMat : new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });
  const rimMat = ghost ? ghostMat : new THREE.MeshStandardMaterial({ color: 0x2c2c32, roughness: 0.35, metalness: 0.85 });
  const titanium = ghost ? ghostMat : new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.3, metalness: 0.9 });

  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = !ghost;
    m.receiveShadow = !ghost;
    parent.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group) => {
    const m = add(new THREE.BoxGeometry(w, h, d), mat, parent);
    m.position.set(x, y, z);
    return m;
  };

  // ---- body
  add(tube(-0.75, 0.95, 0.4, 0.3, 0.36, 0.27, 0.42, 0.42, 20, 0.4), red); // survival cell
  add(tube(0.9, 2.62, 0.33, 0.24, 0.07, 0.06, 0.42, 0.26, 18, 0.4), red); // nose, drooping
  add(tube(-2.15, -0.65, 0.12, 0.16, 0.34, 0.44, 0.48, 0.62, 18), red); // engine cover
  add(tube(-0.55, -0.25, 0.13, 0.12, 0.15, 0.13, 0.96, 0.96, 14), carbon); // airbox ring
  const intake = box(0.18, 0.16, 0.04, new THREE.MeshBasicMaterial({ color: 0x050506 }), 0, 0.96, -0.22);
  intake.castShadow = false;
  // shark fin
  {
    const s = new THREE.Shape();
    s.moveTo(-2.15, 0.58);
    s.lineTo(-0.7, 0.95);
    s.lineTo(-0.7, 1.0);
    s.lineTo(-2.25, 0.92);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.016, bevelEnabled: false });
    g.rotateY(-Math.PI / 2);
    g.translate(0.008, 0, 0);
    add(g, red);
  }
  // sidepods with dark inlets
  for (const sx of [-1, 1]) {
    const pod = add(tube(-1.75, 0.35, 0.08, 0.1, 0.24, 0.24, 0.32, 0.42, 16, 0.5), red);
    pod.position.x = sx * 0.55;
    const inlet = box(0.34, 0.26, 0.02, new THREE.MeshBasicMaterial({ color: 0x060607 }), sx * 0.55, 0.43, 0.355);
    inlet.castShadow = false;
    // white livery flash along the pod
    const flash = add(tube(-1.2, 0.3, 0.07, 0.03, 0.2, 0.04, 0.58, 0.64, 12), white);
    flash.position.x = sx * 0.55;
  }
  // floor, plank and diffuser
  box(1.5, 0.03, 3.9, carbon, 0, 0.07, -0.3);
  box(0.3, 0.02, 3.6, new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.8 }), 0, 0.05, -0.3);
  {
    const d = box(1.0, 0.02, 0.6, carbon, 0, 0.17, -2.45);
    d.rotation.x = -0.32;
  }
  // rear crash structure + rain light
  box(0.14, 0.14, 0.5, carbon, 0, 0.36, -2.4);
  const rainLight = new THREE.MeshBasicMaterial({ color: 0x330000 });
  box(0.12, 0.08, 0.03, rainLight, 0, 0.38, -2.66).castShadow = false;

  // ---- front wing: three elements + endplates
  {
    box(1.95, 0.022, 0.42, carbon, 0, 0.1, 2.62);
    const f1 = box(1.85, 0.018, 0.22, red, 0, 0.16, 2.48);
    f1.rotation.x = -0.35;
    const f2 = box(1.8, 0.016, 0.18, white, 0, 0.22, 2.36);
    f2.rotation.x = -0.55;
    for (const sx of [-1, 1]) {
      box(0.02, 0.26, 0.55, carbon, sx * 0.98, 0.2, 2.55);
      box(0.02, 0.04, 0.6, red, sx * 0.98, 0.34, 2.53);
    }
    // nose pillars
    for (const sx of [-1, 1]) box(0.02, 0.16, 0.12, carbon, sx * 0.08, 0.19, 2.42);
  }

  // ---- rear wing: endplates, main plane, DRS flap (opens), beam wing
  const drsFlap = new THREE.Group();
  {
    const wingTop = label("EAHIYA", 512, 96, "#c8000a", "#f2f0ea", "900 72px system-ui, sans-serif");
    const mainMat = ghost ? ghostMat : new THREE.MeshPhysicalMaterial({ map: wingTop, roughness: 0.35, clearcoat: 1 });
    const main = box(1.0, 0.03, 0.3, mainMat, 0, 0.86, -2.5);
    main.rotation.x = 0.12;
    drsFlap.position.set(0, 0.92, -2.36); // hinge at the leading edge
    const flap = box(1.0, 0.022, 0.22, carbon, 0, 0, -0.11, drsFlap);
    flap.rotation.x = 0.55;
    group.add(drsFlap);
    const num = label("13", 256, 256, "#141417", "#f2f0ea", "900 170px system-ui, sans-serif");
    const plateMat = ghost ? ghostMat : new THREE.MeshPhysicalMaterial({ map: num, roughness: 0.4, clearcoat: 0.6 });
    for (const sx of [-1, 1]) {
      const p = box(0.02, 0.62, 0.62, [carbon, carbon, carbon, carbon, carbon, carbon].map((m, i) => (i === (sx > 0 ? 0 : 1) ? plateMat : m)) as unknown as THREE.Material, sx * 0.5, 0.72, -2.48);
      p.castShadow = !ghost;
    }
    box(0.85, 0.025, 0.2, carbon, 0, 0.42, -2.55).rotation.x = 0.3; // beam wing
    box(0.05, 0.5, 0.1, carbon, 0, 0.62, -2.45); // swan neck pylon
  }

  // ---- cockpit: driver helmet in the house livery, halo, mirrors
  {
    const helmetMat = ghost
      ? ghostMat
      : new THREE.MeshPhysicalMaterial({
          map: (() => {
            const cv = document.createElement("canvas");
            cv.width = 256;
            cv.height = 128;
            const g = cv.getContext("2d")!;
            g.fillStyle = "#c8000a";
            g.fillRect(0, 0, 256, 128);
            g.fillStyle = "#f2f0ea";
            g.fillRect(0, 44, 256, 14);
            g.fillStyle = "#141417";
            g.fillRect(0, 58, 256, 8);
            const t = new THREE.CanvasTexture(cv);
            t.colorSpace = THREE.SRGBColorSpace;
            return t;
          })(),
          roughness: 0.25,
          clearcoat: 1,
        });
    const helmet = add(new THREE.SphereGeometry(0.135, 24, 16), helmetMat);
    helmet.position.set(0, 0.8, -0.22);
    helmet.scale.set(0.95, 1, 1.08);
    const visor = add(new THREE.SphereGeometry(0.137, 24, 8, -0.9, 1.8, 1.25, 0.45), ghost ? ghostMat : new THREE.MeshPhysicalMaterial({ color: 0x0b0b0f, roughness: 0.05, metalness: 0.6, clearcoat: 1 }));
    visor.position.copy(helmet.position);
    visor.scale.copy(helmet.scale);
    box(0.5, 0.05, 0.62, carbon, 0, 0.7, -0.05); // cockpit rim
    const halo = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.3, 0.7, -0.5),
      new THREE.Vector3(-0.28, 0.86, -0.15),
      new THREE.Vector3(-0.16, 0.92, 0.2),
      new THREE.Vector3(0, 0.93, 0.32),
      new THREE.Vector3(0.16, 0.92, 0.2),
      new THREE.Vector3(0.28, 0.86, -0.15),
      new THREE.Vector3(0.3, 0.7, -0.5),
    ]);
    add(new THREE.TubeGeometry(halo, 40, 0.028, 8, false), titanium);
    add(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, 0.93, 0.32), new THREE.Vector3(0, 0.62, 0.58)), 4, 0.03, 8, false), titanium);
    for (const sx of [-1, 1]) {
      box(0.12, 0.06, 0.03, carbon, sx * 0.47, 0.72, 0.25);
      box(0.015, 0.1, 0.015, carbon, sx * 0.4, 0.66, 0.25);
    }
    const nose13 = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), ghost ? ghostMat : new THREE.MeshBasicMaterial({ map: label("13", 256, 256, "#c8000a", "#f2f0ea", "900 190px system-ui, sans-serif"), transparent: false }));
    nose13.rotation.set(-Math.PI / 2 + 0.1, 0, Math.PI); // reads the right way up from the cockpit
    nose13.position.set(0, 0.62, 1.45);
    group.add(nose13);
  }

  // ---- wheels, suspension, brake glow
  const R = 0.36;
  const steer: THREE.Group[] = [];
  const spin: THREE.Group[] = [];
  const brakeGlow = new THREE.MeshBasicMaterial({ color: 0xff5a14, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const tyreGeoF = new THREE.CylinderGeometry(R, R, 0.3, 36, 1);
  const tyreGeoR = new THREE.CylinderGeometry(R, R, 0.4, 36, 1);
  const stripe = ghost ? ghostMat : new THREE.MeshBasicMaterial({ color: 0xd8222a, side: THREE.DoubleSide });
  const rimGeo = new THREE.CylinderGeometry(R * 0.62, R * 0.62, 0.02, 24);
  for (const [x, z, front] of [
    [0.82, 1.78, true],
    [-0.82, 1.78, true],
    [0.8, -1.82, false],
    [-0.8, -1.82, false],
  ] as const) {
    const s = new THREE.Group();
    s.position.set(x, R, z);
    group.add(s);
    if (front) steer.push(s);
    const w = new THREE.Group();
    s.add(w);
    spin.push(w);
    const width = front ? 0.3 : 0.4;
    const t = add(front ? tyreGeoF : tyreGeoR, tyre, w);
    t.rotation.z = Math.PI / 2;
    const side = Math.sign(x);
    // sidewall stripe + rim + spokes on the outer face
    const ring = add(new THREE.RingGeometry(R * 0.8, R * 0.86, 36), stripe, w);
    ring.rotation.y = (side * Math.PI) / 2;
    ring.position.x = side * (width / 2 + 0.002);
    const rim = add(rimGeo, rimMat, w);
    rim.rotation.z = Math.PI / 2;
    rim.position.x = side * (width / 2 - 0.005);
    for (let k = 0; k < 5; k++) {
      const sp = box(0.02, R * 1.15, 0.035, rimMat, side * (width / 2 + 0.004), 0, 0, w);
      sp.rotation.x = (k / 5) * Math.PI;
    }
    if (!ghost) {
      const glow = new THREE.Mesh(new THREE.CircleGeometry(R * 0.5, 24), brakeGlow);
      glow.rotation.y = (side * Math.PI) / 2;
      glow.position.x = side * (width / 2 + 0.008);
      s.add(glow);
    }
    // wishbones
    if (!ghost) {
      for (const dy of [-0.08, 0.1]) {
        const a = new THREE.Vector3(side * 0.25, 0.38 + dy, z + 0.25);
        const b = new THREE.Vector3(x - side * 0.15, R + dy, z);
        const c = new THREE.Vector3(side * 0.25, 0.38 + dy, z - 0.25);
        for (const [p, q] of [
          [a, b],
          [c, b],
        ]) {
          const len = p.distanceTo(q);
          const m = add(new THREE.CylinderGeometry(0.012, 0.012, len, 6), carbon);
          m.position.copy(p).add(q).multiplyScalar(0.5);
          m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize());
        }
      }
    }
  }

  return { group, steer, spin, drsFlap, brakeGlow, rainLight, wheelRadius: R };
}
