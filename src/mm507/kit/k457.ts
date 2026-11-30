// 457 두레박 우물 지레 전용 키트 — 시간표(막대 각·두레박 높이·기울기·물 양)·두레박 물 꼭짓점·화살표·고정 설비·두레박·막대.
// 설계표 docs/mm507-sheets/457.md 의 치수·구동 식 그대로.
import * as THREE from 'three';
import { circlePath, extrude, lathe, mesh, shapeFrom, tubeProfile } from '../../models/parts/geom';
import { darkSteel, glass, glow, paint, steel, wood } from '../../models/materials';
import { setMM } from './mm';

export const K457 = {
  T: 8, // 주기(초)
  OX: 1.15, // 받침 핀 x
  OY: 1.9, // 받침 핀 y
  L: 2.1, // 긴 쪽 길이(핀 → 끝 눈)
  LR: 0.9434, // 줄 길이
  PB: 0.52, // 두레박 고리 가장 낮은 자리(물속)
  PT: 2.0, // 가장 높은 자리
  Z: 0.15, // 기구 판 가운데 z
  WELL_X: -0.926, // 우물 중심 x
  D: 0.24, // 두레박 안 폭
  H: 0.23, // 두레박 안 높이
  A_FULL: 0.048, // 가득 찬 단면 넓이
  A_REM: 0.01233, // 쏟고 남는 양
  T_IN: 6.5572, // 두레박이 물에 닿기 시작하는 때
  T_OUT: 0.3645, // 두레박이 물을 벗어나는 때
  POUR_FROM: 2.8824, // 쏟기 시작
  RAIL_Y: 1.8546 // 걸이 밑면
} as const;

const DEG = Math.PI / 180;
const TWO_PI = Math.PI * 2;
export const mod457 = (a: number, m: number): number => ((a % m) + m) % m;
export const frac457 = (x: number): number => x - Math.floor(x);
const ease = (s: number): number => s - Math.sin(TWO_PI * s) / TWO_PI;

/** 두레박 고리 높이 P(t) */
export function heightP457(t: number): number {
  const tc = mod457(t, K457.T);
  if (tc < 2.4) return 0.52 + 1.3626 * ease(tc / 2.4);
  if (tc < 3.6) return 1.8826 + 0.1174 * ease((tc - 2.4) / 1.2);
  if (tc < 4) return 2.0;
  if (tc < 7) return 2.0 - 1.48 * ease((tc - 4) / 3);
  return 0.52;
}

/** 막대 각 α(라디안, 긴 끝이 수평 위로 올라간 각) */
export function alphaOf457(P: number): number {
  return Math.asin((P + K457.LR - K457.OY) / K457.L);
}

/** 기울기 ψ(라디안) — 걸이에 걸린 뒤 P 로 정해짐 */
export function psiOf457(P: number): number {
  const k = P - 1.8426;
  if (k <= 0.04) return 0;
  return Math.min(65 * DEG, Math.asin(Math.min(1, k / 0.160078)) - 14.4703 * DEG);
}

/** 기운 두레박이 담을 수 있는 최대 넓이 */
function cap(psi: number): number {
  const { D, H } = K457;
  const tn = Math.tan(psi);
  if (D * tn <= H) return D * H - (D * D * tn) / 2;
  return (H * H) / (2 * tn);
}

/** 두레박 물 단면 넓이 A(tc) */
export function areaOf457(t: number): number {
  const tc = mod457(t, K457.T);
  if (tc >= K457.T_IN || tc < K457.T_OUT) {
    return K457.A_REM + 0.03567 * Math.min(1, mod457(tc - K457.T_IN, K457.T) / 0.6);
  }
  if (tc < 3.6) return Math.min(K457.A_FULL, cap(psiOf457(heightP457(tc))));
  return K457.A_REM;
}

export interface State457 {
  tc: number;
  P: number;
  alpha: number;
  ex: number; // 막대 끝 x(= 줄 x)
  ey: number; // 막대 끝 y
  psi: number;
  A: number;
}

