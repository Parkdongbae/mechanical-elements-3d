// 378 진자 톱 전용 키트 — 상수·닫힌 식(state378)·톱 틀·통나무·홈 윤곽·세발 틀·문 틀·진자·연결 막대
// 설계표 docs/mm507-sheets/378.md 의 치수·식 그대로. 층(z): 틀·도르래·가로대·톱 0.22~0.38 / 진자 0.40~0.48 / 연결 막대 0.50~0.54 / 통나무 −0.10~0.70
import * as THREE from 'three';
import { brass, darkSteel, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, shapeFrom, tubeProfile, type V2 } from '../../models/parts/geom';
import { zExt, zRod, zTube } from './k336';

export const K378 = {
  P0: [-1.4, 2.7] as V2,
  AMP: 0.139626,
  T: 3.0,
  RC: 1.55,
  LB: 2.05,
  ROD: 1.219262,
  YS: 1.0,
  UX: -0.54,
  XG: 0.35,
  LOG_C: [0.35, 0.48] as V2,
  LOG_R: 0.3,
  KERF_Y: 0.6,
  ROLLER_R: 0.05,
  PULLEY_R: 0.13, // 설계표 0.147619 는 검사기 V 홈 모형(줄 중심 = 림 + 0.003)과 맞지 않아 0.13 으로(줄 중심 0.13 이 홈 입구에 앉음)
  ROPE_C: 0.13
};

export interface State378 {
  theta: number;
  C: V2;
  S: V2;
  Xs: number;
  d: number;
}

/** t(초) → 자세. θ 만 시간표, 나머지는 슬라이더-크랭크 닫힌 식 */
export function state378(t: number): State378 {
  const theta = K378.AMP * Math.sin((2 * Math.PI * t) / K378.T);
  const C: V2 = [K378.P0[0] + K378.RC * Math.sin(theta), K378.P0[1] - K378.RC * Math.cos(theta)];
  const dy = K378.YS - C[1];
  const sx = C[0] + Math.sqrt(K378.ROD * K378.ROD - dy * dy);
  const Xs = sx - K378.UX;
  return { theta, C, S: [sx, K378.YS], Xs, d: Xs - K378.XG };
}

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
};

/** xy 면의 기울어진 막대(폭 w, 양 끝은 수평으로 잘림) — (x0,y0) → (x1,y1), 깊이 z0~z1 */
const slant = (x0: number, y0: number, x1: number, y1: number, w: number, z0: number, z1: number): THREE.BufferGeometry => {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const hw = w / 2 / (Math.abs(y1 - y0) / len);
  return zExt(shapeFrom([[x0 - hw, y0], [x0 + hw, y0], [x1 + hw, y1], [x1 - hw, y1]]), z0, z1);
};

/** 세발 틀 — 꼭대기 원판 + 앞다리 둘 + 뒷다리 + 발판 셋 (한 메시) */
export function tripod378(): THREE.BufferGeometry {
  const [px, py] = K378.P0;
  const geos: THREE.BufferGeometry[] = [zRod(0.09, 0.26, 0.34, 0, 0, 48)];
  geos[0]!.translate(px, py, 0);
  // 앞다리: 선 끝은 발판(y 0.18~0.22) 안 y 0.20 에 묻고, 앞뒤 면은 원판보다 0.002 안쪽(같은 자리 면 방지)
  for (const fx of [-1.9, -1.0]) {
    const xb = px + ((fx - px) * (py - 0.2)) / (py - 0.18);
    geos.push(slant(px, py, xb, 0.2, 0.06, 0.262, 0.338));
    geos.push(box(fx - 0.06, fx + 0.06, 0.18, 0.22, 0.24, 0.36));
  }
  // 뒷다리: (px, py, 0.30) → (px, 0.20, −0.22)
  const top = new THREE.Vector3(px, py, 0.3);
  const bot = new THREE.Vector3(px, 0.2, -0.22);
  const dir = top.clone().sub(bot);
  const leg = new THREE.BoxGeometry(0.06, dir.length(), 0.06);
  leg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  leg.translate((top.x + bot.x) / 2, (top.y + bot.y) / 2, (top.z + bot.z) / 2);
  geos.push(leg, box(px - 0.06, px + 0.06, 0.18, 0.22, -0.28, -0.16));
  return merge(geos);
}

