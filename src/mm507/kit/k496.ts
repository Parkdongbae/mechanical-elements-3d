// 496 방적의 늘임과 꼬임 전용 키트 — 플라이어 묶음·보빈·고정된 다발과 실·마디 표시 식
// 설계표 docs/mm507-sheets/496.md 의 치수·식 그대로. 입력 각 하나(θA), 마디 자리는 모두 나이 τ 만의 식.
import * as THREE from 'three';
import { brass, castIron, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile, type V2 } from '../../models/parts/geom';

const DEG = Math.PI / 180;
const TAU2 = Math.PI * 2;

export const K496 = {
  ZC: 0.2,
  FX: 1.2, // 방추 축 x
  VA: 0.054105, // 뒤 실 빠르기(/초)
  VB: 0.216421, // 앞 실 빠르기(/초)
  NIP_Y: 2.81,
  R_SLIVER: 0.036,
  R_YARN: 0.018,
  GUIDE: [-1.2, 2.634] as V2,
  CAN_X: -1.376,
  B_LOW: [1.1, 2.637] as V2,
  RB: 0.173,
  /** 늘임 구간 앞·뒤 끝의 마디 나이 */
  T_DRAFT0: 60.261,
  T_DRAFT1: 68.802
};

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 두 점 사이 원기둥 */
function cylBetween(a: THREE.Vector3, b: THREE.Vector3, r: number, segs = 16): THREE.BufferGeometry {
  const len = a.distanceTo(b);
  const g = new THREE.CylinderGeometry(r, r, len, segs);
  const q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
  g.applyQuaternion(q);
  const c = a.clone().add(b).multiplyScalar(0.5);
  g.translate(c.x, c.y, c.z);
  return g;
}

function tubeOf(pts: THREE.Vector3[], r: number, segs: number, radial = 12, centripetal = false): THREE.BufferGeometry {
  const curve = centripetal ? new THREE.CatmullRomCurve3(pts, false, 'centripetal') : new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segs, r, radial, false);
}

