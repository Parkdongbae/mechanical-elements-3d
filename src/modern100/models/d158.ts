// 158 돌려 조이는 신발 끈 — 신발 등의 다이얼을 돌리면 속 감개에 가는 끈이 감겨 신발이 조여지고,
// 톱니바퀴에 걸린 멈춤쇠가 거꾸로 돌지 못하게 막는다. 다이얼을 당겨 올리면 톱니바퀴가 멈춤쇠 위로 빠져 풀린다.
// 설계표 docs/modern100-sheets/158.md 「업그레이드 결과」 · 식은 kit/k158.ts. 소리 없음.
// 좌표: 신발은 발끝이 +x. 끈과 다이얼은 「끈 면」(deck: 신발 등의 평평한 비탈) 로컬 — ly 가 비탈에 수직.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, rotArrow, setMM, tag } from '../../mm507/kit';
import { brass, chrome, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { annularSector, circlePath, extrude, lathe, merge, mesh, pathFrom, shapeFrom, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k158';

const DEG = K.DEG;
const TAU = Math.PI * 2;
const PURPLE = 0x7a4fd0;
const BLUE = 0x2f7fd8;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** 끈 면에서 위에서 본 각(도, 반시계)과 반지름 → 윤곽 좌표(X = lx, Y = −z) */
const pol = (r: number, deg: number): V2 => [r * Math.cos(deg * DEG), r * Math.sin(deg * DEG)];

// ───────────── 신발 모양 ─────────────
const YS = 0.33; //            밑창 윗면
const X_HEEL = -1.45;
const X_TOE = 1.5;
const HOLE_X = -0.95; //       발 넣는 구멍 가운데
const HOLE_A = 0.34;
const HOLE_B = 0.31;
const X0 = -0.3; //            다이얼 축의 x
const SLOPE = 0.42 / 1.32; //  신발 등의 비탈(x −0.6 ~ 0.72)

/** 점 표를 매끄럽게 잇기(에르미트) */
function curve(tab: V2[]): (x: number) => number {
  return (x: number): number => {
    const n = tab.length;
    if (x <= tab[0]![0]) return tab[0]![1];
    if (x >= tab[n - 1]![0]) return tab[n - 1]![1];
    let i = 0;
    while (x > tab[i + 1]![0]) i++;
    const [x1, y1] = tab[i]!;
    const [x2, y2] = tab[i + 1]!;
    const slope = (j: number): number => {
      const a = tab[Math.max(0, j - 1)]!;
      const b = tab[Math.min(n - 1, j + 1)]!;
      return (b[1] - a[1]) / (b[0] - a[0]);
    };
    const s = (y2 - y1) / (x2 - x1);
    // 기울기를 구간 기울기에 맞춰 눌러 넘침을 막는다
    const lim = (m: number): number => (s === 0 || m * s <= 0 ? 0 : Math.sign(s) * Math.min(Math.abs(m), 3 * Math.abs(s)));
    const h = x2 - x1;
    const t = (x - x1) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y1 + (t3 - 2 * t2 + t) * h * lim(slope(i)) + (-2 * t3 + 3 * t2) * y2 + (t3 - t2) * h * lim(slope(i + 1));
  };
}
const widthAt = curve([[-1.45, 0], [-1.43, 0.19], [-1.37, 0.34], [-1.22, 0.48], [-1.0, 0.54], [-0.6, 0.55], [0, 0.58], [0.5, 0.63], [0.9, 0.65], [1.15, 0.6], [1.33, 0.48], [1.43, 0.33], [1.48, 0.19], [1.5, 0]]);
const topCurve = curve([[-1.45, 0.92], [-1.32, 1.07], [-1.05, 1.11], [-0.6, 1.04]]);
const toeCurve = curve([[0.72, 0.62], [0.95, 0.575], [1.15, 0.56], [1.33, 0.515], [1.43, 0.46], [1.5, 0.39]]);
const heightAt = (x: number): number => (x < -0.6 ? topCurve(x) : x > 0.72 ? toeCurve(x) : 1.04 - SLOPE * (x + 0.6));
const flatCurve = curve([[-1.45, 0], [-1.36, 0.28], [-1.2, 0.4], [-0.6, 0.46], [0.72, 0.46], [1.15, 0.34], [1.5, 0]]);
const flatAt = (x: number): number => Math.min(flatCurve(x), widthAt(x) * 0.82);
const holeAt = (x: number): number => {
  const q = (x - HOLE_X) / HOLE_A;
  return Math.abs(q) >= 1 ? 0 : Math.min(HOLE_B * Math.sqrt(1 - q * q), flatAt(x) - 0.015);
};
/** 옆벽의 점: s 0(밑창) ~ 1(윗면 가장자리) */
function sideAt(x: number, s: number): [number, number] {
  const t = (s * Math.PI) / 2;
  const w = widthAt(x);
  const f = flatAt(x);
  const z = f + (w - f) * Math.pow(Math.max(0, Math.cos(t)), 0.6);
  const y = YS + (heightAt(x) - YS) * Math.pow(Math.sin(t), 0.62);
  return [y, z];
}

/** 격자 (열 i, 행 j) 곡면 */
function grid(cols: number, rows: number, f: (i: number, j: number) => [number, number, number]): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const uv: number[] = [];
  for (let i = 0; i <= cols; i++) {
    for (let j = 0; j <= rows; j++) {
      pos.push(...f(i, j));
      uv.push(i / cols, j / rows);
    }
  }
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const a = i * (rows + 1) + j;
      const b = a + rows + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** x0 ~ x1 구간의 갑피(양 옆벽 + 윗면. 발 넣는 구멍은 비운다) */
function upperGeo(x0: number, x1: number): THREE.BufferGeometry {
  const n = Math.max(8, Math.round((x1 - x0) / 0.025));
  const xs = (i: number): number => x0 + ((x1 - x0) * i) / n;
  const parts: THREE.BufferGeometry[] = [];
  // 옆벽(j 0~14)과 윗면(j 15~20)을 한 곡면으로 이어 법선이 매끈하게
  for (const sg of [1, -1]) {
    parts.push(
      grid(n, 20, (i, j) => {
        const x = xs(i);
        if (j <= 14) {
          const [y, z] = sideAt(x, j / 14);
          return [x, y, sg * z];
        }
        const h = holeAt(x);
        const f = flatAt(x);
        const z = f + ((h - f) * (j - 14)) / 6;
        // 발가락 쪽은 윗면이 살짝 볼록하다(끈 자리는 평평)
        const crown = 0.07 * K.smooth((x - 0.74) / 0.25) * K.smooth((1.46 - x) / 0.2);
        const q = f > 0.001 ? z / f : 1;
        return [x, heightAt(x) + crown * (1 - q * q), sg * z];
      })
    );
  }
  return merge(parts);
}

/** 옆벽 겉면에서 lift 만큼 떠 있는 점(면의 바깥 방향으로) */
function skin(x: number, s: number, sg: number, lift: number): THREE.Vector3 {
  const at = (xx: number, ss: number): THREE.Vector3 => {
    const [y, z] = sideAt(xx, ss);
    return v3(xx, y, sg * z);
  };
  const p = at(x, s);
  const dx = at(x + 0.01, s).sub(at(x - 0.01, s));
  const ds = at(x, Math.min(0.999, s + 0.01)).sub(at(x, Math.max(0.001, s - 0.01)));
  const n = dx.cross(ds).normalize();
  if (n.z * sg < 0) n.negate();
  return p.addScaledVector(n, lift);
}

/** 옆벽에 납작하게 덧댄 띠(양 끝으로 갈수록 가늘어진다) */
function band(x0: number, x1: number, s: (x: number) => number, sg: number, half: number): THREE.BufferGeometry {
  return grid(48, 2, (i, j) => {
    const q = i / 48;
    const x = x0 + (x1 - x0) * q;
    const h = half * Math.min(1, 0.15 + 3 * Math.min(q, 1 - q));
    const p = skin(x, s(x) + (j - 1) * h, sg, 0.005);
    return [p.x, p.y, p.z];
  });
}

/** 바느질 땀: 한 줄을 따라 띄엄띄엄 놓은 짧은 실 */
function stitches(lines: { x0: number; x1: number; s: number; sg: number }[], mat: THREE.Material): THREE.InstancedMesh {
  const geo = new THREE.CapsuleGeometry(0.0045, 0.026, 3, 6);
  geo.rotateZ(Math.PI / 2);
  const list: THREE.Matrix4[] = [];
  const q = new THREE.Quaternion();
  const one = v3(1, 1, 1);
  for (const l of lines) {
    const n = Math.floor((l.x1 - l.x0) / 0.065);
    for (let i = 0; i <= n; i++) {
      const x = l.x0 + i * 0.065;
      const p = skin(x, l.s, l.sg, 0.002);
      const d = skin(x + 0.012, l.s, l.sg, 0.002).sub(skin(x - 0.012, l.s, l.sg, 0.002)).normalize();
      q.setFromUnitVectors(v3(1, 0, 0), d);
      list.push(new THREE.Matrix4().compose(p, q, one));
    }
  }
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((v, i) => m.setMatrixAt(i, v));
  return m;
}

/** 혀: 끈 밑의 평평한 판에서 뒤 끝이 발 넣는 구멍 위로 말려 올라가는 한 조각 */
function tongueGeo(): THREE.BufferGeometry {
  const lift = curve([[-0.5, 0.19], [-0.42, 0.13], [-0.34, 0.05], [-0.26, 0.008], [-0.18, 0], [1.05, 0]]);
  const x0 = -0.5;
  const x1 = 1.045;
  const R = 0.13;
  const cols = 80;
  const xs = (i: number): number => x0 + ((x1 - x0) * (1 - Math.cos((Math.PI * i) / cols))) / 2;
  const half = (x: number): number => {
    const w = 0.235 + 0.055 * K.smooth((x + 0.42) / 0.3);
    const d = Math.min(R, Math.max(0, x0 + R - x, x - (x1 - R)));
    return w - R + Math.sqrt(Math.max(0, R * R - d * d));
  };
  return grid(cols, 8, (i, j) => {
    const x = xs(i);
    const w = half(x);
    const t = 0.008 + 0.012 * K.smooth((-0.22 - x) / 0.2); // 평평한 곳은 갑피 위에 얹힌다(ly 0 ~ 0.016)
    const c = 0.005;
    const loop: V2[] = [[-w + c, -t], [-w, -t + c], [-w, t - c], [-w + c, t], [w - c, t], [w, t - c], [w, -t + c], [w - c, -t], [-w + c, -t]];
    const [z, y] = loop[j]!;
    return [x, lift(x) + 0.0085 + y, z];
  });
}

function soleGeo(grow: number, y0: number, y1: number, c: number): THREE.BufferGeometry {
  const pts: V2[] = [];
  const n = 60;
  const xs = (i: number): number => X_HEEL + ((X_TOE - X_HEEL) * (1 - Math.cos((Math.PI * i) / n))) / 2;
  pts.push([X_HEEL - grow, 0]);
  for (let i = 1; i < n; i++) pts.push([xs(i), -(widthAt(xs(i)) + grow)]);
  pts.push([X_TOE + grow, 0]);
  for (let i = n - 1; i > 0; i--) pts.push([xs(i), widthAt(xs(i)) + grow]);
  const g = extrude(shapeFrom(pts), y1 - y0, c, 8, 2);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 둥근 사각형(겹친 점 없이 — geom 의 roundedRect 는 이음매에 같은 점이 두 번 들어가 모따기하면 면이 터진다) */
function rrect(x0: number, y0: number, x1: number, y1: number, r: number): THREE.Shape {
  const out: V2[] = [];
  const corners: [number, number, number][] = [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180]
  ];
  for (const [cx, cy, a0] of corners) {
    for (let k = 0; k <= 8; k++) {
      const [x, y] = pol(r, a0 + (k * 90) / 8);
      const p: V2 = [cx + x, cy + y];
      const q = out[out.length - 1];
      if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4) out.push(p);
    }
  }
  const a = out[0]!;
  const b = out[out.length - 1]!;
  if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4) out.pop();
  return shapeFrom(out);
}

