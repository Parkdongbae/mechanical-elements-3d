// 393 렌즈 연마 장치 — 손바퀴가 세로 축과 굽은 팔을 돌리면, 팔 끝 공 이음에 매달린 기운 컵이 렌즈 위를 축 둘레로 공전한다.
// 컵은 공 위에서 마찰로 자기 축 둘레 회전이 없어, 팔에 대해서는 한 바퀴마다 −cos β 만큼 거꾸로 돌아 20° 씩 비켜 가며 렌즈 위에 꽃잎 자취를 그린다.
// 설계표 docs/mm507-sheets/393.md · 키트 kit/k393.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, tag } from '../kit';
import { K393, armPoints393, cup393, lens393, state393, trace393, type State393 } from '../kit/k393';
import { castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, rodProfile, type V2 } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;
const ZC = K393.O[2];
const O = K393.O;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** xy 평면의 곧은 막대(폭 w, z0 ~ z1) — 중심선 (xa, ya) → (xb, yb) */
function slat(xa: number, ya: number, xb: number, yb: number, w: number, z0: number, z1: number): THREE.BufferGeometry {
  const len = Math.hypot(xb - xa, yb - ya);
  const geo = new THREE.BoxGeometry(len, w, z1 - z0);
  geo.rotateZ(Math.atan2(yb - ya, xb - xa));
  geo.translate((xa + xb) / 2, (ya + yb) / 2, (z0 + z1) / 2);
  return geo;
}