/** 문 모양 틀 — 기둥 둘·위 가로대·발 둘·버팀 넷 (한 메시) */
export function gantry378(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [
    box(-0.83, -0.75, 0.24, 1.98, 0.22, 0.38),
    box(1.45, 1.53, 0.24, 1.98, 0.22, 0.38),
    box(-0.83, 1.53, 1.98, 2.08, 0.22, 0.38),
    box(-0.93, -0.65, 0.18, 0.24, 0.1, 0.5),
    box(1.35, 1.63, 0.18, 0.24, 0.1, 0.5)
  ];
  const brace = (x0: number, y0: number, x1: number, y1: number): THREE.BufferGeometry => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const g = new THREE.BoxGeometry(0.04, len, 0.06);
    g.rotateZ(Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0.3);
    return g;
  };
  geos.push(brace(-0.83, 0.48, -0.92, 0.24), brace(-0.75, 0.48, -0.66, 0.24), brace(1.45, 0.48, 1.36, 0.24), brace(1.53, 0.48, 1.62, 0.24));
  return merge(geos);
}

/** 도르래 갈래 둘 + 축 핀(한 쌍) — x 중심 cx. 원점 기준 세계 좌표 그대로 */
export function fork378(cx: number): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  for (const [z0, z1] of [[0.235, 0.255], [0.345, 0.365]]) geos.push(box(cx - 0.03, cx + 0.03, 1.8, 1.98, z0!, z1!));
  const pin = zRod(0.015, 0.238, 0.362, 0, 0, 24);
  pin.translate(cx, 1.82, 0);
  geos.push(pin);
  return merge(geos);
}

/** 진자 막대(보스·톱니 눈금 포함) — 로컬 원점 = 진자 축 */
export function pendulumRod378(): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [box(-0.03, 0.03, -1.91, -0.05, 0.4, 0.48), zTube(0.031, 0.07, 0.398, 0.482, 0, 40)];
  for (let k = 0; k < 6; k++) {
    const y = -0.7 - 0.1 * k;
    geos.push(zExt(shapeFrom([[0.03, y + 0.03], [0.06, y], [0.03, y - 0.03]]), 0.41, 0.47));
  }
  return merge(geos);
}

/** 진자 추 — 윗변 0.26 아랫변 0.30 사다리꼴, 로컬 (0, −2.05) 중심 */
export function bob378(): THREE.BufferGeometry {
  const g = zExt(shapeFrom([[-0.13, 0.14], [0.13, 0.14], [0.15, -0.14], [-0.15, -0.14]]), 0.36, 0.52, 0.01);
  g.translate(0, -K378.LB, 0);
  return g;
}

/** 연결 막대 — 로컬 x −ROD/2 (진자 핀 C) ~ +ROD/2 (톱 틀 핀 S), 고리 둘 + 납작 막대 */
export function linkRod378(): THREE.BufferGeometry {
  const L = K378.ROD;
  const ring = (cx: number): THREE.BufferGeometry => {
    const g = lathe(tubeProfile(0.019, 0.04, 0.5, 0.54), 32);
    g.rotateX(Math.PI / 2);
    g.translate(cx, 0, 0);
    return g;
  };
  const bar = box(-L / 2 + 0.03, L / 2 - 0.03, -0.025, 0.025, 0.502, 0.538);
  return merge([ring(-L / 2), ring(L / 2), bar]);
}

