// 388 우드워스 대패 기계 이송 롤러 전용 키트 — 상수·닫힌 식(state388)·이 달린 위 롤러
// 설계표 docs/mm507-sheets/388.md 의 치수·식 그대로. 위 롤러 축 = z, 중심 U.
import * as THREE from 'three';
import { brass, paint, steel } from '../../models/materials';
import { extrude, lathe, mesh, rodProfile, shapeFrom, type V2 } from '../../models/parts/geom';

/** 설계표 「부품과 치수」 상수 (세계 좌표) */
export const K388 = {
  /** 위 롤러 중심 */
  U: [0, 2.36] as V2,
  /** 아래 롤러 중심 */
  D: [0, 1.2] as V2,
  /** 이 뿌리 반지름(골) */
  R_ROOT: 0.425,
  /** 이 끝 반지름 */
  R_TIP: 0.485,
  /** 이 수 */
  TEETH: 20,
  /** 위 롤러 각속도 rad/s (판재 0.1/s ÷ 이 끝 0.485) */
  OMEGA: 0.206186,
  /** 판재 빠르기 /s */
  V: 0.1,
  /** 되돌림 주기 s */
  T: 8,
  /** 판재 길이 */
  BOARD_L: 3.2,
  /** 판재 y 아랫면·윗면 */
  BOARD_Y: [1.685, 1.875] as V2
} as const;

export interface State388 {
  thetaU: number;
  thetaL: number;
  xL: number;
}

/** t(누적 위상, 초) → 자세. 위 롤러만 구동, 나머지는 닫힌 식 */
export function state388(t: number): State388 {
  const thetaU = K388.OMEGA * t;
  const p = (((t % K388.T) + K388.T) % K388.T); // 되돌림용 나머지(음수 안전)
  return { thetaU, thetaL: -thetaU, xL: -2.0 + K388.V * p };
}

/** 이 달린 위 롤러(윤곽 압출 몸통 + 끝면 테 + 노란 돌이 표시). 그룹 name = upperRoller, userData.outline 에 윤곽 */
export function toothedRoller388(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'upperRoller';
  // 윤곽 r(φ) = 0.425 + 0.06·|cos(10φ)| — 이 끝 20(18° 마다), 골은 뾰족. 720 점
  const pts: V2[] = [];
  const N = 720;
  for (let i = 0; i < N; i++) {
    const phi = (i / N) * Math.PI * 2;
    const r = K388.R_ROOT + (K388.R_TIP - K388.R_ROOT) * Math.abs(Math.cos((K388.TEETH / 2) * phi));
    pts.push([r * Math.cos(phi), r * Math.sin(phi)]);
  }
  // 몸통: z −0.25~0.25 압출(놋쇠)
  g.add(mesh(extrude(shapeFrom(pts), 0.5), brass()));
  // 끝면 테: 원판 반지름 0.36, z 0.25~0.256(강철)
  const ringGeo = lathe(rodProfile(0.36, 0.25, 0.256, 0, 0), 48);
  ringGeo.rotateX(Math.PI / 2);
  g.add(mesh(ringGeo, steel()));
  // 돌이 표시: 상자 0.08 × 0.03 × 0.006, 롤러 좌표 (0.30, 0), z 0.256~0.262 — 롤러와 함께 돎
  const mark = mesh(new THREE.BoxGeometry(0.08, 0.03, 0.006), paint(0xf2b619));
  mark.position.set(0.3, 0, 0.259);
  g.add(mark);
  // 검사용 윤곽
  g.userData.outline = pts;
  return g;
}
