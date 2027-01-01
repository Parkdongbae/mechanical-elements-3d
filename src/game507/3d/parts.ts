// 부품 10종의 3D 모형. 원점 = 입력축, 출력축(또는 출력 막대 기준점)은 x = D, 작업대 윗면은 y = -Y.
// 각도는 three 의 rotation.z(반시계 +). 게임 신호의 시계 방향 = 음수 각.
import * as THREE from 'three';
import { brass, castIron, darkSteel, paint, steel } from '../../models/materials';
import { chainLinkGeometry, chainMaterial, ChainPath2D } from '../../models/parts/chain';
import { involuteOutline } from '../../models/parts/gears';
import { circlePts, extrude, lathe, loft, merge, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { Belt, crossedBeltPath, openBeltPath, type V2 } from '../../mm507/kit/belt';
import { meshAngle, spurGear } from '../../mm507/kit/gear';
import { box, cylX, cylZ, flatPulley, PAINT, TAU } from './util';

export interface Part3D {
  group: THREE.Group;
  /** 출력축에 달린 바퀴 반지름(부하가 비켜설 거리) — 직선 출력이면 0 */
  outR: number;
  /** 직선 출력이면 true: update 가 가운데에서 벗어난 거리를 돌려준다 */
  linear: boolean;
  /** 입력각(rad)의 최대 크기 — 랙처럼 끝이 있는 부품 */
  maxIn?: (dir: number) => number;
  update(thIn: number, thOut: number): number;
}

const W = 0.2; // 기어·벨트 폭

function gearAt(z: number, m: number, x: number, spokes: number, driver = false): THREE.Group {
  const g = spurGear(z, m, { width: W, spokes, driver });
  g.position.x = x;
  // 키트의 황동은 금속 반사가 강해 정면에서 어둡게 보인다 — 밝은 놋쇠색으로 눌러 준다
  g.traverse((o) => {
    const mt = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!mt || mt.metalness < 0.9) return;
    mt.metalness = 0.45;
    mt.roughness = 0.42;
    mt.color.set(o === g.children[1] ? 0x6c7a8a : driver ? 0xe08a4a : 0xe9b94f);
  });
  return g;
}

/** 나란히 맞물린 기어 줄(평행축). teeth 를 왼쪽부터 준다 */
function gearTrain(D: number, teeth: number[]): Part3D {
  const group = new THREE.Group();
  const span = teeth.reduce((s, z, i) => s + (i === 0 || i === teeth.length - 1 ? z / 2 : z), 0);
  const m = D / span;
  const xs: number[] = [];
  const gears = teeth.map((z, i) => {
    const x = i === 0 ? 0 : xs[i - 1]! + ((teeth[i - 1]! + z) * m) / 2;
    xs.push(x);
    const g = gearAt(z, m, x, z > 20 ? 6 : z > 13 ? 4 : 0, i === 0);
    group.add(g);
    return g;
  });
  return {
    group,
    outR: (teeth[teeth.length - 1]! * m) / 2 + m,
    linear: false,
    update(thIn, thOut) {
      let a = thIn;
      gears[0]!.rotation.z = a;
      for (let i = 1; i < gears.length; i++) {
        a = meshAngle([xs[i - 1]!, 0], teeth[i - 1]!, a, [xs[i]!, 0], teeth[i]!);
        gears[i]!.rotation.z = a;
      }
      group.userData.thOut = a; // 개발용 점검: 맞물림으로 구한 각과 신호의 각이 같은 빠르기인지
      group.userData.sigOut = thOut;
      return 0;
    }
  };
}

const BT = 0.026; // 벨트 두께

function openBelt(D: number, r1: number, r2: number, z: number, width: number): Belt {
  const path = openBeltPath([0, 0], r1 + BT / 2, [D, 0], r2 + BT / 2, 22).map((p) => new THREE.Vector3(p[0], p[1], z));
  return new Belt(path, { style: 'flat', width, thickness: BT, marks: 10, widthDirs: path.map(() => new THREE.Vector3(0, 0, 1)) });
}

