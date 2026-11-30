// 397 연속 회전을 간헐 왕복으로(재봉틀 북) 전용 키트 — 상수 K397, 닫힌 식 자세(state397), 흔들 지레(lever397)·크랭크(crank397).
// 크랭크 각 θ 하나만 입력: θ 72°~252° 는 핀이 홈을 미끄러지며 지레 쉼, 252°~432° 는 지레가 시계로 젖혔다 돌아옴.
// 설계표 docs/mm507-sheets/397.md 의 치수·식 그대로.
import * as THREE from 'three';
import { brass, darkSteel, paint, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, stadiumShape } from '../../models/parts/geom';

const DEG = Math.PI / 180;

export const K397 = {
  P: [0.25, 0.36] as [number, number],
  C: [0.25 + 1.4 * Math.cos(72 * DEG), 0.36 + 1.4 * Math.sin(72 * DEG)] as [number, number],
  R: 0.303,
  PC: 1.4,
  ANG_PC: 72,
  T0: [0.32, 2.5] as [number, number],
  YG: 2.52,
  LINK: 1.3,
  PERIOD: 4,
  BETA_MAX: 25.0
};

export interface State397 {
  theta: number;
  beta: number;
  T: [number, number];
  xG: number;
  dwell: boolean;
  /** 핀의 지레 좌표 */
  Ql: [number, number];
}

/** 한 주기 4 초, θ = 72° + 90°·(t mod 4). 돌려주는 각은 도(°) */
export function state397(t: number): State397 {
  const [Px, Py] = K397.P;
  const [Cx, Cy] = K397.C;
  const tt = ((t % K397.PERIOD) + K397.PERIOD) % K397.PERIOD;
  const theta = 72 + 90 * tt;
  const Qx = Cx + K397.R * Math.cos(theta * DEG);
  const Qy = Cy + K397.R * Math.sin(theta * DEG);
  const dwell = theta <= 252;
  const beta = dwell ? 0 : 2 * (Math.atan2(Qy - Py, Qx - Px) / DEG - 72);
  const b = beta * DEG;
  const dx = K397.T0[0] - Px;
  const dy = K397.T0[1] - Py;
  const T: [number, number] = [Px + dx * Math.cos(b) - dy * Math.sin(b), Py + dx * Math.sin(b) + dy * Math.cos(b)];
  const dyG = K397.YG - T[1];
  const xG = T[0] - Math.sqrt(K397.LINK * K397.LINK - dyG * dyG);
  const qx = Qx - Px;
  const qy = Qy - Py;
  const Ql: [number, number] = [Px + qx * Math.cos(-b) - qy * Math.sin(-b), Py + qx * Math.sin(-b) + qy * Math.cos(-b)];
  return { theta, beta, T, xG, dwell, Ql };
}

// ───────────── 도우미 ─────────────

/** 평면 Shape 를 z0~z1 로 압출(좌표 그대로) */
export function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0, 32);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** z 축 원기둥(중심 x,y, z0~z1) */
export function zCyl(r: number, z0: number, z1: number, x = 0, y = 0, seg = 40): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, (z0 + z1) / 2);
  return g;
}

/** 상자 x0~x1, y0~y1, z0~z1 */
export function box397(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
}

/** 원점 둘레 강낭콩(양끝 둥근 부채꼴 띠) 모양 — 중심선 반지름 rMid, 반폭 hw, 각 a0~a1(rad) */
function kidney(rMid: number, hw: number, a0: number, a1: number): THREE.Path {
  const p = new THREE.Path();
  const end = (a: number): [number, number] => [Math.cos(a) * rMid, Math.sin(a) * rMid];
  p.absarc(0, 0, rMid + hw, a0, a1, false);
  const [ex, ey] = end(a1);
  p.absarc(ex, ey, hw, a1, a1 + Math.PI, false);
  p.absarc(0, 0, rMid - hw, a1, a0, true);
  const [sx, sy] = end(a0);
  p.absarc(sx, sy, hw, a0 + Math.PI, a0 + 2 * Math.PI, false);
  p.closePath();
  return p;
}

const kidneyShape = (rMid: number, hw: number, a0: number, a1: number, hole?: number): THREE.Shape => {
  const s = new THREE.Shape(kidney(rMid, hw, a0, a1).getPoints(32));
  if (hole !== undefined) s.holes.push(new THREE.Path(kidney(rMid, hole, a0, a1).getPoints(32)));
  return s;
};