/** 톱 틀 그룹 — 로컬 x 0 = 톱 틀 중심, 세계 y 그대로. 위치 (X_s, 0, 0) 로 놓는다 */
export function sawFrame378(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'sawG';
  // 톱 틀: 세로대 둘 + 위대 + 뿔 둘(밝은 나무). 세로대는 위대보다 0.002 안쪽·낮게(같은 자리 면 방지)
  const frame = mesh(
    merge([
      box(-0.56, -0.52, 0.6, 1.28, 0.272, 0.328),
      box(0.52, 0.56, 0.6, 1.28, 0.272, 0.328),
      box(-0.6, 0.6, 1.24, 1.3, 0.27, 0.33),
      (() => {
        const s = new THREE.SphereGeometry(0.045, 20, 14);
        s.translate(-0.54, 1.345, 0.3);
        return s;
      })(),
      (() => {
        const s = new THREE.SphereGeometry(0.045, 20, 14);
        s.translate(0.54, 1.345, 0.3);
        return s;
      })()
    ]),
    wood(0xd2a86a)
  );
  frame.name = 'sawFrame';
  g.add(frame);

  // 톱날: 판 + 톱니 26 (한 메시), 끝 y 0.60
  const pts: V2[] = [[-0.52, 0.715], [0.52, 0.715], [0.52, 0.625]];
  for (let j = 25; j >= 0; j--) pts.push([-0.5 + 0.04 * j, 0.6], [-0.52 + 0.04 * j, 0.625]);
  const blade = mesh(zExt(shapeFrom(pts), 0.295, 0.305), steel());
  blade.name = 'sawBlade';
  g.add(blade);

  // 매단 띠 둘(어두운 강철) · 롤러 둘(강철) · 롤러 축 핀(놋쇠) · 노란 표시
  const strapMat = darkSteel();
  const pinMat = brass();
  for (const [sx, nm] of [[-1, 'L'], [1, 'R']] as const) {
    const strap = mesh(box(sx * 0.4 - 0.02, sx * 0.4 + 0.02, 1.27, 1.59, 0.33, 0.35), strapMat);
    strap.name = 'sawStrap' + nm;
    const roller = mesh(zRod(K378.ROLLER_R, -0.025, 0.025, 0.004, 0.004, 40), steel());
    roller.name = 'roller' + nm;
    roller.position.set(sx * 0.4, 1.57, 0.295);
    const mark = mesh(new THREE.BoxGeometry(0.08, 0.012, 0.006), paint(0xf2b619));
    mark.name = 'rollerMark' + nm;
    mark.position.z = 0.028;
    roller.add(mark);
    const axle = mesh(zRod(0.012, 0.26, 0.352, 0, 0, 20), pinMat);
    axle.name = 'rollerPin' + nm;
    axle.position.set(sx * 0.4, 1.57, 0);
    g.add(strap, roller, axle);
  }

  // 톱 틀 핀 S: 원점 z 0, 세계 y 1.00 — 연결 막대 길이 검사가 원점끼리 잰다
  const pin = mesh(zRod(0.018, 0.32, 0.56, 0, 0.003, 24), darkSteel());
  pin.name = 'sawPin';
  pin.position.set(K378.UX, K378.YS, 0);
  g.add(pin);
  return g;
}

/** 원을 y ≤ KERF_Y 로 자른 윤곽 — 호는 36 등분(걸음 6.31°), 위는 곧게 닫음 */
export function kerfShape378(): THREE.Shape {
  const [cx, cy] = K378.LOG_C;
  const r = K378.LOG_R;
  const a0 = Math.asin((K378.KERF_Y - cy) / r);
  const a1 = Math.PI - a0 - 2 * Math.PI; // −203.578°
  const pts: V2[] = [];
  for (let k = 0; k <= 36; k++) {
    const a = a0 + ((a1 - a0) * k) / 36;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return shapeFrom(pts);
}

/** 통나무 — 뒤 토막(log)·홈 토막(logKerf)·앞 토막(logFront, 반투명)·나이테·굄목 둘 */
export function log378(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'logG';
  const [cx, cy] = K378.LOG_C;
  const r = K378.LOG_R;
  const WOOD = 0x9a6a3c;
  const cyl = (z0: number, z1: number): THREE.BufferGeometry => {
    const c = zRod(r, z0, z1, 0, 0, 96);
    c.translate(cx, cy, 0);
    return c;
  };
  const back = mesh(cyl(-0.1, 0.285), wood(WOOD));
  back.name = 'log';
  const kerf = mesh(zExt(kerfShape378(), 0.285, 0.315), wood(WOOD));
  kerf.name = 'logKerf';
  const front = mesh(cyl(0.315, 0.7), wood(WOOD));
  front.name = 'logFront';
  const fm = front.material as THREE.MeshStandardMaterial;
  fm.transparent = true;
  fm.opacity = 0.45;
  fm.depthWrite = false;
  g.add(back, kerf, front);

  // 앞 끝면 나이테: 반지름 0.08·0.15·0.22
  const rings = merge(
    [0.08, 0.15, 0.22].map((rr) => {
      const t = new THREE.TorusGeometry(rr, 0.005, 8, 72);
      t.translate(cx, cy, 0.7);
      return t;
    })
  );
  const rm = mesh(rings, paint(0x6a4424));
  rm.name = 'logRings';
  g.add(rm);

  // 굄목 둘 — 안쪽 위 모서리가 통나무에 닿음
  const prop = mesh(merge([box(0.07, 0.17, 0.18, 0.24, -0.05, 0.65), box(0.53, 0.63, 0.18, 0.24, -0.05, 0.65)]), wood(0x7a5a3a));
  prop.name = 'logProp';
  g.add(prop);
  return g;
}
