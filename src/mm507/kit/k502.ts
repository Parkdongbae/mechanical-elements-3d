// 502 주전 기어열(에피사이클) 키트 — 모듈 0.0324 평기어(하얀 줄)와 팔 각 하나로 정해지는 상태 식.
// 설계표 docs/mm507-sheets/502.md
import * as THREE from 'three';
import { paint } from '../../models/materials';
import { circlePts, loft, mesh, type V2 } from '../../models/parts/geom';
import { involuteOutline } from '../../models/parts/gears';
import { setMM } from './mm';

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/** 502 한 시각의 자세 — 팔 각 φ 하나에서 다 나온다(설계표 동작 절) */
export interface State502 {
  /** 팔 C 각 */
  phi: number;
  /** F·E 팔 안 각 */
  eps: number;
  /** D 팔 안 각 */
  delta: number;
  /** B 팔 안 각 */
  beta: number;
  /** 바닥에서 본 바퀴 수(E·F 40/17, D −240/289, B −274/255) — notes 검사용 */
  turnsFE: number;
  turnsD: number;
  turnsB: number;
}

/** 팔 각 φ = 36°·t 에서 기어 자세를 정확히 계산한다(결정적 — 거꾸로·오래 돌려도 물림이 어긋나지 않음) */
export function state502(t: number): State502 {
  const phi = 36 * DEG * t;
  const eps = (23 / 17) * phi;
  const delta = -(529 / 289) * phi;
  const beta = 12 * DEG - (529 / 255) * phi;
  return {
    phi,
    eps,
    delta,
    beta,
    turnsFE: ((40 / 17) * phi) / TAU,
    turnsD: ((-240 / 289) * phi) / TAU,
    turnsB: ((-274 / 255) * phi) / TAU
  };
}

/** 모듈 0.030 치수에 곱하는 xy 배율(팔이 쓰는 원이 판 높이를 채우게) */
export const K502 = 1.08;
/** 실제 모듈 */
export const M502 = 0.03 * K502;

/** 고리 바퀴의 창(부채꼴 구멍) 하나의 점들: 반지름 r0~r1, 가운데 각 mid, 양옆 살대의 반폭 w */
function windowPts(r0: number, r1: number, mid: number, half: number, w: number): V2[] {
  const out: V2[] = [];
  const a1 = half - Math.asin(w / r1);
  const a0 = half - Math.asin(w / r0);
  for (let k = 0; k <= 16; k++) {
    const a = mid - a1 + (2 * a1 * k) / 16;
    out.push([r1 * Math.cos(a), r1 * Math.sin(a)]);
  }
  for (let k = 0; k <= 8; k++) {
    const a = mid + a0 - (2 * a0 * k) / 8;
    out.push([r0 * Math.cos(a), r0 * Math.sin(a)]);
  }
  return out;
}

/**
 * 모듈 0.0324(0.030×K502)·폭 0.09 인 칠한 평기어 + 이 하나의 끝까지 이어진 하얀 줄(회전수를 셈).
 * hole·lineFrom 은 K502 를 곱하기 전의 치수. lineFrom = 줄의 안쪽 끝 반지름(기본 hole + 0.030, A 는 0.10).
 * windows = 뚫린 창의 수(E 만 5 — 불투명한 채로 뒤의 F 가 보이게). 하얀 줄은 살대 위에 놓인다.
 * 돌려주는 그룹의 원점이 기어의 가운데, 이 0 의 가운데는 로컬 각 180°/teeth(meshAngle 기준과 같음).
 */
export function gear502(teeth: number, hole: number, color: number, windows = 0, lineFrom?: number): THREE.Group {
  const rp = (teeth * M502) / 2;
  const ra = rp + M502;
  const rf = rp - 1.25 * M502;
  const bore = hole * K502;
  const mat = paint(color);
  const holes: V2[][] = [circlePts(bore, 48)];
  for (let i = 0; i < windows; i++) {
    const half = Math.PI / windows;
    holes.push(windowPts(bore + 0.04, rf - 0.026, Math.PI / teeth + (2 * i + 1) * half, half, 0.026));
  }
  const g = new THREE.Group();
  g.add(
    mesh(
      loft(
        involuteOutline(teeth, ra, rf, Math.PI / teeth),
        holes,
        [
          { z: -0.045, s: 1, hs: 1 },
          { z: 0.045, s: 1, hs: 1 }
        ]
      ),
      mat
    )
  );
  // 하얀 줄: 이뿌리 안쪽은 굵게(폭 0.034), 이 위는 이끝보다 좁게(폭 0.016). 이 0 의 가운데 각
  const from = (lineFrom ?? hole + 0.03) * K502;
  const bar = (r0: number, r1: number, w: number, z1: number): void => {
    const b = new THREE.BoxGeometry(r1 - r0, w, z1 - 0.043);
    b.translate((r0 + r1) / 2, 0, (z1 + 0.043) / 2);
    b.rotateZ(Math.PI / teeth);
    g.add(mesh(b, paint(0xffffff)));
  };
  bar(from, rf - 0.004, 0.034, 0.049);
  bar(rf - 0.02, ra - 0.008, 0.016, 0.048);
  setMM(g, { kind: 'gear', fn: 'spurGear', teeth, module: M502, internal: false, rp, ra, rf, width: 0.09, axis: 'z' }); // 검사 표식
  return g;
}