/** t 하나에서 모든 것이 정해진다 */
export function state457(t: number): State457 {
  const tc = mod457(t, K457.T);
  const P = heightP457(t);
  const alpha = alphaOf457(P);
  return {
    tc,
    P,
    alpha,
    ex: K457.OX - K457.L * Math.cos(alpha),
    ey: K457.OY + K457.L * Math.sin(alpha),
    psi: psiOf457(P),
    A: areaOf457(t)
  };
}

/** 두레박 물 면(바닥 기준 y, 로컬 x — 바깥은 −x). 0.02 ~ 0.25 로 자름 */
export function surf457(A: number, psi: number, x: number): number {
  const { D } = K457;
  const s = Math.tan(psi);
  let y: number;
  if (A >= (D * D * s) / 2) y = 0.02 + A / D - x * s;
  else {
    const w = Math.sqrt((2 * A) / s);
    y = 0.02 + s * (-0.12 + w - x);
  }
  return Math.min(0.25, Math.max(0.02, y));
}

/** 두레박 물 원기둥(아래 고리 y −0.28)의 위 고리·위 뚜껑 꼭짓점을 물 면 식으로 고친다 */
export function bucketWater457(geo: THREE.BufferGeometry, A: number, psi: number, sign: number): void {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) {
      const y = Math.min(-0.05, Math.max(-0.28, surf457(A, psi, sign * pos.getX(i)) - 0.3));
      pos.setY(i, y);
    } else pos.setY(i, -0.28);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
}

/** 흐름·힘 화살표 — 관 r 0.015 + 끝 원뿔(0.04 × 0.1). 점 둘(시작, 끝)의 세계 자리에 놓는다 */
export function flowArrow457(points: THREE.Vector3[], color: number): THREE.Group {
  const p0 = points[0]!;
  const p1 = points[points.length - 1]!;
  const dir = p1.clone().sub(p0);
  const len = dir.length();
  dir.normalize();
  const g = new THREE.Group();
  const mat = glow(color, 0.85);
  const tube = mesh(new THREE.CylinderGeometry(0.015, 0.015, len - 0.1, 12), mat);
  tube.position.y = (len - 0.1) / 2;
  const head = mesh(new THREE.ConeGeometry(0.04, 0.1, 16), mat);
  head.position.y = len - 0.05;
  g.add(tube, head);
  g.position.copy(p0);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(g, { kind: 'arrow' });
  return g;
}

/** 속 부품이 또렷이 보이는 물·유리: 겉 반사를 없애고 앞쪽 면만 그린다 */
function clearMat(color: number, opacity: number): THREE.Material {
  const m = glass(color, opacity);
  m.side = THREE.FrontSide;
  m.clearcoat = 0;
  m.roughness = 0.6;
  m.envMapIntensity = 0.25;
  return m;
}

function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}

