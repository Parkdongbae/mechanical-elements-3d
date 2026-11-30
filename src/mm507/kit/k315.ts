// 315 원뿔 진자 전용 키트 — 상수·닫힌 식 운동(state315)·진자 묶음·팔·고정 틀
// 설계표 docs/mm507-sheets/315.md 의 치수·식을 그대로 옮겼다. 축 중심선 x = 0, z = ZC.
import * as THREE from 'three';
import { castIron, darkSteel, steel, brass } from '../../models/materials';
import { lathe, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import { setMM } from './mm';

const PI = Math.PI;

export const K315 = {
  ZC: 0.28,
  S: [0, 3.15, 0.28] as [number, number, number],
  R_ARM: 0.48,
  Y_ARM: 1.0,
  L_TIP: 2.20293,
  L_BOB: 1.8,
  ALPHA: 12.5852,
  H: 1.756751,
  OMEGA: 2.363085,
  PERIOD: 2.658891,
  DEG_PER_S: 135.394801,
  GEAR_PHASE: 15
};

export interface State315 {
  chi: number;
  alpha: number;
  rodTip: [number, number, number];
  bobCenter: [number, number, number];
  driveAngle: number;
}

/** t(초) → 회전 각 χ(도), 막대 끝, 추 중심, 구동 기어 각(도) */
export function state315(t: number): State315 {
  const chi = K315.DEG_PER_S * t;
  const a = (K315.ALPHA * PI) / 180;
  const c = (chi * PI) / 180;
  const d: [number, number, number] = [Math.sin(a) * Math.cos(c), -Math.cos(a), Math.sin(a) * Math.sin(c)];
  const at = (l: number): [number, number, number] => [K315.S[0] + l * d[0], K315.S[1] + l * d[1], K315.S[2] + l * d[2]];
  return { chi, alpha: K315.ALPHA, rodTip: at(K315.L_TIP), bobCenter: at(K315.L_BOB), driveAngle: -chi + K315.GEAR_PHASE };
}

export interface Pendulum315 {
  /** 위치 S, rotation.y = −χ */
  spin: THREE.Group;
}

/** 진자 묶음: 회전 묶음 → 기울임 묶음(rotation.z = α) → 철사·막대·추(막대 방향 = 로컬 −y) */
export function pendulum315(): Pendulum315 {
  const spin = new THREE.Group();
  spin.name = 'pendulumSpin';
  spin.position.set(...K315.S);
  const tilt = new THREE.Group();
  tilt.rotation.z = (K315.ALPHA * PI) / 180;
  spin.add(tilt);

  // 철사: 위 끝이 받침 밑면 S 에 물리게 0.002 올려 시작
  const wire = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.102, 16), steel());
  wire.name = 'suspensionWire';
  wire.position.y = 0.002 - 0.051;
  setMM(wire, { point: [0, 0.051, 0] }); // 위 끝(받침 밑면 S)
  tilt.add(wire);

  const rodLen = K315.L_TIP + 0.02 - 0.09;
  const rod = mesh(new THREE.CylinderGeometry(0.018, 0.018, rodLen, 24), steel());
  rod.name = 'pendulumRod';
  rod.position.y = -0.09 - rodLen / 2;
  setMM(rod, { point: [0, -K315.L_TIP - rod.position.y, 0] }); // 팔 고리에 끼는 자리
  tilt.add(rod);
  const tip = mesh(new THREE.ConeGeometry(0.018, 0.04, 24).rotateX(PI), steel());
  tip.position.y = -(K315.L_TIP + 0.02) - 0.02;
  tilt.add(tip);

  const bob = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 36), brass());
  bob.name = 'pendulumBob';
  bob.position.y = -1.8;
  tilt.add(bob);
  return { spin };
}

/** 팔 묶음(위치 (0, 1.00, ZC), rotation.y = −χ): 칼라·팔·끝 고리 */
export function arm315(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'armSpin';
  g.position.set(0, K315.Y_ARM, K315.ZC);
  g.add(mesh(lathe(tubeProfile(0.031, 0.05, -0.03, 0.05, 0.004), 40), steel()));
  const arm = mesh(new THREE.BoxGeometry(0.415, 0.014, 0.04), steel());
  arm.name = 'drivingArm';
  arm.position.x = 0.2475;
  g.add(arm);
  const eye = mesh(lathe(tubeProfile(0.0225, 0.035, -0.008, 0.008, 0.002), 40), steel());
  eye.name = 'armEye';
  eye.position.x = K315.R_ARM;
  g.add(eye);
  return g;
}

/** 위·아래 방향 두께 depth 의 판(평면 윤곽 pts 는 (x, z), 구멍은 중심·반지름) — 윗면 yTop */
function plate(pts: [number, number][], hole: [number, number, number] | null, yTop: number, depth: number): THREE.BufferGeometry {
  const sh = new THREE.Shape();
  pts.forEach(([x, z], i) => (i === 0 ? sh.moveTo(x, z) : sh.lineTo(x, z)));
  if (hole) {
    const h = new THREE.Path();
    h.absarc(hole[0], hole[1], hole[2], 0, PI * 2, true);
    sh.holes.push(h);
  }
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 40 });
  geo.rotateX(PI / 2); // 윤곽 y → 세계 z, 압출 → 아래(−y)
  geo.translate(0, yTop, 0);
  return geo;
}

/** 고정 틀: 위 받침·축 받침대·발 받침·구동 축 뒤판 보스 */
export function frame315(): THREE.Group {
  const g = new THREE.Group();
  const zc = K315.ZC;
  // 위 받침
  const top = mesh(new THREE.BoxGeometry(0.4, 0.1, 0.66), castIron());
  top.name = 'topClamp';
  top.position.set(0, 3.2, 0.03);
  setMM(top, { point: [0, -0.05, 0.25] }); // 밑면의 매단 점 S
  const disc = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.005, 24), darkSteel());
  disc.position.set(0, 3.1485, zc);
  g.add(top, disc);
  // 축 받침대(T 자 판 + 축 구멍)
  const br = mesh(
    plate(
      [
        [-0.06, -0.3],
        [0.06, -0.3],
        [0.06, 0.14],
        [0.35, 0.14],
        [0.35, 0.42],
        [-0.35, 0.42],
        [-0.35, 0.14],
        [-0.06, 0.14]
      ],
      [0, zc, 0.032],
      0.76,
      0.06
    ),
    castIron()
  );
  br.name = 'spindleBracket';
  g.add(br);
  // 발 받침 + 보스
  const foot = mesh(new THREE.BoxGeometry(0.6, 0.082, 0.46), castIron());
  foot.name = 'footBearing';
  foot.position.set(0, 0.129, zc);
  const boss = mesh(lathe(rodProfile(0.06, 0, 0.0606, 0, 0.004), 32), castIron());
  boss.position.set(0, 0.17, zc);
  g.add(foot, boss);
  // 구동 축 뒤판 보스
  const wb = mesh(lathe(rodProfile(0.07, 0, 0.1, 0, 0.004), 32).rotateX(PI / 2), darkSteel());
  wb.position.set(0, 0.43, -0.3);
  g.add(wb);
  return g;
}
