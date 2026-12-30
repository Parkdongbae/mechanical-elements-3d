// 184 뱀 로봇 — 바퀴 달린 마디 여덟을 세로 핀으로 이은 로봇. 마디 속 모터가 작은 기어 → 큰 기어로 뒤 마디의 이음쇠를 돌려 굽힌다.
// 뒤 마디가 45°씩 늦게 굽어 물결이 머리에서 꼬리로 가고, 바퀴가 옆으로 버티므로 몸은 앞으로 나간다. 물결을 거꾸로 보내면 되돌아온다.
// 설계표 docs/modern100-sheets/184.md 「업그레이드 결과」 · 식은 kit/k184.ts. 소리 없음.
// 좌표: x 오른쪽 = 앞, y 위, z 보는 사람 쪽. 마디 로컬: 원점은 두 이음 핀의 가운데(바닥 높이), 앞 핀 x +0.13, 뒤 핀 x −0.13.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { aluminum, brass, chrome, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import { circlePts, creased, extrude, lathe, loft, merge, mesh, pathFrom, rodProfile, shapeFrom, sweepPlanar, type LoftLayer, type V2 } from '../../models/parts/geom';
import { named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k184';

const RAD = K.RAD;
const FLOOR = 0.18;
const F = K.L / 2; //  앞 핀
const R = -K.L / 2; // 뒤 핀
const MX = R + K.MOTOR_D; // 모터 축
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const pol = (r: number, deg: number, cx = 0, cy = 0): V2 => [cx + r * Math.cos(deg * RAD), cy + r * Math.sin(deg * RAD)];

/** 앞에서 본 단면 (z, y) 를 x0 ~ x1 로 밀어낸다 */
function alongX(shape: THREE.Shape, x0: number, x1: number, c = 0.002): THREE.BufferGeometry {
  const g = extrude(shape, x1 - x0, c, 24, 2);
  g.rotateY(Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, 0);
  return g;
}

/** 위에서 본 모양 (x, z) 를 y0 ~ y1 두께의 판으로 */
function flat(shape: THREE.Shape, y0: number, y1: number, c = 0.0015): THREE.BufferGeometry {
  const g = extrude(shape, y1 - y0, c, 32, 2);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 둥근 사각형의 점(겹친 점 없이) */
function rrectPts(w: number, h: number, r: number, cx = 0, cy = 0): V2[] {
  const pts: V2[] = [];
  for (const [sx, sy, a0] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]] as [number, number, number][]) {
    for (let k = 0; k <= 8; k++) pts.push(pol(r, a0 + 11.25 * k, cx + sx * (w / 2 - r), cy + sy * (h / 2 - r)));
  }
  return pts;
}