function boxAt(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

const cream = (): THREE.MeshPhysicalMaterial => paint(0xf7ecc8);

/** 늘어나는 부분의 반지름 r(u), u = 0 ~ 1 */
export const draftR496 = (u: number): number => K496.R_SLIVER / Math.sqrt(1 + 3 * u);

/** 플라이어 실의 점 33 개(방추 묶음 좌표, y 는 세계 높이) */
export function flyerPts496(): THREE.Vector3[] {
  const P: THREE.Vector3[] = [
    v(0, 2.25, 0),
    v(0, 2.14, 0),
    v(0.03, 2.06, 0.03),
    v(0.075, 2.01, 0.08),
    v(0.17, 1.9, 0.1),
    v(0.25, 1.82, 0.07)
  ];
  for (let i = 0; i <= 15; i++) {
    const chi = (TAU2 * 1.25 * i) / 15;
    P.push(v(0.31 + 0.042 * Math.sin(chi), 1.76 - (0.5 * i) / 15, 0.042 * Math.cos(chi)));
  }
  P.push(v(0.35, 1.21, 0), v(0.345, 1.17, 0));
  P.push(v(0.0868, 1.165, 0.1497));
  for (let i = 1; i <= 8; i++) {
    const w = (-59.904 - (162 * i) / 8) * DEG;
    // 뒤쪽 네 점은 감긴 실(반지름 0.155) 속으로 파고들어 잘린 끝과 마지막 마디가 드러나지 않게 한다
    const r = i <= 4 ? 0.165 : 0.165 - 0.011 * (i - 4);
    P.push(v(r * Math.cos(w), 1.165, -r * Math.sin(w)));
  }
  return P;
}

const FLYER_PTS = flyerPts496();
const flyerCurve = (pts: THREE.Vector3[]): THREE.CatmullRomCurve3 => new THREE.CatmullRomCurve3(pts, false, 'centripetal');
/** 마디가 지나는 길 — 실 관과 같은 곡선을 잘게 나눈 점들(마디가 실에서 벗어나지 않는다) */
const FLYER_PATH: THREE.Vector3[] = [...flyerCurve(FLYER_PTS.slice(0, 24)).getSpacedPoints(260), ...flyerCurve(FLYER_PTS.slice(24)).getSpacedPoints(60)];
const FLYER_SEG: number[] = [];
let flyerLen = 0;
for (let i = 0; i + 1 < FLYER_PATH.length; i++) {
  const d = FLYER_PATH[i]!.distanceTo(FLYER_PATH[i + 1]!);
  FLYER_SEG.push(d);
  flyerLen += d;
}
export const FLYER_LEN496 = flyerLen;
/** 마디가 실 끝(감긴 실 속)에 닿는 나이 */
const BEAD_T_MAX = K496.T_DRAFT1 + (0.3054 + 0.3603 + flyerLen) / K496.VB;

/** 방추 묶음 — 방추·풀리·마개·팔·끝 고리·팔을 따라가는 실. 위치 (1.20, 0, 0.20), 돌림은 호출한 쪽에서 rotation.y */
export function flyerGroup496(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'flyer';
  g.position.set(K496.FX, 0, K496.ZC);

  const spindle = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.8, 32).translate(0, 1.2, 0), steel());
  spindle.name = 'spindle';
  g.add(spindle);

  const whorl = mesh(
    lathe(
      [
        [0, 0.531],
        [0.13, 0.531],
        [0.13, 0.55],
        [0.08, 0.585],
        [0.08, 0.612],
        [0.13, 0.647],
        [0.13, 0.666],
        [0, 0.666]
      ],
      48
    ),
    castIron()
  );
  whorl.name = 'whorl';
  g.add(whorl);
  const whorlMark = mesh(boxAt(-0.015, 0.015, 0.649, 0.664, 0.12, 0.136), paint(0xf2b619));
  whorlMark.name = 'whorlMark';
  g.add(whorlMark);

  const cap = mesh(
    lathe(
      [
        [0, 1.975],
        [0.1, 1.975],
        [0.1, 2.03],
        [0.06, 2.09],
        [0.06, 2.13],
        [0.105, 2.175],
        [0.105, 2.235],
        [0.095, 2.245],
        [0.03, 2.245],
        [0.03, 2.16],
        [0, 2.16]
      ],
      48
    ),
    brass()
  );
  cap.name = 'flyerCap';
  g.add(cap);

  // 팔: 위가 타원 호인 ∩ 모양 관 하나
  const armPts: THREE.Vector3[] = [];
  for (let k = 0; k <= 6; k++) armPts.push(v(-0.31, 1.2 + (0.56 * k) / 6, 0));
  for (let k = 1; k <= 24; k++) {
    const phi = (180 - (180 * k) / 24) * DEG;
    armPts.push(v(0.31 * Math.cos(phi), 1.76 + 0.205 * Math.sin(phi), 0));
  }
  for (let k = 1; k <= 6; k++) armPts.push(v(0.31, 1.76 - (0.56 * k) / 6, 0));
  const arms = mesh(tubeOf(armPts, 0.022, 160, 14), paint(0x1d7d74));
  arms.name = 'flyerArms';
  g.add(arms);
  const eyes = mesh(
    merge([new THREE.TorusGeometry(0.035, 0.01, 10, 28).translate(-0.345, 1.17, 0), new THREE.TorusGeometry(0.035, 0.01, 10, 28).translate(0.345, 1.17, 0)]),
    paint(0x1d7d74)
  );
  eyes.name = 'flyerEyes';
  g.add(eyes);

  // 팔을 따라가는 실 — 관 셋 + 구 둘
  const P = FLYER_PTS;
  const rY = K496.R_YARN;
  const yarnGeos: THREE.BufferGeometry[] = [
    tubeOf(P.slice(0, 24), rY, 260, 10, true),
    cylBetween(P[23]!, P[24]!, rY, 10),
    tubeOf(P.slice(24), rY, 60, 10, true),
    new THREE.SphereGeometry(rY, 12, 10).translate(P[23]!.x, P[23]!.y, P[23]!.z),
    new THREE.SphereGeometry(rY, 12, 10).translate(P[24]!.x, P[24]!.y, P[24]!.z)
  ];
  const fy = mesh(merge(yarnGeos), cream());
  fy.name = 'flyerYarn';
  g.add(fy);
  return g;
}

