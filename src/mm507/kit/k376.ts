// 376 동물 밟개 바퀴 전용 키트 — 상수 K376, 닫힌 식 자세(state376), 바퀴 묶음(wheel376), 말 묶음(horse376).
// 설계표 docs/mm507-sheets/376.md 의 치수·식 그대로. 시간은 θ = OMEGA·t 하나, 다리는 걸음 위상 표의 닫힌 식.
import * as THREE from 'three';
import { paint, steel, wood } from '../../models/materials';
import { lathe, mesh, rodProfile, roundedRect, type V2 } from '../../models/parts/geom';
import { zExt, zRod, zTube } from './k336';

const DEG = Math.PI / 180;

export const K376 = {
  O: [0, 1.70] as V2, // 바퀴 중심
  R_FLOOR: 1.32, // 테 안쪽 = 말이 딛는 바닥 반지름
  R_RIM: 1.42, // 테 바깥 반지름
  R_HIP: 0.87, // 엉덩이 자리 반지름(바퀴 중심에서)
  THIGH: 0.22, // 넓적다리(엉덩이 → 무릎)
  SHIN: 0.23, // 무릎 → 말굽 밑
  BETA_M: 10 * DEG, // 다리 흔듦 절반각
  KAPPA_M: 45 * DEG, // 무릎 최대 꺾임
  OMEGA: 0.237745, // rad/s = 13.6218°/s (한 바퀴 26.43 s)
  STEP: 1.0, // 걸음 주기 s (바퀴 13.6218° 마다)
  BODY_C: [-0.42303, 1.09585] as V2, // 말 몸통 중심(세계)
  BODY_RZ: -0.610865, // 말 몸통 기울기 −35°
  HIP_F_LOCAL: [-0.29756, -0.08] as V2, // 앞다리 엉덩이(몸통 로컬)
  HIP_H_LOCAL: [0.29756, -0.08] as V2 // 뒷다리 엉덩이(몸통 로컬)
};

const B0_F = -20 * DEG; // 앞다리 기본 자세(다리가 바퀴 반지름 바깥을 가리킴)
const B0_H = 20 * DEG; // 뒷다리 기본 자세

export type LegName376 = 'FN' | 'FF' | 'HN' | 'HF';

export interface Leg376 {
  p: number;
  beta: number;
  kappa: number;
  /** 말굽 밑 가운데 세계 자리(검산용) */
  hoof: V2;
  /** 디딤(바닥에 닿음)인가 */
  stance: boolean;
}

export interface State376 {
  theta: number;
  legs: Record<LegName376, Leg376>;
  rpm: number;
}