/** 끈 면 위의 판: 윤곽(X = lx, Y = −z)을 ly y0 ~ y1 로 */
function deckPlate(shape: THREE.Shape, y0: number, y1: number, c = 0.004, segs = 32): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, segs);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 지시선이 닿을 보이지 않는 작은 삼각형 */
function tip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const m = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** +y 를 향한 곧은 화살표(길이 len) */
function straightArrow(name: string, color: number, len: number): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.85);
  const shaft = new THREE.CylinderGeometry(0.014, 0.014, len - 0.07, 12);
  shaft.translate(0, (len - 0.07) / 2, 0);
  const head = new THREE.ConeGeometry(0.038, 0.07, 16);
  head.translate(0, len - 0.035, 0);
  grp.add(mesh(shaft, m), mesh(head, m));
  grp.traverse((o) => {
    o.castShadow = false;
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildD158(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.0, 2.6));

  // ───────────── 재질 ─────────────
  const matUpper = plastic(0x9db0c9, { roughness: 0.92 });
  const matPanel = plastic(0x647b9c, { roughness: 0.8 });
  const matTongue = plastic(0x7d91ae, { roughness: 0.95 });
  const matLining = plastic(0x3b4350, { roughness: 0.9 });
  const matMid = plastic(0xf1eee6, { roughness: 0.6 });
  const matOut = rubber({ color: 0x3a3f47 });
  const matStitch = paint(0xf4f6f8, { roughness: 0.8, metalness: 0 });
  const matFlap = plastic(0x3f5578, { roughness: 0.7 });
  const matGuide = plastic(0x242a33, { roughness: 0.45 });
  const matLace = plastic(0xf07a0e, { roughness: 0.45 });
  const matBase = plastic(0x2a2f37, { roughness: 0.5 });
  const matSpool = plastic(0xe9ebee, { roughness: 0.4 });
  const matPost = steel();
  const matWheel = brass();
  const matPawl = paint(BLUE, { roughness: 0.35, metalness: 0.35 });
  const matCap = plastic(0x2c323b, { roughness: 0.35 });
  const matGrip = rubber({ color: 0x14171b });
  const matAccent = chrome({ roughness: 0.22 });
  const matSkin = plastic(0xdfa985, { roughness: 0.7 });
  const matNail = plastic(0xf2cdbb, { roughness: 0.3 });
  const matSleeve = plastic(0x55606e, { roughness: 0.95 });
  for (const m of [matUpper, matPanel, matLining, matTongue]) m.side = THREE.DoubleSide;

  // ───────────── 신발 ─────────────
  const shoe = named(new THREE.Group(), 'shoe');
  g.add(shoe);
  shoe.add(named(mesh(soleGeo(0.055, 0.18, 0.245, 0.018), matOut), 'outsole'));
  shoe.add(named(mesh(soleGeo(0.035, 0.245, 0.35, 0.03), matMid), 'midsole'));
  shoe.add(named(mesh(upperGeo(X_HEEL, -1.08), matPanel), 'heelPanel'));
  shoe.add(named(mesh(upperGeo(-1.08, 0.98), matUpper), 'upper'));
  shoe.add(named(mesh(upperGeo(0.98, X_TOE), matPanel), 'toeCap'));
  {
    const bands: THREE.BufferGeometry[] = [];
    const lines: { x0: number; x1: number; s: number; sg: number }[] = [];
    for (const sg of [1, -1]) {
      // 옆면의 덧댄 띠: 뒤꿈치에서 끈 자리로 비스듬히 올라간다
      bands.push(band(-1.12, 0.45, (x) => 0.14 + 0.66 * K.smooth((x + 1.12) / 1.57), sg, 0.055));
      bands.push(band(-0.72, 0.62, (x) => 0.1 + 0.5 * K.smooth((x + 0.72) / 1.34), sg, 0.028));
      lines.push({ x0: -1.3, x1: 1.34, s: 0.07, sg });
      lines.push({ x0: 1.02, x1: 1.34, s: 0.6, sg });
    }
    for (const b of bands) shoe.add(named(mesh(b, matPanel), 'sideStripe'));
    shoe.add(named(stitches(lines, matStitch), 'stitching'));
  }
  // 발 넣는 구멍: 두툼한 테 + 안감 + 안창
  {
    const rim: THREE.Vector3[] = [];
    const low: THREE.Vector3[] = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * TAU;
      const x = HOLE_X + HOLE_A * Math.cos(a);
      const z = Math.sign(Math.sin(a)) * Math.min(HOLE_B * Math.abs(Math.sin(a)), Math.max(0, flatAt(x) - 0.015));
      rim.push(v3(x, heightAt(x) + 0.004, z));
      low.push(v3(HOLE_X + HOLE_A * 0.9 * Math.cos(a), 0.52, 0.27 * Math.sin(a)));
    }
    // 두툼한 테는 앞(혀 자리)이 트인 말굽 모양
    const open = rim.slice(7, 58);
    shoe.add(named(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(open), 110, 0.052, 16, false), matFlap), 'collar'));
    for (const p of [open[0]!, open[open.length - 1]!]) {
      const end = new THREE.SphereGeometry(0.052, 16, 12);
      end.translate(p.x, p.y, p.z);
      shoe.add(named(mesh(end, matFlap), 'collarEnd'));
    }
    shoe.add(
      named(
        mesh(
          grid(64, 1, (i, j) => {
            const p = j === 0 ? low[i % 64]! : rim[i % 64]!;
            return [p.x, p.y, p.z];
          }),
          matLining
        ),
        'lining'
      )
    );
    const floor = new THREE.CircleGeometry(1, 48);
    floor.scale(HOLE_A * 0.9, 0.27, 1);
    floor.rotateX(-Math.PI / 2);
    floor.translate(HOLE_X, 0.521, 0);
    shoe.add(named(mesh(floor, matLining), 'insole'));
  }
  // 뒤꿈치 당김 고리
  {
    const loop = new THREE.TorusGeometry(0.11, 0.028, 12, 32, Math.PI * 1.25);
    loop.rotateZ(-Math.PI * 0.1);
    loop.scale(0.8, 1, 1);
    loop.translate(X_HEEL + 0.08, 1.04, 0);
    shoe.add(named(mesh(loop, matFlap), 'heelLoop'));
  }

  // ───────────── 끈 면(신발 등) ─────────────
  const deck = new THREE.Group(); // 끈 면 좌표를 주는 빈 그릇(부품이 아니라 이름을 붙이지 않는다)
  deck.position.set(X0, heightAt(X0), 0);
  deck.rotation.z = -Math.atan(SLOPE);
  g.add(deck);
  // 혀(발등 덮개): 뒤 끝이 발 넣는 구멍 위로 말려 올라간 한 조각
  deck.add(named(mesh(tongueGeo(), matTongue), 'tongue'));

  // ───────────── 조임 레일(끈 고리를 단 양쪽 덮개) — z 로 미끄러진다 ─────────────
  const FLAP_W = 0.17;
  const flapGeo = deckPlate(rrect(0.2, -FLAP_W / 2, 1.04, FLAP_W / 2, 0.075), 0.017, 0.044, 0.008);
  // 옆천: 갑피 윗가장자리(z ±0.455)와 레일 밑을 잇는 천. 레일이 안쪽으로 가면 끌려 늘어난다
  const GUS_Z = 0.455;
  const gusGeo = deckPlate(shapeFrom([[0.24, 0], [0.98, 0], [0.99, -1], [0.25, -1]]), 0.001, 0.0172, 0);
  {
    // 바깥 끝은 갑피에 녹아들 만큼 얇고 레일 밑에서만 두껍다(판자가 얹힌 것처럼 보이지 않게)
    const p = gusGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.009) p.setY(i, 0.0025 + 0.0147 * p.getZ(i));
    gusGeo.computeVertexNormals();
  }
  const gussets = [1, -1].map((sg) => {
    const m = named(mesh(gusGeo, matUpper), sg > 0 ? 'gussetR' : 'gussetL');
    m.position.z = sg * GUS_Z;
    deck.add(m);
    return { m, sg };
  });
  const stitchGeo = new THREE.CapsuleGeometry(0.005, 0.03, 3, 6);
  stitchGeo.rotateZ(Math.PI / 2);
  const rails: THREE.Group[] = [];
  for (const sg of [1, -1]) {
    const rail = named(new THREE.Group(), sg > 0 ? 'railR' : 'railL');
    rail.add(named(mesh(flapGeo, matFlap), `${rail.name}Flap`));
    const st = new THREE.InstancedMesh(stitchGeo, matStitch, 13);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 13; i++) {
      m4.makeTranslation(0.29 + i * 0.056, 0.045, sg * (FLAP_W / 2 - 0.013));
      st.setMatrixAt(i, m4);
    }
    st.name = `${rail.name}Stitch`;
    rail.add(st);
    const guideParts: THREE.BufferGeometry[] = [];
    // 고리: 끈이 lx 방향으로 속을 지난다. 끈은 가운데 쪽으로 당겨지므로 안쪽 다리에 기대어 걸린다
    const cz = sg * (K.GUIDE_IN - FLAP_W / 2 + 0.022);
    for (const gx of K.GUIDE_X) {
      const arch = new THREE.TorusGeometry(0.047, 0.014, 10, 24, Math.PI);
      arch.rotateY(Math.PI / 2);
      arch.translate(gx, 0.044, cz);
      const foot = lathe([[0, 0], [0.022, 0], [0.022, 0.006], [0.014, 0.011], [0, 0.011]], 16);
      const f2 = foot.clone();
      foot.translate(gx, 0.042, cz - 0.047);
      f2.translate(gx, 0.042, cz + 0.047);
      guideParts.push(arch, foot, f2);
    }
    rail.add(named(mesh(merge(guideParts), matGuide), `${rail.name}Guides`));
    deck.add(rail);
    rails.push(rail);
  }
  const [railNear, railFar] = [rails[0]!, rails[1]!];

  // ───────────── 끈: 구멍 → 고리 여섯(속을 지나간다) → 구멍 ─────────────
  const LR = 0.011;
  const unit = new THREE.CylinderGeometry(LR, LR, 1, 10);
  const ball = new THREE.SphereGeometry(LR, 10, 8);
  const lace = named(new THREE.Group(), 'lace');
  deck.add(lace);
  const NSEG = 15; // 바깥 15 토막(되돌아오는 두 토막은 엇갈림을 넘느라 가운데가 솟는다)
  const segs: THREE.Mesh[] = [];
  const knots: THREE.Mesh[] = [];
  for (let i = 0; i < NSEG; i++) segs.push(mesh(unit, matLace, lace));
  for (let i = 0; i <= NSEG; i++) knots.push(mesh(ball, matLace, lace));
  const inner = [mesh(unit, matLace, lace), mesh(unit, matLace, lace)];
  const innerEnd = [mesh(ball, matLace, lace), mesh(ball, matLace, lace)];
  const LY_A = 0.062;
  const LY_B = 0.08;
  const UP = v3(0, 1, 0);
  const dir = new THREE.Vector3();
  const between = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void => {
    dir.subVectors(b, a);
    const len = dir.length();
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, dir.normalize());
    m.scale.set(1, len, 1);
  };
  const pts = Array.from({ length: NSEG + 1 }, () => new THREE.Vector3());
  const tmpT = new THREE.Vector3();

  // ───────────── 다이얼: 받침 · 몸통 벽 · 감개 · 톱니바퀴 · 멈춤쇠 · 뚜껑 ─────────────
  const dialBase = named(new THREE.Group(), 'dialBase');
  deck.add(dialBase);
  dialBase.add(named(mesh(lathe([[0, 0.012], [0.24, 0.012], [0.248, 0.02], [0.236, 0.036], [0, 0.036]], 64), matBase), 'dialFlange'));
  {
    // 몸통 벽: 끈이 나오는 두 곳(±26°)을 튼다
    const arc = (a0: number, a1: number, y0 = 0.036, y1 = 0.102): THREE.BufferGeometry => deckPlate(annularSector(0.178, 0.2, a0 * DEG, a1 * DEG), y0, y1, 0.002, 64);
    // 끈 구멍: 벽을 구멍 아래·위 두 토막으로 남긴다(+26° 는 낮은 끈, −26° 는 높은 끈)
    dialBase.add(
      named(
        mesh(
          merge([arc(35, 325), arc(-17, 17), arc(17, 35, 0.036, LY_A - 0.012), arc(17, 35, LY_A + 0.012, 0.102), arc(-35, -17, 0.036, LY_B - 0.012), arc(-35, -17, LY_B + 0.012, 0.102)]),
          matBase
        ),
        'dialWall'
      )
    );
    const eyes: THREE.BufferGeometry[] = [];
    for (const sg of [1, -1]) {
      const e = new THREE.TorusGeometry(0.018, 0.0075, 10, 24);
      e.rotateY(Math.PI / 2 + sg * 4 * DEG);
      e.translate(0.19, sg < 0 ? LY_A : LY_B, sg * 0.092);
      eyes.push(e);
    }
    dialBase.add(named(mesh(merge(eyes), matAccent), 'ports'));
  }
  // 멈춤쇠 축 핀
  const PHI = 250; // 멈춤쇠 끝이 닿는 각
  const PIV = pol(0.155, 300);
  dialBase.add(named(mesh(lathe([[0, 0.036], [0.014, 0.036], [0.014, 0.14], [0.022, 0.14], [0.022, 0.15], [0.016, 0.156], [0, 0.156]], 24).translate(PIV[0], 0, -PIV[1]), matPost), 'pawlPin'));

  const R_ROOT = 0.108;
  const R_TOP = 0.135;
  const sq = (h: number): THREE.Path => pathFrom([[-h, -h], [-h, h], [h, h], [h, -h]]);

  // 감개(다이얼과 함께 돈다): 아래 원판 · 감는 통 · 네모 축
  const spool = named(new THREE.Group(), 'spool');
  deck.add(spool);
  {
    const body = lathe([[0, 0.038], [0.116, 0.038], [0.12, 0.044], [0.114, 0.05], [0.046, 0.05], [0.046, 0.096], [0.036, 0.108], [0, 0.108]], 48);
    spool.add(named(mesh(body, matSpool), 'spoolBody'));
    const post = extrude(shapeFrom([[-0.022, -0.022], [0.022, -0.022], [0.022, 0.022], [-0.022, 0.022]]), 0.134, 0.004);
    post.rotateX(-Math.PI / 2);
    post.translate(0, 0.094 + 0.067, 0);
    spool.add(named(mesh(post, matPost), 'spoolPost'));
  }
  // 감긴 끈(두 겹 나선): 감긴 만큼만 그린다
  const BASE_TURN = 0.75;
  const MAX_TURN = BASE_TURN + K.THETA_MAX / 360;
  const R0 = 0.058;
  const GROW = 0.022;
  const SPN = 160;
  const radiusAt = (turn: number): number => R0 + GROW * turn;
  /** 끈 구멍에서 반지름 r 인 감개에 접선으로 닿는 각(rad) */
  const tangentAngle = (sg: number, r: number): number => Math.atan2(-sg * K.PORT[1], K.PORT[0]) - Math.acos(r / Math.hypot(K.PORT[0], K.PORT[1]));
  const coils = [-1, 1].map((sg) => {
    const aEnd = tangentAngle(sg, radiusAt(1.2));
    const y = sg < 0 ? LY_A : LY_B;
    const path: THREE.Vector3[] = [];
    for (let i = 0; i <= SPN; i++) {
      const turn = (MAX_TURN * i) / SPN;
      const a = aEnd + (turn - BASE_TURN) * TAU;
      path.push(v3(radiusAt(turn) * Math.cos(a), y, -radiusAt(turn) * Math.sin(a)));
    }
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), SPN, LR, 8, false);
    const m = named(mesh(geo, matLace), sg < 0 ? 'coilA' : 'coilB');
    deck.add(m);
    return { m, geo, aEnd, sg, y };
  });

  // 톱니바퀴 + 목(뚜껑과 한 몸, 감개의 네모 축을 타고 오르내린다)
  const knob = named(new THREE.Group(), 'knob');
  deck.add(knob);
  {
    const teeth: V2[] = [];
    for (let k = 0; k < K.TEETH; k++) {
      // 한 이: 뿌리에서 천천히 올라가다가 반지름 방향으로 뚝 떨어진다
      for (let i = 0; i <= 8; i++) teeth.push(pol(R_ROOT + ((R_TOP - R_ROOT) * i) / 8, PHI + (k + (i / 8) * 0.999) * K.PITCH));
    }
    // 살 넷 사이를 비워 아래 감개에 감긴 끈이 보이게
    const s = shapeFrom(teeth);
    for (let i = 0; i < 4; i++) {
      const a0 = (90 * i + 9) * DEG;
      const a1 = (90 * i + 81) * DEG;
      const h = new THREE.Path();
      h.absarc(0, 0, 0.094, a0, a1, false);
      h.absarc(0, 0, 0.052, a1, a0, true);
      h.closePath();
      s.holes.push(h);
    }
    s.holes.push(sq(0.0235));
    knob.add(named(mesh(deckPlate(s, 0.114, 0.14, 0.0025), matWheel), 'ratchet'));
    const boss = new THREE.Shape();
    boss.absarc(0, 0, 0.042, 0, TAU, false);
    boss.holes.push(sq(0.0235));
    knob.add(named(mesh(deckPlate(boss, 0.14, 0.19, 0.003), matWheel), 'boss'));
  }
  // 뚜껑(손잡이)
  const cap = named(new THREE.Group(), 'cap');
  knob.add(cap);
  cap.add(
    named(
      mesh(
        lathe(
          [[0.206, 0.108], [0.222, 0.106], [0.232, 0.114], [0.232, 0.2], [0.222, 0.224], [0.19, 0.244], [0.12, 0.262], [0, 0.268], [0, 0.245], [0.07, 0.242], [0.07, 0.19], [0.2, 0.19], [0.206, 0.182], [0.206, 0.108]],
          64
        ),
        matCap
      ),
      'capShell'
    )
  );
  {
    const rib = new THREE.CapsuleGeometry(0.0105, 0.068, 4, 8);
    const ribs = new THREE.InstancedMesh(rib, matGrip, 32);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * TAU;
      m4.makeTranslation(0.234 * Math.cos(a), 0.157, 0.234 * Math.sin(a));
      ribs.setMatrixAt(i, m4);
    }
    ribs.name = 'capGrip';
    ribs.castShadow = true;
    cap.add(ribs);
    const ring = new THREE.TorusGeometry(0.135, 0.012, 10, 64);
    ring.rotateX(Math.PI / 2);
    ring.translate(0, 0.26, 0);
    cap.add(named(mesh(ring, matAccent), 'capRing'));
    // 돌아가는 것이 보이는 표시(화살촉 모양)
    const mark = deckPlate(shapeFrom([[0.11, 0], [0.055, 0.036], [0.066, 0], [0.055, -0.036]]), 0.258, 0.274, 0.002);
    cap.add(named(mesh(mark, matLace), 'capMark'));
  }

  // 멈춤쇠: 축 핀에서 뻗은 갈고리. 끝이 이를 타고 넘고, 거꾸로 돌면 이의 턱에 걸린다
  const pawl = named(new THREE.Group(), 'pawl');
  pawl.position.set(PIV[0], 0, -PIV[1]);
  dialBase.add(pawl);
  {
    const rel = (p: V2): V2 => [p[0] - PIV[0], p[1] - PIV[1]];
    const shape = shapeFrom(
      [pol(R_ROOT + 0.001, PHI), pol(0.146, 268), pol(0.14, 290), pol(0.146, 303), pol(0.172, 301), pol(0.166, 284), pol(0.163, 266), pol(0.145, 248)].map(rel)
    );
    const eye = new THREE.Shape();
    eye.absarc(0, 0, 0.027, 0, TAU, false);
    eye.holes.push(circlePath(0, 0, 0.0145));
    pawl.add(named(mesh(merge([deckPlate(shape, 0.116, 0.137, 0.002), deckPlate(eye, 0.115, 0.138, 0.002)]), matPawl), 'pawlArm'));
  }
  // 멈춤쇠를 톱니 쪽으로 누르는 가는 용수철(벽 위 기둥 → 멈춤쇠 등)
  const SPR = pol(0.189, 262);
  dialBase.add(named(mesh(lathe([[0, 0.1], [0.009, 0.1], [0.009, 0.136], [0, 0.14]], 16).translate(SPR[0], 0, -SPR[1]), matPost), 'springPost'));
  const spring = named(mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 1, 8), matAccent), 'pawlSpring');
  dialBase.add(spring);
  const sprA = v3(SPR[0], 0.127, -SPR[1]);
  const sprB = new THREE.Vector3();

  // ───────────── 손가락(엄지와 검지가 다이얼 톱니 테를 잡고 돌린다) ─────────────
  const hand = named(new THREE.Group(), 'hand');
  deck.add(hand);
  const PALM = v3(-0.5, 0.56, 0);
  const jointGeo = new THREE.SphereGeometry(1, 32, 24);
  // 손가락은 마디 네 점(손바닥 · 손가락 뿌리 · 굽은 마디 · 끝)을 매끈하게 지나는 한 줄기 — 정점 버퍼만 고쳐 쓴다
  const F_RINGS = 30;
  const F_SEG = 24;
  const fingerRig = [100, 260].map((a, f) => {
    const r = f === 0 ? 0.08 : 0.07; // 엄지가 조금 굵다
    const geo = new THREE.BufferGeometry();
    const n = (F_RINGS + 1) * (F_SEG + 1);
    const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    const nor = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    const idx: number[] = [];
    for (let i = 0; i < F_RINGS; i++) {
      for (let j = 0; j < F_SEG; j++) {
        const p = i * (F_SEG + 1) + j;
        const q = p + F_SEG + 1;
        idx.push(p, p + 1, q, q, p + 1, q + 1);
      }
    }
    geo.setAttribute('position', pos);
    geo.setAttribute('normal', nor);
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    geo.setIndex(idx);
    const tube = named(mesh(geo, matSkin, hand), f === 0 ? 'thumb' : 'indexFinger');
    tube.frustumCulled = false;
    const tipBall = mesh(jointGeo, matSkin, hand);
    tipBall.scale.setScalar(r);
    const nail = mesh(jointGeo, matNail, hand);
    nail.scale.set(r * 0.62, r * 0.8, r * 0.3);
    return { a, r, geo, pos, nor, tipBall, nail };
  });
  const fT = new THREE.Vector3();
  const fB = new THREE.Vector3();
  const fN = new THREE.Vector3();
  const fSide = new THREE.Vector3();
  const fC = new THREE.Vector3();
  const fD = new THREE.Vector3();
  const nailM = new THREE.Matrix4();
  /** hp 네 점을 지나는 손가락 줄기를 다시 그린다 */
  const shapeFinger = (fr: (typeof fingerRig)[number]): void => {
    fSide.subVectors(hp[2]!, hp[0]!).cross(UP).normalize();
    for (let i = 0; i <= F_RINGS; i++) {
      const s = (3 * i) / F_RINGS;
      const k = Math.min(2, Math.floor(s));
      const t = s - k;
      const p1 = hp[k]!;
      const p2 = hp[k + 1]!;
      const p0 = hp[Math.max(0, k - 1)]!;
      const p3 = hp[Math.min(3, k + 2)]!;
      for (const c of ['x', 'y', 'z'] as const) {
        const m1 = k === 0 ? p2[c] - p1[c] : (p2[c] - p0[c]) / 2;
        const m2 = k === 2 ? p2[c] - p1[c] : (p3[c] - p1[c]) / 2;
        const d = p2[c] - p1[c];
        fC[c] = p1[c] + t * m1 + t * t * (3 * d - 2 * m1 - m2) + t * t * t * (m1 + m2 - 2 * d);
        fD[c] = m1 + 2 * t * (3 * d - 2 * m1 - m2) + 3 * t * t * (m1 + m2 - 2 * d);
      }
      fT.copy(fD).normalize();
      fB.crossVectors(fT, fSide).normalize();
      fN.crossVectors(fB, fT).normalize();
      // 뿌리는 굵고 끝으로 갈수록 가늘다. 굽은 마디는 살짝 도톰하다
      const rad = fr.r * (1 + 0.22 * (1 - s / 3) + 0.05 * Math.exp(-(((s - 2) / 0.22) ** 2)));
      for (let j = 0; j <= F_SEG; j++) {
        const q = (j / F_SEG) * TAU;
        const nx = fN.x * Math.cos(q) + fB.x * Math.sin(q);
        const ny = fN.y * Math.cos(q) + fB.y * Math.sin(q);
        const nz = fN.z * Math.cos(q) + fB.z * Math.sin(q);
        const v = i * (F_SEG + 1) + j;
        fr.pos.setXYZ(v, fC.x + rad * nx, fC.y + rad * ny, fC.z + rad * nz);
        fr.nor.setXYZ(v, nx, ny, nz);
      }
    }
    fr.pos.needsUpdate = true;
    fr.nor.needsUpdate = true;
    fr.geo.computeBoundingBox();
    fr.geo.computeBoundingSphere();
  };
  {
    const limb = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number): THREE.BufferGeometry => {
      const d = new THREE.Vector3().subVectors(b, a);
      const geo = new THREE.CylinderGeometry(rb, ra, d.length(), 24);
      geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize()));
      geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      return geo;
    };
    const ballAt = (p: THREE.Vector3, r: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry => {
      const geo = new THREE.SphereGeometry(r, 24, 16);
      geo.scale(sx, sy, sz);
      geo.translate(p.x, p.y, p.z);
      return geo;
    };
    const W = v3(-0.82, 0.72, -0.04);
    const parts = [ballAt(PALM, 0.19, 1.2, 0.68, 1), limb(PALM, W, 0.15, 0.125), ballAt(W, 0.125)];
    // 접어 둔 나머지 손가락 셋
    for (let i = 0; i < 3; i++) {
      const z = -0.11 + i * 0.1;
      const k = v3(-0.34, 0.6 - i * 0.012, z);
      const m = v3(-0.26, 0.5 - i * 0.012, z * 1.05);
      const e = v3(-0.37, 0.44 - i * 0.012, z * 1.05);
      parts.push(limb(PALM, k, 0.08, 0.064), ballAt(k, 0.064), limb(k, m, 0.064, 0.058), ballAt(m, 0.058), limb(m, e, 0.058, 0.052), ballAt(e, 0.052));
    }
    hand.add(named(mesh(merge(parts), matSkin), 'palm'));
    hand.add(named(mesh(limb(W, v3(-1.18, 0.93, -0.1), 0.165, 0.2), matSleeve), 'sleeve'));
  }
  const hp = [0, 1, 2, 3].map(() => new THREE.Vector3());
  /** 손가락 두 개의 자세. rot 돌아간 각, grip 쥠, lift 다이얼 높이 */
  const poseHand = (h: K.Hand, lift: number): void => {
    const open = 1 - K.clamp(h.grip, 0, 1);
    const up = lift * K.LIFT;
    fingerRig.forEach((fr) => {
      const a = fr.a + h.rot;
      const rTip = 0.2445 + fr.r + 0.07 * open;
      const [x0, y0] = pol(rTip, a);
      const [x1, y1] = pol(rTip + 0.045, a);
      hp[3]!.set(x0, 0.165 + up + 0.04 * open, -y0);
      hp[2]!.set(x1, 0.34 + up + 0.02 * open, -y1);
      hp[1]!.set((hp[2]!.x + PALM.x) / 2, 0.52 + up * 0.5, (hp[2]!.z + PALM.z) / 2);
      hp[0]!.copy(PALM);
      shapeFinger(fr);
      fr.tipBall.position.copy(hp[3]!);
      // 손톱은 끝마디의 바깥면에 끝마디 방향으로 눕는다
      const [ox, oy] = pol(1, a);
      fT.subVectors(hp[2]!, hp[3]!).normalize();
      fN.set(ox, 0, -oy);
      fN.addScaledVector(fT, -fN.dot(fT)).normalize();
      fB.crossVectors(fT, fN);
      nailM.makeBasis(fB, fT, fN);
      fr.nail.quaternion.setFromRotationMatrix(nailM);
      fr.nail.position.copy(hp[3]!).addScaledVector(fT, fr.r * 0.45).addScaledVector(fN, fr.r * 0.82);
    });
    const away = K.clamp(h.away, 0, 1);
    hand.position.set(-0.55 * away, 0.5 * away, 0);
  };

  /** 멈춤쇠 끝이 반지름 r 에 오게 하는 축 둘레 각 */
  const pawlAngle = (r: number): number => {
    const t0 = pol(R_ROOT, PHI);
    const vx = t0[0] - PIV[0];
    const vy = t0[1] - PIV[1];
    const lv = Math.hypot(vx, vy);
    const lp = Math.hypot(PIV[0], PIV[1]);
    const gam = (rr: number): number => Math.acos(K.clamp((rr * rr - lp * lp - lv * lv) / (2 * lp * lv), -1, 1));
    const cross = PIV[0] * vy - PIV[1] * vx; // P 에서 v 로 도는 쪽
    return Math.sign(cross) * (gam(r) - gam(R_ROOT));
  };

  // ───────────── 화살표 ─────────────
  // 손이 돌리는 방향(보라, 위에서 보아 시계 방향)
  const turnArrow = rotArrow(0.28, false);
  turnArrow.name = 'turnArrow';
  {
    const m = glow(PURPLE, 0.85);
    turnArrow.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = m;
    });
  }
  turnArrow.rotation.x = -Math.PI / 2;
  deck.add(turnArrow);
  const pullArrow = straightArrow('pullArrow', PURPLE, 0.24);
  deck.add(pullArrow);
  const flapArrows = [1, -1].map((sg) => {
    const a = straightArrow(sg > 0 ? 'railArrowR' : 'railArrowL', BLUE, 0.17);
    deck.add(a);
    return { a, sg };
  });

  // 폭 재는 선: 두 레일 안면 사이(폭 보기 단계)
  const gauge = named(new THREE.Group(), 'widthGauge');
  deck.add(gauge);
  const gaugeBar = mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 10), glow(0x1f2630, 0.2), gauge);
  gaugeBar.rotation.x = Math.PI / 2;
  const gaugeEnds = [1, -1].map((sg) => {
    const cone = new THREE.ConeGeometry(0.026, 0.06, 16);
    cone.rotateX((sg * Math.PI) / 2);
    cone.translate(0, 0, -sg * 0.03);
    return { m: mesh(cone, gaugeBar.material as THREE.Material, gauge), sg };
  });
  gauge.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(gauge, { kind: 'arrow' });

  // ───────────── 지시선 끝 ─────────────
  const tCollar = tip('t_collar', g, -1.05, heightAt(-1.05) + 0.05, HOLE_B - 0.005);
  const tDial2 = tip('t_dialSide', cap, 0.228, 0.2, 0.02); // 발끝 쪽 옆면(손가락이 오지 않는 자리)
  const tRail = tip('t_rail', railNear, 0.72, 0.046, 0.04);
  const tRailFar = tip('t_railFar', railFar, 0.72, 0.046, -0.04);
  const tLace = tip('t_lace', deck, 0, 0, 0);
  const tSpool = tip('t_spool', deck, -0.108, 0.052, 0.045);
  const tWheel = tip('t_wheel', deck, 0, 0.142, -0.095);
  const tPawl = tip('t_pawl', deck, 0, 0.14, 0);
  const tPort = tip('t_port', deck, 0.19, LY_A + 0.025, -0.092);
  const tWidth = tip('t_width', deck, 0.99, 0.062, 0);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    pos: [number, number, number];
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '다이얼', target: tDial2, k: 0.62, pos: [0.45, 1.85, 0.0] },
    { st: 0, text: '끈', target: tLace, k: 0.62, pos: [0.55, 1.42, -0.3] },
    { st: 0, text: '조임 레일', target: tRail, k: 0.6, pos: [1.0, 0.95, 0.85] },
    { st: 0, text: '몸통 테', target: tCollar, k: 0.6, pos: [-1.2, 1.62, 0.2] },
    { st: 1, text: '감개', target: tSpool, k: 0.34, pos: [-0.54, 1.36, 0.3] },
    { st: 1, text: '톱니바퀴', target: tWheel, k: 0.36, pos: [-0.26, 1.37, -0.27] },
    { st: 1, text: '멈춤쇠', target: tPawl, k: 0.3, pos: [-0.29, 1.37, 0.66] },
    { st: 1, text: '끈 구멍', target: tPort, k: 0.32, pos: [0.12, 1.37, -0.1] },
    { st: 1, text: '끈', target: tLace, k: 0.3, pos: [0.19, 1.37, 0.6] },
    { st: 2, text: '다이얼', target: tDial2, k: 0.48, pos: [-0.62, 1.45, 0.1] },
    { st: 2, text: '끈', target: tLace, k: 0.44, pos: [0.61, 1.37, -0.28] },
    { st: 2, text: '조임 레일', target: tRailFar, k: 0.48, pos: [0.2, 1.4, -0.55] },
    { st: 2, text: '폭', target: tWidth, k: 0.42, pos: [1.04, 1.37, 0.1] }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader158');
  g.add(noLeader);
  const wraps = TAGS.map((d) => {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    w.add(leaderTo(sp, d.target ?? noLeader));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.pos[0], d.pos[1], d.pos[2]);
    tagRoot.add(w);
    return w;
  });

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let manual = false;
  let turn = 0;
  let goalLift = 0; // 조작: 풀 때는 다이얼을 당겨 올린다
  let lastSpeed = 0;
  let lastUpd = -1e9;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;
  let blend: { u: number; lift: number; t0: number } | null = null;
  let cur: K.State = { u: 0, lift: 0 };
  let du = 0;
  let dl = 0;
  let man: K.State = { u: 0, lift: 0 };

  const target = (): K.State => {
    if (manual) return man;
    const a = K.stateAt(tm);
    if (blend === null) return a;
    const k = K.smooth((tm - blend.t0) / 0.6);
    if (k >= 1) {
      blend = null;
      return a;
    }
    // 덜 조이는 쪽으로 이어 갈 때는 다이얼을 올려 둔다(멈춤쇠가 걸린 채로는 풀리지 않는다)
    return { u: blend.u + (a.u - blend.u) * k, lift: a.u < blend.u - 0.01 ? 1 : blend.lift + (a.lift - blend.lift) * k };
  };

  const draw = (): void => {
    const { u, lift } = cur;
    const half = K.railHalf(u);
    const theta = K.dialAngle(u);
    const rot = -theta * DEG; // 조이는 쪽 = 위에서 보아 시계 방향
    railNear.position.z = half + FLAP_W / 2;
    railFar.position.z = -(half + FLAP_W / 2);
    for (const { m, sg } of gussets) m.scale.z = -sg * (GUS_Z - (half + 0.12));
    spool.rotation.y = rot;
    knob.rotation.y = rot;
    knob.position.y = lift * K.LIFT;
    pawl.rotation.y = lift > 0.5 ? 0 : pawlAngle(R_ROOT + (R_TOP - R_ROOT) * K.toothRise(theta));

    // 바깥 끈
    const p = K.lacePath(u);
    const set = (i: number, x: number, y: number, z: number): void => void pts[i]!.set(x, y, z);
    const mid = (i: number, a: number, b: number): void => set(i, (p[a]![0] + p[b]![0]) / 2, 0.087, (p[a]![1] + p[b]![1]) / 2);
    let n = 0;
    for (let i = 0; i < p.length; i++) {
      if (i === 9 || i === 11) mid(n++, i - 1, i);
      set(n++, p[i]![0], i === 0 ? LY_A : i === p.length - 1 ? LY_B : 0.064, p[i]![1]);
    }
    for (let i = 0; i < NSEG; i++) between(segs[i]!, pts[i]!, pts[i + 1]!);
    for (let i = 0; i <= NSEG; i++) knots[i]!.position.copy(pts[i]!);

    // 감개에 감긴 끈과 감개 → 끈 구멍 토막
    const turns = BASE_TURN + theta / 360;
    const r = radiusAt(turns);
    coils.forEach((c, i) => {
      c.geo.setDrawRange(0, Math.max(1, Math.round((SPN * turns) / MAX_TURN)) * 8 * 6);
      const a = tangentAngle(c.sg, r);
      // 나선의 바깥 끝(각 aEnd + theta)이 감개와 함께 −theta 돌아 늘 접점에 온다
      c.m.rotation.y = a - c.aEnd + rot;
      tmpT.set(r * Math.cos(a), c.y, -r * Math.sin(a));
      between(inner[i]!, tmpT, pts[i === 0 ? 0 : NSEG]!);
      innerEnd[i]!.position.copy(tmpT);
    });

    // 끈 이름표 끝(다이얼에서 첫 고리로 가는 가까운 쪽 토막의 가운데)
    if (stage === 1) tLace.position.lerpVectors(pts[NSEG - 1]!, pts[NSEG]!, 0.5);
    else if (stage === 2) tLace.position.lerpVectors(pts[4]!, pts[5]!, 0.25);
    else tLace.position.lerpVectors(pts[4]!, pts[5]!, 0.3);
    tLace.position.y += LR;
    const pa = pawl.rotation.y;
    const rx = pol(0.155, 268)[0] - PIV[0];
    const ry = pol(0.155, 268)[1] - PIV[1];
    tPawl.position.set(PIV[0] + rx * Math.cos(pa) - ry * Math.sin(pa), 0.14, -(PIV[1] + rx * Math.sin(pa) + ry * Math.cos(pa)));
    tWheel.position.y = 0.142 + lift * K.LIFT;
    // 용수철 끝은 멈춤쇠 등을 따라간다
    const sx = pol(0.163, 268)[0] - PIV[0];
    const sy = pol(0.163, 268)[1] - PIV[1];
    sprB.set(PIV[0] + sx * Math.cos(pa) - sy * Math.sin(pa), 0.127, -(PIV[1] + sx * Math.sin(pa) + sy * Math.cos(pa)));
    between(spring, sprA, sprB);

    // 손: 자동으로 보는 겉모습·폭 단계에서만(조작 중에는 보는 사람의 손이 대신한다)
    const h = K.handAt(tm);
    hand.visible = !manual && blend === null && stage !== 1 && h.away < 0.995;
    if (hand.visible) poseHand(h, lift);

    cap.visible = stage !== 1;
    gauge.visible = stage === 2;
    gauge.position.set(0.99, 0.062, 0);
    gaugeBar.scale.y = 2 * half - 0.08;
    for (const e of gaugeEnds) e.m.position.z = e.sg * half;
    turnArrow.visible = !(lift > 0.01) && du > 1e-5;
    turnArrow.position.set(0, stage === 1 ? 0.2 : hand.visible ? 0.68 : 0.33, 0);
    pullArrow.visible = lift > 0.02 && Math.abs(dl) > 1e-5;
    const down = dl < -1e-5;
    pullArrow.rotation.x = down ? Math.PI : 0;
    pullArrow.position.set(0.34, down ? 0.56 : 0.28 + lift * K.LIFT, 0); // 다이얼 바로 옆(발끝 쪽)
    turnArrow.scale.setScalar(stage === 1 ? 0.9 : 1);
    for (const { a, sg } of flapArrows) {
      a.visible = Math.abs(du) > 1e-5;
      // 조일 때는 안쪽, 풀릴 때는 바깥쪽
      const inward = du > 0;
      const zTail = half + FLAP_W + (inward ? 0.2 : 0.03);
      a.position.set(0.72, 0.05, sg * zTail);
      a.rotation.x = (inward ? -1 : 1) * sg * (Math.PI / 2);
    }
    wraps.forEach((w, i) => (w.visible = TAGS[i]!.st === stage));
  };

  const apply = (): void => {
    const next = target();
    du = next.u - cur.u;
    dl = next.lift - cur.lift;
    cur = next;
    draw();
  };

  /** 조작 중 재생: 풀 때는 먼저 당겨 올리고, 조일 때는 먼저 눌러 넣은 뒤에 돌린다 */
  const stepManual = (d: number): void => {
    const goal = turn / 100;
    const need = goal < man.u - 1e-6 ? 1 : goal > man.u + 1e-6 ? 0 : goalLift;
    let { u, lift } = man;
    lift += K.clamp(need - lift, -4 * d, 4 * d);
    if (Math.abs(need - lift) < 1e-6) u += K.clamp(goal - u, -1.2 * d, 1.2 * d);
    man = { u, lift };
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    draw();
  };
  setStage(0);
  apply();

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const { u, lift } = cur;
    const out: MovementNote[] = [];
    out.push({ label: '폭', value: K.width(u).toFixed(3) });
    out.push({ label: '다이얼 각', value: `${K.dialAngle(u).toFixed(0)}°` });
    out.push({ label: '끈 길이', value: K.laceLen(u).toFixed(3) });
    const phase =
      du > 1e-5
        ? '조여지는 중'
        : du < -1e-5
          ? '풀리는 중'
          : dl > 1e-5 || (lift > 0.5 && u > 0.02)
            ? '다이얼을 당겨 올림'
            : dl < -1e-5
              ? '다이얼을 눌러 넣음'
              : u > 0.98
                ? '조인 상태'
                : u < 0.02
                  ? '열림'
                  : '멈춤쇠가 붙잡고 있음';
    out.push({ label: '단계', value: phase });
    const principle = [
      '다이얼을 돌리면 끈이 감겨 짧아져요.',
      '감개가 끈을 감아요. 멈춤쇠가 톱니에 걸려 거꾸로는 돌지 않아요.',
      '짧아진 끈이 레일 둘을 안쪽으로 당겨 폭이 좁아져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '끈 한 줄의 두 끝이 감개에 함께 감겨요. 고리의 수와 자리는 제품마다 달라요.' });
    out.push({ label: '메모', value: '보라색 화살표는 손이 다이얼을 돌리거나 당기는 쪽, 파란 화살표는 레일이 움직이는 쪽이에요. 당겨 올려 풀면 발과 갑피가 벌어지며 끈을 다시 끌어내요.' });
    out.push({ label: '메모', value: '속 보기에서는 뚜껑을 치웠어요. 톱니 수와 벌어지는 폭은 모형 값이고 크게 그렸어요.' });
    return out;
  };

  const VIEW0 = { pos: [1.7, 2.65, 2.95] as [number, number, number], target: [0.02, 0.68, 0] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '다이얼을 돌리면 끈이 감겨 짧아지고, 신발 입구의 폭이 좁아져요.', view: VIEW0 },
      { id: 'dial', label: '다이얼 속', hint: '다이얼 옆 구멍으로 끈이 나와요. 돌리면 끈이 다이얼 안에 감겨요.', view: { pos: [0.03, 2.25, 1.02], target: [-0.23, 0.97, 0.01] } },
      { id: 'width', label: '폭', hint: '짧아진 끈이 레일 둘을 안쪽으로 당겨 폭이 좁아져요.', view: { pos: [0.75, 2.95, 1.45], target: [0.08, 0.82, 0] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '조이기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '열기', values: { turn: 0 } },
      { label: '반', values: { turn: 50 } },
      { label: '조이기', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      const nv = K.clamp(v, 0, 100);
      const prev = manual ? turn / 100 : cur.u;
      if (!manual) man = { ...cur };
      manual = true;
      blend = null;
      turn = nv;
      if (nv / 100 < prev - 1e-6) goalLift = 1;
      else if (nv / 100 > prev + 1e-6) goalLift = 0;
      if (!stopped()) {
        apply();
        return;
      }
      // 정지 중: 고른 자세를 곧바로 보이고, 움직이는 표시(화살표·「~하는 중」)는 끈다
      man = { u: nv / 100, lift: goalLift };
      apply();
      du = 0;
      dl = 0;
      draw();
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      blend = stopped() ? null : { u: cur.u, lift: cur.lift, t0: tm };
      goalLift = 0;
      apply();
    },
    isManual: () => manual,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (manual) stepManual(Math.abs(dt * speed));
      apply();
    },
    view: VIEW0,
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
