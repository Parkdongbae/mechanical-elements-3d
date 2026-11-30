// 380 휴대용 클램프 드릴 전용 키트 — 상수 K380, 크랭크 각 시간표(theta380), 자세(state380),
// C 자 틀(frame380), 오른나사 나사산 관(threadHelix380). 설계표 docs/mm507-sheets/380.md 의 치수·식 그대로.
import * as THREE from 'three';
import { castIron, steel } from '../../models/materials';
import { circlePath, extrude, merge, mesh, shapeFrom, TAU } from '../../models/parts/geom';

export const K380 = {
  XA: 0.3, // 축선 x
  ZC: 0.27, // 도는 부품 축 z
  CRANK_R: 0.47, // 크랭크 반지름(전시 깊이 한계로 판화보다 짧게)
  PITCH: 0.08, // 나사 피치
  FEED_K: 0.0063662, // 크랭크 1 rad 당 이송(한 바퀴에 0.04)
  TIP_Y0: 0.705, // 날 끝 로컬 y
  WORK_TOP: 0.66, // 공작물 윗면
  PERIOD: 15,
  TURNS: 3
} as const;

const ss = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 날 끝이 공작물 윗면에 닿기까지 나사가 돌 각: 틈 0.045 = 피치·ψ/2π */
export const PSI_APPROACH380 = (2 * Math.PI * (K380.TIP_Y0 - K380.WORK_TOP)) / K380.PITCH;

/** 시간표(주기 15 초): 0~3 크랭크 멈춤, 날개 손잡이(나사)만 돌아 드릴이 내려와 날 끝이 윗면에 닿음 ·
 *  3~12 크랭크 세 바퀴 + 나사 두 바퀴 더(ψ = ψ닿음 + θ/3, 날이 0.08 파고듦) · 12~15 크랭크 멈춤, 나사 거꾸로 */
export function theta380(t: number): number {
  const u = ((t % K380.PERIOD) + K380.PERIOD) % K380.PERIOD;
  if (u < 3) return 0;
  if (u < 12) return 6 * Math.PI * ss((u - 3) / 9);
  return 6 * Math.PI;
}

export interface State380 {
  theta: number; // 크랭크 각
  psi: number; // 나사·날개 각(위에서 보아 시계 +)
  dy: number; // 나사·드릴 함께 내려오는 양(−) = −PITCH·ψ/2π
  depth: number; // 날 끝이 공작물 윗면 아래로 들어간 깊이
  hole: number; // 공작물에 남은 구멍 깊이(뚫기 끝나면 유지)
  phase: 0 | 1 | 2; // 0 이송 나사로 다가감 · 1 크랭크로 뚫는 중 · 2 이송 나사로 물러남
  drilling: boolean; // 3~12 초(크랭크 구간)
}

/** t(초) → 자세. Δy = −PITCH·ψ/2π */
export function state380(t: number): State380 {
  const u = ((t % K380.PERIOD) + K380.PERIOD) % K380.PERIOD;
  const theta = theta380(t);
  let psi: number;
  if (u < 3) psi = PSI_APPROACH380 * ss(u / 3);
  else if (u < 12) psi = PSI_APPROACH380 + theta / 3;
  else psi = (PSI_APPROACH380 + 2 * Math.PI) * (1 - ss((u - 12) / 3));
  const dy = -(K380.PITCH * psi) / (2 * Math.PI);
  const depth = Math.max(0, -dy - (K380.TIP_Y0 - K380.WORK_TOP));
  return {
    theta,
    psi,
    dy,
    depth,
    hole: u < 12 ? depth : 0.08,
    phase: u < 3 ? 0 : u < 12 ? 1 : 2,
    drilling: u >= 3 && u < 12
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

/** C 자 틀(등·위 팔·아래 팔·뒤판 팔 둘 = frame) + 암나사 덩이(nutBoss) + 받침 덩이(anvil) — 고정 */
export function frame380(): THREE.Group {
  const g = named(new THREE.Group(), 'frame380');
  const frame = named(
    mesh(
      merge([
        box(-0.82, -0.46, 0.26, 1.82, 0.2, 0.34), // 등
        box(-0.82, 0.12, 1.48, 1.82, 0.2, 0.34), // 위 팔
        box(-0.82, 0.48, 0.26, 0.46, 0.2, 0.34), // 아래 팔
        box(-0.79, -0.49, 1.55, 1.75, -0.3, 0.2), // 뒤판 팔(위)
        box(-0.79, -0.49, 0.3, 0.45, -0.3, 0.2) // 뒤판 팔(아래)
      ]),
      castIron()
    ),
    'frame'
  );
  // 암나사 덩이: 세로 암나사 구멍(반지름 0.07, 축 x 0.30 · z 0.27) 뚫린 상자
  const shape = shapeFrom([
    [0.12, 0.18],
    [0.48, 0.18],
    [0.48, 0.36],
    [0.12, 0.36]
  ]);
  shape.holes.push(circlePath(0.3, 0.27, 0.07));
  const nutGeo = extrude(shape, 0.34, 0.003, 32); // (x, z평면) 모양 — z −0.17~0.17
  nutGeo.rotateX(Math.PI / 2); // 세로로 눕힘: y −0.17~0.17, z 0.18~0.36
  nutGeo.translate(0, 1.65, 0); // y 1.48~1.82
  const nutBoss = named(mesh(nutGeo, castIron()), 'nutBoss');
  const anvil = named(mesh(box(0.12, 0.48, 0.46, 0.56, 0.14, 0.4), castIron()), 'anvil');
  g.add(frame, nutBoss, anvil);
  return g;
}

/** 나사산 중심선(오른나사): (r cos φ, y0 + pitch·φ/2π, −r sin φ), φ = 0…2π·턴수 */
class HelixCurve380 extends THREE.Curve<THREE.Vector3> {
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

/** 나사산: 나선 관(관 반지름 0.008) — r = 중심선 반지름(0.062), y0→y1, 피치 pitch */
export function threadHelix380(r: number, y0: number, y1: number, pitch: number): THREE.Mesh {
  const turns = (y1 - y0) / pitch;
  const curve = new HelixCurve380(r, y0, pitch, turns);
  return mesh(new THREE.TubeGeometry(curve, Math.ceil(turns * 48), 0.008, 12, false), steel());
}
