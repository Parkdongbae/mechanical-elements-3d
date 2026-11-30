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
  PERIOD: 16,
  TURNS: 3
} as const;

/** 구동 표의 크랭크 각 θ(t): 0~1 쉼 · 1~13 세 바퀴 정회전 · 13~16 거꾸로 세 바퀴 */
export function theta380(t: number): number {
  const u = ((t % K380.PERIOD) + K380.PERIOD) % K380.PERIOD;
  if (u < 1) return 0;
  if (u < 13) return (6 * Math.PI * (u - 1)) / 12;
  const x = (u - 13) / 3;
  const s = x * x * (3 - 2 * x);
  return 6 * Math.PI * (1 - s);
}

export interface State380 {
  theta: number; // 크랭크 강
  psi: number; // 나사·날개 각 = θ/2
  dy: number; // 나사·드릴 함께 내려오는 양
  depth: number; // 날이 공작물 구멍에 들어간 깊이
  drilling: boolean; // 1~13 초(이송 구간)
}

/** t(초) → 자세. ψ = θ/2, Δy = −FEED_K·θ */
export function state380(t: number): State380 {
  const theta = theta380(t);
  const u = ((t % K380.PERIOD) + K380.PERIOD) % K380.PERIOD;
  const dy = -K380.FEED_K * theta;
  return {
    theta,
    psi: theta / 2,
    dy,
    depth: Math.max(0, -dy - (K380.TIP_Y0 - K380.WORK_TOP)),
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
