// 368 원통에 나선 긋기 전용 키트 — 상수·닫힌 식 운동(state368)·세로 랙·나선 자취 관·선반 묶음
// 설계표 docs/mm507-sheets/368.md 의 치수·식 그대로(368.md 「키트 추가」 절). 베벨 기어는 k200 의 bevel200 을 가져다 쓴다(읽기만).
import * as THREE from 'three';
import { castIron, paint, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

export const K368 = {
  ZC: 0.2,
  X_CYL: -0.6,
  R_CYL: 0.4,
  Y_SHAFT: 2.14,
  M_BEVEL: 0.036,
  NV: 20,
  NH: 12,
  DELTA_V: 1.030377,
  DELTA_H: 0.54042,
  FR_V_POS: [-0.384, 2.14, 0.2] as [number, number, number],
  FR_H_POS: [-0.6, 1.78, 0.2] as [number, number, number],
  R_SPUR: 0.2,
  M_SPUR: 0.025,
  PITCH: 0.753982,
  TH_MAX: 4.5,
  Y0: 0.45,
  PHI_C: 0.612611,
  X_TIP: -0.272739,
  Z_TIP: 0.43,
  PERIOD: 16,
  R_TRACE: 0.403,
  Z_RACK: 0.43 // 랙 그룹 원점 z = 바늘 팔 가운데
} as const;
const K = K368;

const smooth = (x: number): number => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

/** 원통 각(세계 +Y 둘레) — 베벨 위상 식 σ = −1 */
export const phi368 = (theta: number): number => -(5 / 3) * (theta + Math.PI / 2) - Math.PI / 12;

export interface State368 {
  theta: number;
  yB: number;
  Phi: number;
  /** 그린 비율 0~1 */
  drawn: number;
  opacity: number;
  /** 1 ~ 10 초(그리는 중) */
  drawing: boolean;
  /** 12.5 ~ 15.5 초(되돌리는 중) */
  returning: boolean;
}

/** t(초) → 자세. 크랭크 각 θ 만 시간표, 나머지는 기하 */
export function state368(t: number): State368 {
  const u = ((t % K.PERIOD) + K.PERIOD) % K.PERIOD;
  let theta = 0;
  let drawn = 0;
  let opacity = 1;
  if (u < 1) {
    theta = 0;
  } else if (u < 10) {
    theta = (K.TH_MAX * (u - 1)) / 9;
    drawn = theta / K.TH_MAX;
  } else if (u < 12.5) {
    theta = K.TH_MAX;
    drawn = 1;
    if (u >= 11.5) opacity = 1 - (u - 11.5);
  } else if (u < 15.5) {
    theta = K.TH_MAX * (1 - smooth((u - 12.5) / 3));
    drawn = 0;
    opacity = 0;
  } else {
    theta = 0;
    opacity = 0;
  }
  return {
    theta,
    yB: K.Y0 + K.R_SPUR * theta,
    Phi: phi368(theta),
    drawn,
    opacity,
    drawing: u >= 1 && u < 10,
    returning: u >= 12.5 && u < 15.5
  };
}

// ── 지오메트리 도우미 ──
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
};

/** xz 평면 윤곽(바깥 사각 + 구멍들)을 y0 ~ y1 로 세운 판. 점은 [x, z] */
function slab(outer: [number, number, number, number], holes: THREE.Path[], y0: number, y1: number): THREE.BufferGeometry {
  const [xa, xb, za, zb] = outer;
  const s = new THREE.Shape();
  s.moveTo(xa, za);
  s.lineTo(xb, za);
  s.lineTo(xb, zb);
  s.lineTo(xa, zb);
  s.closePath();
  s.holes.push(...holes);
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 40 });
  g.rotateX(Math.PI / 2); // (x, s, e) → (x, −e, s): 깊이가 아래(−y)로
  g.translate(0, y1, 0);
  return g;
}

const rectHole = (xa: number, xb: number, za: number, zb: number): THREE.Path => {
  const p = new THREE.Path();
  p.moveTo(xa, za);
  p.lineTo(xa, zb);
  p.lineTo(xb, zb);
  p.lineTo(xb, za);
  p.closePath();
  return p;
};

/** 받침 쇠: 직각삼각형 판(두께 x0 ~ x1 방향) — 꼭짓점 (z −0.30, y 1.52) (z 0.30, y 1.52) (z −0.30, y 0.92) */
function bracket(xNear: number, dir: 1 | -1): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.3, 1.52);
  s.lineTo(0.3, 1.52);
  s.lineTo(-0.3, 0.92);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false });
  g.rotateY(-Math.PI / 2); // 모양 x → 세계 z, 깊이 → −x
  g.translate(xNear + (dir === 1 ? 0.06 : 0), 0, 0);
  return g;
}