/** 이 모양의 점을 솎는다: 앞뒤로 남은 점을 이은 선에서 tol 보다 가까운 점은 뺀다(기어 열넷이 되풀이되어 면 수를 아낀다) */
function thin(pts: V2[], tol: number): V2[] {
  const out: V2[] = [pts[0]!];
  let from = 0;
  for (let to = 2; to <= pts.length; to++) {
    const a = pts[from]!;
    const b = pts[to % pts.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let far = 0;
    for (let k = from + 1; k < to; k++) {
      const p = pts[k]!;
      far = Math.max(far, Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / len);
    }
    if (far > tol) {
      from = to - 1;
      out.push(pts[from]!);
    }
  }
  return out;
}

/** 위에서 본 평기어. phase = 첫 이의 가운데 각(도) */
function gearGeo(z: number, bore: number, phase: number, y0: number, y1: number): THREE.BufferGeometry {
  const rp = (K.M * z) / 2;
  const h = y1 - y0;
  const g = loft(thin(involuteOutline(z, rp + K.M, rp - 1.25 * K.M, phase * RAD), K.M * 0.025), [circlePts(bore, 28)], [
    { z: -h / 2, s: 0.985 },
    { z: -h / 2 + 0.001, s: 1 },
    { z: h / 2 - 0.001, s: 1 },
    { z: h / 2, s: 0.985 }
  ]);
  g.rotateX(Math.PI / 2);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}

/** 축이 x 인 회전체: 단면 (r, x) */
function latheX(p: V2[], y: number, z: number, segs = 32): THREE.BufferGeometry {
  return lathe(p, segs).rotateZ(-Math.PI / 2).translate(0, y, z);
}

function rodY(r: number, y0: number, y1: number, x: number, z: number, c = 0.001, segs = 24): THREE.BufferGeometry {
  return lathe(rodProfile(r, y0, y1, c, c), segs).translate(x, 0, z);
}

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

/** 지지판(위아래 두 장): 뒤 핀을 물고 모터를 받친다 */
function tongueShape(): THREE.Shape {
  const pts: V2[] = [];
  for (let a = 112; a <= 248; a += 8) pts.push(pol(0.03, a, R, 0));
  pts.push([R + 0.05, -0.062], [R + 0.105, -0.062], [R + 0.105, 0.062], [R + 0.05, 0.062]);
  return shapeFrom(pts);
}

/** 마디 모양들(여덟 마디가 함께 쓴다) */
function moduleGeos() {
  // 아래 통: 배가 둥근 U 자 + 앞 칸막이
  const tubPts: V2[] = [
    [-0.08, 0.1], [-0.08, 0.05], [-0.076, 0.038], [-0.064, 0.03], [0.064, 0.03], [0.076, 0.038], [0.08, 0.05], [0.08, 0.1],
    [0.072, 0.1], [0.072, 0.052], [0.069, 0.043], [0.06, 0.038], [-0.06, 0.038], [-0.069, 0.043], [-0.072, 0.052], [-0.072, 0.1]
  ];
  const tub = merge([alongX(shapeFrom(tubPts), R + 0.036, 0.055, 0.0015), alongX(shapeFrom(rrectPts(0.143, 0.148, 0.036, 0, 0.112)), 0.05, 0.055, 0.001)]);
  // 덮개: 등이 둥근 지붕
  const coverPts: V2[] = [];
  for (let a = 0; a <= 90; a += 9) coverPts.push(pol(0.046, a, 0.036, 0.149));
  for (let a = 90; a <= 180; a += 9) coverPts.push(pol(0.046, a, -0.036, 0.149));
  coverPts.push([-0.082, 0.101], [-0.0745, 0.101]);
  for (let a = 180; a >= 90; a -= 9) coverPts.push(pol(0.0385, a, -0.036, 0.149));
  for (let a = 90; a >= 0; a -= 9) coverPts.push(pol(0.0385, a, 0.036, 0.149));
  coverPts.push([0.0745, 0.101], [0.082, 0.101]);
  const cover = alongX(shapeFrom(coverPts), R + 0.052, 0.0565, 0.002);
  const screws: THREE.BufferGeometry[] = [];
  for (const x of [-0.062, 0.04]) for (const z of [-0.03, 0.03]) screws.push(lathe([[0, 0.192], [0.007, 0.192], [0.007, 0.196], [0.005, 0.198], [0, 0.198]], 20).translate(x, 0, z));
  // 바퀴 축(양옆)
  const axle = lathe([[0, -0.1165], [0.01, -0.1165], [0.0125, -0.114], [0.0125, -0.1125], [0.007, -0.1125], [0.007, 0.1125], [0.0125, 0.1125], [0.0125, 0.114], [0.01, 0.1165], [0, 0.1165]], 24)
    .rotateX(Math.PI / 2)
    .translate(0, K.R_WHEEL, 0);
  // 모터를 물고 뒤 핀을 받치는 틀
  const frame: THREE.BufferGeometry[] = [flat(tongueShape(), 0.05, 0.06), flat(tongueShape(), 0.138, 0.148)];
  for (const z of [-0.05, 0.05]) {
    frame.push(rodY(0.006, 0.037, 0.148, R + 0.092, z), rodY(0.0095, 0.148, 0.153, R + 0.092, z));
  }
  // 모터: 금속 통 + 어두운 밑뚜껑 + 축
  const can = lathe([[0, 0.068], [0.022, 0.068], [0.022, 0.13], [0.02, 0.133], [0.01, 0.133], [0.01, 0.138], [0, 0.138]], 40).translate(MX, 0, 0);
  const shaft = rodY(0.005, 0.138, 0.172, MX, 0);
  const cap = lathe([[0, 0.06], [0.0205, 0.06], [0.0225, 0.062], [0.0225, 0.075], [0, 0.075]], 40).translate(MX, 0, 0);
  // 건전지 두 개
  const cells: THREE.BufferGeometry[] = [];
  const nubs: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    cells.push(latheX([[0, -0.023], [0.027, -0.023], [0.0285, -0.0215], [0.0285, 0.0405], [0.027, 0.042], [0, 0.042]], 0.0667, s * 0.031));
    nubs.push(latheX([[0, 0.042], [0.009, 0.042], [0.009, 0.0455], [0, 0.0455]], 0.0667, s * 0.031, 20));
  }
  // 조종 회로판 + 칩 + 다리
  const board = flat(shapeFrom(rrectPts(0.066, 0.112, 0.006, 0.0115, 0)), 0.095, 0.1, 0.0005);
  const chips = [flat(shapeFrom(rrectPts(0.026, 0.03, 0.002, 0.018, 0.012)), 0.1, 0.106, 0.0008), flat(shapeFrom(rrectPts(0.014, 0.02, 0.002, -0.006, -0.03)), 0.1, 0.108, 0.0008), flat(shapeFrom(rrectPts(0.012, 0.012, 0.002, 0.024, -0.034)), 0.1, 0.105, 0.0008)];
  const legs: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) legs.push(new THREE.BoxGeometry(0.0022, 0.0025, 0.006).translate(0.0075 + k * 0.0042, 0.10125, 0.012 + s * 0.017));
  const wire = (z: number): THREE.BufferGeometry =>
    creased(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v3(-0.017, 0.1, z), v3(-0.026, 0.114, z), v3(-0.038, 0.12, z * 0.8), v3(MX + 0.019, 0.118, z * 0.5)]), 20, 0.0028, 10),
      60
    );
  return { tub, cover, screws: merge(screws), axle, frame: merge(frame), can: merge([can, shaft]), cap, cells: merge(cells), nubs: merge([...nubs, ...legs]), board, chips: merge(chips), wireR: wire(0.014), wireB: wire(-0.014) };
}

