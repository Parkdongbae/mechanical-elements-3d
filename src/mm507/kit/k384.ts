// 384 나선 그리는 기구(헬리코그래프) 전용 키트 — 상수·닫힌 식 운동(state384)·팔(띠쇠·나사 축·바퀴)·자취 띠
// 설계표 docs/mm507-sheets/384.md 의 치수·식 그대로(384.md 「키트 추가」 절)
import * as THREE from 'three';
import { brass, bronze, darkSteel, paint, steel } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';

export const K384 = {
  O: [0, 1.7] as [number, number],
  RHO: 0.2,
  PITCH: 0.076,
  R0: 0.4,
  K: 0.076 / (2 * Math.PI * 0.2),
  PSI_MAX: 6 * Math.PI,
  AXLE_Z: -0.047,
  AXLE_LEN: 1.43,
  PERIOD: 22,
  TRACE_Z: -0.2535,
  TRACE_W: 0.016
} as const;
const K = K384;
const DEG = Math.PI / 180;

const gf = (u: number): number => u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);

export interface State384 {
  tc: number;
  psi: number;
  r: number;
  phi: number;
  psiShown: number;
  /** 되돌아오는 중(tc 11 ~ 21) */
  returning: boolean;
}

/** t(초) → 자세. 팔 각 ψ 하나만 시간표(시계 방향 음), 나머지는 기하 */
export function state384(t: number): State384 {
  const tc = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  let psi = 0;
  if (tc < 10) psi = -K.PSI_MAX * gf(tc / 10);
  else if (tc < 11) psi = -K.PSI_MAX;
  else if (tc < 21) psi = -K.PSI_MAX * (1 - gf((tc - 11) / 10));
  const r = K.R0 * Math.exp(K.K * Math.abs(psi));
  const phi = (2 * Math.PI * (r - K.R0)) / K.PITCH;
  return { tc, psi, r, phi, psiShown: tc <= 10 ? psi : -K.PSI_MAX, returning: tc > 11 && tc < 21 };
}

/** 축이 x 인 회전체(프로파일 y 를 +x 로) */
function xLathe(profile: [number, number][], segs = 40): THREE.BufferGeometry {
  const geo = lathe(profile, segs);
  geo.rotateZ(-Math.PI / 2);
  return geo;
}

/** 오른나선(축 x, 반지름 0.035, 피치 0.076, x 0.16 ~ 1.40) */
class Helix extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  getPoint(u: number, target = new THREE.Vector3()): THREE.Vector3 {
    const x = 0.16 + u * 1.24;
    const th = ((x - 0.16) / K.PITCH) * 2 * Math.PI;
    return target.set(x, 0.035 * Math.cos(th), 0.035 * Math.sin(th));
  }
}