function zExt(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

/** 반투명 나무(안의 물이 보이게). 지시선 대상이 되도록 0.6 이상 */
function seeThrough(color: number, opacity: number): THREE.MeshStandardMaterial {
  const m = wood(color);
  m.transparent = true;
  m.opacity = opacity;
  m.depthWrite = false;
  m.side = THREE.FrontSide;
  return m;
}

/** 고정 설비: 가랑이 기둥·받침 핀·우물·물받이 통·걸이 */
export function scenery457(): THREE.Group {
  const g = new THREE.Group();
  const add = (m: THREE.Mesh, name: string, parent: THREE.Object3D = g): THREE.Mesh => {
    m.name = name;
    parent.add(m);
    return m;
  };

  // 가랑이 기둥: 줄기 + 가랑이 판 둘(구멍 0.032)
  const postMat = wood(0x4e3420);
  add(mesh(boxGeo(1.08, 1.22, 0.18, 1.7, 0.02, 0.28), postMat), 'post');
  const forkShape = (): THREE.Shape => {
    const s = shapeFrom([[1.08, 1.7], [1.22, 1.7], [1.26, 2.0], [1.04, 2.0]]);
    s.holes.push(circlePath(K457.OX, K457.OY, 0.032));
    return s;
  };
  add(mesh(zExt(forkShape(), 0.02, 0.08), postMat), 'fork');
  add(mesh(zExt(forkShape(), 0.22, 0.28), postMat), 'fork');

  // 받침 핀
  const pinGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.3, 24);
  pinGeo.rotateX(Math.PI / 2);
  pinGeo.translate(K457.OX, K457.OY, 0.15);
  add(mesh(pinGeo, steel()), 'pivotPin');

  // 우물 돌담 + 물
  const curbMat = paint(0x8a8378);
  curbMat.transparent = true;
  curbMat.opacity = 0.62;
  curbMat.depthWrite = false;
  curbMat.side = THREE.FrontSide;
  const curb = add(mesh(lathe(tubeProfile(0.3, 0.4, 0.18, 0.56), 48), curbMat), 'wellCurb');
  curb.position.set(K457.WELL_X, 0, K457.Z);
  curb.castShadow = false;
  const ww = add(mesh(new THREE.CylinderGeometry(0.298, 0.298, 0.318, 48), clearMat(0x1478e0, 0.7)), 'wellWater');
  ww.position.set(K457.WELL_X, 0.341, K457.Z);
  ww.castShadow = false;

  // 물받이 통(열린 상자, 벽 0.03) — 안의 물이 보이게 반투명 나무
  const tm = seeThrough(0xc09a68, 0.62);
  const trough = new THREE.Group();
  trough.name = 'trough';
  add(mesh(boxGeo(-1.62, -1.12, 1.2, 1.23, -0.05, 0.35), tm), 'troughFloor', trough);
  add(mesh(boxGeo(-1.62, -1.59, 1.23, 1.48, -0.05, 0.35), tm), 'troughWallL', trough);
  add(mesh(boxGeo(-1.15, -1.12, 1.23, 1.48, -0.05, 0.35), tm), 'troughWallR', trough);
  add(mesh(boxGeo(-1.59, -1.15, 1.23, 1.48, -0.05, -0.02), tm), 'troughWallB', trough);
  add(mesh(boxGeo(-1.59, -1.15, 1.23, 1.48, 0.32, 0.35), tm), 'troughWallF', trough);
  trough.traverse((o) => {
    if ((o as THREE.Mesh).isMesh === true) o.castShadow = false;
  });
  g.add(trough);
  add(mesh(boxGeo(-1.62, -1.4, 0.18, 1.2, -0.05, 0.35), wood(0x7a5a3a)), 'troughLeg');
  const tw = add(mesh(boxGeo(-1.588, -1.152, 1.232, 1.42, -0.018, 0.318), clearMat(0x1478e0, 0.7)), 'troughWater');
  tw.castShadow = false;

  // 걸이 기둥 + 기울이는 걸이(가로 막대 둘)
  const railMat = wood(0x7a5a3a);
  add(mesh(boxGeo(-1.75, -1.65, 0.18, 1.95, -0.1, 0.4), railMat), 'railPost');
  const railWood = darkSteel();
  add(mesh(boxGeo(-1.65, -0.66, 1.8546, 1.8846, -0.065, -0.035), railWood), 'rail');
  add(mesh(boxGeo(-1.65, -0.66, 1.8546, 1.8846, 0.335, 0.365), railWood), 'rail');
  return g;
}

export interface Pole457 {
  group: THREE.Group; // poleGroup
}

/** 긴 막대 묶음 — 그룹 +x 가 긴 끝. rotation.z = π − α 는 모델이 준다 */
export function pole457(): Pole457 {
  const g = new THREE.Group();
  g.name = 'poleGroup';
  g.position.set(K457.OX, K457.OY, 0);

  // 막대(구멍 0.032): 평형추 끝은 상자 면(−0.70)과 겹치지 않게 0.02 안으로 묻음
  const x0 = -0.68;
  const hw0 = 0.065 - ((0.065 - 0.03) * (x0 + 0.7)) / 2.83;
  const s = shapeFrom([[x0, -hw0], [2.13, -0.03], [2.13, 0.03], [x0, hw0]]);
  s.holes.push(circlePath(0, 0, 0.032));
  const pole = mesh(zExt(s, 0.1, 0.2), wood(0xe0b878));
  pole.name = 'pole';
  setMM(pole, { point: [2.1, 0, K457.Z] }); // 줄 위 끝 E 의 막대 로컬 자리(검사 선언 joints)
  g.add(pole);

  // 끝 눈
  const eye = mesh(new THREE.TorusGeometry(0.03, 0.012, 8, 20), darkSteel());
  eye.name = 'tipEye';
  eye.position.set(2.1, 0, K457.Z);
  g.add(eye);

  // 평형추(돌빛) + 묶은 끈
  const cw = mesh(boxGeo(-0.7, -0.42, -0.13, 0.13, 0.04, 0.26), paint(0x8a8378));
  cw.name = 'counterweight';
  g.add(cw);
  const strapMat = paint(0xe0c890);
  for (const [a, b] of [[-0.62, -0.6], [-0.52, -0.5]] as const) {
    const st = mesh(boxGeo(a, b, -0.135, 0.135, 0.035, 0.265), strapMat);
    st.name = 'cwStrap';
    g.add(st);
  }
  return { group: g };
}