/** 선반 묶음: 선반(구멍 둘) · 받침 쇠 둘 · 축받이 둘 · 랙 안내 틀 */
export function shelf368(): THREE.Group {
  const g = new THREE.Group();
  const board = mesh(
    slab(
      [-1.15, 1.15, -0.3, 0.62],
      [(() => {
        const p = new THREE.Path();
        p.absarc(K.X_CYL, K.ZC, 0.034, 0, Math.PI * 2, true);
        return p;
      })(), rectHole(0.31, 0.49, 0.36, 0.49)],
      1.52,
      1.62
    ),
    wood(0x9a6a40)
  );
  board.name = 'shelf';
  g.add(board);

  const br = mesh(merge([bracket(-1.12, 1), bracket(1.06, 1)]), castIron());
  br.name = 'shelfBracket';
  g.add(br);

  // 축받이: 기둥 + 위 보스 관(안 0.032 · 바깥 0.07, 길이는 기둥 폭보다 앞뒤 0.002 길게)
  const ped: THREE.BufferGeometry[] = [];
  for (const [x0, x1] of [[-0.22, -0.14], [0.82, 0.9]] as const) {
    ped.push(box(x0, x1, 1.62, 2.1, 0.14, 0.26));
    const r = new THREE.Shape();
    r.absarc(0, 0, 0.07, 0, Math.PI * 2, false);
    const h = new THREE.Path();
    h.absarc(0, 0, 0.032, 0, Math.PI * 2, true);
    r.holes.push(h);
    const tg = new THREE.ExtrudeGeometry(r, { depth: x1 - x0 + 0.004, bevelEnabled: false, curveSegments: 36 });
    tg.rotateY(Math.PI / 2); // 깊이 → +x
    tg.translate(x0 - 0.002, K.Y_SHAFT, K.ZC);
    ped.push(tg);
  }
  const pedestal = mesh(merge(ped), castIron());
  pedestal.name = 'pedestal';
  g.add(pedestal);

  // 랙 안내: 선반 위 네모 틀(바깥 x .28~.52 · z .33~.52, 안 x .31~.49 · z .36~.49), 높이 1.62 ~ 1.82
  const guide = mesh(slab([0.28, 0.52, 0.33, 0.52], [rectHole(0.31, 0.49, 0.36, 0.49)], 1.62, 1.82), castIron());
  guide.name = 'rackGuide';
  g.add(guide);
  return g;
}

/** 세로 랙 묶음(그룹 원점 = 바늘 팔 가운데 (0.40, y_b, 0.43)): 몸통 + 이 14(`rack`), 팔(`markerArm`)·바늘(`marker`) 자식 */
export function rack368(): THREE.Group {
  const grp = new THREE.Group();
  grp.name = 'rackGroup';
  const zL = (z: number): number => z - K.Z_RACK; // 세계 z → 그룹 로컬 z
  const body = box(-0.08, 0.08, -0.03, 1.77, zL(0.43125), zL(0.48));
  const pitch = Math.PI * K.M_SPUR;
  const parts: THREE.BufferGeometry[] = [body];
  const zRoot = zL(0.43125 + 0.002); // 몸통 속으로 조금 묻음
  const zTip = zL(0.375);
  const hw0 = 0.047 / 2;
  const hw1 = 0.016 / 2;
  for (let k = -13; k <= 0; k++) {
    const yc = 1.69 + (k + 0.5) * pitch;
    const s = new THREE.Shape();
    // 모양 좌표 (−z, y) — 아래에서 rotateY(π/2) 로 깊이를 x 로
    s.moveTo(-zRoot, yc - hw0);
    s.lineTo(-zTip, yc - hw1);
    s.lineTo(-zTip, yc + hw1);
    s.lineTo(-zRoot, yc + hw0);
    s.closePath();
    const tg = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false });
    tg.rotateY(Math.PI / 2); // (a, y, e) → (e, y, −a): 깊이 → +x, 모양 x → −z 의 부호 되돌림
    tg.translate(-0.08, 0, 0);
    parts.push(tg);
  }
  const rack = mesh(merge(parts), steel({ roughness: 0.28 }));
  rack.name = 'rack';
  grp.add(rack);

  const arm = mesh(box(-0.21 - 0.4, 0.32 - 0.4, -0.03, 0.03, zL(0.41), zL(0.45)), steel());
  arm.name = 'markerArm';
  grp.add(arm);

  // 바늘: 원뿔 축 x, 밑 반지름 0.02 (x −0.208, 팔 속에 조금 묻음) → 끝 x_tip
  const len = -0.208 - K.X_TIP;
  const cone = new THREE.ConeGeometry(0.02, len, 32);
  cone.rotateZ(Math.PI / 2); // rotateZ(+π/2) 는 +y → −x : 끝(원래 +y)이 −x 쪽, 밑이 +x 쪽
  cone.translate((-0.208 + K.X_TIP) / 2 - 0.4, 0, zL(K.Z_TIP));
  const marker = mesh(cone, paint(0xc8553d));
  marker.name = 'marker';
  grp.add(marker);
  return grp;
}

/** 원통 로컬 나선 관(300 걸음, drawRange 로 그린 만큼만 보임). 반환 메시의 userData.tubular = 걸음 수, radial = 8 */
export function spiralTrace368(): THREE.Mesh {
  const N = 300;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) {
    const th = (K.TH_MAX * i) / N;
    const a = K.PHI_C + phi368(th);
    pts.push(new THREE.Vector3(K.R_TRACE * Math.cos(a), K.Y0 + K.R_SPUR * th, K.R_TRACE * Math.sin(a)));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const geo = new THREE.TubeGeometry(curve, N, 0.013, 8, false);
  const mat = paint(0x1f5fe0);
  mat.transparent = true;
  const m = mesh(geo, mat);
  m.name = 'spiralTrace';
  m.userData.tubular = N;
  m.userData.radial = 8;
  return m;
}