/** t(초) → 자세. θ = OMEGA·t, 걸음 위상 p = (t + o) mod 1 → 다리 각·무릎(구동 표의 닫힌 식) */
export function state376(t: number): State376 {
  const mk = (o: number, front: boolean): Leg376 => {
    const p = (((t + o) % 1) + 1) % 1;
    let beta: number;
    let kappa: number;
    let stance: boolean;
    if (p <= 0.5) {
      beta = -K376.BETA_M + 2 * K376.BETA_M * (p / 0.5); // 디딤 −10° → +10°, 말굽이 바닥과 함께 뒤로
      kappa = 0;
      stance = true;
    } else {
      const q = (p - 0.5) / 0.5;
      beta = K376.BETA_M - 2 * K376.BETA_M * ((1 - Math.cos(Math.PI * q)) / 2); // 듦 +10° → −10°
      kappa = K376.KAPPA_M * Math.sin(Math.PI * q); // 무릎 0 → 45° → 0
      stance = false;
    }
    // 말굽 세계 자리(검산용): a = −90° + β₀ + β − 35°
    const a = -Math.PI / 2 + (front ? B0_F : B0_H) + beta + K376.BODY_RZ;
    const hl = front ? K376.HIP_F_LOCAL : K376.HIP_H_LOCAL;
    const c = Math.cos(K376.BODY_RZ);
    const s = Math.sin(K376.BODY_RZ);
    const kx = K376.BODY_C[0] + c * hl[0] - s * hl[1] + K376.THIGH * Math.cos(a);
    const ky = K376.BODY_C[1] + s * hl[0] + c * hl[1] + K376.THIGH * Math.sin(a);
    const hoof: V2 = [kx + K376.SHIN * Math.cos(a + kappa), ky + K376.SHIN * Math.sin(a + kappa)];
    return { p, beta, kappa, hoof, stance };
  };
  return {
    theta: K376.OMEGA * t,
    legs: { FN: mk(0, true), FF: mk(0.5, true), HN: mk(0.5, false), HF: mk(0, false) },
    rpm: Math.round(((K376.OMEGA * 60) / (2 * Math.PI)) * 100) / 100
  };
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 바퀴 묶음(돎): 테·리벳·네모 판·굴대 통·격자·굴대. 그룹 이름 wheelG, 원점 = O, rotation.z = θ */
export function wheel376(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'wheelG';
  g.position.set(K376.O[0], K376.O[1], 0);
  // 테(통) — 안쪽 면이 말이 딛는 바닥
  g.add(named(mesh(zTube(K376.R_FLOOR, K376.R_RIM, -0.16, 0.4, 0.008, 96), wood(0x6e4a2a)), 'rim'));
  // 리벳 16 — k = 0 하나만 빨강(돎이 보이게)
  const rr = (K376.R_FLOOR + K376.R_RIM) / 2;
  for (let k = 0; k < 16; k++) {
    const a = k * 22.5 * DEG;
    const rv = mesh(zRod(0.025, 0.4, 0.42, 0.005, 0.005, 16), k === 0 ? paint(0xd03a2a) : steel());
    rv.name = k === 0 ? 'rimMark' : `rivet${k}`;
    rv.position.set(rr * Math.cos(a), rr * Math.sin(a), 0);
    g.add(rv);
  }
  // 네모 판(격자 받침) — 격자와 같은 기울기 75°
  const plate = mesh(new THREE.BoxGeometry(0.8, 0.8, 0.04), wood(0x8a6238));
  plate.name = 'plate';
  plate.position.z = -0.18;
  plate.rotation.z = 75 * DEG;
  g.add(plate);
  // 굴대 통
  g.add(named(mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.18, 48).rotateX(Math.PI / 2).translate(0, 0, -0.11), paint(0x8c8c8c)), 'hub')); // 원기둥(평면 뚜껑) — 회전체 끝면의 방사 무늬·굴대 끝면과 겹침을 없앰(사용자 지적)
  // 격자 막대 넷 — 반 길이 √(1.34² − 0.32²) = 1.3012, 끝이 테 벽(1.32~1.42) 속에 묻힘. 쌍 A 뒤, 쌍 B 앞 층
  const half = Math.sqrt(1.34 ** 2 - 0.32 ** 2);
  const mkSpoke = (name: string, off: number, z: number, rot: number): THREE.Mesh => {
    const m = mesh(new THREE.BoxGeometry(2 * half, 0.08, 0.04), wood(0x9a7048));
    m.name = name;
    m.position.set(off * Math.cos(rot + Math.PI / 2), off * Math.sin(rot + Math.PI / 2), z); // 가운데선이 원점에서 0.32
    m.rotation.z = rot;
    return m;
  };
  g.add(mkSpoke('spokeA1', 0.32, -0.14, 75 * DEG), mkSpoke('spokeA2', -0.32, -0.14, 75 * DEG));
  g.add(mkSpoke('spokeB1', 0.32, -0.1, -15 * DEG), mkSpoke('spokeB2', -0.32, -0.1, -15 * DEG));
  // 굴대(바퀴와 함께 돎) — 보스 구멍(0.062)을 지나 뒤판까지
  g.add(named(mesh(zRod(0.06, -0.3, -0.035, 0.004, 0.004, 32), steel()), 'axle'));
  return g;
}

export interface Leg376Pair {
  /** 다리 그룹(원점 = 엉덩이) */
  group: THREE.Group;
  /** 무릎 그룹(다리 로컬 (0, −0.22)) */
  knee: THREE.Group;
  /** 기본 자세 각 β₀ */
  b0: number;
}

