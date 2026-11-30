// 379 휴대용 클램프 드릴 전용 키트 — 상수 K379, 크랭크 각 시간표(theta379), 자세(state379),
// C 자 틀(frame379), 오른나사 나사산 관(threadHelix379). 설계표 docs/mm507-sheets/379.md 의 치수·식 그대로.
import * as THREE from 'three';
import { castIron, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, TAU } from '../../models/parts/geom';

export const K379 = {
  XA: 0.28, // 축선 x(드릴 축·나사·받침판 한 세로선)
  ZC: 0.27, // 도는 부품 축 z
  CRANK_R: 0.47, // 크랭크 반지름(전시 깊이 한계로 판화보다 짧게)
  PITCH: 0.08, // 나사 피치
  FEED_K: 0.0063662, // 크랭크 1 rad 당 이송(한 바퀴에 0.04)
  TIP_Y: 1.37, // 드릴 날 끝 y(고정)
  WORK_TOP0: 1.33, // 공작물 윗면(Δy 0 일 때)
  PAD_TOP0: 1.21, // 받침판 윗면(Δy 0 일 때)
  PERIOD: 16,
  TURNS: 3
} as const;

/** 구동 표의 크랭크 각 θ(t): 0~1 쉼 · 1~13 세 바퀴 정회전 · 13~16 거꾸로 세 바퀴 */
export function theta379(t: number): number {
  const u = ((t % K379.PERIOD) + K379.PERIOD) % K379.PERIOD;
  if (u < 1) return 0;
  if (u < 13) return (6 * Math.PI * (u - 1)) / 12;
  const x = (u - 13) / 3;
  const s = x * x * (3 - 2 * x);
  return 6 * Math.PI * (1 - s);
}

export interface State379 {
  theta: number; // 크랭크 각
  psi: number; // 나사 각 = θ/2(위에서 보아 반시계)
  dy: number; // 나사·받침판·공작물이 함께 오르는 양
  depth: number; // 날이 공작물 구멍에 들어간 깊이(> 0 일 때만)
  drilling: boolean; // 1~13 초(이송 구간)
}

/** t(초) → 자세. ψ = θ/2, Δy = FEED_K·θ */
export function state379(t: number): State379 {
  const theta = theta379(t);
  const u = ((t % K379.PERIOD) + K379.PERIOD) % K379.PERIOD;
  const dy = K379.FEED_K * theta;
  return {
    theta,
    psi: theta / 2,
    dy,
    depth: Math.max(0, dy - (K379.TIP_Y - K379.WORK_TOP0)),
    drilling: u >= 1 && u < 13
  };
}

function box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return b;
}

function named<T extends THREE.Object3D>(o: T, name: string): T {
  o.name = name;
  return o;
}

/** 세로 구멍 뚫린 판: (x,z) 평면 윤곽에 구멍(중심 hx,hz, 반지름 hr) → 압출해 y0~y1 로 눕힘(구멍은 세로 관통) */
function slabWithHole(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  hx: number,
  hz: number,
  hr: number,
  y0: number,
  y1: number
): THREE.BufferGeometry {
  const shape = shapeFrom([
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1]
  ]);
  shape.holes.push(circlePath(hx, hz, hr));
  const geo = extrude(shape, y1 - y0, 0.003, 32);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, (y0 + y1) / 2, 0);
  return geo;
}

/** C 자 틀(등·위 팔·아래 팔·뒤판 팔 둘 = frame, 아래 팔에 암나사 구멍 0.05) + 축받이(bearingBox, 구멍 0.037) — 고정 */
export function frame379(): THREE.Group {
  const g = named(new THREE.Group(), 'frame379');
  const frame = named(
    mesh(
      merge([
        box(-0.65, -0.35, 0.78, 2.12, 0.2, 0.34), // 등
        box(-0.65, 0.1, 1.86, 2.12, 0.2, 0.34), // 위 팔
        box(-0.62, -0.38, 1.9, 2.05, -0.3, 0.2), // 뒤판 팔(위)
        box(-0.62, -0.38, 0.85, 1.0, -0.3, 0.2), // 뒤판 팔(아래)
        slabWithHole(-0.65, 0.54, 0.2, 0.34, K379.XA, K379.ZC, 0.05, 0.78, 1.05) // 아래 팔(암나사 구멍)
      ]),
      castIron()
    ),
    'frame'
  );
  const bearingBox = named(
    mesh(slabWithHole(0.1, 0.46, 0.18, 0.36, K379.XA, K379.ZC, 0.037, 1.77, 2.15), castIron()),
    'bearingBox'
  );
  g.add(frame, bearingBox);
  return g;
}

/** 나사산 중심선(오른나사): (r cos φ, y0 + pitch·φ/2π, −r sin φ), φ = 0…2π·턴수 */
class HelixCurve379 extends THREE.Curve<THREE.Vector3> {
  constructor(
    private readonly r: number,
    private readonly y0: number,
    private readonly pitch: number,
    private readonly turns: number
  ) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const phi = t * TAU * this.turns;
    return target.set(this.r * Math.cos(phi), this.y0 + (this.pitch * phi) / TAU, -this.r * Math.sin(phi));
  }
}

/** 나사산: 나선 관(관 반지름 0.008) — r = 중심선 반지름, y0→y1, 피치 pitch(오른나사) */
export function threadHelix379(r: number, y0: number, y1: number, pitch: number): THREE.Mesh {
  const turns = (y1 - y0) / pitch;
  const curve = new HelixCurve379(r, y0, pitch, turns);
  return mesh(new THREE.TubeGeometry(curve, Math.ceil(turns * 48), 0.008, 12, false), steel());
}