/** 이음쇠(ㄷ자): 위아래 두 팔이 앞 마디의 지지판을 감싸고, 세운 판이 이 마디 앞면에 붙는다. 앞 핀이 원점 */
function yokeGeos() {
  const arm = (y0: number, y1: number): THREE.BufferGeometry => {
    const pts: V2[] = [];
    for (let a = -75; a <= 75; a += 10) pts.push(pol(0.03, a));
    pts.push([-0.068, 0.046], [-0.075, 0.046], [-0.075, -0.046], [-0.068, -0.046]);
    return flat(shapeFrom(pts), y0, y1);
  };
  const web = alongX(shapeFrom(rrectPts(0.092, 0.144, 0.01, 0, 0.108)), -0.075, -0.065, 0.0015);
  const yoke = merge([arm(0.036, 0.046), arm(0.17, 0.18), web]);
  // 핀(위 머리·아래 너트), 큰 기어를 위 팔에 붙이는 볼트 셋
  const parts = [lathe([[0, 0.0315], [0.013, 0.0315], [0.0145, 0.033], [0.0145, 0.036], [0.008, 0.036], [0.008, 0.18], [0.0145, 0.18], [0.0145, 0.185], [0.0125, 0.187], [0, 0.187]], 32)];
  for (const a of [0, 120, 240]) parts.push(rodY(0.0045, 0.166, 0.183, ...pol(0.022, a), 0.001, 16));
  return { yoke, pin: merge(parts) };
}

function wheelGeos() {
  const tyreP: V2[] = [[0.041, -0.0115], [0.05, -0.0115]];
  for (let k = 0; k <= 10; k++) {
    const a = (-80 + 16 * k) * RAD;
    tyreP.push([0.05 + 0.01 * Math.cos(a), 0.0115 * Math.sin(a)]);
  }
  tyreP.push([0.05, 0.0115], [0.041, 0.0115], [0.041, -0.0115]);
  const tyre = lathe(tyreP, 48).rotateX(Math.PI / 2);
  const hub = shapeFrom(circlePts(0.0418, 48));
  hub.holes.push(pathFrom(circlePts(0.0072, 28)));
  for (let k = 0; k < 5; k++) hub.holes.push(pathFrom(circlePts(0.0088, 28, ...pol(0.025, 90 + 72 * k))));
  return { tyre, hub: extrude(hub, 0.015, 0.0015, 20) };
}

/** 바닥에 누운 화살표. 긴 쪽 x, 가운데 원점, +x 로 향함. waves > 0 이면 물결 모양 자루 */
function arrowGeo(len: number, waves: number): THREE.BufferGeometry {
  const w = 0.021;
  const hl = 0.13;
  const x0 = -len / 2;
  const x1 = len / 2 - hl;
  const path: V2[] = [];
  const n = waves > 0 ? 60 : 2;
  for (let i = 0; i <= n; i++) path.push([x0 + ((x1 + 0.01 - x0) * i) / n, waves > 0 ? 0.05 * Math.sin((Math.PI * 2 * waves * i) / n) : 0]);
  const shaft = sweepPlanar(path, [[-w, -0.01], [w, -0.01], [w, 0.01], [-w, 0.01]], false);
  const head = extrude(shapeFrom([[x1, -0.075], [len / 2, 0], [x1, 0.075]]), 0.02, 0.003);
  return merge([shaft, head]).rotateX(-Math.PI / 2);
}