/** 보빈 — 나무 몸·감긴 실·실 결·표시. 위치 (1.20, 0, 0.20), 돌림은 호출한 쪽에서 rotation.y */
export function bobbin496(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bobbin';
  g.position.set(K496.FX, 0, K496.ZC);
  const body: V2[] = [
    [0.038, 0.965],
    [0.06, 0.965],
    [0.11, 1.03],
    [0.22, 1.03],
    [0.22, 1.125],
    [0.1, 1.125],
    [0.1, 1.746],
    [0.205, 1.746],
    [0.205, 1.8],
    [0.17, 1.84],
    [0.038, 1.84],
    [0.038, 0.965]
  ];
  const wd = mesh(lathe(body, 56), wood(0x8a4f24));
  wd.name = 'bobbinWood';
  g.add(wd);
  const wound = mesh(lathe(tubeProfile(0.098, 0.155, 1.123, 1.748, 0), 48), paint(0xeedfae));
  wound.name = 'woundYarn';
  g.add(wound);
  const rings: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 18; k++) rings.push(new THREE.TorusGeometry(0.154, 0.005, 8, 48).rotateX(Math.PI / 2).translate(0, 1.2 + 0.03 * k, 0));
  const wr = mesh(merge(rings), paint(0xb89a5a));
  wr.name = 'woundRings';
  g.add(wr);
  const mark = mesh(merge([boxAt(0.21, 0.228, 1.04, 1.115, -0.03, 0.03), boxAt(0.15, 0.162, 1.21, 1.73, -0.012, 0.012)]), paint(0xd8261c));
  mark.name = 'bobbinMark';
  g.add(mark);
  return g;
}

/** 고정된 굵은 다발·늘어나는 부분·가는 실·꼬임 무늬(월드 좌표, z 0.20) */
export function yarnFixed496(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'yarnFixed';
  const Z = K496.ZC;
  const rS = K496.R_SLIVER;
  const rY = K496.R_YARN;
  const [gx, gy] = K496.GUIDE;

  // 굵은 다발: 통 → 안내 롤러 호 → A 앞
  const arc: THREE.Vector3[] = [];
  for (let k = 0; k <= 12; k++) {
    const a = (180 - (90 * k) / 12) * DEG;
    arc.push(v(gx + 0.176 * Math.cos(a), gy + 0.176 * Math.sin(a), Z));
  }
  const sliver = mesh(
    merge([cylBetween(v(K496.CAN_X, 0.95, Z), v(K496.CAN_X, gy, Z), rS, 20), tubeOf(arc, rS, 36, 16), cylBetween(v(gx, K496.NIP_Y, Z), v(0.1, K496.NIP_Y, Z), rS, 20)]),
    cream()
  );
  sliver.name = 'sliver';
  g.add(sliver);

  // 늘어나는 부분: 회전체
  const prof: V2[] = [[0, 0]];
  for (let i = 0; i <= 20; i++) prof.push([draftR496(i / 20), i / 20]);
  prof.push([0, 1]);
  const dg = lathe(prof, 40, 0, TAU2, 180);
  dg.rotateZ(-Math.PI / 2);
  dg.translate(0.1, K496.NIP_Y, Z);
  const dz = mesh(dg, cream());
  dz.name = 'draftZone';
  g.add(dz);

  // 가는 실: B 아래 롤러 감김 호 + 곧은 부분
  const [bx, by] = K496.B_LOW;
  const yArc: THREE.Vector3[] = [];
  for (let k = 0; k <= 16; k++) {
    const a = (90 - (101.158 * k) / 16) * DEG;
    yArc.push(v(bx + K496.RB * Math.cos(a), by + K496.RB * Math.sin(a), Z));
  }
  const tp = yArc[16]!;
  const top = v(K496.FX, 2.25, Z);
  const yarn = mesh(merge([tubeOf(yArc, rY, 40, 10), cylBetween(tp, top, rY, 10)]), cream());
  yarn.name = 'yarn';
  g.add(yarn);

  // 꼬임 무늬: 곧은 부분 위 나선 두 줄
  const dir = top.clone().sub(tp);
  const L = dir.length();
  dir.normalize();
  const lines: THREE.BufferGeometry[] = [];
  for (const ph of [0, Math.PI]) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 60; k++) {
      const s = (L * k) / 60;
      const th = TAU2 * 4.6206 * s + ph;
      pts.push(tp.clone().addScaledVector(dir, s).add(v(rY * Math.cos(th), 0, -rY * Math.sin(th))));
    }
    lines.push(tubeOf(pts, 0.0045, 240, 6));
  }
  const tw = mesh(merge(lines), paint(0x7a3b12));
  tw.name = 'twistLines';
  g.add(tw);
  return g;
}