export default function buildM393(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 작업대: 다리 넷 + 빗살 버팀 둘(한 메시) ──
  const legGeos: THREE.BufferGeometry[] = [];
  for (const [x0, x1] of [[-1.1, -1.0], [1.0, 1.1]] as const) {
    for (const [z0, z1] of [[-0.15, -0.05], [0.6, 0.7]] as const) legGeos.push(box(x0, x1, 0.18, 1.002, z0, z1));
  }
  // 버팀은 다리 속(0.02)에서 시작하고 작업대 밑(1.002)으로 들어간다. 다리 뒷면과 같은 면이 되지 않게 z 를 0.002 안쪽으로
  const ext = (xa: number, ya: number, xb: number, yb: number): [number, number] => {
    const l = Math.hypot(xb - xa, yb - ya);
    return [(xa - xb) / l, (ya - yb) / l];
  };
  for (const s of [-1, 1]) {
    const xa = 1.0 * s;
    const ya = 0.5;
    const xb = 0.4 * s;
    const yb = 1.002;
    const [ux, uy] = ext(xa, ya, xb, yb);
    legGeos.push(slat(xa + ux * 0.03, ya + uy * 0.03, xb, yb, 0.06, -0.148, -0.102));
  }
  const tableLeg = mesh(merge(legGeos), wood(0x7a5a3a));
  tableLeg.name = 'tableLeg';
  g.add(tableLeg);

  const table = mesh(box(-1.2, 1.2, 1.0, 1.08, -0.2, 0.75), wood(0xb08850));
  table.name = 'table';
  g.add(table);

  // ── 렌즈 받침 고리(안 0.40 바깥 0.525, y 1.078 ~ 1.102) ──
  const holderProf: V2[] = [[0.4, 1.078], [0.525, 1.078], [0.525, 1.102], [0.4, 1.102], [0.4, 1.078]];
  const holder = mesh(lathe(holderProf, 96), darkSteel());
  holder.name = 'lensHolder';
  holder.position.set(0, 0, ZC);
  g.add(holder);

  // ── 렌즈(고정) · 자취 띠(고정) ──
  const lens = lens393();
  lens.position.set(O[0], O[1], O[2]);
  g.add(lens);
  const trace = trace393();
  g.add(trace.mesh);

  // ── 축 받침 팔(뒤판에서 나와 축을 받침): 상자는 위아래를 0.002 줄여 고리 면과 겹치지 않게, 고리 벽 속(z 0.225)까지 ──
  const ringProf: V2[] = [[0.036, 2.5], [0.08, 2.5], [0.08, 2.62], [0.036, 2.62], [0.036, 2.5]];
  const ring = lathe(ringProf, 64);
  ring.translate(0, 0, ZC);
  const bracket = mesh(merge([box(-0.06, 0.06, 2.502, 2.618, -0.302, 0.225), ring]), castIron());
  bracket.name = 'bearingBracket';
  g.add(bracket);

  // ── 회전 묶음(위치 O, rotation.y = φ). 로컬 원점 = O ──
  const carrier = new THREE.Group();
  carrier.name = 'carrierGroup';
  carrier.position.set(O[0], O[1], O[2]);

  const shaft = mesh(lathe(rodProfile(0.035, 0.972, 2.14, 0, 0.002), 40), steel());
  shaft.name = 'shaft';
  const shaftBlock = mesh(box(-0.05, 0.05, 0.97, 1.11, -0.05, 0.05), darkSteel());
  shaftBlock.name = 'shaftBlock';
  const clampTab = mesh(box(0.04, 0.19, 1.06, 1.09, -0.015, 0.015), steel());
  clampTab.name = 'clampTab';

  const pinGeo = lathe(rodProfile(0.018, -0.06, 0.06), 24);
  pinGeo.rotateX(Math.PI / 2);
  pinGeo.translate(-0.05, 1.02, 0);
  const armPin = mesh(pinGeo, steel());
  armPin.name = 'armPin';

  const ap = armPoints393();
  const armGeo = merge([
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ap), 64, 0.022, 14, false),
    new THREE.SphereGeometry(0.022, 14, 10).translate(ap[0]!.x, ap[0]!.y, ap[0]!.z)
  ]);
  const bentArm = mesh(armGeo, darkSteel());
  bentArm.name = 'bentArm';

  const bp = ap[ap.length - 1]!;
  const ball = mesh(new THREE.SphereGeometry(0.04, 28, 20), steel());
  ball.name = 'ball';
  ball.position.copy(bp);

  // 손바퀴: 구멍 0.033(축 0.035 가 0.002 박힘), 옆면 가운데 홈
  const pulProf: V2[] = [
    [0.033, 1.98], [0.25, 1.98], [0.25, 2.035], [0.235, 2.035], [0.235, 2.065], [0.25, 2.065], [0.25, 2.12], [0.033, 2.12], [0.033, 1.98]
  ];
  const pulley = mesh(lathe(pulProf, 96), castIron());
  pulley.name = 'pulley';
  const yMark = mesh(new THREE.BoxGeometry(0.08, 0.004, 0.03), paint(0xf2b619));
  yMark.name = 'pulleyMark';
  yMark.position.set(0, 2.121, 0.15);
  const handleGeo = lathe(rodProfile(0.025, 2.118, 2.22, 0, 0.003), 24);
  handleGeo.translate(0.18, 0, 0);
  const handle = mesh(handleGeo, wood(0xb08850));
  handle.name = 'handle';

  const collarGeo = merge([lathe(rodProfile(0.06, 1.642, 1.68), 40), lathe(rodProfile(0.06, 1.48, 1.518), 40)]);
  const collar = mesh(collarGeo, steel());
  collar.name = 'shaftCollar';

  carrier.add(shaft, shaftBlock, clampTab, armPin, bentArm, ball, pulley, yMark, handle, collar);

  // 기운 묶음 → 컵 자전 묶음
  const tilt = new THREE.Group();
  tilt.name = 'tiltGroup';
  tilt.rotation.z = K393.BETA;
  const cupSpin = new THREE.Group();
  cupSpin.name = 'cupSpin';
  const parts = cup393();
  cupSpin.add(parts.cup, parts.stripes, parts.marker, parts.socket);
  tilt.add(cupSpin);
  carrier.add(tilt);
  g.add(carrier);

  // ── 회전 화살표 · 이름표 ──
  const arrow = rotArrow(0.32, true);
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.set(0, 2.85, ZC);
  g.add(arrow);
  g.add(
    leaderTo(tag('연마 컵', v(1.15, 1.95, 0.8)), 'cup'),
    leaderTo(tag('렌즈', v(1.2, 1.1, 0.8)), 'lens'),
    leaderTo(tag('자취', v(-1.1, 1.15, 0.8)), 'trace'),
    leaderTo(tag('공 이음', v(-1.0, 1.8, 0.8)), 'ball'),
    leaderTo(tag('굽은 팔', v(-1.0, 2.35, 0.8)), 'bentArm'),
    leaderTo(tag('세로 축', v(0.85, 2.6, 0.8)), 'shaft'),
    leaderTo(tag('손바퀴', v(0.95, 3.2, 0.8)), 'pulley'),
    leaderTo(tag('작업대', v(-1.4, 0.65, 0.8)), 'table'),
    leaderTo(tag('표시점', v(1.2, 1.5, 0.8)), 'marker')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State393 = state393(0);
  const apply = (): void => {
    st = state393(t);
    carrier.rotation.y = st.phi;
    tilt.rotation.z = K393.BETA;
    cupSpin.rotation.y = st.spin;
  };
  apply();

  const mod = (a: number, m: number): number => ((a % m) + m) % m;
  const deg = (r: number): number => r / DEG;
  return {
    group: g,
    view: { pos: [0.8, 2.6, 5.4], target: [0, 1.75, 0.275] },
    notes: () => [
      { label: '축', value: mod(deg(st.phi), 360).toFixed(0) + '°' },
      { label: '공전 바퀴 수', value: (st.phi / (2 * Math.PI)).toFixed(2) },
      { label: '팔에 대한 컵 자전', value: mod(deg(st.spin), 360).toFixed(1) + '°' },
      { label: '한 바퀴마다 비켜 감', value: '20°' },
      { label: '메모', value: '컵은 축을 따라 공전하면서 공 이음 위에서 스스로도 돈다. 그래서 컵의 한 점(빨간 표시점)이 렌즈 위에 그리는 자취가 한 바퀴마다 20° 씩 비켜 가 꽃잎 무늬가 되고, 렌즈가 고르게 닦인다' },
      { label: '메모', value: '컵이 스스로 도는 빠르기는 원문에 없어, 마찰이 컵 축 둘레 회전을 없앤다고 보고 정했다(18 바퀴에 처음 자세로 돌아옴)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