/** 엇걸이: 두 가닥이 반 바퀴씩 꼬이면서 가운데에서 앞뒤로 비켜 지난다 */
function crossBelt(D: number, r: number, width: number): Belt {
  const seg = 22;
  const flat = crossedBeltPath([0, 0], r + BT / 2, [D, 0], r + BT / 2, seg);
  const Z = new THREE.Vector3(0, 0, 1);
  const pts: THREE.Vector3[] = [];
  const dirs: THREE.Vector3[] = [];
  const strand = (a: V2, b: V2, from: number, bump: number): void => {
    const A = new THREE.Vector3(a[0], a[1], 0);
    const B = new THREE.Vector3(b[0], b[1], 0);
    const N = new THREE.Vector3().crossVectors(Z, B.clone().sub(A).normalize());
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const e = u * u * (3 - 2 * u);
      const p = A.clone().lerp(B, u);
      p.z = bump * Math.sin(Math.PI * u);
      pts.push(p);
      dirs.push(Z.clone().multiplyScalar(Math.cos(from + Math.PI * e)).addScaledVector(N, Math.sin(from + Math.PI * e)).normalize());
    }
  };
  strand(flat[0]!, flat[1]!, 0, 0.045);
  for (let i = 2; i < seg + 1; i++) { pts.push(new THREE.Vector3(flat[i]![0], flat[i]![1], 0)); dirs.push(Z.clone().negate()); }
  strand(flat[seg + 1]!, flat[seg + 2]!, Math.PI, -0.045);
  for (let i = seg + 3; i < flat.length; i++) { pts.push(new THREE.Vector3(flat[i]![0], flat[i]![1], 0)); dirs.push(Z.clone()); }
  return new Belt(pts, { style: 'flat', width, thickness: BT, marks: 12, widthDirs: dirs });
}

function beltDrive(D: number, r: number, crossed: boolean): Part3D {
  const group = new THREE.Group();
  const a = flatPulley(r, W, PAINT.red);
  const b = flatPulley(r, W, PAINT.teal);
  b.position.x = D;
  const belt = crossed ? crossBelt(D, r, W * 0.72) : openBelt(D, r, r, 0, W * 0.72);
  group.add(a, b, belt.group);
  return {
    group, outR: r, linear: false,
    update(thIn, thOut) {
      a.rotation.z = thIn;
      b.rotation.z = thOut;
      belt.setOffset(thIn * (r + BT / 2));
      return 0;
    }
  };
}

/** 계단 풀리: 세 단이 겹친 풀리 둘. 벨트는 앞단(작은 쪽 → 2배 큰 쪽)에 걸려 있다 */
function stepPulley(D: number): Part3D {
  const group = new THREE.Group();
  const r1 = [0.38, 0.5, 0.62];
  const r2 = [0.76, 0.62, 0.5];
  const a = new THREE.Group();
  const b = new THREE.Group();
  b.position.x = D;
  const zs = [0.2, 0, -0.2];
  zs.forEach((z, i) => {
    a.add(flatPulley(r1[i]!, W, i === 0 ? PAINT.red : 0xc9543f, z));
    b.add(flatPulley(r2[i]!, W, i === 0 ? PAINT.teal : 0x2a857b, z));
  });
  const belt = openBelt(D, r1[0]!, r2[0]!, zs[0]!, W * 0.72);
  group.add(a, b, belt.group);
  return {
    group, outR: r2[0]!, linear: false,
    update(thIn, thOut) {
      a.rotation.z = thIn;
      b.rotation.z = thOut;
      belt.setOffset(thIn * (r1[0]! + BT / 2));
      return 0;
    }
  };
}