export interface Bead496 {
  zone: 'world' | 'flyer';
  p: THREE.Vector3;
  r: number;
}

/** 마디 하나: 나이 τ(초) → 자리·구간·반지름. 숨길 때 null */
export function bead496(tau: number): Bead496 | null {
  if (tau > BEAD_T_MAX) return null;
  const Z = K496.ZC;
  const { VA, VB } = K496;
  const rs = K496.R_SLIVER;
  const mk = (x: number, y: number, r: number): Bead496 => ({ zone: 'world', p: v(x, y, Z), r: r + 0.007 });
  if (tau < K496.T_DRAFT0) {
    const s = VA * tau;
    if (s < 1.684) return mk(K496.CAN_X, 0.95 + s, rs);
    if (s < 1.684 + 0.2765) {
      const a = 180 * DEG - (s - 1.684) / 0.176;
      return mk(K496.GUIDE[0] + 0.176 * Math.cos(a), K496.GUIDE[1] + 0.176 * Math.sin(a), rs);
    }
    return mk(-1.2 + s - 1.9605, K496.NIP_Y, rs);
  }
  if (tau < K496.T_DRAFT1) {
    const x = 0.1 + 0.33333 * (Math.exp(0.162316 * (tau - K496.T_DRAFT0)) - 1);
    return mk(x, K496.NIP_Y, draftR496(Math.min(1, Math.max(0, x - 0.1))));
  }
  const s = VB * (tau - K496.T_DRAFT1);
  const rY = K496.R_YARN;
  if (s < 0.3054) {
    const a = 90 * DEG - s / K496.RB;
    return mk(K496.B_LOW[0] + K496.RB * Math.cos(a), K496.B_LOW[1] + K496.RB * Math.sin(a), rY);
  }
  const s2 = s - 0.3054;
  if (s2 < 0.3603) {
    const f = s2 / 0.3603;
    return mk(1.2697 + (1.2 - 1.2697) * f, 2.6035 + (2.25 - 2.6035) * f, rY);
  }
  let d = s2 - 0.3603;
  for (let i = 0; i < FLYER_SEG.length; i++) {
    const sl = FLYER_SEG[i]!;
    if (d <= sl || i === FLYER_SEG.length - 1) {
      const f = Math.min(1, d / sl);
      return { zone: 'flyer', p: FLYER_PATH[i]!.clone().lerp(FLYER_PATH[i + 1]!, f), r: rY + 0.007 };
    }
    d -= sl;
  }
  return null;
}
