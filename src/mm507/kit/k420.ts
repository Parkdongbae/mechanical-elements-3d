// 420번 종 치는 망치 전용 키트 — 상수·망치 각 시간표·상태 식·용수철 중심선·종
// 설계표 docs/mm507-sheets/420.md 의 「키트 추가」 절 그대로.
import * as THREE from 'three';
import { bronze, paint } from '../../models/materials';
import { lathe, mesh, type V2 } from '../../models/parts/geom';
import { circleIntersect } from './misc';

const DEG = Math.PI / 180;

/** 설계표 상수 — 세계 좌표(기구 평면 z = ZP), 각은 rad */
export interface K420Const {
  /** 망치 축 PV */
  PV: V2;
  /** 기구 평면 z */
  ZP: number;
  /** 쉼 각 φ0(판화 36.47°) */
  PHI0: number;
  /** 닿는 각 φ_hit(28.1667°, 이분법) */
  PHI_HIT: number;
  /** 머리: 자루 위 a0~a1, 반지름 r(끝면 모서리 둥글게 하지 않음) */
  HEAD: { a0: number; a1: number; r: number };
  /** 꼬리 팔: 길이, 망치 좌표 각(축 아래 233.53°) */
  TAIL: { len: number; rel: number };
  /** 지레 받침 PL */
  PL: V2;
  /** 지레 끝 반경 */
  LEVER: number;
  /** 당김 막대 길이(눈 사이) */
  ROD: number;
  /** 용수철 끝이 닿는 자루 위 거리 */
  RS: number;
  /** 용수철 아래 끝(물림쇠 윗면) */
  K0: V2;
  /** 용수철 베지어 조절점 */
  K1: V2;
  /** 종 축 x */
  BELL_X: number;
  /** 종 윤곽 26점 (반지름, y) — 바깥 13 위로 + 안쪽 13 아래로 */
  BELL_PTS: V2[];
  /** 주기(초) */
  T: number;
}

export const K420: K420Const = {
  PV: [-0.51, 0.75],
  ZP: 0.28,
  PHI0: 0.636522,
  PHI_HIT: 0.4916,
  HEAD: { a0: 0.586, a1: 0.786, r: 0.085 },
  TAIL: { len: 0.2, rel: 233.53 * DEG },
  PL: [-1.1, 0.3],
  LEVER: 0.25,
  ROD: 0.59,
  RS: 0.456,
  K0: [-0.34, 0.48],
  K1: [-0.34, 0.75],
  BELL_X: 0.66,
  BELL_PTS: [
    [0.5, 0.9], [0.485, 0.945], [0.45, 1.02], [0.405, 1.11], [0.365, 1.215],
    [0.338, 1.33], [0.322, 1.45], [0.311, 1.555], [0.298, 1.615], [0.255, 1.665],
    [0.18, 1.703], [0.09, 1.72], [0, 1.725],
    [0, 1.69], [0.07, 1.688], [0.15, 1.675], [0.22, 1.645], [0.262, 1.605],
    [0.278, 1.555], [0.289, 1.45], [0.305, 1.33], [0.332, 1.215], [0.371, 1.11],
    [0.415, 1.02], [0.45, 0.945], [0.465, 0.9]
  ],
  T: 3
};

/** 내려침·되올림 각 = φ0 − φ_hit = 0.144922 rad(8.3033°) */
export const DPHI420 = K420.PHI0 - K420.PHI_HIT;

/** 망치 각 시간표(설계표 「구동」) — tc = t mod 3 */
export function phi420(tc: number): number {
  if (tc < 1.2) return K420.PHI0; // 쉼
  if (tc < 1.5) {
    const u = (tc - 1.2) / 0.3;
    return K420.PHI0 - DPHI420 * u * u; // 빨라지며 내려침 — tc 1.5 에 φ_hit
  }
  if (tc < 2.0) {
    const v = (tc - 1.5) / 0.5;
    return K420.PHI_HIT + DPHI420 * (1 - (1 - v) * (1 - v)); // 용수철이 들어 올림 — 끝에서 멈춤
  }
  return K420.PHI0;
}