/** 팔 그룹(원점 = 바늘 축, +x 가 팔 방향): 띠쇠 · 나사 축 · 나사산 · 바퀴 그룹. 바퀴 그룹 `wheelG` 는 position.x = r, rotation.x = φ 로 쓴다 */
export function arm384(): { arm: THREE.Group; wheelG: THREE.Group } {
  const arm = new THREE.Group();
  arm.name = 'armGroup';

  // 띠쇠: 눈 원환(안 0.026 바깥 0.07, z ±0.025) + 막대(x 0.05 ~ 0.16, 두께는 0.001 얇게 — 같은 면 겹침 방지)
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, 0.07, 0, Math.PI * 2, false);
  const eye = new THREE.Path();
  eye.absarc(0, 0, 0.026, 0, Math.PI * 2, true);
  ringShape.holes.push(eye);
  const ring = new THREE.ExtrudeGeometry(ringShape, { depth: 0.05, bevelEnabled: false, curveSegments: 40 });
  ring.translate(0, 0, -0.025);
  const bar = new THREE.BoxGeometry(0.11, 0.07, 0.048);
  bar.translate(0.105, 0, 0);
  const strap = mesh(merge([ring, bar]), steel());
  strap.name = 'strap';
  arm.add(strap);

  // 나사 축: 원기둥 반지름 0.035, x 0.12 ~ 1.43
  const axle = mesh(xLathe(rodProfile(0.035, 0.12, K.AXLE_LEN, 0, 0.002), 40), steel());
  axle.name = 'axle';
  arm.add(axle);

  // 나사산 표시: 오른나선 관(반지름 0.005)
  const thread = mesh(new THREE.TubeGeometry(new Helix(), 16 * 25 * 4, 0.005, 6, false), darkSteel());
  thread.name = 'axleThread';
  arm.add(thread);

  // 바퀴 그룹(회전축 x)
  const wheelG = new THREE.Group();
  wheelG.name = 'wheelGroup';
  const parts: THREE.BufferGeometry[] = [xLathe(tubeProfile(0.036, 0.19, -0.025, 0.025), 64)];
  for (let k = 0; k < 48; k++) {
    const tooth = new THREE.BoxGeometry(0.048, 0.012, 0.012);
    tooth.translate(0, 0.194, 0);
    tooth.rotateX(k * 7.5 * DEG);
    parts.push(tooth);
  }
  const wheel = mesh(merge(parts), brass());
  wheel.name = 'wheel';
  wheelG.add(wheel);

  const hub = mesh(xLathe(tubeProfile(0.036, 0.06, 0.023, 0.135), 40), bronze());
  hub.name = 'wheelHub';
  wheelG.add(hub);

  // 빨간 점(양쪽 면, 반지름 0.13) — 도는 것이 보이게
  const dotMat = paint(0xc8553d);
  for (const [nm, x] of [['wheelDotIn', -0.0265], ['wheelDotOut', 0.0265]] as const) {
    const dot = mesh(new THREE.BoxGeometry(0.004, 0.03, 0.03), dotMat);
    dot.name = nm;
    dot.position.set(x, 0.13, 0);
    wheelG.add(dot);
  }
  arm.add(wheelG);
  return { arm, wheelG };
}

// ── 자취 띠 ──
const MAX_PTS = Math.ceil(K.PSI_MAX / DEG) + 2;

/** 자취 띠 위치 버퍼를 ψ_shown(0 또는 음수)까지 다시 채운다. 마지막 점은 정확히 ψ_shown(바퀴 닿는 점) */
export function fillTrace384(geo: THREE.BufferGeometry, psiShown: number): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const sMax = Math.min(K.PSI_MAX, Math.abs(psiShown));
  const n = sMax < 1e-6 ? 0 : Math.min(MAX_PTS, Math.ceil(sMax / DEG - 1e-9) + 1);
  const hw = K.TRACE_W / 2;
  for (let i = 0; i < n; i++) {
    const s = Math.min(sMax, i * DEG);
    const r = K.R0 * Math.exp(K.K * s);
    const c = Math.cos(s);
    const sn = Math.sin(s);
    const cx = r * c;
    const cy = K.O[1] - r * sn;
    let tx = K.K * c - sn;
    let ty = -K.K * sn - c;
    const l = Math.hypot(tx, ty);
    tx /= l;
    ty /= l;
    // 법선 = (−ty, tx)
    pos.setXYZ(2 * i, cx - ty * hw, cy + tx * hw, K.TRACE_Z);
    pos.setXYZ(2 * i + 1, cx + ty * hw, cy - tx * hw, K.TRACE_Z);
  }
  pos.needsUpdate = true;
  geo.setDrawRange(0, Math.max(0, n - 1) * 6);
}

/** 자취 띠 기하(가장 긴 길이를 미리 잡아 두고 drawRange 로 보인다). psiShown 까지 채워 돌려준다 */
export function trace384(psiShown: number): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(MAX_PTS * 2 * 3), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  const nor = new Float32Array(MAX_PTS * 2 * 3);
  for (let i = 0; i < MAX_PTS * 2; i++) nor[3 * i + 2] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  const idx: number[] = [];
  for (let i = 0; i < MAX_PTS - 1; i++) {
    const a = 2 * i;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geo.setIndex(idx);
  fillTrace384(geo, psiShown);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, K.O[1], K.TRACE_Z), 2);
  return geo;
}