const withHoles = (s: THREE.Shape, holes: [number, number, number][]): THREE.Shape => {
  for (const [x, y, r] of holes) s.holes.push(circlePath(x, y, r));
  return s;
};

// ───────────── 흔들 지레 ─────────────

/** 지레 묶음(그룹 위치 P, rotation.z = β). 그룹 안: lever(파랑)·leverSlot(홈 테)·topPin */
export function lever397(): THREE.Group {
  const [Px, Py] = K397.P;
  const [Cx, Cy] = K397.C;
  const [Tx, Ty] = K397.T0;
  const a0 = 72 * DEG;
  const a1 = 252 * DEG;
  const r = K397.R;
  const grp = new THREE.Group();
  grp.name = 'leverGroup';

  // 홈 띠: 바깥 0.102, 홈 반폭 0.032
  const band = zExt(kidneyShape(r, 0.102, a0, a1, 0.032), 0, 0.06).translate(Cx, Cy, 0);
  // 줄기 둘(띠 속에 묻힘) — 보스 구멍 자리는 비워 둔다
  const lowEnd: [number, number] = [Cx + 0.4 * Math.cos(a1), Cy + 0.4 * Math.sin(a1)];
  const upEnd: [number, number] = [Cx + 0.4 * Math.cos(a0), Cy + 0.4 * Math.sin(a0)];
  const stemLow = zExt(withHoles(stadiumShape(Px, Py, lowEnd[0], lowEnd[1], 0.06), [[Px, Py, 0.045]]), 0.002, 0.058);
  const stemUp = zExt(withHoles(stadiumShape(Tx, Ty, upEnd[0], upEnd[1], 0.06), [[Tx, Ty, 0.03]]), 0.002, 0.058);
  const bossLow = zExt(withHoles(stadiumShape(Px, Py, Px, Py, 0.07), [[Px, Py, 0.032]]), 0, 0.06);
  const bossUp = zExt(withHoles(stadiumShape(Tx, Ty, Tx, Ty, 0.06), [[Tx, Ty, 0.022]]), 0, 0.06);
  const body = merge([band, stemLow, stemUp, bossLow, bossUp]).translate(-Px, -Py, 0);
  const lever = mesh(body, paint(0x4f8fc0, { roughness: 0.4 }));
  lever.name = 'lever';

  // 홈 테(짙은 강철, 지레 앞면에 0.002 묻힘)
  const rim = zExt(kidneyShape(r, 0.045, a0, a1, 0.032), 0.058, 0.066).translate(Cx - Px, Cy - Py, 0);
  const slot = mesh(rim, darkSteel());
  slot.name = 'leverSlot';

  // 꼭대기 핀
  const topPin = mesh(merge([zCyl(0.02, 0, 0.092, Tx - Px, Ty - Py, 32), zCyl(0.03, 0.092, 0.098, Tx - Px, Ty - Py, 32)]), steel());
  topPin.name = 'topPin';

  grp.add(lever, slot, topPin);
  grp.position.set(Px, Py, 0);
  return grp;
}

// ───────────── 크랭크 ─────────────

/** 크랭크 묶음(그룹 위치 C, rotation.z = θ). crankArm(황동)·crankPin·crankShaft·표시 */
export function crank397(): THREE.Group {
  const r = K397.R;
  const grp = new THREE.Group();
  grp.name = 'crankGroup';
  const armGeo = merge([zExt(stadiumShape(0, 0, r, 0, 0.05), 0.1, 0.14), zExt(stadiumShape(0, 0, 0, 0, 0.08), 0.1, 0.14)]);
  const arm = mesh(armGeo, brass());
  arm.name = 'crankArm';
  const pin = mesh(zCyl(0.03, -0.005, 0.12, r, 0, 32), steel({ color: 0xd8dee6 }));
  pin.name = 'crankPin';
  const shaft = mesh(zCyl(0.04, 0.12, 0.29, 0, 0, 32), steel());
  shaft.name = 'crankShaft';
  const mark = mesh(box397(0.09, 0.21, -0.0125, 0.0125, 0.138, 0.144), paint(0xf2b619));
  mark.name = 'crankMark';
  grp.add(arm, pin, shaft, mark);
  grp.position.set(K397.C[0], K397.C[1], 0);
  return grp;
}