export type Legs376 = Record<LegName376, Leg376Pair>;

/** 말 묶음(고정 — 돌지 않음): 몸통·목·머리·꼬리·다리 넷. 다리 그룹은 userData.legs 로 */
export function horse376(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'horseG';
  g.position.set(K376.BODY_C[0], K376.BODY_C[1], 0);
  g.rotation.z = K376.BODY_RZ;
  const cream = paint(0xece2cf); // 밝은 크림 — 어두운 테와 대비
  const hoofMat = paint(0x3a2a20);
  // 몸통(가장자리 둥근 상자)
  g.add(named(mesh(zExt(roundedRect(-0.4, -0.13, 0.4, 0.13, 0.04), 0.06, 0.3, 0.008, 12), cream), 'horseBody'));
  // 목 — 긴 축이 (−0.36, 0.08) → (−0.52, 0.36) 방향
  const neck = mesh(new THREE.BoxGeometry(0.12, 0.4, 0.12), cream);
  neck.position.set(-0.44, 0.22, 0.18);
  neck.rotation.z = 29.74 * DEG;
  g.add(neck);
  // 머리(코끝이 아래로) + 귀 둘
  const head = named(mesh(new THREE.BoxGeometry(0.26, 0.12, 0.12), cream), 'horseHead');
  head.position.set(-0.6, 0.36, 0.18);
  head.rotation.z = 30 * DEG;
  g.add(head);
  for (const z of [0.15, 0.21]) {
    const ear = mesh(new THREE.ConeGeometry(0.025, 0.07, 12), cream);
    ear.position.set(-0.5, 0.495, z); // 밑면이 y 0.46
    g.add(ear);
  }
  // 꼬리 — 세계로는 곧게 아래로 처짐
  const ta = new THREE.Vector3(0.4, 0.08, 0.18);
  const tb = new THREE.Vector3(0.543, -0.125, 0.18);
  const tail = mesh(lathe(rodProfile(0.025, 0, ta.distanceTo(tb), 0.006, 0.006), 16), cream);
  tail.position.copy(ta);
  tail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tb.sub(ta).normalize());
  g.add(tail);
  // 다리 넷 — 대각선 짝(FN·HF / FF·HN)이 반 주기 어긋남
  const SHIN_MESH = 0.19; // 정강이 막대
  const HOOF_H = K376.SHIN - SHIN_MESH; // 말굽 높이 0.04 — 밑면이 다리 끝(무릎에서 0.23)
  const mkLeg = (nm: LegName376, front: boolean, near: boolean): Leg376Pair => {
    const hip = front ? K376.HIP_F_LOCAL : K376.HIP_H_LOCAL;
    const group = new THREE.Group();
    group.name = `leg${nm}G`;
    group.position.set(hip[0], hip[1], near ? 0.265 : 0.095); // 다리 그룹 원점 = 엉덩이
    const thigh = named(mesh(new THREE.CylinderGeometry(0.035, 0.035, K376.THIGH, 20), cream), `leg${nm}`);
    thigh.position.y = -K376.THIGH / 2;
    const knee = new THREE.Group();
    knee.position.set(0, -K376.THIGH, 0);
    const shin = mesh(new THREE.CylinderGeometry(0.028, 0.028, SHIN_MESH, 16), cream);
    shin.position.y = -SHIN_MESH / 2;
    const hoof = mesh(new THREE.CylinderGeometry(0.035, 0.035, HOOF_H, 20), hoofMat);
    hoof.position.y = -SHIN_MESH - HOOF_H / 2; // 밑면 = 말굽 밑 가운데(바닥에 닿는 점)
    knee.add(shin, hoof);
    group.add(thigh, knee);
    return { group, knee, b0: front ? B0_F : B0_H };
  };
  const legs: Legs376 = {
    FN: mkLeg('FN', true, true),
    FF: mkLeg('FF', true, false),
    HN: mkLeg('HN', false, true),
    HF: mkLeg('HF', false, false)
  };
  for (const k of Object.keys(legs) as LegName376[]) g.add(legs[k].group);
  g.userData.legs = legs;
  return g;
}