/** 체인: 체인 피치가 축간거리에 딱 맞게 잇수를 정한다(16이) */
function chainDrive(D: number): Part3D {
  const group = new THREE.Group();
  const N = 16;
  const k = Math.round(D / 0.2);
  const P = D / k;
  const r = (N * P) / TAU;
  const path = new ChainPath2D(0, 0, r, D, 0, r);
  const count = N + 2 * k; // 짝수
  const inner = new THREE.InstancedMesh(chainLinkGeometry(P, true), chainMaterial(), count / 2);
  const outer = new THREE.InstancedMesh(chainLinkGeometry(P, false), chainMaterial(), count / 2);
  for (const im of [inner, outer]) { im.castShadow = true; im.frustumCulled = false; group.add(im); }
  // 이 중심(각 0)이 링크 가운데 구멍으로 들어간다
  const outline: V2[] = [];
  for (let i = 0; i < N; i++) {
    const at = (rad: number, f: number): void => { const t = ((i + f) * TAU) / N; outline.push([Math.cos(t) * rad, Math.sin(t) * rad]); };
    at(r - P * 0.33, -0.5); at(r - P * 0.27, -0.33); at(r, -0.17); at(r + P * 0.26, -0.07); at(r + P * 0.26, 0.07); at(r, 0.17); at(r - P * 0.27, 0.33);
  }
  const sprocket = (color: number): THREE.Group => {
    const g = new THREE.Group();
    const holes = [0, 1, 2, 3, 4].map((i) => circlePts(r * 0.16, 18, Math.cos((i * TAU) / 5) * r * 0.5, Math.sin((i * TAU) / 5) * r * 0.5));
    const t = P * 0.17;
    const hub = lathe(tubeProfile(0.05, r * 0.26, -W / 2, W / 2, 0.01), 28);
    hub.rotateX(Math.PI / 2);
    g.add(mesh(merge([loft(outline, holes, [{ z: -t, s: 1 }, { z: t, s: 1 }]), hub]), paint(color)));
    g.add(box(r * 0.3, 0.035, 0.012, paint(PAINT.yellow), Math.cos(TAU / 10) * r * 0.56, Math.sin(TAU / 10) * r * 0.56, t + 0.004));
    return g;
  };
  const a = sprocket(PAINT.red);
  const b = sprocket(PAINT.teal);
  b.position.x = D;
  group.add(a, b);
  const o = new THREE.Object3D();
  return {
    group, outR: r, linear: false,
    update(thIn, thOut) {
      a.rotation.z = thIn;
      b.rotation.z = thOut;
      const s0 = -thIn * r; // 경로는 시계 방향으로 늘어난다
      for (let i = 0; i < count; i++) {
        const p = path.pointAt(s0 + i * P);
        o.position.set(p.x, p.y, 0);
        o.rotation.z = p.angle;
        o.updateMatrix();
        (i % 2 ? outer : inner).setMatrixAt(i >> 1, o.matrix);
      }
      inner.instanceMatrix.needsUpdate = true;
      outer.instanceMatrix.needsUpdate = true;
      return 0;
    }
  };
}

/** 유성 기어: 고리는 받침에 고정, 태양 = 입력, 팔(캐리어) = 출력. 팔에 달린 풀리가 1:1 벨트로 옆 축에 넘긴다 */
function planetary(D: number, Y: number): Part3D {
  const group = new THREE.Group();
  const m = 0.05;
  const rp = (36 * m) / 2;
  const ringHole = involuteOutline(36, rp + m, rp - 1.25 * m, 0);
  const ring = mesh(loft(circlePts(rp + 0.19, 72), [ringHole], [{ z: -W / 2, s: 1 }, { z: W / 2, s: 1 }]), paint(PAINT.blue));
  group.add(ring);
  const foot = castIron({ color: 0x4d6076 });
  const fh = Y - rp - 0.1;
  group.add(box(0.34, fh, 0.18, foot, 0, -Y + fh / 2, 0), box(0.8, 0.1, 0.4, foot, 0, -Y + 0.05, 0));
  const sun = gearAt(12, m, 0, 0, true);
  group.add(sun);
  const arm = new THREE.Group();
  const planets: THREE.Group[] = [];
  const armMat = steel();
  for (let i = 0; i < 3; i++) {
    const t = (i * TAU) / 3;
    const p = gearAt(12, m, Math.cos(t) * 12 * m, 0);
    p.position.y = Math.sin(t) * 12 * m;
    planets.push(p);
    arm.add(p);
    const pin = cylZ(0.05, -0.12, 0.2, darkSteel());
    pin.position.set(p.position.x, p.position.y, 0);
    arm.add(pin);
    const bar = box(12 * m + 0.14, 0.15, 0.05, armMat, (12 * m) / 2, 0, 0.145);
    const piv = new THREE.Group();
    piv.rotation.z = t;
    piv.add(bar);
    arm.add(piv);
  }
  arm.add(cylZ(0.13, 0.12, 0.44, armMat));
  const r = 0.24; // 작게: 가운데 태양 기어가 보이게
  arm.add(flatPulley(r, 0.16, PAINT.yellow, 0.32));
  group.add(arm);
  const out = flatPulley(r, 0.16, PAINT.teal, 0.32);
  out.position.x = D;
  const belt = openBelt(D, r, r, 0.32, 0.12);
  group.add(out, belt.group);
  return {
    group, outR: r, linear: false,
    update(thIn, thOut) {
      sun.rotation.z = thIn;
      arm.rotation.z = thOut;
      for (const p of planets) p.rotation.z = TAU / 24 - (thIn - thOut); // 팔에서 본 유성 기어의 자전
      out.rotation.z = thOut;
      belt.setOffset(thOut * (r + BT / 2));
      return 0;
    }
  };
}

