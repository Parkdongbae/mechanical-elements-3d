// 385 무게로 문 닫는 토글 전용 키트 — 상수 K385, 닫힌 식 자세(state385), 세로 핀(swivelPin385), 토글 묶음(toggle385·setToggle385), 벽·경첩·문·소켓 형상.
// 설계표 docs/mm507-sheets/385.md 의 치수·식 그대로. 문 각 θ 하나만 시간표, 핀 위치·핀 사이 거리·이음 높이는 모두 θ 의 식.
import * as THREE from 'three';
import { bronze, brass, castIron, paint, steel, wood } from '../../models/materials';
import { circlePath, extrude, lathe, merge, mesh, pathFrom, rodProfile, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt, zRod } from './k336';

const DEG = Math.PI / 180;

export const K385 = {
  /** 경첩 축 (x, z) */
  H: [-0.3, -0.1] as V2,
  /** 틀 핀 (x, z) */
  F: [-0.9, -0.1] as V2,
  ARM: 0.6,
  LINK: 0.62,
  Y_PIN: 2.56,
  THETA_MAX: 60 * DEG,
  H_CLOSED: 0.1562,
  PERIOD: 7
};

// ───────────── 닫힌 식 ─────────────

const S = (u: number): number => 3 * u * u - 2 * u * u * u;
const G = (u: number): number => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);

export interface State385 {
  tc: number;
  theta: number;
  /** 문 핀 (x, z) */
  D: V2;
  d: number;
  h: number;
  /** 두 핀의 가운데 (x, z) */
  M: V2;
  alpha: number;
}

export function thetaOf385(tc: number): number {
  const T = K385.THETA_MAX;
  if (tc < 0.6) return 0;
  if (tc < 2.2) return T * S((tc - 0.6) / 1.6);
  if (tc < 3.0) return T;
  if (tc < 5.8) return T * (1 - G((tc - 3.0) / 2.8));
  return 0;
}

export function state385(t: number): State385 {
  const P = K385.PERIOD;
  const tc = ((t % P) + P) % P;
  const theta = thetaOf385(tc);
  const D: V2 = [K385.H[0] + K385.ARM * Math.cos(theta), K385.H[1] + K385.ARM * Math.sin(theta)];
  const d = Math.hypot(D[0] - K385.F[0], D[1] - K385.F[1]);
  const h = Math.sqrt(K385.LINK * K385.LINK - (d * d) / 4);
  const M: V2 = [(K385.F[0] + D[0]) / 2, (K385.F[1] + D[1]) / 2];
  return { tc, theta, D, d, h, M, alpha: theta / 2 };
}

// ───────────── 도우미 ─────────────

/** y 축 둘레 원통(중심 cx, cz) */
function yRod(r: number, y0: number, y1: number, cx: number, cz: number, c = 0, segs = 32): THREE.BufferGeometry {
  return lathe(rodProfile(r, y0, y1, c, c), segs).translate(cx, 0, cz);
}