/** 한 시각의 상태(결정적, 닫힌 식) */
export interface State420 {
  tc: number;
  /** 망치 각 φ (rad) */
  phi: number;
  /** 꼬리 핀(세계) */
  Pt: V2;
  /** 지레 끝 = 막대 왼쪽 눈(세계) */
  Pk: V2;
  /** 지레 각 λ (rad) */
  lambda: number;
  /** 용수철 끝 S(세계) */
  S: V2;
  /** 물결 나이 = tc − 1.5(음수면 숨김) */
  waveAge: number;
}

/** 상태 식(설계표 「동작」) — 꼬리 핀·지레 끝(원 교점)·용수철 끝을 한 번에 */
export function state420(t: number): State420 {
  const tc = t - K420.T * Math.floor(t / K420.T);
  const phi = phi420(tc);
  const Pt: V2 = [
    K420.PV[0] + K420.TAIL.len * Math.cos(phi + K420.TAIL.rel),
    K420.PV[1] + K420.TAIL.len * Math.sin(phi + K420.TAIL.rel)
  ];
  const hit = circleIntersect(K420.PL, K420.LEVER, Pt, K420.ROD, true);
  // 설계표 범위에선 항상 풀린다 — 못 풀면 PL→Pt 방향의 지레 끝(후보)
  const Pk: V2 =
    hit ??
    (() => {
      const dx = Pt[0] - K420.PL[0];
      const dy = Pt[1] - K420.PL[1];
      const d = Math.hypot(dx, dy) || 1;
      return [K420.PL[0] + (dx / d) * K420.LEVER, K420.PL[1] + (dy / d) * K420.LEVER] as V2;
    })();
  const lambda = Math.atan2(Pk[1] - K420.PL[1], Pk[0] - K420.PL[0]);
  // 용수철 끝 S = 자루 위 RS 점의 밑면(자루 반폭 0.02 + 판 반두께 0.006)
  const S: V2 = [
    K420.PV[0] + K420.RS * Math.cos(phi) + 0.026 * Math.sin(phi),
    K420.PV[1] + K420.RS * Math.sin(phi) - 0.026 * Math.cos(phi)
  ];
  return { tc, phi, Pt, Pk, lambda, S, waveAge: tc - 1.5 };
}

/** 용수철 가운데선: 2차 베지어 K0→K1→S, 20 걸음(21점, 평면 좌표) */
export function leafPoints420(S: V2): V2[] {
  const c = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(K420.K0[0], K420.K0[1], 0),
    new THREE.Vector3(K420.K1[0], K420.K1[1], 0),
    new THREE.Vector3(S[0], S[1], 0)
  );
  return c.getPoints(20).map((p) => [p.x, p.y] as V2);
}

/** 종(몸통 + 띠 둘 + 고리) — 그룹 위치 (BELL_X, 0, ZP). 몸통 name `bell` */
export function bell420(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(K420.BELL_X, 0, K420.ZP);
  // 몸통: 닫힌 윤곽(처음 점으로 닫음 — 입 두께 0.035)
  const first = K420.BELL_PTS[0]!;
  const prof = [...K420.BELL_PTS, first];
  const bell = mesh(lathe(prof, 64), bronze());
  bell.name = 'bell';
  g.add(bell);
  // 띠 둘: 토러스 관 0.006, 축 y — 바깥 면에 반쯤 묻힘
  const bandMat = paint(0x7a5a2a);
  const band1 = mesh(new THREE.TorusGeometry(0.311, 0.006, 8, 64), bandMat);
  band1.rotation.x = Math.PI / 2;
  band1.position.y = 1.555;
  band1.name = 'bellBand';
  const band2 = mesh(new THREE.TorusGeometry(0.459, 0.006, 8, 64), bandMat);
  band2.rotation.x = Math.PI / 2;
  band2.position.y = 1.0;
  band2.name = 'bellBand';
  g.add(band1, band2);
  // 고리: 토러스 반지름 0.06 관 0.018, 고리 면 = xy 평면 — 안쪽 위 1.812
  const loop = mesh(new THREE.TorusGeometry(0.06, 0.018, 12, 32), bronze());
  loop.name = 'bellLoop';
  loop.position.y = 1.77;
  g.add(loop);
  return g;
}