/** 직선 출력이 끝나는 이음쇠 자리(x = D - 0.5 가 가운데) */
function coupling(m: THREE.Material): THREE.Mesh {
  const g = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 24);
  g.rotateZ(Math.PI / 2);
  return mesh(g, m);
}

function crankSlider(D: number, Y: number): Part3D {
  const group = new THREE.Group();
  const R = 0.36;
  const L = 1.08; // 2D 부품과 같은 비(1:3)
  const disc = new THREE.Group();
  const dz = -0.2;
  const plate = mesh(loft(circlePts(0.52, 56), [circlePts(0.1, 20, -0.26, 0.17), circlePts(0.1, 20, -0.26, -0.17)], [{ z: dz - 0.06, s: 0.97 }, { z: dz - 0.045, s: 1 }, { z: dz + 0.045, s: 1 }, { z: dz + 0.06, s: 0.97 }]), paint(PAINT.red));
  const weight = new THREE.Shape();
  weight.absarc(0, 0, 0.47, Math.PI * 0.68, Math.PI * 1.32, false);
  weight.absarc(0, 0, 0.4, Math.PI * 1.32, Math.PI * 0.68, true);
  const wm = mesh(extrude(weight, 0.05), darkSteel());
  wm.position.z = dz + 0.07;
  const pin = cylZ(0.055, dz, 0.1, steel());
  pin.position.x = R;
  disc.add(plate, wm, pin, cylZ(0.12, dz - 0.08, dz + 0.1, darkSteel()));
  group.add(disc);
  // 연결봉: 양 끝 눈 + 몸통
  const eye = (x: number, r: number): THREE.BufferGeometry => { const g = lathe(tubeProfile(0.05, r, -0.05, 0.05, 0.008), 28); g.rotateX(Math.PI / 2); g.translate(x, 0, 0); return g; };
  const bar = new THREE.BoxGeometry(L - 0.18, 0.09, 0.06);
  bar.translate(L / 2, 0, 0);
  const rod = mesh(merge([eye(0, 0.11), eye(L, 0.1), bar]), brass());
  group.add(rod);
  const block = new THREE.Group();
  const st = steel();
  block.add(box(0.28, 0.3, 0.06, st, 0, 0, -0.1), box(0.28, 0.06, 0.24, st, 0, 0.13, 0), box(0.28, 0.06, 0.24, st, 0, -0.13, 0));
  block.add(cylZ(0.05, -0.1, 0.1, darkSteel()));
  const off = 0.42; // 블록 중심 → 이음쇠
  block.add(box(0.05, 0.3, 0.24, st, 0.16, 0, 0), cylX(0.045, 0.16, off, st));
  const c = coupling(paint(PAINT.yellow));
  c.position.x = off - 0.04;
  block.add(c);
  group.add(block);
  const gm = castIron({ color: 0x4d6076 });
  group.add(box(1.1, 0.06, 0.26, gm, 1.12, 0.19, 0), box(1.1, 0.06, 0.26, gm, 1.12, -0.19, 0), box(1.1, 0.44, 0.04, gm, 1.12, 0, -0.16));
  const h = Y - 0.22;
  group.add(box(0.12, h, 0.14, gm, 0.85, -0.22 - h / 2, -0.03), box(0.12, h, 0.14, gm, 1.4, -0.22 - h / 2, -0.03), box(0.9, 0.06, 0.34, gm, 1.12, -Y + 0.03, -0.03));
  return {
    group, outR: 0, linear: true,
    update(thIn) {
      const a = thIn + Math.PI / 2; // 작동 전 핀은 맨 위
      const px = R * Math.cos(a);
      const py = R * Math.sin(a);
      const sx = px + Math.sqrt(L * L - py * py);
      disc.rotation.z = a;
      rod.position.set(px, py, 0);
      rod.rotation.z = Math.atan2(-py, sx - px);
      block.position.x = sx;
      return sx + off - (D - 0.5);
    }
  };
}