/** y 축 둘레 관(구멍 rIn) */
function yTube(rIn: number, rOut: number, y0: number, y1: number, cx: number, cz: number, c = 0, segs = 32): THREE.BufferGeometry {
  return lathe(tubeProfile(rIn, rOut, y0, y1, c), segs).translate(cx, 0, cz);
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** 윗면에서 세로 구멍이 뚫린 소켓 — 구멍 바닥 yb 아래는 통짜 */
function socketGeo(x0: number, x1: number, z0: number, z1: number, y0: number, yb: number, y1: number, cx: number, cz: number, r: number): THREE.BufferGeometry {
  const lower = box(x0, x1, y0, yb, z0, z1);
  // 모양은 (x, s = −z) 평면에 그려 y 로 세운다(rotateX(−90°): (x, s, 깊이) → (x, 깊이, −s))
  const shape = shapeFrom([[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]]);
  shape.holes.push(circlePath(cx, -cz, r));
  const upper = extrude(shape, y1 - yb, 0, 32);
  upper.rotateX(-Math.PI / 2);
  upper.translate(0, (yb + y1) / 2, 0);
  return merge([lower, upper]);
}

// ───────────── 벽(문틀) ─────────────

export function wall385(): THREE.Mesh {
  // 문간이 아래로 트인 'ㄷ' 꼴 윤곽을 한 덩이로 압출 — 조각 사이 맞닿는 면이 없다
  const pts: V2[] = [
    [-1.4, 0.178],
    [-0.25, 0.178],
    [-0.25, 2.05],
    [0.55, 2.05],
    [0.55, 0.178],
    [1.1, 0.178],
    [1.1, 2.25],
    [-1.4, 2.25]
  ];
  const m = mesh(zExt(shapeFrom(pts), -0.25, -0.135), paint(0xd9cfbf, { roughness: 0.85, metalness: 0 }));
  m.name = 'wall';
  return m;
}

// ───────────── 경첩 ─────────────

const KN_LO: [number, number] = [0.45, 0.58];
const KN_HI: [number, number] = [1.88, 2.0];

/** 벽 쪽 경첩: 날개판 둘 + 고정 마디 둘 + 경첩 핀. 문 마디 둘은 문 그룹 안(doorHinge385) */
export function hinge385(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'hinge';
  const [hx, hz] = K385.H;
  const wings = merge([box(-0.42, -0.3, KN_LO[0], KN_LO[1], -0.137, -0.125), box(-0.42, -0.3, KN_HI[0], KN_HI[1], -0.137, -0.125)]);
  const wingM = mesh(wings, steel());
  wingM.name = 'hingeWing';
  const knuckles = merge([yTube(0.013, 0.03, KN_LO[0], KN_LO[1], hx, hz, 0.002), yTube(0.013, 0.03, KN_HI[0], KN_HI[1], hx, hz, 0.002)]);
  const knM = mesh(knuckles, steel());
  knM.name = 'hingeKnuckle';
  const pinM = mesh(yRod(0.012, 0.43, 2.02, hx, hz, 0.002), steel({ color: 0xe6edf4 }));
  pinM.name = 'hingePin';
  g.add(wingM, knM, pinM);
  return g;
}

// ───────────── 문 ─────────────

/** 문 그룹 안 부품(문 좌표: 경첩 축 원점, +x 문 방향, +z 문 앞) */
export function doorParts385(): { door: THREE.Mesh; frames: THREE.Mesh; knuckles: THREE.Mesh; leaves: THREE.Mesh; knob: THREE.Mesh; socket: THREE.Mesh } {
  const door = mesh(box(0.03, 0.9, 0.21, 2.21, -0.03, 0.03), wood(0x8a5a32));
  door.name = 'door';

  const rim = (x0: number, y0: number, x1: number, y1: number): THREE.Shape => {
    const s = shapeFrom([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
    const w = 0.04;
    s.holes.push(pathFrom([[x0 + w, y0 + w], [x1 - w, y0 + w], [x1 - w, y1 - w], [x0 + w, y1 - w]]));
    return s;
  };
  const frames = mesh(zExt([rim(0.12, 0.35, 0.81, 1.1), rim(0.12, 1.3, 0.81, 2.07)], 0.028, 0.04), wood(0x6e4626));
  frames.name = 'doorFrames';

  const knuckles = mesh(merge([yTube(0.013, 0.03, 0.6, 0.73, 0, 0, 0.002), yTube(0.013, 0.03, 1.74, 1.87, 0, 0, 0.002)]), steel());
  knuckles.name = 'doorKnuckle';
  // 문 마디를 문 앞면에 붙이는 작은 날개판(설계표 보충 — 마디가 문 모서리에 접선으로만 닿지 않게)
  const leaves = mesh(merge([box(0, 0.1, 0.6, 0.73, 0.028, 0.038), box(0, 0.1, 1.74, 1.87, 0.028, 0.038)]), steel());
  leaves.name = 'doorLeaf';

  const sphere = new THREE.SphereGeometry(0.045, 32, 20).translate(0.8, 1.2, 0.105);
  const neck = new THREE.CylinderGeometry(0.015, 0.015, 0.042, 20).rotateX(Math.PI / 2).translate(0.8, 1.2, 0.049);
  const knob = mesh(merge([sphere, neck]), brass());
  knob.name = 'knob';

  const socket = mesh(socketGeo(0.52, 0.68, -0.03, 0.05, 2.208, 2.23, 2.33, 0.6, 0, 0.022), castIron());
  socket.name = 'doorSocket';
  return { door, frames, knuckles, leaves, knob, socket };
}

/** 틀 소켓 브래킷(고정, 세계 좌표) */
export function frameSocket385(): THREE.Mesh {
  const m = mesh(socketGeo(-0.98, -0.82, -0.25, -0.04, 2.248, 2.27, 2.37, K385.F[0], K385.F[1], 0.022), castIron());
  m.name = 'frameSocket';
  return m;
}

// ───────────── 세로 핀 ─────────────

/** 소켓 구멍에 꽂혀 도는 핀 — 세로 막대·깃·머리·가로 핀. side −1 틀 핀, +1 문 핀. 그룹 원점 = 구멍 중심, 로컬 +x = 토글 방향 */
export function swivelPin385(side: -1 | 1): THREE.Group {
  const g = new THREE.Group();
  const yBot = side < 0 ? 2.273 : 2.233;
  const yCol = side < 0 ? 2.373 : 2.333;
  const rod = yRod(0.02, yBot, 2.525, 0, 0, 0.002);
  const collar = yRod(0.035, yCol, yCol + 0.027, 0, 0, 0.002);
  const head = box(-0.035, 0.035, 2.52, 2.595, -0.012, 0.012);
  const cross = zRod(0.012, side < 0 ? -0.015 : -0.045, side < 0 ? 0.045 : 0.015, 0.001, 0.001, 20).translate(0, K385.Y_PIN, 0);
  const body = mesh(merge([rod, collar, head, cross]), steel());
  body.name = side < 0 ? 'pinFBody' : 'pinDBody';
  g.add(body);
  return g;
}

// ───────────── 토글 묶음 ─────────────

/** 납작 막대(눈 둘, 구멍 0.013) — 로컬 +x 로 길이 LINK, 한 끝 원점 */
function barGeo(z0: number, z1: number): THREE.BufferGeometry {
  const L = K385.LINK;
  const w = 0.025;
  const R = 0.04;
  const phi = Math.asin(w / R);
  const xa = Math.sqrt(R * R - w * w);
  const s = new THREE.Shape();
  s.moveTo(xa, w);
  s.lineTo(L - xa, w);
  s.absarc(L, 0, R, Math.PI - phi, -(Math.PI - phi), true);
  s.lineTo(xa, -w);
  s.absarc(0, 0, R, -phi, phi - 2 * Math.PI, true);
  s.closePath();
  s.holes.push(circlePath(0, 0, 0.013), circlePath(L, 0, 0.013));
  return zExt(s, z0, z1, 0, 24);
}

/** 막대 둘·이음 핀·갈고리·추·노란 표시. 그룹 원점 = 두 핀의 가운데(바닥), 로컬 +x = 틀 핀 → 문 핀. setToggle385 로 d·h 에 맞게 다시 놓는다 */
export function toggle385(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'toggle';

  const linkF = mesh(barGeo(0.014, 0.036), paint(0xc8553d));
  linkF.name = 'linkF';
  const linkD = mesh(barGeo(-0.036, -0.014), paint(0x2f6db5));
  linkD.name = 'linkD';

  const jointPin = mesh(
    merge([zRod(0.012, -0.05, 0.05, 0, 0, 20), zRod(0.025, 0.045, 0.053, 0.001, 0.001, 24), zRod(0.025, -0.053, -0.045, 0.001, 0.001, 24)]),
    steel({ color: 0xe6edf4 })
  );
  jointPin.name = 'jointPin';

  // 갈고리: 원환(이음 핀 위에 얹혀 0.004 처짐) + 곧은 철사 — 원점 = 이음 핀 중심
  const ring = new THREE.TorusGeometry(0.022, 0.006, 12, 36).translate(0, -0.004, 0);
  const wire = new THREE.CylinderGeometry(0.006, 0.006, 0.106, 12).translate(0, -(0.026 + 0.132) / 2, 0);
  const hook = mesh(merge([ring, wire]), steel());
  hook.name = 'hook';

  // 무게 추: 윗점이 원점인 회전체(바깥벽에서 y 증가 방향)
  const prof: V2[] = [
    [0, -0.26],
    [0.05, -0.255],
    [0.09, -0.23],
    [0.1, -0.18],
    [0.085, -0.13],
    [0.05, -0.07],
    [0.025, -0.03],
    [0.02, 0],
    [0, 0]
  ];
  const weight = mesh(lathe(prof, 40), bronze({ color: 0xe0a24e }));
  weight.name = 'weight';

  const gap = mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 12).rotateZ(Math.PI / 2), paint(0xf2b619, { metalness: 0 }));
  gap.name = 'gapLine';

  g.add(linkF, linkD, jointPin, hook, weight, gap);
  setToggle385(g, 1.2, K385.H_CLOSED);
  return g;
}

export function setToggle385(group: THREE.Object3D, d: number, h: number): void {
  const get = (n: string): THREE.Object3D => group.getObjectByName(n) as THREE.Object3D;
  const yJ = K385.Y_PIN + h;
  const a = Math.atan2(h, d / 2);
  const lf = get('linkF');
  lf.position.set(-d / 2, K385.Y_PIN, 0);
  lf.rotation.z = a;
  const ld = get('linkD');
  ld.position.set(d / 2, K385.Y_PIN, 0);
  ld.rotation.z = Math.PI - a;
  get('jointPin').position.set(0, yJ, 0);
  get('hook').position.set(0, yJ, 0);
  get('weight').position.set(0, yJ - 0.13, 0);
  const gl = get('gapLine');
  gl.position.set(0, 2.47, 0);
  gl.scale.x = d - 0.036; // 양 끝이 세로 막대(반지름 0.02)에 0.002 묻힌다
}
