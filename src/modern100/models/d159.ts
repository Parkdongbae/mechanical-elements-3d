// 159 쥐어서 켜는 손전등 — 건전지 없이 손으로 쥐어 켜는 손전등. 손잡이의 부채꼴 기어가 기어 두 단을 거쳐
// 자석 바퀴를 20배 빨리 돌리고, 코일에서 생긴 전기가 앞의 발광부(LED)를 켠다. 한방향 걸쇠 덕분에 손잡이가 되돌아와도
// 자석 바퀴는 관성으로 계속 돈다. 설계표 docs/modern100-sheets/159.md 「업그레이드 결과」 · 식은 kit/k159.ts.
// 좌표: 손전등은 옆으로 눕혀 놓았다. flashG 로컬 x = 빛이 나가는 쪽, y = 손바닥 쪽(세계 −z), z = 두께(세계 위쪽, 0 이 바닥).
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { floorStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { brass, chrome, copper, darkSteel, glow, paint, plastic, rubber, steel } from '../../models/materials';
import { involuteOutline } from '../../models/parts/gears';
import {
  annularSector,
  circlePath,
  circlePts,
  extrude,
  lathe,
  loft,
  merge,
  mesh,
  shapeFrom,
  stadiumShape,
  sweepPlanar,
  tubeProfile,
  type V2
} from '../../models/parts/geom';
import { named } from '../kit/k001b';
import { coilSpring } from '../kit/spring';
import type { ModernModel } from '../types';
import * as K from '../kit/k159';

const DEG = K.DEG;
const PURPLE = 0x7a4fd0;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const pol = (r: number, deg: number, c: V2 = [0, 0]): V2 => [c[0] + r * Math.cos(deg * DEG), c[1] + r * Math.sin(deg * DEG)];

// ───────────── 큰 치수(로컬) ─────────────
const THICK = 0.72; //   몸통 두께
const MID = THICK / 2;
const WALL = 0.04;
const ROUND = 0.16; //   몸통 모서리 둥글기
const HEAD_Y = 0.08; //  빛이 나가는 축
const SLOT: V2 = [-1.2, 0.7]; // 손잡이가 드나드는 틈(x)
const SLOT_LO = 0.16; // 틈의 아래·위 높이
const SLOT_HI = 0.6;
const FLY_R = 0.34; //   자석 바퀴 바깥 반지름
const COIL_Z = 0.19;

/** 축이 z 인 회전체: 단면 (r, z) */
function latheZ(profile: V2[], segs = 40): THREE.BufferGeometry {
  return lathe(profile, segs).rotateX(Math.PI / 2);
}
/** 축이 x 인 회전체: 단면 (r, x) */
function latheX(profile: V2[], segs = 64): THREE.BufferGeometry {
  return lathe(profile, segs).rotateZ(-Math.PI / 2);
}
/** z0 ~ z1 두께의 판 */
function plate(shape: THREE.Shape, z0: number, z1: number, c = 0.004, segs = 32): THREE.BufferGeometry {
  return extrude(shape, z1 - z0, c, segs, 2).translate(0, 0, (z0 + z1) / 2);
}
/** 머리가 둥근 핀(축 z) */
function pin(r: number, rHead: number, z0: number, zHead: number, zTop: number, c: V2): THREE.BufferGeometry {
  return latheZ([[0, z0], [r, z0], [r, zHead], [rHead, zHead], [rHead, zTop - 0.012], [rHead - 0.012, zTop], [0, zTop]], 32).translate(c[0], c[1], 0);
}
/** 평기어. phase: 첫 이의 가운데 각(도) */
function gearGeo(z: number, m: number, bore: number, phase: number, z0: number, z1: number, windows = 0): THREE.BufferGeometry {
  const rp = (m * z) / 2;
  const c = 0.005;
  const s = (rp + m - c) / (rp + m);
  const holes: V2[][] = [circlePts(bore, 40)];
  for (let i = 0; i < windows; i++) {
    const [x, y] = pol(rp * 0.6, (360 / windows) * i);
    holes.push(circlePts(rp * 0.2, 28, x, y));
  }
  return loft(involuteOutline(z, rp + m, rp - 1.25 * m, phase * DEG), holes, [
    { z: z0, s },
    { z: z0 + c, s: 1 },
    { z: z1 - c, s: 1 },
    { z: z1, s }
  ]);
}

/** 모서리를 둥글린 다각형(반시계, [x, y, 둥글기]) → 촘촘한 점열 */
function filletPoly(c: [number, number, number][], step = 0.035): V2[] {
  const n = c.length;
  const out: V2[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y, r] = c[i]!;
    const p = c[(i + n - 1) % n]!;
    const q = c[(i + 1) % n]!;
    const a: V2 = [p[0] - x, p[1] - y];
    const b: V2 = [q[0] - x, q[1] - y];
    const la = Math.hypot(...a);
    const lb = Math.hypot(...b);
    const cosA = (a[0] * b[0] + a[1] * b[1]) / (la * lb);
    const half = Math.acos(cosA) / 2;
    const d = r / Math.tan(half);
    const s: V2 = [x + (a[0] / la) * d, y + (a[1] / la) * d];
    const turn = Math.PI - 2 * half;
    const dir = Math.atan2(-a[1], -a[0]);
    const cx = s[0] - Math.sin(dir) * r;
    const cy = s[1] + Math.cos(dir) * r;
    const k = Math.max(2, Math.ceil((turn * r) / 0.022));
    for (let j = 0; j <= k; j++) {
      const t = dir - Math.PI / 2 + (turn * j) / k;
      out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]);
    }
  }
  // 곧은 구간을 잘게 나눈다(틈의 끝을 정확히 자르려고)
  const fine: V2[] = [];
  for (let i = 0; i < out.length; i++) {
    const a = out[i]!;
    const b = out[(i + 1) % out.length]!;
    const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 0; j < m; j++) fine.push([a[0] + ((b[0] - a[0]) * j) / m, a[1] + ((b[1] - a[1]) * j) / m]);
  }
  return fine;
}