function rackPinion(D: number, Y: number): Part3D {
  const group = new THREE.Group();
  const N = 15;
  const rp = 0.5;
  const m = (2 * rp) / N;
  const pinion = gearAt(N, m, 0, 4, true);
  group.add(pinion);
  const rack = new THREE.Group();
  const pitch = Math.PI * m;
  // 맨 위(90°)에 가장 가까운 피니언 이가 랙의 이골에 오도록 랙의 위상을 맞춘다
  const step = TAU / N;
  const first = Math.PI / N;
  const near = first + Math.round((Math.PI / 2 - first) / step) * step;
  const gap0 = (Math.PI / 2 - near) * rp;
  const x0 = -1.05;
  const x1 = D - 0.62;
  const pts: V2[] = [[x0, rp + 0.26], [x0, rp - m]];
  const n0 = Math.ceil((x0 - gap0) / pitch + 0.5);
  const n1 = Math.floor((x1 - gap0) / pitch - 0.5);
  const yr = rp + 1.2 * m;
  pts[1] = [x0, yr];
  for (let i = n0; i < n1; i++) {
    const c = gap0 + (i + 0.5) * pitch; // 랙 이 중심
    pts.push([c - pitch * 0.33, yr], [c - pitch * 0.15, rp - m * 0.9], [c + pitch * 0.15, rp - m * 0.9], [c + pitch * 0.33, yr]);
  }
  pts.push([x1, yr], [x1, rp + 0.26]);
  const st = brass({ color: 0xc9ced6 });
  rack.add(mesh(extrude(shapeFrom(pts), W, 0), st));
  const bm = paint(PAINT.yellow);
  rack.add(box(0.07, rp + 0.4, W, bm, x1 - 0.03, (rp + 0.26 - 0.14) / 2, 0), cylX(0.045, x1, D - 0.5, steel()));
  const c = coupling(bm);
  c.position.x = D - 0.54;
  rack.add(c);
  group.add(rack);
  // 랙을 위에서 눌러 주는 안내 롤러와 기둥
  const gm = castIron({ color: 0x4d6076 });
  for (const x of [-0.34, 0.34]) {
    const r = cylZ(0.09, -0.12, 0.12, steel());
    r.position.set(x, rp + 0.36, 0);
    group.add(r);
  }
  group.add(box(0.95, 0.12, 0.06, gm, 0, rp + 0.36, -0.17), box(0.14, rp + 0.42 + Y, 0.08, gm, 0, (rp + 0.42 - Y) / 2, -0.19), box(0.6, 0.06, 0.36, gm, 0, -Y + 0.03, -0.19));
  return {
    group, outR: 0, linear: true,
    maxIn: (dir) => (dir > 0 ? 0.4 : 0.66) / rp,
    update(thIn) {
      pinion.rotation.z = thIn;
      rack.position.x = -thIn * rp; // 시계 방향이면 윗면은 오른쪽으로
      return -thIn * rp;
    }
  };
}

export function buildPart3D(id: string, D: number, Y: number): Part3D {
  switch (id) {
    case 'gear_reduce': return gearTrain(D, [12, 48]);
    case 'gear_increase': return gearTrain(D, [48, 12]);
    case 'idler_train': return gearTrain(D, [15, 15, 15]);
    case 'belt_open': return beltDrive(D, D > 3 ? 0.5 : 0.45, false);
    case 'belt_cross': return beltDrive(D, 0.5, true);
    case 'step_pulley': return stepPulley(D);
    case 'chain_drive': return chainDrive(D);
    case 'planetary': return planetary(D, Y);
    case 'crank_slider': return crankSlider(D, Y);
    case 'rack_pinion': return rackPinion(D, Y);
    default: throw new Error(`3D 모형이 없는 부품: ${id}`);
  }
}
