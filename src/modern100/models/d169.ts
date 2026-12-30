// 169 자동차 문 걸쇠 — 앞문의 뒤쪽 끝을 잘라 차 앞쪽에서 들여다본 모습. 뒤에 차체 기둥과 고리가 있다.
// 문은 앞쪽(보는 쪽) 1m 떨어진 경첩 둘레로 돈다. 고리가 갈퀴를 밀어 돌리면 멈춤쇠가 갈퀴 이를 받치고,
// 안쪽 손잡이를 당기면 줄 → 해제 레버 → 멈춤쇠 차례로 비켜 갈퀴 용수철이 갈퀴를 되돌린다.
// 모든 치수는 실물 cm 이고 root 가 SC 배로 키운다. 식은 kit/k169.ts, 설계표 docs/modern100-sheets/169.md.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { leaderTo, setMM, tag } from '../../mm507/kit';
import { chrome, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { circlePath, extrude, hexPrism, lathe, merge, mesh, pathFrom, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { boxGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k169';

const DEG = K.DEG;
const SC = 0.13;
const OX = -3.9; // 화면 가운데 맞춤(cm)
const OY = 1.63; // 고리 높이(세계)
const SC0 = 0.055; // 겉모습 단계의 배율(넓은 문이 다 들어오게 작게. 카메라가 멀면 안개에 흐려진다)
const OY0 = 1.3535; // 겉모습 단계의 고리 높이(문턱이 바닥에 닿는다)
type V3 = [number, number, number];
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

// ───────────── 지오메트리 도구 ─────────────
/** x–y 윤곽을 z0~z1 로 */
function slab(s: THREE.Shape, z0: number, z1: number, c = 0.04): THREE.BufferGeometry {
  const g = extrude(s, z1 - z0, c, 20, 1); // 모따기 한 겹(45°)이라야 넓은 면이 고르게 보인다
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}
/** (z, y) 윤곽을 x0~x1 로 */
function sideSlab(pts: V2[], holes: V2[][], x0: number, x1: number, c = 0.04): THREE.BufferGeometry {
  const s = shapeFrom(pts.map(([z, y]) => [-z, y] as V2));
  for (const h of holes) s.holes.push(pathFrom(h.map(([z, y]) => [-z, y] as V2)));
  const g = extrude(s, x1 - x0, c, 20, 2);
  g.rotateY(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}
/** (x, z) 평면도 윤곽을 y0~y1 로 */
function planSlab(pts: V2[], holes: V2[][], y0: number, y1: number, c = 0): THREE.BufferGeometry {
  const s = shapeFrom(pts.map(([x, z]) => [x, -z] as V2));
  for (const h of holes) s.holes.push(pathFrom(h.map(([x, z]) => [x, -z] as V2)));
  const g = extrude(s, y1 - y0, c, 20, 2);
  g.rotateX(-Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
/** z 축 회전체(프로파일의 y 가 z) */
function zLathe(p: V2[], x: number, y: number, segs = 36): THREE.BufferGeometry {
  const g = lathe(p, segs);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, 0);
  return g;
}
function yLathe(p: V2[], x: number, z: number, segs = 32): THREE.BufferGeometry {
  const g = lathe(p, segs);
  g.translate(x, 0, z);
  return g;
}
/** 네 귀가 둥근 사각형 점열(겹친 점 없음) */
function rrect(x0: number, y0: number, x1: number, y1: number, r: number, n = 6): V2[] {
  const o: V2[] = [];
  const cs: [number, number, number][] = [
    [x1 - r, y0 + r, -90],
    [x1 - r, y1 - r, 0],
    [x0 + r, y1 - r, 90],
    [x0 + r, y0 + r, 180]
  ];
  for (const [cx, cy, a0] of cs)
    for (let i = 0; i <= n; i++) {
      const a = (a0 + (90 * i) / n) * DEG;
      o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  return o;
}
/** 둥근 귀를 낸 열린 꺾은선(기둥 판·상자 벽처럼 두께가 있는 띠의 가운데 선) → 두께 w 의 닫힌 윤곽 */
function ribbon(path: V2[], w: number): V2[] {
  const L: V2[] = [];
  const R: V2[] = [];
  for (let i = 0; i < path.length; i++) {
    const p = path[i]!;
    const a = path[Math.max(0, i - 1)]!;
    const b = path[Math.min(path.length - 1, i + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    L.push([p[0] + (nx * w) / 2, p[1] + (ny * w) / 2]);
    R.push([p[0] - (nx * w) / 2, p[1] - (ny * w) / 2]);
  }
  return [...L, ...R.reverse()];
}
/** 꺾은선의 귀를 반지름 r 로 둥글린다 */
function round(pts: V2[], r: number, n = 6): V2[] {
  const o: V2[] = [pts[0]!];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]!;
    const a = pts[i - 1]!;
    const b = pts[i + 1]!;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const k = Math.min(r, la * 0.48, lb * 0.48);
    const A: V2 = [p[0] + ((a[0] - p[0]) * k) / la, p[1] + ((a[1] - p[1]) * k) / la];
    const B: V2 = [p[0] + ((b[0] - p[0]) * k) / lb, p[1] + ((b[1] - p[1]) * k) / lb];
    for (let j = 0; j <= n; j++) {
      const t = j / n;
      const q = 1 - t;
      o.push([q * q * A[0] + 2 * q * t * p[0] + t * t * B[0], q * q * A[1] + 2 * q * t * p[1] + t * t * B[1]]);
    }
  }
  o.push(pts[pts.length - 1]!);
  return o;
}
function tubeAlong(pts: V3[], r: number, seg = 80, rad = 16, tension = 0.5): THREE.BufferGeometry {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => v3(...p)), false, 'catmullrom', tension);
  return new THREE.TubeGeometry(c, seg, r, rad, false);
}

/** 차 문 바깥 철판의 불룩한 옆선 */
const skinX = (y: number): number => 7.1 - 0.011 * (y - 1) * (y - 1) + (y > 1.2 ? -0.16 * K.smooth((y - 1.2) / 0.9) : 0);
function skinSection(y0: number, y1: number, w: number, off = 0): V2[] {
  const n = 40;
  const o: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const y = y0 + ((y1 - y0) * i) / n;
    o.push([skinX(y) + off, y]);
  }
  for (let i = n; i >= 0; i--) {
    const y = y0 + ((y1 - y0) * i) / n;
    o.push([skinX(y) + off - w, y]);
  }
  return o;
}

// 겉모습 단계에서만 보이는 넓은 문(cm)
const LB = -20; // 문 아래 끝
const BELT = 12.5; // 창 아래 선
const LT = 30; // 창틀 위 끝
const LZ = 42; // 앞쪽 잘린 자리
const SILL = -24.5; // 문턱 밑면(바닥에 놓인다)
const LEAN = 0.28; // 창 쪽이 안으로 눕는 기울기
/** 넓은 문의 바깥 철판 옆선: 걸쇠 둘레는 skinX 와 같고 위아래로 곧게 잇는다 */
const bodyX = (y: number): number => (y < -11 ? skinX(-11) + 0.2 * (y + 11) : y > 7 ? skinX(7) - 0.12 * (y - 7) : skinX(y));
function bodySection(y0: number, y1: number, w: number, off = 0): V2[] {
  const n = 48;
  const at = (i: number): number => y0 + ((y1 - y0) * i) / n;
  const o: V2[] = [];
  for (let i = 0; i <= n; i++) o.push([bodyX(at(i)) + off, at(i)]);
  for (let i = n; i >= 0; i--) o.push([bodyX(at(i)) + off - w, at(i)]);
  return o;
}
/** 창 아래 선보다 위를 차 안쪽(−x)으로 눕힌다 */
function lean(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  for (let i = 0; i < p.count; i++) {
    p.setX(i, p.getX(i) - LEAN * (p.getY(i) - BELT));
    const ny = n.getY(i) + LEAN * n.getX(i);
    const l = Math.hypot(n.getX(i), ny, n.getZ(i)) || 1;
    n.setXYZ(i, n.getX(i) / l, ny / l, n.getZ(i) / l);
  }
  return g;
}

/** 비틀림 용수철: 고정 다리 → 코일 → 움직이는 다리. 매 프레임 버퍼만 고쳐 쓴다 */
function torsion(name: string, r: number, wire: number, turns: number, z0: number, z1: number, mat: THREE.Material) {
  const N = 150;
  const RAD = 8;
  const pos = new Float32Array((N + 1) * (RAD + 1) * 3);
  const nor = new Float32Array(pos.length);
  const idx: number[] = [];
  for (let i = 0; i < N; i++)
    for (let j = 0; j < RAD; j++) {
      const a = i * (RAD + 1) + j;
      const b = a + RAD + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(idx);
  const m = named(mesh(geo, mat), name);
  m.frustumCulled = false;
  const px = new Float32Array((N + 1) * 3);
  const T = v3(0, 0, 0);
  const A = v3(0, 0, 0);
  const B = v3(0, 0, 0);
  const Z = v3(0, 0, 1);
  const LEGN = 12;
  let sweep0: number | null = null;
  let last = '';
  /** 끝점(코일 축 기준). dir = 고정 끝에서 움직이는 끝으로 감기는 방향 */
  const set = (fx: number, fy: number, mx: number, my: number, dir: 1 | -1): void => {
    const key = `${mx.toFixed(4)},${my.toFixed(4)}`;
    if (key === last) return;
    last = key;
    const Df = Math.hypot(fx, fy);
    const Dm = Math.hypot(mx, my);
    const aS = Math.atan2(fy, fx) + dir * Math.acos(r / Df);
    const aE = Math.atan2(my, mx) - dir * Math.acos(r / Dm);
    let sw = (((aE - aS) * dir) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    if (sweep0 === null) sweep0 = sw;
    while (sw - sweep0 > Math.PI) sw -= 2 * Math.PI;
    while (sw - sweep0 < -Math.PI) sw += 2 * Math.PI;
    const total = dir * (sw + 2 * Math.PI * turns);
    for (let i = 0; i <= N; i++) {
      let x: number;
      let y: number;
      let z: number;
      if (i <= LEGN) {
        const k = i / LEGN;
        x = fx + (r * Math.cos(aS) - fx) * k;
        y = fy + (r * Math.sin(aS) - fy) * k;
        z = z0;
      } else if (i >= N - LEGN) {
        const k = (i - (N - LEGN)) / LEGN;
        x = r * Math.cos(aE) + (mx - r * Math.cos(aE)) * k;
        y = r * Math.sin(aE) + (my - r * Math.sin(aE)) * k;
        z = z1;
      } else {
        const k = (i - LEGN) / (N - 2 * LEGN);
        const a = aS + total * k;
        x = r * Math.cos(a);
        y = r * Math.sin(a);
        z = z0 + (z1 - z0) * k;
      }
      px[i * 3] = x;
      px[i * 3 + 1] = y;
      px[i * 3 + 2] = z;
    }
    for (let i = 0; i <= N; i++) {
      const a = Math.max(0, i - 1) * 3;
      const b = Math.min(N, i + 1) * 3;
      T.set(px[b]! - px[a]!, px[b + 1]! - px[a + 1]!, px[b + 2]! - px[a + 2]!).normalize();
      A.crossVectors(T, Z).normalize();
      B.crossVectors(T, A);
      for (let j = 0; j <= RAD; j++) {
        const u = (j / RAD) * 2 * Math.PI;
        const c = Math.cos(u);
        const s = Math.sin(u);
        const o = (i * (RAD + 1) + j) * 3;
        for (let q = 0; q < 3; q++) {
          const n = c * A.getComponent(q) + s * B.getComponent(q);
          nor[o + q] = n;
          pos[o + q] = px[i * 3 + q]! + wire * n;
        }
      }
    }
    geo.getAttribute('position').needsUpdate = true;
    geo.getAttribute('normal').needsUpdate = true;
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
  };
  return { mesh: m, set };
}

/** 지시선 끝의 보이지 않는 작은 삼각형 */
function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.02, 0, 0, 0, 0.02, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

/** 힘 화살표: 로컬 +x 로 길이 len, 촉 끝이 원점 */
function arrow(name: string, color: number, len: number, thick = 1): THREE.Group {
  const grp = named(new THREE.Group(), name);
  const m = glow(color, 0.75);
  m.depthTest = false;
  m.depthWrite = false;
  const hl = 1.15 * thick;
  const sh = new THREE.CylinderGeometry(0.2 * thick, 0.2 * thick, len - hl, 20);
  sh.rotateZ(-Math.PI / 2);
  sh.translate(-hl - (len - hl) / 2, 0, 0);
  const hd = new THREE.ConeGeometry(0.55 * thick, hl, 24);
  hd.rotateZ(-Math.PI / 2);
  hd.translate(-hl / 2, 0, 0);
  grp.add(mesh(sh, m), mesh(hd, m));
  grp.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = false;
    o.renderOrder = 8;
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  return grp;
}

export default function buildD169(): ModernModel {
  const g = new THREE.Group();
  const root = named(new THREE.Group(), 'carEnd');
  root.scale.setScalar(SC);
  root.position.set(OX * SC, OY, 0);
  g.add(root);

  // ───────────── 재질 ─────────────
  const NG = { grain: false } as const;
  const matBody = paint(0x2f6fae, { roughness: 0.32, metalness: 0.25 });
  const matInner = paint(0x7fa3c4, { roughness: 0.55, metalness: 0.1 });
  const matPillar = paint(0x8fb0cc, { roughness: 0.55, metalness: 0.1 });
  const matCut = paint(0xf2c79b, { roughness: 0.75, metalness: 0 });
  const matPlate = steel({ color: 0xaab3bc, roughness: 0.42, metalness: 0.85, ...NG });
  const matTray = plastic(0x2b3036, { roughness: 0.6, ...NG });
  const matTrim = plastic(0x4a4640, { roughness: 0.75 });
  const matCup = plastic(0x2a2826, { roughness: 0.7, ...NG });
  const matSteel = steel({ roughness: 0.28, ...NG });
  const matBolt = darkSteel({ color: 0x59616a, roughness: 0.4, ...NG });
  const matFork = steel({ color: 0xe0a02e, roughness: 0.36, metalness: 0.75, ...NG });
  const matPawl = paint(0xd8362f, { roughness: 0.36, metalness: 0.25 });
  const matLever = paint(0x2f9e6b, { roughness: 0.4, metalness: 0.2 });
  const matSpring = chrome({ color: 0xe8ecf0, roughness: 0.18 });
  const matHandle = chrome({ roughness: 0.16 });
  const matRubber = rubber({ color: 0x24262a, ...NG });

  const matGlass = plastic(0xb9d8e6, { roughness: 0.12, ...NG });
  const matPanel = plastic(0xb5a690, { roughness: 0.78, ...NG });
  const matGlint = plastic(0xeaf6fb, { roughness: 0.2, ...NG });

  // ════════════ 차체 기둥(고정) ════════════
  const Y0 = -12.4;
  const Y1 = 7;
  const SEAL_TOP = -3.4; // 물막이 고무는 고리가 가려지지 않게 위를 잘라 냈다
  const pillar = named(new THREE.Group(), 'pillar');
  root.add(pillar);
  {
    // 속이 빈 상자 단면(위에서 본 모습)과 앞으로 나온 물막이 테 받침
    const line = round([[6.3, -6.2], [6.3, -1.75], [-6.4, -1.75], [-7.25, -0.6], [-7.25, 2.1]], 0.7);
    const back = round([[6.3, -6.2], [-6.6, -6.2], [-7.25, -5.2], [-7.25, -0.3]], 0.7);
    const front = ribbon(line, 0.3);
    const rear = ribbon(back, 0.26);
    pillar.add(named(mesh(merge([planSlab(front, [], Y0, Y1), planSlab(rear, [], Y0, Y1 - 0.02)]), matPillar), 'pillarSheet'));
    pillar.add(named(mesh(merge([planSlab(front, [], Y1, Y1 + 0.04), planSlab(rear, [], Y1 - 0.02, Y1 + 0.03)]), matCut), 'pillarCut'));
    // 뒤쪽 바깥 철판(문과 틈을 두고 이어진다)
    pillar.add(named(mesh(slab(shapeFrom(skinSection(Y0, Y1, 0.24)), -6.4, -0.85, 0.05), matBody), 'rearSkin'));
    pillar.add(named(mesh(boxGeo(6.25, 6.75, -10, 5, -1.9, -1.6), matPillar), 'skinFlange'));
    // 물막이 고무: 받침을 문 집게와 문에 눌리는 둥근 관
    const clip = ribbon(round([[-7.75, 0.5], [-7.75, 2.4], [-6.75, 2.4], [-6.75, 0.5]], 0.4), 0.42);
    pillar.add(named(mesh(planSlab(clip, [], Y0 + 0.4, SEAL_TOP), matRubber), 'sealClip'));
  }
  let lookSeal: THREE.Object3D;
  const sealBulb = named(new THREE.Group(), 'sealBulb');
  sealBulb.position.set(-6.6, 0, 1.55);
  {
    const o: V2[] = [];
    const h: V2[] = [];
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      o.push([1.25 + 1.25 * Math.cos(a), 0.95 * Math.sin(a)]);
      h.push([1.25 + 0.93 * Math.cos(a), 0.65 * Math.sin(a)]);
    }
    sealBulb.add(named(mesh(planSlab(o, [h], Y0 + 0.4, SEAL_TOP), matRubber), 'sealTube'));
    // 겉모습에서는 문턱까지 이어진다
    lookSeal = named(mesh(planSlab(o, [h], LB, Y0 + 0.4), matRubber), 'lookSealTube');
    sealBulb.add(lookSeal);
  }
  pillar.add(sealBulb);

  // 고리: 받침판 + 나사 둘 + U자로 굽힌 쇠막대
  const strikerG = named(new THREE.Group(), 'strikerG');
  pillar.add(strikerG);
  {
    const p = slab(shapeFrom(rrect(-4.5, -2.7, 1.3, 2.7, 1.0)), -1.62, -1.2, 0.1);
    strikerG.add(named(mesh(p, matPlate), 'strikerPlate'));
    const loop = new THREE.CurvePath<THREE.Vector3>();
    const zc = 2.1;
    const br = 0.72;
    const L = -K.LEG;
    loop.add(new THREE.LineCurve3(v3(0, 0, -1.4), v3(0, 0, zc - br)));
    loop.add(new THREE.QuadraticBezierCurve3(v3(0, 0, zc - br), v3(0, 0, zc), v3(-br, 0, zc)));
    loop.add(new THREE.LineCurve3(v3(-br, 0, zc), v3(L + br, 0, zc)));
    loop.add(new THREE.QuadraticBezierCurve3(v3(L + br, 0, zc), v3(L, 0, zc), v3(L, 0, zc - br)));
    loop.add(new THREE.LineCurve3(v3(L, 0, zc - br), v3(L, 0, -1.4)));
    strikerG.add(named(mesh(new THREE.TubeGeometry(loop, 160, K.R_STRIKER, 28, false), matSteel), 'striker'));
    // 용접 자리와 별 구멍 나사
    for (const x of [0, L]) strikerG.add(named(mesh(zLathe([[0.3, -1.22], [0.72, -1.22], [0.62, -1.08], [0.44, -0.98], [0.3, -0.98], [0.3, -1.22]], x, 0), matPlate), 'weld'));
    for (const y of [1.75, -1.75]) {
      const star = new THREE.Shape();
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const r = 0.3 + 0.055 * Math.cos(6 * a);
        if (i === 0) star.moveTo(r, 0);
        else star.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      const head = new THREE.Shape();
      head.absarc(0, 0, 0.72, 0, Math.PI * 2, false);
      head.holes.push(new THREE.Path(star.getPoints(1)));
      const hg = slab(head, -1.21, -0.86, 0.08);
      hg.translate(L / 2, y, 0);
      const fl = slab(new THREE.Shape(star.getPoints(1)), -1.2, -1.05, 0);
      fl.translate(L / 2, y, 0);
      strikerG.add(named(mesh(hg, matBolt), 'strikerScrew'), named(mesh(fl, matTray), 'screwHole'));
    }
  }

  // ════════════ 문(경첩 둘레로 돈다) ════════════
  const hingeG = named(new THREE.Group(), 'doorHinge');
  hingeG.position.z = K.HINGE_Z;
  root.add(hingeG);
  const door = named(new THREE.Group(), 'doorG');
  door.position.z = -K.HINGE_Z;
  hingeG.add(door);
  setMM(hingeG, { kind: 'lever' });

  const mouth = (x0: number, w0: number, w1: number, x1: number): V2[] => {
    // 왼쪽 가장자리(x0)에서 들어가는 고리 입: 입구 반폭 w0, 안쪽 반폭 w1, 끝 x1(둥근 끝)
    const o: V2[] = [[x0, w0], [x0 + 1.4, w1]];
    for (let i = 0; i <= 14; i++) {
      const a = (90 - (180 * i) / 14) * DEG;
      o.push([x1 - w1 + w1 * Math.cos(a), w1 * Math.sin(a)]);
    }
    o.push([x0 + 1.4, -w1], [x0, -w0]);
    return o;
  };
  {
    // 문 끝 철판(고리가 들어오는 구멍이 뚫려 있다)
    const right: V2[] = [];
    for (let i = 0; i <= 24; i++) {
      const y = Y0 + 0.5 + ((Y1 - Y0 - 0.5) * i) / 24;
      right.push([skinX(y) - 0.2, y]);
    }
    const s = shapeFrom([...right, [-4.5, Y1], ...mouth(-4.5, 1.75, 1.35, 1.7), [-4.5, Y0 + 0.5]]);
    door.add(named(mesh(slab(s, 0, 0.15, 0.03), matInner), 'endPanel'));
    // 바깥 철판과 접힌 끝
    door.add(named(mesh(slab(shapeFrom(skinSection(Y0 + 0.5, Y1, 0.2)), -0.3, 9.4, 0.04), matBody), 'outerSkin'));
    door.add(named(mesh(slab(shapeFrom(skinSection(Y0 + 0.5, Y1, 0.42, -0.19)), -0.28, -0.02, 0.04), matBody), 'skinHem'));
    door.add(named(mesh(slab(shapeFrom(skinSection(Y0 + 0.5, Y1, 0.2)), 9.39, 9.44, 0), matCut), 'skinCut'));
    // 안쪽 철판: 입 위·아래로 나뉜다
    const inner = merge([boxGeo(-4.5, -4.34, 1.75, Y1, 0.02, 3), boxGeo(-4.5, -4.34, Y0 + 0.5, -1.75, 0.02, 3), boxGeo(-4.5, -4.34, Y0 + 0.5, -6.6, 2.9, 3.72)]);
    door.add(named(mesh(inner, matInner), 'innerPanel'));
    door.add(named(mesh(merge([boxGeo(-4.5, -4.34, 1.75, Y1, 3, 3.04), boxGeo(-4.5, -4.34, -6.6, -1.75, 3, 3.04)]), matCut), 'innerCut'));
    // 위쪽 잘린 면
    door.add(named(mesh(merge([boxGeo(-4.5, skinX(Y1) - 0.2, Y1, Y1 + 0.04, 0, 0.15), boxGeo(-4.5, -4.34, Y1, Y1 + 0.04, 0.15, 3), boxGeo(skinX(Y1) - 0.2, skinX(Y1), Y1, Y1 + 0.04, -0.3, 9.4)]), matCut), 'topCut'));
    // 바깥 손잡이
    const hy = 4.3;
    const grip: V2[] = round([[7.0, 1.4], [8.15, 1.7], [8.45, 3.4], [8.45, 6.6], [8.15, 8.4], [7.0, 8.7]], 0.9);
    door.add(named(mesh(planSlab(ribbon(grip, 0.5), [], hy - 0.75, hy + 0.75, 0.14), matBody), 'outerHandle'));
  }

  // ───────────── 안쪽 내장판과 손잡이 ─────────────
  const HX = -5.75;
  const HZ = 6;
  const CY = -5.3; // 줄 높이
  {
    const ty = -4.1;
    const z0 = 3.6;
    const z1 = 13.7;
    const out = [...rrect(z0, Y0 + 0.5, z1, ty, 0.8)];
    const win = rrect(5.0, -9.2, 12.7, -6.3, 0.9);
    door.add(named(mesh(sideSlab(out, [win], -6.7, -6.3, 0.1), matTrim), 'trim'));
    // 문 안쪽 철판에 붙는 뒤쪽 접힌 테
    door.add(named(mesh(boxGeo(-6.5, -4.4, Y0 + 0.9, -6.7, 3.68, 3.95), matTrim), 'trimReturn'));
    // 손잡이가 들어앉는 오목한 집
    const cupO = rrect(4.7, -9.5, 13.0, -6.0, 1.1);
    door.add(named(mesh(merge([sideSlab(cupO, [win], -6.32, -4.9, 0), sideSlab(cupO, [], -4.92, -4.75, 0.02)]), matCup), 'handleCup'));
    const ring = rrect(4.75, -9.45, 12.95, -6.05, 1.05);
    door.add(named(mesh(sideSlab(ring, [win], -6.82, -6.68, 0.05), matHandle), 'handleBezel'));
    // 줄 겉관을 붙드는 받침(집 윗면에 서 있다)
    door.add(named(mesh(boxGeo(-4.95, -3.9, -6.05, CY + 0.45, 4.85, 5.1), matBolt), 'sheathStopB'));
  }
  const handleG = named(new THREE.Group(), 'innerHandle');
  handleG.position.set(HX, 0, HZ);
  {
    // 평면도 (x, z): 축에서 앞으로 뻗은 손잡이
    const grip = ribbon(round([[0, 0.1], [-0.35, 1.7], [-1.0, 3.0], [-1.25, 4.4], [-0.95, 5.6], [-0.35, 6.2]], 1.5), 0.42);
    handleG.add(named(mesh(planSlab(grip, [], -8.5, -7.0, 0.14), matHandle), 'grip'));
    handleG.add(named(mesh(merge([yLathe(tubeProfile(0.2, 0.46, -8.7, -6.7, 0.05), 0, 0)]), matHandle), 'gripHub'));
    // 축과 안쪽 팔(줄이 걸린다)
    handleG.add(named(mesh(merge([yLathe(rodProfile(0.21, -9.35, -4.75, 0.04, 0.04), 0, 0), yLathe(rodProfile(0.45, CY - 0.3, CY - 0.02, 0.04, 0.04), 0, 0)]), matSteel), 'handlePin'));
    const arm = round([[0, 0], [K.HANDLE_A, 0]], 0.1);
    const armG = planSlab(ribbon(arm, 0.6), [], CY - 0.28, CY - 0.05, 0.04);
    const eye = yLathe(rodProfile(0.4, CY - 0.28, CY - 0.05, 0.04, 0.04), K.HANDLE_A, 0);
    const knob = yLathe(rodProfile(0.17, CY - 0.1, CY + 0.28, 0.02, 0.05), K.HANDLE_A, 0);
    handleG.add(named(mesh(merge([armG, eye, knob]), matLever), 'handleArm'));
  }
  setMM(handleG, { kind: 'lever' });
  door.add(handleG);

  // ───────────── 걸쇠 본체 ─────────────
  const latch = named(new THREE.Group(), 'latch');
  door.add(latch);
  const [PX, PY] = K.P;
  const [QX, QY] = K.Q;
  const NUTS: V2[] = [[-3.05, 4.95], [-3.0, -2.95], [5.0, -0.9]];
  {
    // 쇠판: 고리 입, 아래로 뻗은 줄 받침
    const L = -4.15;
    const R = 5.95;
    const T = 6.15;
    const B = -4.05;
    const pts: V2[] = [];
    const cor = (cx: number, cy: number, r: number, a0: number): void => {
      for (let i = 0; i <= 6; i++) pts.push([cx + r * Math.cos((a0 + 15 * i) * DEG), cy + r * Math.sin((a0 + 15 * i) * DEG)]);
    };
    pts.push([-0.4, B], [-0.4, -5.7], [-0.2, -5.95], [0.9, -5.95], [1.1, -5.7], [1.1, B]);
    cor(R - 1, B + 1, 1, -90);
    cor(R - 1.4, T - 1.4, 1.4, 0);
    cor(L + 1, T - 1, 1, 90);
    pts.push(...mouth(L, 1.15, 0.68, 0.86));
    cor(L + 1, B + 1, 1, 180);
    latch.add(named(mesh(slab(shapeFrom(pts), 0.15, 0.45, 0.05), matPlate), 'latchPlate'));
    // 플라스틱 통의 벽(고리 입 쪽만 트였다)
    const wall = round([[L + 0.3, 1.4], [L + 0.3, T - 0.3], [R - 0.3, T - 0.3], [R - 0.3, B + 0.3], [L + 0.3, B + 0.3], [L + 0.3, -1.4]], 1.0);
    latch.add(named(mesh(slab(shapeFrom(ribbon(wall, 0.34)), 0.44, 1.6, 0.05), matTray), 'latchBody'));
    // 통을 문 끝에 붙인 나사(너트)
    for (const [i, [x, y]] of NUTS.entries()) {
      const n = hexPrism(0.75, 0.4, false, true);
      n.rotateX(Math.PI / 2);
      n.translate(x, y, 0.65);
      const b = zLathe(rodProfile(0.2, -0.05, 1.05, 0.02, 0.05), x, y, 24);
      const h = zLathe([[0, -0.18], [0.42, -0.18], [0.5, -0.05], [0.5, 0.0], [0, 0.0]], x, y, 28);
      latch.add(named(mesh(merge([n, b, h]), matBolt), `latchScrew${i}`));
    }
    // 갈퀴 축·멈춤쇠 축(대갈못)
    latch.add(named(mesh(zLathe([[0, 0.4], [0.75, 0.4], [0.75, 0.68], [0.43, 0.68], [0.43, 2.42], [0.62, 2.42], [0.62, 2.58], [0.42, 2.72], [0, 2.72]], PX, PY), matSteel), 'forkPin'));
    latch.add(named(mesh(zLathe([[0, 0.4], [0.62, 0.4], [0.62, 0.68], [0.33, 0.68], [0.33, 2.75], [0.52, 2.75], [0.52, 2.9], [0.36, 3.02], [0, 3.02]], QX, QY), matSteel), 'pawlPin'));
    // 갈퀴 멈춤 핀(고무 테) — 갈퀴 용수철의 고정 다리도 여기 걸린다
    const sp: V2 = [PX + 3.02 * Math.cos(46 * DEG), PY + 3.02 * Math.sin(46 * DEG)];
    latch.add(named(mesh(zLathe(rodProfile(0.14, 0.44, 2.25, 0.02, 0.04), ...sp, 24), matSteel), 'stopPin'));
    latch.add(named(mesh(zLathe(tubeProfile(0.14, 0.25, 0.5, 1.45, 0.03), ...sp, 28), matRubber), 'stopRubber'));
    // 멈춤쇠 용수철의 고정 못
    latch.add(named(mesh(zLathe(rodProfile(0.14, 0.44, 2.75, 0.02, 0.04), QX + 1.75, QY - 0.55, 24), matSteel), 'springPost'));
    // 줄 겉관을 붙드는 굽은 귀
    latch.add(named(mesh(merge([boxGeo(0.35, 0.6, -5.85, CY + 0.5, 0.4, 2.65)]), matPlate), 'sheathStopA'));
  }

  // 갈퀴
  const fork = named(new THREE.Group(), 'claw');
  fork.position.set(PX, PY, 0);
  {
    const s = shapeFrom(K.forkOutline() as V2[]);
    s.holes.push(circlePath(0, 0, 0.45));
    fork.add(named(mesh(slab(s, 0.7, 1.4, 0.05), matFork), 'clawPlate'));
    fork.add(named(mesh(zLathe(rodProfile(0.15, 1.3, 2.3, 0.02, 0.05), 1.9 * Math.cos(170 * DEG), 1.9 * Math.sin(170 * DEG), 24), matSteel), 'clawPeg'));
  }
  setMM(fork, { kind: 'lever' });
  latch.add(fork);

  // 멈춤쇠
  const PIN: V2 = [0.45, 1.64];
  const PIN_A = Math.atan2(PIN[1], PIN[0]) / DEG;
  const PIN_D = Math.hypot(...PIN);
  const pawl = named(new THREE.Group(), 'detent');
  pawl.position.set(QX, QY, 0);
  {
    const s = shapeFrom(K.pawlOutline() as V2[]);
    s.holes.push(circlePath(0, 0, 0.35));
    pawl.add(named(mesh(slab(s, 0.7, 1.4, 0.05), matPawl), 'detentPlate'));
    pawl.add(named(mesh(zLathe(rodProfile(0.2, 1.3, 2.62, 0.02, 0.05), ...PIN, 24), matSteel), 'detentPin'));
  }
  setMM(pawl, { kind: 'lever' });
  latch.add(pawl);

  // 해제 레버: 위 손가락이 멈춤쇠 핀을 밀고, 아래 팔을 줄이 당긴다
  const lever = named(new THREE.Group(), 'releaseLever');
  lever.position.set(QX, QY, 0);
  {
    const eA = PIN_A + Math.asin(0.2 / PIN_D) / DEG + K.FREE; // 손가락 오른쪽 면
    const u: V2 = [Math.cos(eA * DEG), Math.sin(eA * DEG)];
    const n: V2 = [-u[1], u[0]];
    const at = (r: number, w: number): V2 => [u[0] * r + n[0] * w, u[1] * r + n[1] * w];
    const pts: V2[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = (-52 + (82 + 40) * (i / 14)) * DEG;
      pts.push([0.68 * Math.cos(a), 0.68 * Math.sin(a)]);
    }
    pts.push(at(0.95, 0.0), at(2.0, 0), at(2.15, 0.14), at(2.15, 0.4), at(2.0, 0.55), at(0.8, 0.62));
    for (let i = 0; i <= 6; i++) {
      const a = (165 + 60 * (i / 6)) * DEG;
      pts.push([0.68 * Math.cos(a), 0.68 * Math.sin(a)]);
    }
    pts.push([-0.34, -1.2], [-0.4, -K.LEVER_L]);
    for (let i = 1; i < 10; i++) {
      const a = (180 + 18 * i) * DEG;
      pts.push([0.4 * Math.cos(a), -K.LEVER_L + 0.4 * Math.sin(a)]);
    }
    pts.push([0.4, -K.LEVER_L], [0.34, -1.2]);
    const s = shapeFrom(pts);
    s.holes.push(circlePath(0, 0, 0.35));
    lever.add(named(mesh(slab(s, 1.72, 2.0, 0.04), matLever), 'leverPlate'));
    lever.add(named(mesh(zLathe(rodProfile(0.2, 1.68, 2.5, 0.03, 0.05), 0, -K.LEVER_L, 24), matSteel), 'leverPin'));
  }
  setMM(lever, { kind: 'lever' });
  latch.add(lever);

  // 용수철 둘
  const forkSpring = torsion('forkSpring', 0.92, 0.1, 2, 1.62, 2.12, matSpring);
  forkSpring.mesh.position.set(PX, PY, 0);
  const pawlSpring = torsion('pawlSpring', 0.66, 0.08, 2, 2.16, 2.52, matSpring);
  pawlSpring.mesh.position.set(QX, QY, 0);
  latch.add(forkSpring.mesh, pawlSpring.mesh);
  // 고정 다리 끝: 멈춤 핀의 아래쪽 옆을 지난다(핀 반지름 .14 + 철사 .1)
  const FS: V2 = [3.2 * Math.cos(46 * DEG) + 0.32 * Math.sin(46 * DEG), 3.2 * Math.sin(46 * DEG) - 0.32 * Math.cos(46 * DEG)];

  // 줄: 겉관은 고정, 속줄은 두 끝이 드러나 있다
  const WZ = 2.28;
  const ARMX = HX + K.HANDLE_A;
  {
    const sheath = tubeAlong([[0.45, CY, WZ], [-0.6, CY, WZ], [-1.9, CY, WZ + 0.12], [-3.1, CY, WZ + 0.75], [-3.85, CY, WZ + 1.75], [ARMX - 0.02, CY + 0.06, 4.3], [ARMX, CY + 0.12, 5.0]], 0.2, 90, 16);
    latch.add(named(mesh(sheath, matRubber), 'cableSheath'));
    const f1 = new THREE.Mesh(lathe(rodProfile(0.29, 0, 0.5, 0.04, 0.04), 24));
    f1.geometry.rotateZ(-Math.PI / 2);
    f1.geometry.translate(0.3, CY, WZ);
    const f2 = lathe(rodProfile(0.29, 0, 0.5, 0.04, 0.04), 24);
    f2.rotateX(Math.PI / 2);
    f2.translate(ARMX, CY + 0.12, 4.75);
    latch.add(named(mesh(merge([f1.geometry, f2]), matBolt), 'cableFerrules'));
  }
  const wireGeo = (): THREE.BufferGeometry => {
    const c = new THREE.CylinderGeometry(0.075, 0.075, 1, 12);
    c.translate(0, 0.5, 0);
    return c;
  };
  const wireA = named(mesh(wireGeo(), matSteel), 'wireA');
  const wireB = named(mesh(wireGeo(), matSteel), 'wireB');
  latch.add(wireA, wireB);
  const WA0 = v3(0.75, CY, WZ);
  const WB0 = v3(ARMX, CY + 0.12, 5.2);
  const wTmp = v3(0, 0, 0);
  const wUp = v3(0, 1, 0);
  const setWire = (w: THREE.Mesh, a: THREE.Vector3, x: number, y: number, z: number): void => {
    wTmp.set(x - a.x, y - a.y, z - a.z);
    const l = wTmp.length();
    w.position.copy(a);
    w.quaternion.setFromUnitVectors(wUp, wTmp.divideScalar(l));
    w.scale.set(1, l, 1);
  };

  // ════════════ 겉모습 단계의 차 문: 창틀·유리·내장판·문틀을 넓게 두고, 걸쇠 둘레만 잘라 연다 ════════════
  const look: THREE.Object3D[] = [lookSeal]; // 겉모습에서만 보이는 것
  {
    const N0 = -4.1; // 잘라 연 자리의 아래
    const NT = 11; // 잘라 연 자리의 위(창 아래 띠)
    const NZ = 21; // 잘라 연 자리의 앞
    const onDoor = (geo: THREE.BufferGeometry, m: THREE.Material, name: string): void => {
      const o = named(mesh(geo, m), name);
      door.add(o);
      look.push(o);
    };
    const onBody = (geo: THREE.BufferGeometry, m: THREE.Material, name: string): void => {
      const o = named(mesh(geo, m), name);
      pillar.add(o);
      look.push(o);
    };
    // ── 문의 철판 ──
    const right: V2[] = [];
    for (let i = 0; i <= 40; i++) {
      const y = LB + ((BELT - LB) * i) / 40;
      right.push([bodyX(y) - 0.2, y]);
    }
    onDoor(slab(shapeFrom([...right, [-4.5, BELT], ...mouth(-4.5, 1.75, 1.35, 1.7), [-4.5, LB]]), 0, 0.15, 0.03), matInner, 'lookEndPanel');
    onDoor(slab(shapeFrom(bodySection(LB, BELT, 0.2)), -0.3, LZ, 0.04), matBody, 'lookSkin');
    onDoor(slab(shapeFrom(bodySection(LB, BELT, 0.42, -0.19)), -0.28, -0.02, 0.04), matBody, 'lookHem');
    onDoor(
      merge([
        boxGeo(-4.5, -4.34, 1.75, NT, 0.02, 3),
        boxGeo(-4.5, -4.34, -6.6, -1.75, 0.02, 3),
        boxGeo(-4.5, -4.34, LB, -6.6, 0.02, LZ),
        boxGeo(-4.5, -4.34, -6.6, NT, NZ, LZ)
      ]),
      matInner,
      'lookInnerSheet'
    );
    // ── 내장판: 손잡이 구멍이 있고, 뒤쪽 위 귀를 잘라 걸쇠가 보인다 ──
    const win = rrect(5.0, -9.2, 12.7, -6.3, 0.9);
    const panel = round([[3.6, N0], [3.6, LB + 0.4], [LZ, LB + 0.4], [LZ, NT], [NZ, NT], [NZ, N0], [3.6, N0]], 0.9);
    panel.pop();
    onDoor(sideSlab(panel, [win], -6.7, -6.3, 0), matPanel, 'lookTrim');
    onDoor(merge([boxGeo(-6.6, -4.4, LB + 0.6, -6.7, 3.68, 3.95), boxGeo(-6.6, -4.4, LB + 0.45, LB + 0.75, 3.7, LZ)]), matPanel, 'lookTrimReturn');
    onDoor(merge([boxGeo(-6.72, -4.36, N0 + 0.9, NT, NZ - 0.12, NZ + 0.02), boxGeo(-6.62, -6.38, N0 - 0.02, N0 + 0.05, 4.4, NZ - 0.8)]), matCut, 'lookTrimCut');
    // 창 아래 띠와 문 윗면
    onDoor(sideSlab([[0.2, NT], [LZ, NT], [LZ, BELT + 0.1], [0.2, BELT + 0.1]], [], -6.9, -4.3, 0.25), matCup, 'lookBelt');
    onDoor(boxGeo(-4.4, 5.6, BELT - 0.25, BELT, 0.16, LZ), matTrim, 'lookBeltTop');
    // 팔걸이와 아래 주머니
    onDoor(sideSlab(rrect(16, -13.4, 37, -9.6, 1.6), [], -11, -6.6, 0.7), matCup, 'lookArmrest');
    onDoor(sideSlab(rrect(15, -18.6, 39, -14.9, 1.3), [], -8.8, -6.6, 0.4), matPanel, 'lookPocket');
    onDoor(sideSlab(rrect(16.4, -15.9, 37.6, -15.3, 0.25), [], -8.9, -8.7, 0.02), matCup, 'lookPocketSlot');
    // ── 창틀·고무 홈·유리(위로 갈수록 차 안쪽으로 눕는다) ──
    const outer = round([[0.2, BELT - 0.2], [0.2, LT], [LZ, LT]], 4.2, 10);
    const inner = round([[LZ, LT - 2.6], [3.2, LT - 2.6], [3.2, BELT - 0.2]], 2.6, 10);
    onDoor(lean(sideSlab([...outer, ...inner], [], 2.6, 5.7, 0.15)), matBody, 'lookFrame');
    const run = ribbon(round([[3.45, BELT], [3.45, LT - 2.85], [LZ, LT - 2.85]], 2.4, 10), 0.6);
    onDoor(lean(sideSlab(run, [], 3.0, 5.0, 0.05)), matRubber, 'lookRun');
    const glassIn = round([[LZ, BELT], [LZ, LT - 3], [3.6, LT - 3], [3.6, BELT]], 2.2, 8);
    onDoor(lean(sideSlab(glassIn, [], 3.8, 4.2, 0.02)), matGlass, 'lookGlass');
    onDoor(
      lean(merge([sideSlab([[13, BELT + 3], [15.5, BELT + 3], [24, LT - 6], [21.5, LT - 6]], [], 3.72, 3.8, 0), sideSlab([[17.5, BELT + 3], [18.5, BELT + 3], [27, LT - 6], [26, LT - 6]], [], 3.72, 3.8, 0)])),
      matGlint,
      'lookGlint'
    );
    // ── 앞쪽 잘린 면 ──
    onDoor(
      merge([
        slab(shapeFrom(bodySection(LB, BELT, 0.22, 0.01)), LZ, LZ + 0.06, 0),
        boxGeo(-6.7, -6.3, LB + 0.4, NT, LZ, LZ + 0.06),
        boxGeo(-4.5, -4.34, LB, NT, LZ, LZ + 0.06),
        boxGeo(-6.9, 5.6, BELT - 0.25, BELT + 0.1, LZ, LZ + 0.06),
        lean(boxGeo(2.6, 5.7, LT - 2.6, LT, LZ, LZ + 0.06))
      ]),
      matCut,
      'lookFrontCut'
    );

    // ── 차체 문틀: 기둥을 위아래로 늘이고 지붕 테와 문턱을 잇는다 ──
    const line = ribbon(round([[6.3, -6.2], [6.3, -1.75], [-6.4, -1.75], [-7.25, -0.6], [-7.25, 2.1]], 0.7), 0.3);
    const back = ribbon(round([[6.3, -6.2], [-6.6, -6.2], [-7.25, -5.2], [-7.25, -0.3]], 0.7), 0.26);
    onBody(merge([planSlab(line, [], SILL, BELT), planSlab(back, [], SILL, BELT), lean(planSlab(line, [], BELT, LT + 1.5)), lean(planSlab(back, [], BELT, LT + 1.5))]), matPillar, 'lookPillar');
    onBody(planSlab(ribbon(round([[-7.75, 0.5], [-7.75, 2.4], [-6.75, 2.4], [-6.75, 0.5]], 0.4), 0.42), [], LB, Y0 + 0.4), matRubber, 'lookSealClip');
    onBody(slab(shapeFrom(bodySection(SILL, BELT, 0.24)), -6.4, -0.85, 0.05), matBody, 'lookRearSkin');
    onBody(lean(boxGeo(bodyX(BELT) - 0.24, bodyX(BELT), BELT, LT + 1.5, -6.4, -0.85)), matBody, 'lookRearSkinUp');
    const rx = bodyX(BELT) - LEAN * (LT - BELT);
    const roof: V2[] = [[0, 0.5], [-0.3, 1.8], [-1.3, 3.2], [-3.4, 4.3], [-6.5, 5], [-9, 5.3], [-9, 1.4], [-8.2, 0.5]];
    const roofPts = roof.map(([x, y]) => [x + rx, y + LT] as V2).reverse();
    onBody(slab(shapeFrom(roofPts), -6.4, LZ, 0.08), matBody, 'lookRoof');
    const sillPts: V2[] = [[-9, SILL], [4.4, SILL], [bodyX(LB) - 0.1, LB - 1.2], [bodyX(LB) - 0.6, LB - 0.6], [-7.4, LB - 0.6], [-7.7, LB + 0.6], [-9, LB + 0.6]];
    onBody(slab(shapeFrom(sillPts), 2.15, LZ, 0.12), matPillar, 'lookSill');
    onBody(merge([slab(shapeFrom(roofPts), LZ, LZ + 0.06, 0), slab(shapeFrom(sillPts), LZ, LZ + 0.06, 0)]), matCut, 'lookBodyCut');
  }
  /** 겉모습에서는 넓은 문으로 갈음하는 토막 부품 */
  const CLOSE_ONLY = new Set(['pillarSheet', 'pillarCut', 'rearSkin', 'endPanel', 'outerSkin', 'skinHem', 'skinCut', 'innerPanel', 'innerCut', 'topCut', 'trim', 'trimReturn']);
  const near: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (CLOSE_ONLY.has(o.name)) near.push(o);
  });

  // ───────────── 힘 화살표(손의 힘 = 보라, 멈춤쇠가 버티는 힘 = 주황) ─────────────
  const HAND = 0x7a4fd0;
  const closeA = arrow('closeArrow', HAND, 3.4);
  closeA.position.set(skinX(-3) + 0.15, -3, 5);
  closeA.rotation.y = Math.PI;
  const tugA = arrow('tugArrow', HAND, 3.4);
  tugA.position.set(12.3, 4.3, 5);
  const pushA = arrow('pushArrow', HAND, 3.4);
  pushA.position.set(-6.9, -10.8, 9);
  door.add(closeA, tugA, pushA);
  const pullA = arrow('pullArrow', HAND, 3);
  pullA.position.set(-4.4, -7.75, 5);
  pullA.rotation.y = Math.PI;
  handleG.add(pullA);
  const holdA = arrow('lockArrow', 0xf08c1e, 2.4, 0.62);
  holdA.position.set(PX + 2.76 * Math.cos((K.CONTACT - 0.3) * DEG), PY + 2.76 * Math.sin((K.CONTACT - 0.3) * DEG), 1.45);
  holdA.rotation.z = Math.PI / 2 + K.CONTACT * DEG;
  latch.add(holdA);

  // ───────────── 지시선 끝 ─────────────
  const tPillar = addTip('t_pillar', pillar, -5.3, 5.4, -1.58);
  const tStriker = addTip('t_striker', strikerG, -1.7, 0.1, 2.56);
  const tDoor = addTip('t_door', door, -6.75, -1, 32);
  const tBody = addTip('t_body', latch, 3.4, 5.86, 1.62);
  const tHandle = addTip('t_handle', handleG, -1.35, -7.4, 4.8);
  const tClaw = addTip('t_claw', fork, -0.9, 1.75, 1.42);
  const tSpring = addTip('t_forkSpring', latch, PX - 0.5, PY + 0.8, 2.2);
  const tTooth = addTip('t_tooth', fork, 2.72, 0.02, 1.42);
  const tDetent = addTip('t_detent', pawl, 0.7, 2.4, 1.42);
  const tLever = addTip('t_lever', lever, 0, -1.9, 2.02);
  const tWire = addTip('t_wire', latch, -1.6, CY + 0.15, WZ + 0.2);

  // ───────────── 이름표(자리는 cm, onDoor 면 문을 따라간다) ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D;
    k: number;
    p: V3;
    onDoor: boolean;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '문틀', target: tPillar, k: 0.8, p: [-16, 12, 0], onDoor: false },
    { st: 0, text: '고리', target: tStriker, k: 0.8, p: [-16, 1, 1], onDoor: false },
    { st: 0, text: '문', target: tDoor, k: 0.72, p: [-9, 5, 29], onDoor: true },
    { st: 0, text: '걸쇠 본체', target: tBody, k: 0.8, p: [2, 17, 6], onDoor: true },
    { st: 0, text: '안쪽 손잡이', target: tHandle, k: 0.8, p: [-14, -14, 4], onDoor: true },
    { st: 1, text: '고리', target: tStriker, k: 0.48, p: [-3.6, -2.0, 3], onDoor: false },
    { st: 1, text: '갈퀴', target: tClaw, k: 0.48, p: [-3.2, 6.7, 2], onDoor: true },
    { st: 1, text: '갈퀴 용수철', target: tSpring, k: 0.48, p: [2.4, 6.9, 2], onDoor: true },
    { st: 1, text: '걸쇠 본체', target: tBody, k: 0.48, p: [6.7, 4.4, 2], onDoor: true },
    { st: 2, text: '갈퀴 이', target: tTooth, k: 0.46, p: [5.4, 4.6, 2], onDoor: true },
    { st: 2, text: '멈춤쇠', target: tDetent, k: 0.46, p: [6.2, 0.4, 2], onDoor: true },
    { st: 2, text: '해제 레버', target: tLever, k: 0.46, p: [5.2, -4.3, 3], onDoor: true },
    { st: 2, text: '손잡이 줄', target: tWire, k: 0.46, p: [-1.8, -3.5, 3], onDoor: true }
  ];
  const tagRoot = named(new THREE.Group(), 'tags');
  g.add(tagRoot);
  const wraps = TAGS.map((d) => {
    const w = named(new THREE.Group(), `label_${d.st}_${d.text}`);
    w.add(leaderTo(tag(d.text, v3(0, 0, 0)), d.target));
    w.scale.set(d.k, d.k, 1);
    tagRoot.add(w);
    return w;
  });

  // ════════════ 상태 ════════════
  let tm = 0;
  let stage = 0;
  let manual = false;
  let doorT = 100; // 조작 목표(문이 닫힌 정도 %)
  let handT = 0; // 손잡이 당김 %
  const man: K.Pose = { d: 0, lvl: 2, h: 0, drop: 0 };
  let clickAt = -1e9;
  let cur: K.Pose = K.autoPose(0);
  let blend: { from: K.Pose; t0: number } | null = null;
  let lastSpeed = 0;
  let lastUpd = -1e9;
  let blocked = false; // 잠겨서 문이 더 열리지 않는 중
  let manDir = 0;
  const follow: [number, number, number] = [0, 0, 0];
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  /** 조작 값 쪽으로 한 걸음. dt < 0 이면 바로 간다 */
  const stepManual = (dt: number): void => {
    const h0 = man.h;
    const hT = handT / 100;
    man.h = dt < 0 ? hT : h0 + K.clamp(hT - h0, -2.2 * dt, 2.2 * dt);
    if (K.released(man.h)) man.lvl = 0;
    else if (K.released(h0)) man.lvl = K.levelAt(man.d);
    const dT = K.OPEN * (1 - doorT / 100);
    const d0 = man.d;
    let d = dt < 0 ? dT : d0 + K.clamp(dT - d0, -7 * dt, 7 * dt);
    blocked = false;
    if (d > d0 && !K.released(man.h)) {
      const lim = Math.max(d0, K.holdAt(man.lvl));
      if (dT > lim + 1e-6 && lim < K.OPEN) blocked = true;
      d = Math.min(d, lim);
    }
    man.d = d;
    if (!K.released(man.h)) {
      const l = K.levelAt(d);
      if (l > man.lvl) {
        man.lvl = l;
        clickAt = dt < 0 ? -1e9 : tm;
      }
    }
    man.drop = dt < 0 ? 0 : 1 - K.smooth((tm - clickAt) / K.DROP_T);
    if (dt >= 0 && Math.abs(d - d0) > 1e-6) manDir = d < d0 ? -1 : 1;
    else manDir = 0;
  };

  const draw = (): void => {
    const p = cur;
    const s = -p.d;
    hingeG.rotation.y = -K.doorTheta(p.d);
    const fa = K.forkAngle(s);
    fork.rotation.z = fa * DEG;
    const pa = K.pawlAngle(p);
    pawl.rotation.z = -pa * DEG;
    const la = K.leverAngle(p.h);
    lever.rotation.z = -la * DEG;
    const ha = K.handleAngle(p.h);
    handleG.rotation.y = -ha * DEG;

    const m1 = K.rot([1.9 * Math.cos(170 * DEG), 1.9 * Math.sin(170 * DEG)], fa);
    // 다리는 못의 아래쪽(되돌림 방향)을 민다: 못 반지름 .15 + 철사 .1
    const l1 = Math.hypot(...m1);
    forkSpring.set(FS[0], FS[1], m1[0] * 1.1 - (m1[1] / l1) * 0.41, m1[1] * 1.1 + (m1[0] / l1) * 0.41, 1);
    const m2 = K.rot(PIN as K.P2, -pa);
    const l2 = Math.hypot(...m2);
    pawlSpring.set(1.95, -0.32, m2[0] + (m2[1] / l2) * 0.33, m2[1] - (m2[0] / l2) * 0.33, -1);

    const a = la * DEG;
    setWire(wireA, WA0, QX - K.LEVER_L * Math.sin(a), QY - K.LEVER_L * Math.cos(a), WZ);
    const b = ha * DEG;
    setWire(wireB, WB0, HX + K.HANDLE_A * Math.cos(b), CY + 0.12, HZ + K.HANDLE_A * Math.sin(b));

    // 물막이 고무가 문에 눌린다
    sealBulb.scale.x = Math.min(1, (6.6 - 4.5 + p.d) / 2.5);

    const c = K.mod(tm, K.T);
    const auto = !manual && blend === null;
    closeA.visible = auto ? K.HAND.close(c) : manual && manDir < 0;
    tugA.visible = auto ? K.HAND.tug(c) : manual && blocked;
    pushA.visible = auto ? K.HAND.push(c) : manual && manDir > 0;
    pullA.visible = auto ? K.HAND.pull(c) : manual && p.h > 0.02;
    holdA.visible = stage !== 0 && p.lvl > 0 && p.drop < 0.05 && p.h < 0.05 && (tugA.visible || (p.lvl === 2 && p.d < 0.01));

    // 겉모습에서는 차 안의 손이 팔걸이를 당겨 닫고 내장판을 밀어 연다. 가까이 보는 단계에서는 걸쇠 옆에 그린다
    if (stage === 0) {
      closeA.position.set(-18, -11.5, 33);
      tugA.position.set(-7, -1, 36);
      pushA.position.set(-7, -1, 36);
    } else {
      closeA.position.set(skinX(-3) + 0.15, -3, 5);
      tugA.position.set(8.4, -3, 3);
      pushA.position.set(-6.9, -10.8, 9);
    }
    const as = stage === 0 ? 2.4 : 1;
    for (const o of [closeA, tugA, pushA]) o.scale.setScalar(as);
    pullA.scale.setScalar(stage === 0 ? 1.8 : 1);
    pullA.position.x = stage === 0 ? -7.6 : -4.4;

    follow[0] = p.d * SC;
    for (let i = 0; i < TAGS.length; i++) {
      const t = TAGS[i]!;
      const w = wraps[i]!;
      w.visible = t.st === stage;
      if (!w.visible) continue;
      let x = t.p[0];
      let z = t.p[2];
      if (t.onDoor) {
        const th = K.doorTheta(p.d);
        const zz = z - K.HINGE_Z;
        const xx = x * Math.cos(th) - zz * Math.sin(th);
        z = x * Math.sin(th) + zz * Math.cos(th) + K.HINGE_Z;
        x = xx;
      }
      const sc = root.scale.x;
      w.position.set((x + OX) * sc, root.position.y + t.p[1] * sc, z * sc);
    }
  };

  const apply = (dt: number): void => {
    if (manual) {
      stepManual(dt);
      cur = man;
    } else if (blend !== null) {
      const k = K.smooth((tm - blend.t0) / 0.7);
      const q = K.autoPose(tm);
      if (k >= 1) {
        blend = null;
        cur = q;
      } else {
        const f = blend.from;
        const h = Math.max(f.h + (q.h - f.h) * k, f.d < q.d ? 1 - Math.abs(2 * k - 1) ** 6 : 0); // 열며 돌아갈 때는 손잡이를 당긴 채로
        cur = { d: f.d + (q.d - f.d) * k, lvl: q.lvl, h, drop: 0 };
      }
    } else cur = K.autoPose(tm);
    draw();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    for (const o of look) o.visible = stage === 0;
    for (const o of near) o.visible = stage !== 0;
    const sc = stage === 0 ? SC0 : SC;
    root.scale.setScalar(sc);
    root.position.set(OX * sc, stage === 0 ? OY0 : OY, 0);
    draw();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const p = cur;
    const out: MovementNote[] = [];
    out.push({ label: '문 틈', value: `${Math.max(0, p.d).toFixed(1)}cm` });
    out.push({ label: '갈퀴 각', value: `${(K.forkAngle(-p.d) - K.FORK_OPEN).toFixed(0)}°` });
    out.push({ label: '잠김', value: p.lvl === 2 ? '완전잠금' : p.lvl === 1 ? '예비잠금' : '안 잠김' });
    const c = K.mod(tm, K.T);
    const phase = manual
      ? blocked
        ? '잠겨서 안 열림'
        : manDir < 0
          ? '닫히는 중'
          : p.h > 0.02
            ? '손잡이 당김'
            : manDir > 0
              ? '열리는 중'
              : p.lvl === 2
                ? '잠김'
                : p.lvl === 1
                  ? '덜 닫힘'
                  : '열림'
      : c < 0.6 || c >= 8.2
        ? '열림'
        : c < 3.25
          ? '닫히는 중'
          : c < 5
            ? K.HAND.tug(c)
              ? '당겨도 안 열림'
              : '잠김'
            : c < 5.8
              ? '손잡이 당김'
              : '열리는 중';
    out.push({ label: '단계', value: phase });
    const principle = [
      '문이 닫히면 고리가 갈퀴 입으로 들어가요.',
      '고리가 갈퀴를 밀어 돌리면 갈퀴가 고리를 삼켜요.',
      '멈춤쇠가 갈퀴의 이를 붙잡아 문을 당겨도 안 열려요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '문의 뒤쪽 끝을 잘라 차 앞쪽에서 들여다본 모습이에요. 문은 1m쯤 앞의 경첩에 매달려 있고, 걸쇠의 앞 덮개는 떼어 냈어요.' });
    out.push({ label: '메모', value: '보라 화살표는 손의 힘, 주황 화살표는 멈춤쇠가 갈퀴를 받치는 힘이에요. 고리가 빠져나가면 용수철이 갈퀴를 처음 자리로 돌려요.' });
    out.push({ label: '메모', value: '손잡이는 걸쇠 가까이로 옮겨 그렸고, 문의 위아래 길이는 줄였어요. 문은 8cm만 열어요. 바깥 손잡이와 잠금 단추의 연결은 뺐어요.' });
    return out;
  };

  // 겉모습: 차 안 앞쪽에서 문 안쪽 면을 비스듬히 본다
  const VIEW0 = { pos: [-3.7, 2.24, 5.05] as V3, target: [-0.21, 1.53, 0.83] as V3 };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '문을 닫으면 고리가 갈퀴 입으로 들어가요.', view: VIEW0 },
      { id: 'claw', label: '갈퀴', hint: '고리가 갈퀴를 밀어 돌리면 갈퀴가 고리를 삼켜요.', view: { pos: [-0.75, 2.5, 2.3], target: [-0.35, 1.78, 0.1] } },
      { id: 'lock', label: '잠김', hint: '멈춤쇠가 갈퀴의 이를 붙잡아 문을 당겨도 안 열려요.', view: { pos: [-0.52, 2.27, 2.3], target: [-0.17, 1.57, 0.1] } }
    ],
    setStage,
    controls: [
      { id: 'door', label: '문', min: 0, max: 100, step: 5, value: 100, unit: '%' },
      { id: 'handle', label: '손잡이', min: 0, max: 100, step: 10, value: 0, unit: '%' }
    ],
    presets: [
      { label: '열기', values: { handle: 100, door: 0 } },
      { label: '살짝 닫기', values: { handle: 0, door: 90 } },
      { label: '닫기', values: { handle: 0, door: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'door' && id !== 'handle') return;
      if (!manual) {
        manual = true;
        man.d = Math.max(0, cur.d);
        man.h = cur.h;
        man.lvl = K.released(cur.h) ? 0 : cur.d <= 0.0005 ? 2 : cur.lvl;
        clickAt = -1e9;
        blend = null;
      }
      if (id === 'door') doorT = K.clamp(v, 0, 100);
      else handT = K.clamp(v, 0, 100);
      if (stopped()) apply(-1);
    },
    resetControls(): void {
      if (!manual) return;
      manual = false;
      doorT = 100;
      handT = 0;
      blend = stopped() ? null : { from: { ...man }, t0: tm };
      apply(0);
    },
    isManual: () => manual,
    notes,
    followPoint: () => (stage === 0 ? null : follow),
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      apply(Math.max(0, dt * speed));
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