/** 돌덩이: 울퉁불퉁한 공의 아래를 바닥에서 자른 모양 */
function rockGeo(r: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 3);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = 0.86 + 0.09 * Math.sin(3.1 * x + seed) + 0.08 * Math.sin(4.3 * z + 2 * seed + 2 * y) + 0.05 * Math.sin(7 * y + 5 * x + seed);
    p.setXYZ(i, x * k * r, Math.max(0, (y * 0.8 + 0.35) * k * r), z * k * r);
  }
  return creased(g, 20);
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  /** 그 단계에서 카메라가 따라가는 몸(또는 이음)의 자리에서 잰 위치 */
  p: [number, number, number];
  /** +1 앞으로 갈 때만, −1 뒤로 갈 때만 */
  when?: number;
}

export default function buildD184(): ModernModel {
  const g = new THREE.Group();
  g.add(floorStand(4.3, 1.5));

  // ───────────── 재질 ─────────────
  const matTub = plastic(0x39434d, { roughness: 0.5 });
  const matCover = paint(0x35a07c, { roughness: 0.4 });
  const matYoke = paint(0xf08c1e, { roughness: 0.4, metalness: 0.2 });
  const matSteel = steel();
  const matFrame = aluminum({ color: 0xb9c3cc, roughness: 0.4 });
  const matCan = chrome({ color: 0xc9d0d6, roughness: 0.25 });
  const matBlack = plastic(0x23262b, { roughness: 0.45 });
  const matGear = brass();
  const matPinion = steel({ color: 0x9aa5b0 });
  const matTyre = rubber({ color: 0x24272c });
  const matHub = aluminum({ roughness: 0.35 });
  const matCell = plastic(0x2f7fd8, { roughness: 0.35 });
  const matBoard = plastic(0x1f7a4a, { roughness: 0.5 });
  const matRed = plastic(0xd8362f, { roughness: 0.4 });

  // ───────────── 돌(고정) ─────────────
  const rocksG = named(new THREE.Group(), 'rocks');
  const ROCKS: [number, number, number, number][] = [
    [0, -0.3, 0.1, 1.2],
    [-1.25, -0.6, 0.13, 3.4],
    [-1.02, -0.63, 0.08, 0.3],
    [1.3, -0.57, 0.15, 5.1],
    [0.55, -0.62, 0.09, 2.2]
  ];
  ROCKS.forEach(([x, z, r, s], i) => {
    const m = named(mesh(rockGeo(r, s), plastic(i % 2 === 0 ? 0x9a938a : 0x857f78, { roughness: 0.95 })), `rock${i}`);
    m.position.set(x, FLOOR, z);
    rocksG.add(m);
  });
  setMM(rocksG, { kind: 'block' });
  g.add(rocksG);

  // ───────────── 마디 여덟 ─────────────
  const mg = moduleGeos();
  const yg = yokeGeos();
  const wg = wheelGeos();
  const rp = (z: number): number => (K.M * z) / 2;
  const gearBig = merge([gearGeo(K.Z_GEAR, 0.0085, 0, 0.152, 0.166), lathe([[0.0085, 0.165], [0.018, 0.165], [0.018, 0.17], [0.0085, 0.17], [0.0085, 0.165]], 32)]);
  const gearSmall = gearGeo(K.Z_PIN, 0.0052, 180 / K.Z_PIN, 0.15, 0.168);
  const links: THREE.Group[] = [];
  const covers: THREE.Object3D[] = [];
  const insides: THREE.Object3D[] = [];
  const pinions: THREE.Mesh[] = [];
  const wheels: { o: THREE.Group; s: number; i: number }[] = [];
  for (let i = 0; i < K.N; i++) {
    const lk = named(new THREE.Group(), `seg${i}`);
    lk.position.y = FLOOR;
    lk.add(named(mesh(mg.tub, matTub), 'tub'), named(mesh(mg.axle, matSteel), 'axle'));
    const cv = named(new THREE.Group(), 'coverG');
    cv.add(named(mesh(mg.cover, matCover), 'cover'), named(mesh(mg.screws, matSteel), 'coverScrews'));
    lk.add(cv);
    if (i > 0 && i < K.N - 1) covers.push(cv);
    // 속: 건전지·회로판·전선(덮개를 벗긴 단계에서만 보인다)
    if (i > 0 && i < K.N - 1) {
      const inG = named(new THREE.Group(), 'insideG');
      inG.add(named(mesh(mg.cells, matCell), 'cells'), named(mesh(mg.nubs, matSteel), 'cellEnds'), named(mesh(mg.board, matBoard), 'board'), named(mesh(mg.chips, matBlack), 'chips'), named(mesh(mg.wireR, matRed), 'wireR'), named(mesh(mg.wireB, matBlack), 'wireB'));
      lk.add(inG);
      insides.push(inG);
    }
    // 뒤 이음을 돌리는 모터(꼬리 마디에는 없다)
    if (i < K.N - 1) {
      lk.add(named(mesh(mg.frame, matFrame), 'motorFrame'), named(mesh(mg.can, matCan), 'motor'), named(mesh(mg.cap, matBlack), 'motorCap'));
      const pn = named(mesh(gearSmall, matPinion), `pinion${i}`);
      pn.position.x = MX;
      setMM(pn, { kind: 'gear', axis: 'y', teeth: K.Z_PIN, module: K.M, rp: rp(K.Z_PIN), ra: rp(K.Z_PIN) + K.M, rf: rp(K.Z_PIN) - 1.25 * K.M, width: 0.018 });
      lk.add(pn);
      pinions.push(pn);
    }
    // 앞 마디에 물리는 이음쇠와 큰 기어(머리에는 없다)
    if (i > 0) {
      const y = named(mesh(yg.yoke, matYoke), 'yoke');
      const p = named(mesh(yg.pin, matSteel), 'jointPin');
      const gb = named(mesh(gearBig, matGear), `jointGear${i}`);
      setMM(gb, { kind: 'gear', axis: 'y', teeth: K.Z_GEAR, module: K.M, rp: rp(K.Z_GEAR), ra: rp(K.Z_GEAR) + K.M, rf: rp(K.Z_GEAR) - 1.25 * K.M, width: 0.014 });
      for (const m of [y, p, gb]) {
        m.position.x = F;
        lk.add(m);
      }
    }
    for (const s of [-1, 1]) {
      const w = named(new THREE.Group(), s > 0 ? 'wheelNear' : 'wheelFar');
      w.position.set(0, K.R_WHEEL, s * K.Z_WHEEL);
      w.add(mesh(wg.tyre, matTyre), mesh(wg.hub, matHub));
      lk.add(w);
      wheels.push({ o: w, s, i });
    }
    g.add(lk);
    links.push(lk);
  }
  // 통 속에 든 작은 부품과 나사는 그림자를 따로 그리지 않는다(그리기 수를 줄인다)
  for (const o of insides) o.traverse((c) => { c.castShadow = false; });
  for (const lk of links) for (const n of ['coverScrews', 'motorCap']) lk.traverse((c) => { if (c.name === n) c.castShadow = false; });
  // 머리: 앞으로 좁아지는 코 + 카메라 눈 + 등 둘
  const outline = rrectPts(0.164, 0.166, 0.045);
  const bodyLoft = (layers: LoftLayer[]): THREE.BufferGeometry => loft(outline, [], layers).rotateY(Math.PI / 2).translate(0, 0.1125, 0);
  {
    const hd = links[0]!;
    hd.add(named(mesh(bodyLoft([{ z: 0.05, s: 0.99 }, { z: 0.056, s: 1.02 }, { z: 0.085, s: 1.02 }, { z: 0.115, s: 0.98 }, { z: 0.14, s: 0.9 }, { z: 0.16, s: 0.77 }, { z: 0.17, s: 0.64 }, { z: 0.173, s: 0.58 }]), matCover), 'headNose'));
    hd.add(named(mesh(latheX([[0, 0.17], [0.027, 0.17], [0.027, 0.181], [0.0245, 0.184], [0.02, 0.184], [0.019, 0.179], [0, 0.179]], 0.1125, 0, 40), matBlack), 'cameraRing'));
    const lens: V2[] = [];
    for (let k = 0; k <= 8; k++) lens.push([0.019 * Math.cos((k * 90 * RAD) / 8), 0.178 + 0.009 * Math.sin((k * 90 * RAD) / 8)]);
    hd.add(named(mesh(latheX(lens, 0.1125, 0, 32), paint(0x16324f, { roughness: 0.08, metalness: 0.3 })), 'cameraLens'));
    const leds: THREE.BufferGeometry[] = [];
    for (const s of [-1, 1]) leds.push(latheX([[0, 0.17], [0.008, 0.17], [0.008, 0.175], [0.005, 0.179], [0, 0.18]], 0.1125, s * 0.037, 20));
    hd.add(named(mesh(merge(leds), glow(0xfff1b8, 0.9)), 'headLights'));
  }
  // 꼬리: 뒤로 가늘어진다
  links[K.N - 1]!.add(named(mesh(bodyLoft([{ z: -0.262, s: 0.16 }, { z: -0.256, s: 0.27 }, { z: -0.235, s: 0.45 }, { z: -0.195, s: 0.7 }, { z: -0.15, s: 0.89 }, { z: -0.11, s: 0.99 }, { z: -0.085, s: 1.02 }, { z: -0.076, s: 1.02 }, { z: -0.07, s: 0.99 }]), matCover), 'tailCone'));

  // ───────────── 물결 단계의 표시: 몸이 지나는 길 · 꼭짓점 · 두 화살표 ─────────────
  const flowOf = (o: THREE.Object3D, kind: 'flow' | 'arrow'): void => {
    o.traverse((c) => {
      c.castShadow = false;
      c.receiveShadow = false;
      c.userData.noAO = true;
    });
    setMM(o, { kind });
  };
  const PN = 240;
  const pathPos = new THREE.BufferAttribute(new Float32Array((PN + 1) * 6), 3);
  const pathGeo = new THREE.BufferGeometry();
  pathGeo.setAttribute('position', pathPos);
  {
    const nrm = new Float32Array((PN + 1) * 6);
    for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    pathGeo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const idx: number[] = [];
    for (let i = 0; i < PN; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    pathGeo.setIndex(idx);
  }
  const pathMat = glow(0x2f9fe8, 0.55);
  pathMat.side = THREE.DoubleSide;
  const pathM = named(new THREE.Mesh(pathGeo, pathMat), 'pathLine');
  pathM.frustumCulled = false;
  flowOf(pathM, 'flow');
  g.add(pathM);

  const crest = named(mesh(lathe([[0, 0], [0.036, 0.075], [0.036, 0.083], [0.03, 0.088], [0, 0.088]], 32), glow(0xf5b400, 0.25)), 'crestDot');
  flowOf(crest, 'flow');
  g.add(crest);
  const arrowF = named(mesh(arrowGeo(0.62, 0), glow(0x2f7fd8, 0.18)), 'arrowF');
  const arrowW = named(mesh(arrowGeo(0.78, 2), glow(0xf5b400, 0.18)), 'arrowW');
  for (const a of [arrowF, arrowW]) {
    flowOf(a, 'arrow');
    g.add(a);
  }
  const ARROW_Z = 0.52;

  // ───────────── 지시선 끝 ─────────────
  const tHead = tip('t_head', links[0]!, 0.1, 0.197, 0.01);
  const tSeg = tip('t_seg', links[4]!, 0, 0.1965, 0.01);
  const tWheel0 = tip('t_wheel0', links[2]!, 0, 0.1, 0.112);
  const tWheel2 = tip('t_wheel2', links[3]!, 0, 0.075, 0.113);
  const tTail = tip('t_tail', links[6]!, 0, 0.1965, 0);
  const tSeg1 = tip('t_seg1', links[3]!, -0.079, 0.066, 0.0808);
  const tYoke = tip('t_yoke', links[4]!, F - 0.045, 0.1805, 0.02);
  const tMotor = tip('t_motor', links[3]!, MX, 0.105, 0.0225);
  const tGear = tip('t_gear', links[4]!, F + 0.03, 0.1665, 0.025);
  const tWheel1 = tip('t_wheel1', links[4]!, 0, 0.1, 0.112);
  const tCrest = tip('t_crest', crest, 0, 0.075, 0.034);
  const tArrowF = tip('t_arrowF', arrowF, 0, 0.012, 0);
  const tArrowW = tip('t_arrowW', arrowW, 0.02, 0.012, 0);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '뱀 로봇', target: tTail, k: 0.6, p: [-0.62, 0.72, -0.25] },
    { st: 0, text: '마디', target: tSeg, k: 0.6, p: [0.05, 0.74, -0.25] },
    { st: 0, text: '머리', target: tHead, k: 0.6, p: [0.68, 0.74, -0.3] },
    { st: 0, text: '바퀴', target: tWheel0, k: 0.6, p: [0.32, 0.22, 0.62] },
    { st: 1, text: '마디', target: tSeg1, k: 0.35, p: [0.3, 0.18, 0.44] },
    { st: 1, text: '이음쇠', target: tYoke, k: 0.35, p: [-0.2, 0.54, -0.1] },
    { st: 1, text: '큰 기어', target: tGear, k: 0.35, p: [0.14, 0.54, -0.1] },
    { st: 1, text: '모터', target: tMotor, k: 0.35, p: [0.0, 0.18, 0.4] },
    { st: 1, text: '바퀴', target: tWheel1, k: 0.35, p: [-0.34, 0.18, 0.42] },
    { st: 2, text: '물결 자리', target: tCrest, k: 0.55, p: [0, 0.66, -0.1] },
    { st: 2, text: '바퀴', target: tWheel2, k: 0.55, p: [0.06, 0.2, 0.74] },
    { st: 2, text: '앞으로', target: tArrowF, k: 0.55, p: [0.55, 0.2, 0.72], when: 1 },
    { st: 2, text: '뒤로', target: tArrowF, k: 0.55, p: [0.55, 0.2, 0.72], when: -1 },
    { st: 2, text: '물결', target: tArrowW, k: 0.55, p: [-0.5, 0.2, 0.72], when: 2 }
  ];
  const wraps = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k, td.k, 1);
    g.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  let wave = K.WAVE0; //  지금 물결(%)
  let waveT = K.WAVE0; // 막대가 정한 물결
  let manual = false; // 막대를 움직였나(물결 크기만 바뀌고 시각은 계속 흐른다)
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const co: number[] = [];
  const pose = K.newPose();
  const follow: [number, number, number] = [0, 0, 0];
  let pathWave = -1;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  /** 몸이 지나는 길(물결 크기가 바뀔 때만 버퍼를 고쳐 쓴다) */
  const drawPath = (): void => {
    if (pathWave === wave) return;
    pathWave = wave;
    const hw = 0.017;
    for (let i = 0; i <= PN; i++) {
      const s = -K.PSI_MAX + (2 * K.PSI_MAX * i) / PN;
      const x = K.pathX(co, s);
      const z = K.pathZ(co, s);
      const dx = K.pathX(co, s + 0.01) - K.pathX(co, s - 0.01);
      const dz = K.pathZ(co, s + 0.01) - K.pathZ(co, s - 0.01);
      const l = Math.hypot(dx, dz) || 1;
      pathPos.setXYZ(2 * i, x - (dz / l) * hw, FLOOR + 0.004, z + (dx / l) * hw);
      pathPos.setXYZ(2 * i + 1, x + (dz / l) * hw, FLOOR + 0.004, z - (dx / l) * hw);
    }
    pathPos.needsUpdate = true;
  };

  const apply = (): void => {
    const psi = K.psiOf(tm);
    const alpha = K.alphaOf(wave);
    const grip = K.gripOf(wave);
    K.coef(alpha, co);
    K.state184(psi, alpha, grip, co, pose);
    const dir = K.dirOf(tm);
    for (let i = 0; i < K.N; i++) {
      const lk = links[i]!;
      lk.position.x = (pose.jx[i]! + pose.jx[i + 1]!) / 2;
      lk.position.z = (pose.jz[i]! + pose.jz[i + 1]!) / 2;
      lk.rotation.y = pose.th[i]!;
      if (i < K.N - 1) pinions[i]!.rotation.y = (-(pose.th[i + 1]! - pose.th[i]!) * K.Z_GEAR) / K.Z_PIN;
    }
    for (const w of wheels) w.o.rotation.z = -(pose.roll + w.s * K.Z_WHEEL * pose.th[w.i]!) / K.R_WHEEL;

    for (const c of covers) c.visible = stage !== 1;
    for (const c of insides) c.visible = stage === 1;

    const inWave = stage === 2;
    pathM.visible = inWave && grip > 0.999;
    if (pathM.visible) drawPath();
    crest.visible = inWave && wave >= 5;
    crest.position.set(pose.cx, FLOOR + 0.205, pose.cz);
    arrowF.visible = inWave && dir !== 0 && grip > 0.1;
    arrowW.visible = inWave && dir !== 0 && wave >= 5;
    arrowF.position.set(pose.xc + 0.55, FLOOR + 0.03, ARROW_Z);
    arrowW.position.set(pose.xc - 0.5, FLOOR + 0.03, ARROW_Z);
    arrowF.rotation.y = dir < 0 ? Math.PI : 0;
    arrowW.rotation.y = dir < 0 ? 0 : Math.PI;

    // 겉모습은 조금 뒤처져 따라가고(몸이 나아가는 것이 보이게), 마디는 가운데 이음을, 물결은 몸을 따라간다
    follow[0] = stage === 0 ? pose.xc * 0.95 : stage === 1 ? pose.jx[4]! : pose.xc;
    follow[2] = stage === 1 ? pose.jz[4]! : 0;
    const ox = stage === 1 ? pose.jx[4]! : pose.xc;
    for (let k = 0; k < TAGS.length; k++) {
      const td = TAGS[k]!;
      const w = wraps[k]!;
      let on = td.st === stage;
      if (td.target === tCrest) on &&= crest.visible;
      if (td.when === 2) on &&= arrowW.visible;
      else if (td.when !== undefined) on &&= arrowF.visible && td.when === dir;
      w.visible = on;
      // 「물결 자리」는 노란 표시 바로 위에 붙어 함께 간다
      if (td.target === tCrest) w.position.set(pose.xc + K.clamp(pose.cx - pose.xc, -0.74, 0.74), td.p[1], pose.cz + td.p[2]);
      else w.position.set(ox + td.p[0], td.p[1], follow[2] + td.p[2]);
    }
  };

  /** 정지 단추를 누르면 update 가 오지 않으므로, 멈춘 것을 알아채면 정한 물결로 바로 간다 */
  const settle = (): void => {
    if (wave === waveT || !stopped()) return;
    wave = waveT;
    apply();
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    settle();
    const out: MovementNote[] = [];
    const dir = K.dirOf(tm);
    out.push({ label: '방향', value: waveT < 5 ? '제자리' : dir > 0 ? '앞으로' : dir < 0 ? '뒤로' : '멈춤' });
    out.push({ label: '마디 지연', value: `${K.DELAY}°` });
    if (stage === 1) out.push({ label: '이음쇠 각', value: `${Math.round(Math.abs(pose.th[4]! - pose.th[3]!) / RAD)}°` });
    else out.push({ label: '꼭짓점', value: waveT < 5 ? '없음' : `마디 ${Math.round(pose.ci)}` });
    const principle = ['마디가 차례로 굽혀 물결이 꼬리로 가요.', '다음 마디는 조금 늦게 굽혀요.', dir < 0 ? '물결을 앞으로 보내면 몸은 뒤로 가요.' : '물결이 뒤로 가면 몸은 앞으로 가요.'];
    out.push({ label: '원리', value: waveT < 5 ? '몸이 곧으면 바닥을 옆으로 밀 수 없어서 나아가지 못해요.' : principle[stage]! });
    if (K.gripOf(waveT) < 0.999) out.push({ label: '메모', value: '물결이 작으면 바퀴가 옆으로 미끄러져 조금밖에 나아가지 못해요.' });
    else if (stage === 1) out.push({ label: '메모', value: '모터가 작은 기어로 큰 기어를 돌리면, 이음쇠에 붙은 뒤 마디가 꺾여요.' });
    else out.push({ label: '메모', value: '바퀴는 앞뒤로는 구르지만 옆으로는 버텨요. 그래서 굽은 몸이 바닥을 옆으로 밀면 몸이 앞으로 나가요.' });
    if (stage === 1) out.push({ label: '메모', value: '속을 보이려고 가운데 마디의 덮개를 벗겼어요. 마디 사이를 잇는 전선은 그리지 않았어요.' });
    if (stage === 2) out.push({ label: '메모', value: '하늘색 줄은 몸이 지나는 길, 노란 표시는 물결의 꼭짓점이에요.' });
    out.push({ label: '메모', value: '되돌아올 때는 물결을 꼬리에서 머리로 거꾸로 보내요. 마디 수와 바퀴 모양은 로봇마다 달라요.' });
    return out;
  };

  const VIEW0 = { pos: [1.195, 1.28, 1.456] as [number, number, number], target: [0.14, 0.27, 0.02] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '마디가 차례로 굽혀 물결이 꼬리로 가요.', view: VIEW0 },
      { id: 'seg', label: '마디', hint: '다음 마디는 조금 늦게 굽혀요.', view: { pos: [0.24, 0.8, 0.95], target: [-0.02, 0.28, 0] } },
      { id: 'wave', label: '물결', hint: '물결이 뒤로 가면 몸은 앞으로 가요.', view: { pos: [0.08, 2.2, 1.4], target: [0, 0.2, 0.12] } }
    ],
    setStage,
    controls: [{ id: 'wave', label: '물결', min: 0, max: 100, step: 10, value: K.WAVE0, unit: '%' }],
    presets: [
      { label: '잔잔', values: { wave: 0 } },
      { label: '보통', values: { wave: K.WAVE0 } },
      { label: '큰 물결', values: { wave: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'wave') return;
      waveT = K.clamp(v, 0, 100);
      manual = true;
      if (stopped()) wave = waveT;
      apply();
    },
    resetControls(): void {
      waveT = K.WAVE0;
      manual = false;
      if (stopped()) wave = waveT;
      apply();
    },
    isManual: () => {
      settle();
      return manual;
    },
    followPoint: () => follow,
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      tm += dt * speed;
      if (wave !== waveT) {
        const step = Math.abs(dt) * 60; // 물결 크기는 1초에 60% 씩 부드럽게 바뀐다
        wave = Math.abs(waveT - wave) <= step ? waveT : wave + Math.sign(waveT - wave) * step;
      }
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