export interface Bucket457 {
  group: THREE.Group; // bucket — 원점 = 고리 꼭대기 P
  water: THREE.Mesh;
  waterGeo: THREE.CylinderGeometry;
  riseDots: THREE.Mesh[]; // 차오르는 물 입자 8(그룹 로컬)
}

/** 두레박 — 그룹 원점이 고리 꼭대기 P, 바닥 y −0.30, 테 −0.05 */
export function bucket457(): Bucket457 {
  const g = new THREE.Group();
  g.name = 'bucket';

  // 통(반투명 나무 — 안의 물이 보임)
  const body = mesh(
    lathe(
      [
        [0, -0.3],
        [0.125, -0.3],
        [0.145, -0.05],
        [0.13, -0.05],
        [0.11, -0.28],
        [0, -0.28]
      ],
      32
    ),
    seeThrough(0xc8863a, 0.62)
  );
  body.name = 'bucketBody';
  body.castShadow = false;
  g.add(body);

  // 테 둘
  const hoopMat = darkSteel();
  for (const [a, b, y0, y1] of [
    [0.128, 0.137, -0.26, -0.24],
    [0.139, 0.149, -0.1, -0.08]
  ] as const) {
    const h = mesh(lathe(tubeProfile(a, b, y0, y1), 32), hoopMat);
    h.name = 'hoops';
    g.add(h);
  }

  // 손잡이 고리(반원보다 납작한 호) + 핀 구
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const u = (-90 + (180 * i) / 24) * DEG;
    pts.push(new THREE.Vector3(0.15 * Math.sin(u), -0.06 + 0.06 * Math.cos(u), 0));
  }
  const bail = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.008, 8, false), steel());
  bail.name = 'bail';
  g.add(bail);
  for (const sx of [-1, 1]) {
    const ball = mesh(new THREE.SphereGeometry(0.013, 12, 8), steel());
    ball.name = 'bail';
    ball.position.set(sx * 0.15, -0.06, 0);
    g.add(ball);
  }

  // 귀 막대 + 받침쇠
  const earGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.42, 12);
  earGeo.rotateX(Math.PI / 2);
  const ear = mesh(earGeo, steel());
  ear.name = 'ear';
  ear.position.set(-0.155, -0.04, 0);
  g.add(ear);
  const seat = mesh(boxGeo(-0.16, -0.135, -0.06, -0.03, -0.015, 0.015), steel());
  seat.name = 'ear';
  g.add(seat);

  // 물
  const waterGeo = new THREE.CylinderGeometry(0.115, 0.108, 1, 24, 1);
  const water = mesh(waterGeo, clearMat(0x1478e0, 0.85));
  water.name = 'bucketWater';
  water.castShadow = false;
  g.add(water);

  // 차오르는 물 입자
  const dotGeo = new THREE.SphereGeometry(0.018, 12, 8);
  const dotMat = glow(0xd8f2ff, 0.6);
  const riseDots: THREE.Mesh[] = [];
  for (let j = 0; j < 8; j++) {
    const m = mesh(dotGeo, dotMat);
    m.name = 'waterDots';
    m.castShadow = false;
    m.visible = false;
    setMM(m, { kind: 'arrow' }); // 표시용 점(검사에서 뺌)
    g.add(m);
    riseDots.push(m);
  }
  return { group: g, water, waterGeo, riseDots };
}