/** 옆에서 본 몸통 윤곽(반시계) */
const CORNERS: [number, number, number][] = [
  [0.86, -0.4, 0.2],
  [0.86, 0.5, 0.2],
  [0.2, 0.62, 1.2],
  [-0.9, 0.62, 1.0],
  [-1.44, 0.44, 0.34],
  [-1.44, -0.3, 0.26],
  [-1.16, -0.43, 0.4]
];
const OUTLINE = filletPoly(CORNERS);
/** 윤곽을 안쪽으로 d 만큼 옮긴 점열(넓은 판용: 곧은 구간을 나누지 않아 한 줄로 선 점이 없다) */
function inset(d: number): V2[] {
  const base = filletPoly(CORNERS, 10);
  const n = base.length;
  return base.map(([x, y], i) => {
    const a = base[(i + n - 1) % n]!;
    const b = base[(i + 1) % n]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [x - ((b[1] - a[1]) / l) * d, y + ((b[0] - a[0]) / l) * d];
  });
}
/** 몸통 벽의 단면((안쪽 거리, 높이), 반시계): 바닥 모서리가 둥글고 높이 h 에서 끝난다 */
function wallSection(h: number): V2[] {
  const p: V2[] = [[0, h]];
  const arc = (r: number, a0: number, a1: number): void => {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + ((a1 - a0) * i) / 8;
      p.push([ROUND - r * Math.cos(a), ROUND - r * Math.sin(a)]);
    }
  };
  const lim = (r: number): number => (h < ROUND ? Math.asin((ROUND - h) / r) : 0);
  if (h < ROUND) p.length = 0;
  arc(ROUND, lim(ROUND), Math.PI / 2);
  p.push([ROUND + 0.012, 0], [ROUND + 0.012, WALL]);
  arc(ROUND - WALL, Math.PI / 2, lim(ROUND - WALL));
  if (h > ROUND) p.push([WALL, h]);
  return p;
}
/** 반쪽 껍데기. up = 위 뚜껑. seam = 두 껍데기 사이 이음 홈을 메우는 띠만 */
function shellHalf(up: boolean, seam = false): THREE.BufferGeometry {
  const n = OUTLINE.length;
  const isSlot = (q: V2): boolean => q[1] < -0.2 && q[0] > SLOT[0] && q[0] < SLOT[1];
  let i0 = 0;
  while (!(isSlot(OUTLINE[i0]!) && !isSlot(OUTLINE[(i0 + n - 1) % n]!))) i0++;
  let len = 0;
  while (isSlot(OUTLINE[(i0 + len) % n]!)) len++;
  const seq = (from: number, count: number): V2[] => Array.from({ length: count }, (_, k) => OUTLINE[(from + k) % n]!);
  const slot = seq(i0, len);
  const rest = seq(i0 + len - 1, n - len + 2);
  const full = MID - 0.004;
  if (seam) return sweepPlanar(rest, [[0.008, full], [WALL, full], [WALL, MID + 0.004], [0.008, MID + 0.004]], false);
  const low = up ? THICK - SLOT_HI : SLOT_LO;
  const sec = (h: number): V2[] => {
    const s = wallSection(h);
    return up ? s.map(([a, b]) => [a, THICK - b] as V2).reverse() : s;
  };
  const floor = plate(shapeFrom(inset(ROUND + 0.004)), up ? THICK - WALL : 0, up ? THICK : WALL, 0, 4);
  return merge([sweepPlanar(rest, sec(full), false), sweepPlanar(slot, sec(low), false), floor]);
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

/** 손가락 홈 네 개의 가운데 x(받침점 기준) — 간격 0.355 ≈ 실물 1.7cm */
const FINGERS = [-1.565, -1.21, -0.855, -0.5];
/** 손잡이 바깥 가장자리(손가락 홈 네 개), 받침점이 원점, 끝까지 쥔 자세 */
const gripY = (x: number): number => -0.215 + 0.024 * Math.cos(((x - FINGERS[0]!) / 0.355) * 2 * Math.PI) * K.smooth((x + 1.78) / 0.1) * K.smooth((-0.3 - x) / 0.12);

/** 손잡이: 지레 + 손가락 고무 + 부채꼴 기어(받침점이 원점, 끝까지 쥔 자세) */
function buildLever(): THREE.Group {
  const g = named(new THREE.Group(), 'leverG');
  const mat = paint(0xf08c1e, { roughness: 0.38, metalness: 0.05 });
  const z0 = 0.2;
  const z1 = 0.515;
  const pts: V2[] = [];
  const XE = -1.76;
  for (let i = 0; i <= 90; i++) {
    const x = XE + 0.04 + ((-0.3 - XE - 0.04) * i) / 90;
    pts.push([x, gripY(x)]);
  }
  // 받침점 둥근 머리로 부드럽게 휘어 들어간다
  const [ex, ey] = pol(0.08, -52);
  for (let i = 1; i <= 14; i++) {
    const t = i / 15;
    pts.push([(1 - t) ** 2 * -0.3 + 2 * t * (1 - t) * -0.06 + t * t * ex, (1 - t) ** 2 * gripY(-0.3) + 2 * t * (1 - t) * -0.2 + t * t * ey]);
  }
  for (let a = -52; a <= 100; a += 12) pts.push(pol(0.08, a));
  pts.push([-0.11, 0.015], [-0.2, -0.062], [XE + 0.05, -0.062]);
  for (let a = 110; a <= 230; a += 20) pts.push([XE + 0.05 + 0.055 * Math.cos(a * DEG), -0.117 + 0.055 * Math.sin(a * DEG)]);
  const arm = shapeFrom(pts);
  arm.holes.push(circlePath(0, 0, 0.034));
  const seat = latheZ([[0, 0], [0.066, 0], [0.066, 0.02], [0.034, 0.022], [0.034, 0.045], [0, 0.045]], 28);
  seat.rotateX(-Math.PI / 2).translate(-0.3, -0.066, MID - 0.02); // 용수철 자리(로컬 +y 로 솟음)
  g.add(named(mesh(merge([plate(arm, z0, z1, 0.022, 32), seat]), mat), 'lever'));

  // 손가락이 닿는 고무: 홈을 따라 덧댄 띠 + 미끄럼 막이 골
  const out: V2[] = [];
  const inn: V2[] = [];
  const M = 200;
  for (let i = 0; i <= M; i++) {
    const x = XE + 0.06 + ((-0.34 - XE - 0.06) * i) / M;
    const e = Math.min(1, Math.min(i, M - i) / 6);
    const rib = 0.006 * (Math.sin((x / 0.032) * 2 * Math.PI) > 0 ? 1 : 0);
    out.push([x, gripY(x) - 0.004 - (0.026 + rib) * Math.sqrt(e)]);
    inn.push([x, gripY(x) + 0.03]);
  }
  g.add(named(mesh(plate(shapeFrom([...out, ...inn.reverse()]), 0.235, 0.48, 0.006, 8), rubber({ color: 0x2a2d33, roughness: 0.85 })), 'gripRubber'));

  // 부채꼴 기어: 이 6개. 끝까지 쥐면 여섯째 이가 작은 기어를 향한다
  const COUNT = 6;
  const step = 360 / K.Z_SEC;
  const first = K.DIR1 + step - (COUNT - 1) * step;
  const root = K.R_SEC - 1.25 * K.M1;
  const all = involuteOutline(K.Z_SEC, K.R_SEC + K.M1, root, first * DEG);
  const teeth = all.slice(0, (all.length / K.Z_SEC) * COUNT);
  const lo = first - step * 0.62;
  const hi = K.DIR1 + step * 1.62;
  const sp: V2[] = [pol(root, lo), ...teeth, pol(root, hi), pol(0.6, hi + 2), pol(0.5, 199), pol(0.45, 203), pol(0.24, 211), pol(0.1, 218)];
  for (let a = 230; a <= 445; a += 14) sp.push(pol(0.09, a));
  sp.push(pol(0.12, 108));
  const sec = shapeFrom(sp);
  const win = new THREE.Path();
  win.absarc(0, 0, 0.625, (lo + 7) * DEG, (hi - 6) * DEG, false);
  win.absarc(0, 0, 0.21, (hi - 12) * DEG, (lo + 14) * DEG, true);
  win.closePath();
  sec.holes.push(win, circlePath(0, 0, 0.034));
  const sector = named(mesh(plate(sec, 0.517, 0.565, 0, 24), mat), 'sector');
  setMM(sector, { kind: 'gear', axis: 'z', teeth: K.Z_SEC, module: K.M1, rp: K.R_SEC, ra: K.R_SEC + K.M1, rf: root, width: 0.048 });
  g.add(sector);
  const rivets = [pol(0.27, 201), pol(0.42, 197.5)].map((c) => pin(0.02, 0.032, 0.5, 0.56, 0.583, c));
  g.add(named(mesh(merge(rivets), steel()), 'sectorRivets'));
  setMM(g, { kind: 'lever' });
  return g;
}

interface TagDef {
  st: number;
  text: string;
  target: THREE.Object3D;
  k: number;
  p: [number, number, number];
}

export default function buildD159(): ModernModel {
  const g = new THREE.Group();
  const floor = floorStand(4.3, 2.15);
  floor.position.z = 0.17;
  g.add(floor);

  const flashG = named(new THREE.Group(), 'flashG');
  flashG.rotation.x = -Math.PI / 2;
  flashG.position.set(-0.1, 0.18, -0.1);
  g.add(flashG);

  // ───────────── 재질 ─────────────
  const TEAL = 0x1f8f8c;
  const matBody = plastic(TEAL, { roughness: 0.42 });
  matBody.side = THREE.DoubleSide;
  const matBlack = plastic(0x24272c, { roughness: 0.5 });
  const matGear = brass({ color: 0xe0b34c, roughness: 0.3 });
  const matPin = steel();
  const matReflector = chrome({ roughness: 0.12 });
  matReflector.emissive.setHex(0xffe9a8);
  matReflector.side = THREE.DoubleSide;
  const matLed = glow(0xfff0b8, 0.2);

  // ───────────── 몸통(고정): 아래 껍데기 + 머리 + 축 + 코일 ─────────────
  const bodyG = named(new THREE.Group(), 'body');
  setMM(bodyG, { kind: 'block' });
  flashG.add(bodyG);
  bodyG.add(named(mesh(shellHalf(false), matBody), 'shellLower'));

  // 머리: 목 + 골 난 검은 테
  const headCut = named(new THREE.Group(), 'headCut');
  {
    const p: V2[] = [[0.22, 0.79], [0.3, 0.79], [0.3, 0.9], [0.315, 0.935], [0.345, 0.965]];
    for (let x = 0.985; x < 1.13; x += 0.036) p.push([0.345, x], [0.357, x + 0.006], [0.357, x + 0.02], [0.345, x + 0.026]);
    p.push([0.345, 1.15], [0.36, 1.16], [0.36, 1.25], [0.348, 1.264], [0.318, 1.264], [0.31, 1.25], [0.31, 1.2], [0.22, 1.0], [0.22, 0.79]);
    // 반사 그릇(포물면, 얇은 두께)
    const front: V2[] = [];
    for (let i = 0; i <= 24; i++) {
      const r = 0.05 + (0.262 * i) / 24;
      front.push([r, 0.915 + 0.3 * (r / 0.312) ** 2]);
    }
    const bowlP: V2[] = [...front.map(([r, x]) => [r, x - 0.014] as V2), ...[...front].reverse(), [front[0]![0], front[0]![1] - 0.014]];
    const headFull = named(new THREE.Group(), 'headFull');
    headFull.add(named(mesh(latheX(p, 72), matBlack), 'head'), named(mesh(latheX(bowlP, 72), matReflector), 'reflector'));
    // 「빛」 단계: 위쪽 반을 잘라 낸 머리(잘린 면은 살구색)
    const half = (q: V2[]): THREE.BufferGeometry => lathe(q, 40, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2);
    const cap = (q: V2[], s: number): THREE.BufferGeometry => new THREE.ShapeGeometry(shapeFrom(q.slice(0, -1).map(([r, x]) => [x, r * s] as V2)));
    headCut.add(named(mesh(half(p), matBlack), 'headHalf'), named(mesh(half(bowlP), matReflector), 'reflectorHalf'));
    headCut.add(named(mesh(merge([cap(p, 1), cap(p, -1), cap(bowlP, 1), cap(bowlP, -1)]), paint(0xf2c79b, { roughness: 0.7 })), 'headCutFace'));
    for (const h of [headFull, headCut]) {
      h.position.set(0, HEAD_Y, MID);
      bodyG.add(h);
    }
    const base = latheX([[0, 0.79], [0.219, 0.79], [0.219, 0.818], [0.07, 0.82], [0.07, 0.935], [0.058, 0.942], [0, 0.942]], 40);
    const bm = named(mesh(base, plastic(0xf1f3f5)), 'ledBase');
    bm.position.set(0, HEAD_Y, MID);
    bodyG.add(bm);
  }
  // 발광부(LED): 둥근 머리의 작은 등
  const dome: V2[] = [[0, 0.94], [0.046, 0.94], [0.046, 0.975]];
  for (let i = 1; i <= 10; i++) dome.push([0.046 * Math.cos((i * Math.PI) / 20), 0.975 + 0.046 * Math.sin((i * Math.PI) / 20)]);
  const led = named(mesh(latheX(dome, 32), matLed), 'led');
  led.position.set(0, HEAD_Y, MID);
  bodyG.add(led);

  // 축과 기둥
  const F = WALL - 0.004;
  const boss = (r: number, z1: number, c: V2): THREE.BufferGeometry => latheZ([[0, F], [r + 0.03, F], [r, F + 0.03], [r, z1], [0, z1]], 32).translate(c[0], c[1], 0);
  bodyG.add(named(mesh(merge([latheZ([[0, F], [0.05, F], [0.05, 0.199], [0, 0.199]], 32).translate(K.P[0], K.P[1], 0), boss(0.052, 0.419, K.C1), boss(0.06, 0.074, K.C2)]), matBody), 'bosses'));
  bodyG.add(named(mesh(merge([pin(0.032, 0.06, 0.18, 0.566, 0.6, K.P), pin(0.03, 0.055, 0.39, 0.591, 0.626, K.C1), pin(0.026, 0.05, 0.06, 0.483, 0.513, K.C2)]), matPin), 'axles'));

  // 용수철을 버티는 기둥
  const POST: V2 = [0.32, 0.16];
  {
    const p = latheZ([[0, F], [0.075, F], [0.05, F + 0.035], [0.05, 0.42], [0.042, 0.428], [0, 0.428]], 32).translate(POST[0], POST[1], 0);
    const cup = lathe([[0, -0.048], [0.034, -0.048], [0.034, -0.02], [0.066, -0.018], [0.066, 0.002], [0, 0.002]], 28).translate(POST[0], POST[1] - 0.05, MID - 0.02);
    bodyG.add(named(mesh(merge([p, cup]), matBody), 'springPost'));
  }

  // 코일 둘 + 쇠심 + 뒤를 잇는 쇠판
  const COILS = [159, 201];
  {
    const iron: THREE.BufferGeometry[] = [];
    const wire: THREE.BufferGeometry[] = [];
    const ends: THREE.BufferGeometry[] = [];
    const yoke = plate(annularSector(0.585, 0.635, 147 * DEG, 213 * DEG), F, 0.29, 0.005, 40).translate(K.C2[0], K.C2[1], 0);
    iron.push(yoke);
    for (const a of COILS) {
      const put = (geo: THREE.BufferGeometry): THREE.BufferGeometry =>
        geo.rotateZ(((a - 90) * Math.PI) / 180).translate(K.C2[0], K.C2[1], COIL_Z);
      // 쇠심: 자석을 보는 끝은 바퀴 둘레를 따라 넓다
      iron.push(put(extrude(stadiumShape(0, 0.392, 0, 0.59, 0.032), 0.07, 0.004).translate(0, 0, 0)));
      iron.push(plate(annularSector(FLY_R + 0.012, FLY_R + 0.032, (a - 15) * DEG, (a + 15) * DEG), 0.11, 0.27, 0.003, 16).translate(K.C2[0], K.C2[1], 0));
      const p: V2[] = [[0.03, 0.4]];
      for (let i = 0; i < 11; i++) {
        const y = 0.4 + i * 0.0155;
        p.push([0.082, y + 0.001], [0.09, y + 0.0045], [0.09, y + 0.011], [0.082, y + 0.0145]);
      }
      p.push([0.03, 0.572], [0.03, 0.4]);
      wire.push(put(lathe(p, 40, 0, Math.PI * 2, 60)));
      ends.push(put(lathe(tubeProfile(0.03, 0.1, 0.385, 0.4, 0.003), 36)), put(lathe(tubeProfile(0.03, 0.1, 0.572, 0.587, 0.003), 36)));
    }
    bodyG.add(named(mesh(merge(iron), darkSteel({ color: 0x7b858f })), 'coilCore'));
    bodyG.add(named(mesh(merge(wire), copper({ color: 0xd07a3e, roughness: 0.28 })), 'coil'));
    bodyG.add(named(mesh(merge(ends), matBlack), 'coilEnds'));
  }

  // 전선 두 가닥: 코일 → 발광부
  const [c0x, c0y] = pol(0.5, COILS[0]!, K.C2);
  const wirePath = (off: number): THREE.CatmullRomCurve3 =>
    new THREE.CatmullRomCurve3(
      [
        v3(c0x + 0.03 * off, c0y + 0.06, COIL_Z + 0.06),
        v3(c0x + 0.06 + 0.03 * off, c0y + 0.13, 0.25),
        v3(-1.0, 0.5 - 0.024 * off, 0.25),
        v3(-0.75, 0.535 - 0.024 * off, 0.25),
        v3(-0.3, 0.54 - 0.024 * off, 0.25),
        v3(0.2, 0.53 - 0.024 * off, 0.25),
        v3(0.52, 0.44 - 0.03 * off, 0.28),
        v3(0.66, 0.2 - 0.05 * off, 0.33),
        v3(0.8, HEAD_Y + 0.04 - 0.08 * off, MID)
      ],
      false,
      'centripetal'
    );
  // 두 코일은 이어져 있고, 한 가닥은 위 코일에서, 다른 가닥은 아래 코일에서 나온다
  const [c1x, c1y] = pol(0.5, COILS[1]!, K.C2);
  const black = new THREE.CatmullRomCurve3(
    [v3(c1x, c1y + 0.03, COIL_Z + 0.086), v3(c1x + 0.005, c1y + 0.13, 0.305), v3(c0x + 0.01, c0y, 0.315), v3(c0x + 0.06, c0y + 0.14, 0.28), ...wirePath(1).points.slice(2)],
    false,
    'centripetal'
  );
  const wires = [wirePath(0), black];
  const link = new THREE.CatmullRomCurve3([v3(c0x - 0.05, c0y - 0.06, COIL_Z + 0.06), v3(c0x - 0.045, (c0y + c1y) / 2, 0.235), v3(c1x - 0.05, c1y + 0.06, COIL_Z + 0.06)]);
  bodyG.add(named(mesh(new THREE.TubeGeometry(link, 24, 0.01, 10), copper({ color: 0xd07a3e, roughness: 0.28 })), 'coilLink'));
  wires.forEach((c, i) => bodyG.add(named(mesh(new THREE.TubeGeometry(c, 90, 0.012, 10), plastic(i === 0 ? 0xd8362f : 0x23262b, { roughness: 0.4 })), `wire${i}`)));

  // 손목 끈: 몸통 뒤의 고리에 꿴 줄
  {
    const lug = stadiumShape(-1.36, 0.08, -1.5, 0.08, 0.06);
    lug.holes.push(circlePath(-1.5, 0.08, 0.033));
    bodyG.add(named(mesh(plate(lug, 0.12, 0.19, 0.01, 24), matBody), 'strapLug'));
    const loop = new THREE.CatmullRomCurve3(
      [v3(-1.5, 0.08, 0.155), v3(-1.54, 0.09, 0.225), v3(-1.63, 0.17, 0.1), v3(-1.78, 0.42, 0.026), v3(-1.92, 0.44, 0.026), v3(-2.0, 0.24, 0.026), v3(-1.97, -0.08, 0.026), v3(-1.86, -0.26, 0.026), v3(-1.72, -0.16, 0.026), v3(-1.56, 0.05, 0.05)],
      true,
      'centripetal'
    );
    bodyG.add(named(mesh(new THREE.TubeGeometry(loop, 160, 0.022, 12, true), rubber({ color: 0x33373d, roughness: 0.9 })), 'strap'));
  }

  // ───────────── 위 뚜껑: 껍데기 + 나사 + 손에 닿는 고무 판 ─────────────
  const coverG = named(new THREE.Group(), 'cover');
  setMM(coverG, { kind: 'block' });
  flashG.add(coverG);
  {
    coverG.add(named(mesh(shellHalf(true), matBody), 'shellUpper'), named(mesh(shellHalf(true, true), matBlack), 'seam'));
    const pad = filletPoly([[0.24, -0.2, 0.13], [0.3, 0.3, 0.16], [-0.95, 0.34, 0.2], [-1.12, -0.18, 0.16]], 0.05);
    coverG.add(named(mesh(plate(shapeFrom(pad), THICK - 0.01, THICK + 0.012, 0.006, 8), rubber({ color: 0x2f343a, roughness: 0.85 })), 'coverPad'));
    const ribs: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const x = -0.92 + i * 0.125;
      ribs.push(plate(stadiumShape(x, -0.1, x + 0.05, 0.22, 0.022), THICK + 0.006, THICK + 0.03, 0.008, 10));
    }
    coverG.add(named(mesh(merge(ribs), rubber({ color: 0x2f343a, roughness: 0.8 })), 'coverRibs'));
    // 십자 나사 넷
    const screws: THREE.BufferGeometry[] = [];
    const slots: THREE.BufferGeometry[] = [];
    for (const [x, y] of [[0.62, -0.17], [0.62, 0.34], [-1.2, 0.24], [-1.2, -0.16]] as V2[]) {
      screws.push(latheZ([[0, THICK - 0.01], [0.05, THICK - 0.01], [0.05, THICK + 0.004], [0.03, THICK + 0.016], [0, THICK + 0.02]], 32).translate(x, y, 0));
      for (const [a, b] of [[0.026, 0], [0, 0.026]] as V2[]) slots.push(plate(stadiumShape(x - a, y - b, x + a, y + b, 0.006), THICK + 0.01, THICK + 0.0212, 0, 6));
    }
    coverG.add(named(mesh(merge(screws), steel()), 'screws'), named(mesh(merge(slots), matBlack), 'screwSlots'));
  }

  // ───────────── 손잡이 ─────────────
  const leverG = buildLever();
  leverG.position.set(K.P[0], K.P[1], 0);
  flashG.add(leverG);

  // ───────────── 중간 축: 작은 기어 + 큰 기어(한 몸) ─────────────
  const idlerG = named(new THREE.Group(), 'idlerG');
  idlerG.position.set(K.C1[0], K.C1[1], 0);
  {
    const full = K.idlerDeg(1);
    const small = named(mesh(gearGeo(K.Z_P1, K.M1, 0.031, K.DIR1 + 180 + 180 / K.Z_P1 - full, 0.472, 0.59), matGear), 'pinion1');
    setMM(small, { kind: 'gear', axis: 'z', teeth: K.Z_P1, module: K.M1, rp: K.R_P1, ra: K.R_P1 + K.M1, rf: K.R_P1 - 1.25 * K.M1, width: 0.118 });
    const big = named(mesh(gearGeo(K.Z_BIG, K.M2, 0.031, K.DIR2 - full, 0.42, 0.474, 5), matGear), 'bigGear');
    setMM(big, { kind: 'gear', axis: 'z', teeth: K.Z_BIG, module: K.M2, rp: K.R_BIG, ra: K.R_BIG + K.M2, rf: K.R_BIG - 1.25 * K.M2, width: 0.054 });
    idlerG.add(big, small);
  }
  flashG.add(idlerG);

  // ───────────── 발전기 작은 기어 + 한방향 걸쇠 셋 ─────────────
  const pinionG = named(new THREE.Group(), 'pinionG');
  pinionG.position.set(K.C2[0], K.C2[1], 0);
  const SEAT = 40; // 첫째 걸쇠 끝의 각(도)
  const pawls: THREE.Group[] = [];
  const PAWL_R = 0.1; //  걸쇠 축 반지름
  const TIP_R = 0.186;
  const RAMP = 0.03;
  {
    const m = named(mesh(gearGeo(K.Z_P2, K.M2, 0.027, K.DIR2 + 180 + 180 / K.Z_P2 + K.pinionDeg(1), 0.372, 0.482), matGear), 'pinion2');
    setMM(m, { kind: 'gear', axis: 'z', teeth: K.Z_P2, module: K.M2, rp: K.R_P2, ra: K.R_P2 + K.M2, rf: K.R_P2 - 1.25 * K.M2, width: 0.11 });
    pinionG.add(m);
    // 걸쇠가 앉는 판 + 작은 기어와 잇는 목(한 몸)
    pinionG.add(named(mesh(merge([latheZ(tubeProfile(0.027, 0.128, 0.3, 0.314, 0.003)), latheZ(tubeProfile(0.027, 0.062, 0.313, 0.373, 0.002))]), matPin), 'pawlPlate'));
    const matPawl = paint(0xe0392e, { roughness: 0.35, metalness: 0.2 });
    for (let i = 0; i < 3; i++) {
      const a = SEAT + 120 * i;
      const [px, py] = pol(PAWL_R, a + 52);
      const [tx, ty] = pol(TIP_R - 0.0176, a + 4.1);
      const pg = named(new THREE.Group(), `pawl${i}`);
      pg.position.set(px, py, 0);
      const geo = merge([plate(stadiumShape(0, 0, tx - px, ty - py, 0.0115), 0.316, 0.35, 0.003, 12), latheZ([[0, 0.306], [0.018, 0.306], [0.018, 0.354], [0.013, 0.358], [0, 0.358]], 20)]);
      pg.add(named(mesh(geo, matPawl), `pawlArm${i}`));
      pinionG.add(pg);
      pawls.push(pg);
    }
    setMM(pinionG, { kind: 'shaft', axis: 'z' });
  }
  flashG.add(pinionG);

  // ───────────── 자석 바퀴(관성 바퀴): 무거운 쇠 원판 + 자석 여섯 + 톱니 고리 ─────────────
  const wheelG = named(new THREE.Group(), 'flywheel');
  wheelG.position.set(K.C2[0], K.C2[1], 0);
  {
    const disc = latheZ([[0.027, 0.075], [0.334, 0.075], [0.336, 0.08], [0.336, 0.1], [0.25, 0.102], [0.25, 0.292], [0.244, 0.298], [0.027, 0.298], [0.027, 0.075]], 72);
    wheelG.add(named(mesh(disc, darkSteel({ color: 0x8a949e })), 'wheelDisc'));
    const mags: [THREE.BufferGeometry[], THREE.BufferGeometry[]] = [[], []];
    for (let i = 0; i < 6; i++) mags[i % 2]!.push(plate(annularSector(0.251, FLY_R, (i * 60 + 1.6) * DEG, (i * 60 + 58.4) * DEG), 0.1, 0.285, 0.005, 24));
    wheelG.add(named(mesh(merge(mags[0]), paint(0xd8362f, { roughness: 0.4 })), 'magnetN'), named(mesh(merge(mags[1]), paint(0x2f7fd8, { roughness: 0.4 })), 'magnetS'));
    // 안쪽 톱니 고리: 턱(곧은 면)에서 반시계로 갈수록 비탈이 안쪽으로 솟는다
    const ring = shapeFrom(circlePts(0.222, 72));
    const hole: V2[] = [];
    for (let i = 0; i < K.TEETH_R; i++) {
      const f = SEAT + i * K.PITCH;
      for (let j = 0; j <= 5; j++) hole.push(pol(TIP_R + 0.001 - (RAMP * j) / 5, f + (K.PITCH - 0.15) * (j / 5)));
    }
    const hp = new THREE.Path();
    hole.reverse().forEach(([x, y], i) => (i === 0 ? hp.moveTo(x, y) : hp.lineTo(x, y)));
    hp.closePath();
    ring.holes.push(hp);
    wheelG.add(named(mesh(plate(ring, 0.296, 0.352, 0, 24), steel({ color: 0xd4dbe2 })), 'ratchet'));
    setMM(wheelG, { kind: 'shaft', axis: 'z' });
  }
  flashG.add(wheelG);

  // ───────────── 되돌림 용수철(기둥 ↔ 손잡이) ─────────────
  const spring = coilSpring('returnSpring', 9, 0.052, 0.0095, 0x2f9e6b);
  const SP0: V2 = [POST[0], POST[1] - 0.07];
  spring.group.position.set(SP0[0], SP0[1], MID - 0.02);
  flashG.add(spring.group);
  const SEAT_L: V2 = [-0.3, -0.046]; // 손잡이 쪽 자리(받침점 원점, 쥔 자세)

  // ───────────── 전기 알갱이(전선 두 가닥을 돌아 흐름) ─────────────
  const DOTS = 22;
  const dots = named(new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 12, 8), glow(0xffc21a, 1.1), DOTS * 2), 'electric');
  dots.frustumCulled = false;
  dots.userData.noAO = true;
  setMM(dots, { kind: 'flow' });
  flashG.add(dots);
  const wirePts = wires.map((c) => c.getSpacedPoints(240));
  const mtx = new THREE.Matrix4();

  // ───────────── 빛: 실제로 앞 바닥을 비추는 등 ─────────────
  const lamp = new THREE.SpotLight(0xffd96e, 0, 3.2, 0.62, 0.55, 1.6);
  lamp.position.set(1.1, HEAD_Y, MID + 0.1);
  lamp.target.position.set(2.0, HEAD_Y, 0.0);
  flashG.add(lamp, lamp.target);

  // ───────────── 손가락으로 쥐는 힘(보라) ─────────────
  const handG = named(new THREE.Group(), 'squeezeForce');
  {
    const m = glow(PURPLE, 0.9);
    for (const x of FINGERS) {
      const a = mesh(merge([new THREE.CylinderGeometry(0.02, 0.02, 0.17, 16).translate(0, -0.185, 0), new THREE.ConeGeometry(0.052, 0.1, 24).translate(0, -0.05, 0)]), m);
      a.position.set(x, gripY(x) - 0.045, MID);
      handG.add(a);
    }
    handG.traverse((o) => {
      o.castShadow = false;
      o.receiveShadow = false;
      o.layers.set(1);
      o.userData.noAO = true;
    });
    setMM(handG, { kind: 'arrow' });
    leverG.add(handG);
  }

  // ───────────── 지시선 끝 ─────────────
  const tBody = tip('tipBody', coverG, -0.35, 0.47, THICK + 0.001);
  const tLever = tip('tipLever', leverG, -1.5, -0.13, 0.516);
  const tPatch = tip('tipLight', g, 1.72, 0.182, -0.05);
  const tLed = tip('tipLed', bodyG, 0.98, HEAD_Y, MID + 0.047);
  const tSector = tip('tipSector', leverG, ...pol(0.68, 138), 0.566);
  const tSmall = tip('tipSmall', flashG, K.C1[0] + 0.02, K.C1[1] + 0.09, 0.591);
  const tBig = tip('tipBig', flashG, K.C1[0] + 0.05, K.C1[1] + 0.35, 0.475);
  const tWheel = tip('tipWheel', flashG, ...pol(0.3, 215, K.C2), 0.286);
  const tCoil = tip('tipCoil', bodyG, ...pol(0.48, COILS[1]!, K.C2), COIL_Z + 0.09);
  const tPawl = tip('tipPawl', flashG, ...pol(0.195, 163, K.C2), 0.353);
  const tPivot = tip('tipPivot', bodyG, K.P[0], K.P[1], 0.611);
  const tSpring = tip('tipSpring', flashG, 0, 0, 0);
  const tWire = tip('tipWire', bodyG, 0.2, 0.53, 0.263);

  // ───────────── 이름표 ─────────────
  const TAGS: TagDef[] = [
    { st: 0, text: '몸통', target: tBody, k: 0.66, p: [-0.39, 1.36, 0.08] },
    { st: 0, text: '손잡이', target: tLever, k: 0.52, p: [-0.22, 0.27, 1.39] },
    { st: 0, text: '빛', target: tPatch, k: 0.66, p: [1.54, 0.67, -0.61] },
    { st: 1, text: '부채꼴 이', target: tSector, k: 0.46, p: [0.51, 1.03, -0.53] },
    { st: 1, text: '작은 기어', target: tSmall, k: 0.46, p: [-0.03, 1.16, -0.53] },
    { st: 1, text: '큰 기어', target: tBig, k: 0.46, p: [-0.58, 1.17, -0.37] },
    { st: 1, text: '자석 바퀴', target: tWheel, k: 0.46, p: [-1.26, 0.64, 0.68] },
    { st: 1, text: '코일', target: tCoil, k: 0.46, p: [-1.31, 0.74, 0.54] },
    { st: 1, text: '한방향 걸쇠', target: tPawl, k: 0.46, p: [-1.08, 1.14, -0.21] },
    { st: 1, text: '되돌림 용수철', target: tSpring, k: 0.38, p: [0.45, 0.81, 0.94] },
    { st: 1, text: '받침점', target: tPivot, k: 0.38, p: [0.79, 0.87, 0.72] },
    { st: 2, text: '빛', target: tPatch, k: 0.38, p: [1.81, 0.25, 0.07] },
    { st: 2, text: '발광부', target: tLed, k: 0.46, p: [1.1, 1.02, -0.82] },
    { st: 2, text: '전선', target: tWire, k: 0.46, p: [0.47, 1.18, -0.21] },
    { st: 2, text: '코일', target: tCoil, k: 0.5, p: [-0.97, 1.19, 0.53] },
    { st: 2, text: '자석 바퀴', target: tWheel, k: 0.5, p: [-0.51, 1.26, 0.07] }
  ];
  const wraps: THREE.Group[] = TAGS.map((td) => {
    const w = named(new THREE.Group(), `label_${td.st}_${td.text}`);
    w.add(leaderTo(tag(td.text, v3(0, 0, 0)), td.target));
    w.scale.set(td.k * 1.22, td.k * 1.22, 1);
    w.position.set(...td.p);
    g.add(w);
    return w;
  });

  // ───────────── 상태 ─────────────
  let tm = 0;
  let stage = 0;
  type Mode = 'auto' | 'manual' | 'return';
  let mode: Mode = 'auto';
  // 조작하는 동안(과 그 뒤)에는 손잡이가 막대를 따라가고, 자석 바퀴는 같은 걸쇠·관성 식으로 그때그때 계산한다
  let uCur = 0;
  let uGoal = 0;
  let uVel = 0;
  const wheel: K.Wheel = { th: 0, w: 0, k: 0 };
  let lastUpd = -1e9;
  let lastSpeed = 0;
  const stopped = (): boolean => lastSpeed <= 0 || performance.now() - lastUpd > 250;

  const uNow = (): number => (mode === 'auto' ? K.uAt(tm) : uCur);
  const wNow = (): number => (mode === 'auto' ? K.wheelSpeed(tm) : wheel.w);
  const thNow = (): number => (mode === 'auto' ? K.wheelDeg(tm) : wheel.th);

  // 걸쇠 끝이 비탈을 타고 안쪽으로 눌리는 각
  const pawlSwing = 14 * DEG;

  const apply = (): void => {
    const u = uNow();
    const th = thNow();
    const lit = K.lightOf(wNow());
    leverG.rotation.z = K.leverDeg(u) * DEG;
    idlerG.rotation.z = K.idlerDeg(u) * DEG;
    pinionG.rotation.z = -K.pinionDeg(u) * DEG;
    wheelG.rotation.z = -th * DEG;
    const ph = K.pawlPhase(th, u);
    for (const p of pawls) p.rotation.z = -ph * pawlSwing;

    // 용수철: 기둥 → 손잡이의 자리
    const a = K.leverDeg(u) * DEG;
    const qx = K.P[0] + SEAT_L[0] * Math.cos(a) - SEAT_L[1] * Math.sin(a) - SP0[0];
    const qy = K.P[1] + SEAT_L[0] * Math.sin(a) + SEAT_L[1] * Math.cos(a) - SP0[1];
    spring.set(Math.hypot(qx, qy));
    spring.group.rotation.z = Math.atan2(qy, qx);
    tSpring.position.set(SP0[0] + qx * 0.2, SP0[1] + qy * 0.2, MID + 0.035);

    // 빛과 전기
    matLed.emissiveIntensity = 0.12 + 2.2 * lit;
    matReflector.emissiveIntensity = 0.4 * lit;
    lamp.intensity = 22 * lit;
    const open = stage !== 0;
    dots.visible = open && lit > 0.03;
    if (dots.visible) {
      const sh = th / 900;
      for (let w = 0; w < 2; w++) {
        const pts = wirePts[w]!;
        for (let i = 0; i < DOTS; i++) {
          let s = K.mod(i / DOTS + (w === 0 ? sh : -sh), 1);
          s = 0.03 + 0.94 * s;
          const q = pts[Math.round(s * 240)]!;
          mtx.makeTranslation(q.x, q.y, q.z);
          dots.setMatrixAt(w * DOTS + i, mtx);
        }
      }
      dots.instanceMatrix.needsUpdate = true;
    }

    coverG.visible = !open;
    headCut.visible = stage === 2;
    bodyG.getObjectByName('headFull')!.visible = stage !== 2;
    handG.visible = mode === 'auto' ? K.squeezing(tm) : mode === 'manual' && uGoal > 0 && (uVel > 0.02 || uCur >= uGoal - 1e-3);
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage && (TAGS[i]!.text !== '빛' || lit > 0.05);
  };

  /** 자동 자세를 조작 상태로 넘겨받는다(튀지 않게) */
  const takeOver = (): void => {
    uCur = K.uAt(tm);
    uVel = 0;
    wheel.th = K.wheelDeg(tm);
    wheel.w = K.wheelSpeed(tm);
    wheel.k = Math.floor((wheel.th - K.pinionDeg(uCur)) / K.PITCH + 1e-6);
  };
  /** 손잡이를 u 로 옮기고 걸쇠·관성을 한 걸음 계산 */
  const moveTo = (u: number, dt: number): void => {
    K.stepWheel(wheel, uCur, u, dt, K.DECEL);
    uCur = u;
  };
  /** 정지 단추를 누르면 update 가 오지 않으므로, 멈춘 것을 알아채면 손잡이를 목표로 바로 보낸다(시간이 멈췄으니 빠르기는 그대로) */
  const settle = (): void => {
    if (mode !== 'manual' || !stopped() || uCur === uGoal) return;
    moveTo(uGoal, 0);
    uVel = 0;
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
    const w = wNow();
    const lit = K.lightOf(w);
    let phase: string;
    if (mode === 'auto') {
      const e = 1e-3;
      const du = K.uAt(tm + e) - K.uAt(tm - e);
      phase = K.squeezing(tm) ? '쥐는 중' : du < -1e-9 ? '돌아오는 중' : w > 1 ? '어두워지는 중' : '평상';
    } else phase = uVel > 0.02 ? '쥐는 중' : uVel < -0.02 ? '돌아오는 중' : w > 1 && !stopped() ? '어두워지는 중' : uCur > 0.01 ? '멈춤' : '평상';
    const out: MovementNote[] = [];
    out.push({ label: '빛 세기', value: `${Math.round(lit * 100)}%` });
    out.push({ label: '발전기 속도', value: `${(w / 360).toFixed(2)} 회전/초` });
    out.push({ label: '기어 비', value: `${K.RATIO}:1` });
    out.push({ label: '단계', value: phase });
    const principle = [
      '손잡이를 쥐면 속의 자석 바퀴가 빨리 돌아 전기가 생기고, 그 전기로 불이 켜져요.',
      '기어 두 단이 5배, 4배로 빠르기를 키워 모두 20배가 돼요. 한방향 걸쇠는 쥘 때만 자석 바퀴를 밀고, 손잡이가 돌아올 때는 미끄러져요.',
      '자석이 코일 앞을 빨리 지날수록 전기가 많이 생겨 빛이 밝아져요. 바퀴가 느려지면 빛도 어두워져요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    if (stage === 0) out.push({ label: '메모', value: '보라색 화살표 = 손가락으로 쥐는 힘. 손전등을 옆으로 눕혀 놓았고, 손과 앞 유리는 그리지 않았어요.' });
    else out.push({ label: '메모', value: '속을 보이려고 위쪽 뚜껑을 떼어 냈어요. 빨강과 파랑은 자석의 N극과 S극, 노란 알갱이는 전기의 흐름이에요. 실제 전기는 방향이 빠르게 바뀌어요.' });
    if (stage === 1) out.push({ label: '메모', value: '걸쇠를 바깥으로 미는 아주 작은 용수철은 그리지 않았어요.' });
    if (stage === 2) out.push({ label: '메모', value: '앞머리는 위쪽 반을 잘라 냈어요(살구색이 잘린 면). 발광부 뒤로 전선이 이어져요.' });
    out.push({ label: '메모', value: '실물보다 크고 느리게 그렸어요. 기어의 개수와 코일의 모양은 제품마다 달라요.' });
    return out;
  };

  const VIEW0 = { pos: [1.95, 2.25, 3.1] as [number, number, number], target: [0.15, 0.42, -0.12] as [number, number, number] };
  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '손잡이를 쥐었다 놓기를 되풀이하면 건전지 없이도 불이 켜져요.', view: VIEW0 },
      {
        id: 'gear',
        label: '기어와 발전기',
        hint: '손잡이의 부채꼴 이가 작은 기어를 돌리고, 큰 기어를 한 번 더 거쳐 자석 바퀴를 20배 빨리 돌려요.',
        view: { pos: [0.35, 3.0, 1.75], target: [-0.25, 0.4, 0.05] }
      },
      { id: 'light', label: '빛', hint: '손을 떼면 자석 바퀴가 관성으로 돌다 느려지면서 빛도 어두워져요.', view: { pos: [1.9, 2.75, 1.95], target: [0.3, 0.3, 0.0] } }
    ],
    setStage,
    controls: [{ id: 'squeeze', label: '쥐기', min: 0, max: 100, step: 5, value: 0, unit: '%' }],
    presets: [
      { label: '평상', values: { squeeze: 0 } },
      { label: '반', values: { squeeze: 50 } },
      { label: '끝까지', values: { squeeze: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'squeeze') return;
      if (mode === 'auto') takeOver();
      uGoal = K.clamp(v, 0, 100) / 100;
      mode = 'manual';
      if (stopped()) {
        moveTo(uGoal, 0);
        uVel = 0;
      }
      apply();
    },
    resetControls(): void {
      if (mode === 'auto') return;
      mode = stopped() ? 'auto' : 'return';
      apply();
    },
    isManual: () => {
      settle();
      return mode === 'manual';
    },
    followPoint: () => {
      settle();
      return null;
    },
    notes,
    update(dt: number, speed: number): void {
      lastSpeed = speed;
      lastUpd = performance.now();
      const d = dt * speed;
      tm += d;
      if (mode !== 'auto') {
        if (d < 0 || d > 1) {
          // 시각을 건너뛰면 조작은 목표 자세, 자동은 시각만의 식으로
          if (mode === 'return') mode = 'auto';
          else {
            moveTo(uGoal, 0);
            uVel = 0;
            wheel.w = 0;
          }
        } else {
          const n = Math.max(1, Math.ceil(d / 0.004));
          const h = d / n;
          for (let i = 0; i < n; i++) {
            const goal = mode === 'return' ? K.uAt(tm - d + h * (i + 1)) : uGoal;
            const gap = goal - uCur;
            const want = Math.sign(gap) * Math.min(1.5 / K.PRESS, Math.sqrt(2 * 7 * Math.abs(gap)));
            uVel += K.clamp(want - uVel, -9 * h, 9 * h);
            let un = uCur + uVel * h;
            if (Math.abs(gap) < 0.002 || (goal - un) * gap < 0) {
              un = goal;
              uVel = mode === 'return' ? uVel : 0;
            }
            moveTo(K.clamp(un, 0, 1), h);
          }
          // 자동으로 돌아가기: 손잡이도 바퀴도 멈춘 쉬는 때에 시간표로 갈아탄다
          if (mode === 'return' && uCur < 1e-3 && wheel.w < 1 && K.uAt(tm) === 0 && K.wheelSpeed(tm) < 1) mode = 'auto';
        }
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
