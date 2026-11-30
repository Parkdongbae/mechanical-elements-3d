// 419 스스로 흔들리는 요람 — 바퀴 A(파랑)가 돌면 막대가 큰 바퀴 B 를 ±29° 흔들고,
// B 꼭대기에 감긴 띠 C·D 가 두 기둥을 번갈아 당겨 둥근 바닥 흔들개 E 의 요람이 바닥 위를 구른다.
// 설계표 docs/mm507-sheets/419.md · 시간표·띠·요람은 kit/k419
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Belt, displayStand, leaderTo, planar, rotArrow, tag } from '../kit';
import { K419, bandPoints419, cradle419, state419, type State419 } from '../kit/k419';
import { castIron, chrome, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;
const D2R = Math.PI / 180;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** z 방향 원기둥(z0~z1), 중심 (cx, cy). 큰 끝면이 정면을 보도록 CylinderGeometry */
const zCyl = (r: number, z0: number, z1: number, cx = 0, cy = 0, seg = 32): THREE.BufferGeometry => {
  const geo = new THREE.CylinderGeometry(r, r, z1 - z0, seg);
  geo.rotateX(Math.PI / 2);
  geo.translate(cx, cy, (z0 + z1) / 2);
  return geo;
};

/** z 방향 관(안 rIn 바깥 rOut, z0~z1) */
const zTube = (rIn: number, rOut: number, z0: number, z1: number, cx = 0, cy = 0, seg = 48): THREE.BufferGeometry => {
  const geo = lathe(tubeProfile(rIn, rOut, z0, z1), seg);
  geo.rotateX(Math.PI / 2);
  geo.translate(cx, cy, 0);
  return geo;
};

/** 막대 연결 눈(고리) 판: 원판 + 구멍 — XY 평면 */
const eyeRing = (r: number, rHole: number, z0: number, z1: number, cx: number): THREE.BufferGeometry => {
  const geo = lathe(tubeProfile(rHole, r, z0, z1), 32);
  geo.rotateX(Math.PI / 2);
  geo.translate(cx, 0, 0);
  return geo;
};

export default function buildM419(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [AX, AY] = K419.OA;
  const [BX, BY] = K419.OB;

  // ── 바닥 판(전시대 받침 윗면 0.18 위, 윗면 0.23 — 요람이 굴러가는 판) ──
  const floorBoard = mesh(box(-1.9, 1.9, 0.18, 0.23, -0.1, 0.55), wood(0x7a5a3a));
  floorBoard.name = 'floorBoard';

  // ── A 축 보스(고정) ──
  const bossA = mesh(zTube(0.031, 0.08, -0.3, -0.27, AX, AY), castIron());
  bossA.name = 'bossA';

  // ── 바퀴 A(파랑): 원판 + 바퀴살 무늬 + 축 + 앞 너트 + 크랭크 핀, 모두 θ_A 로 돈다 ──
  const wheelA = new THREE.Group();
  wheelA.name = 'wheelA';
  wheelA.position.set(AX, AY, 0);
  const diskA = mesh(zCyl(0.38, -0.27, -0.23, 0, 0, 64), paint(0x2f6db5));
  diskA.name = 'diskA';
  const spokeGeos: THREE.BufferGeometry[] = [];
  for (const a of [0, 120, 240]) {
    const sp = box(0.06, 0.34, -0.02, 0.02, -0.24, -0.225);
    sp.rotateZ(a * D2R);
    spokeGeos.push(sp);
  }
  const spokesA = mesh(merge(spokeGeos), paint(0x5b8fd6));
  spokesA.name = 'spokesA';
  const shaftA = mesh(zCyl(0.03, -0.3, -0.2, 0, 0, 24), steel());
  shaftA.name = 'shaftA';
  const nutA = mesh(zCyl(0.05, -0.23, -0.21, 0, 0, 24), steel());
  nutA.name = 'nutA';
  const pinA = mesh(
    merge([zCyl(0.025, -0.25, -0.06, K419.RA, 0, 20), zCyl(0.04, -0.07, -0.06, K419.RA, 0, 24)]),
    steel()
  );
  pinA.name = 'pinA';
  wheelA.add(diskA, spokesA, shaftA, nutA, pinA);

  // ── B 축 보스(고정) + 축 + 앞 너트 ──
  const bossB = mesh(zTube(0.036, 0.1, -0.3, -0.22, BX, BY), castIron());
  bossB.name = 'bossB';
  const shaftB = mesh(zCyl(0.035, -0.3, -0.115, BX, BY, 24), steel());
  shaftB.name = 'shaftB';
  const nutB = mesh(zCyl(0.06, -0.12, -0.11, BX, BY, 24), steel());
  nutB.name = 'nutB';

  // ── 바퀴 B(밝은 나무): 원판 + 테 + 허브 + 흔들이 핀 + 띠 고정 못 둘 ──
  const wheelB = new THREE.Group();
  wheelB.name = 'wheelB';
  wheelB.position.set(BX, BY, 0);
  const lightWood = (): THREE.Material => paint(0x7d8794); // Opus 판정: 띠 C(노랑)와 구별되게 회청색
  const webB = mesh(zCyl(0.62, -0.19, -0.15, 0, 0, 72), lightWood());
  webB.name = 'webB';
  const rimB = mesh(zTube(0.6, 0.68, -0.21, -0.12, 0, 0, 96), lightWood());
  rimB.name = 'rimB';
  const hubB = mesh(zTube(0.036, 0.1, -0.22, -0.12, 0, 0, 40), lightWood());
  hubB.name = 'hubB';
  const pinB = mesh(
    merge([zCyl(0.025, -0.17, -0.06, K419.RB, 0, 20), zCyl(0.04, -0.07, -0.06, K419.RB, 0, 24)]),
    steel()
  );
  pinB.name = 'pinB';
  const nailGeo = (ang: number, z: number): THREE.BufferGeometry => {
    const b = box(-0.01, 0.01, -0.01, 0.01, z - 0.018, z + 0.018);
    b.translate(K419.RBAND, 0, 0);
    b.rotateZ(ang);
    return b;
  };
  const nails = mesh(merge([nailGeo(K419.ANCHOR_C, K419.Z_C), nailGeo(K419.ANCHOR_D, K419.Z_D)]), steel());
  nails.name = 'nailsB';
  wheelB.add(webB, rimB, hubB, pinB, nails);

  // ── 연결 막대(크롬): 그룹 위치 PA, 방향 PB — 눈 구멍 0.026 ↔ 핀 0.025 ──
  const linkAB = new THREE.Group();
  linkAB.name = 'linkAB';
  const barGeo = box(0.03, K419.LINK - 0.03, -0.025, 0.025, -0.098, -0.072);
  const eyes = merge([eyeRing(0.045, 0.026, -0.1, -0.07, 0), eyeRing(0.045, 0.026, -0.1, -0.07, K419.LINK)]);
  const link = mesh(merge([barGeo, eyes]), chrome());
  link.name = 'linkBody';
  linkAB.add(link);

  // ── 요람 ──
  const cradle = cradle419();

  // ── 띠 C(노랑)·D(하늘색): 납작 띠, 넓은 면이 B 테에 닿음(폭 방향 z) ──
  const st0 = state419(0);
  const mkBand = (which: 'C' | 'D', color: number, name: string, z: number): Belt => {
    const path = bandPoints419(st0.phi, st0.psi, which);
    const wd = path.map(() => v(0, 0, 1));
    const b = new Belt(planar(path, z), { style: 'flat', width: 0.03, thickness: 0.006, closed: false, marks: 0, widthDirs: wd });
    b.group.name = name + 'Group';
    const strip = b.group.children[0] as THREE.Mesh;
    strip.name = name;
    const mat = strip.material as THREE.MeshStandardMaterial;
    mat.color.set(color);
    mat.roughness = 0.6;
    return b;
  };
  const beltC = mkBand('C', 0xf2b619, 'bandC', K419.Z_C);
  const beltD = mkBand('D', 0x35c4e8, 'bandD', K419.Z_D);

  const arrow = rotArrow(0.16, true);
  arrow.position.set(0.55, 1.15, -0.2);

  g.add(floorBoard, bossA, wheelA, bossB, shaftB, nutB, wheelB, linkAB, cradle, beltC.group, beltD.group, arrow);

  // ── 이름표 여덟(이름표 표대로) ──
  g.add(
    leaderTo(tag('A 바퀴', v(0.95, 0.95, 0.5)), 'wheelA'),
    leaderTo(tag('B 바퀴', v(-0.95, 2.15, 0.5)), 'wheelB'),
    leaderTo(tag('C 띠', v(-0.85, 3.25, 0.3)), 'bandC'),
    leaderTo(tag('D 띠', v(0.85, 3.25, 0.3)), 'bandD'),
    leaderTo(tag('E 흔들개', v(-1.5, 0.42, 0.5)), 'rocker'),
    leaderTo(tag('연결 막대', v(1.2, 1.75, 0.5)), 'linkAB'),
    leaderTo(tag('기둥', v(1.85, 2.45, 0.3)), 'postR'),
    leaderTo(tag('요람', v(-1.6, 1.25, 0.5)), 'cradleEnds')
  );

  // ── 자세: 시각 t 하나로 전부 다시 계산 ──
  let t = 0;
  let st: State419 = st0;
  let dphi = 0;
  const pose = (): void => {
    st = state419(t);
    dphi = state419(t + 0.001).phi - st.phi;
    wheelA.rotation.z = st.thA;
    wheelB.rotation.z = st.phi;
    linkAB.position.set(st.PA[0], st.PA[1], 0);
    linkAB.rotation.z = Math.atan2(st.PB[1] - st.PA[1], st.PB[0] - st.PA[0]);
    cradle.position.set(K419.C0[0] - K419.RE * st.psi, K419.C0[1], 0);
    cradle.rotation.z = st.psi;
    const pc = bandPoints419(st.phi, st.psi, 'C');
    const pd = bandPoints419(st.phi, st.psi, 'D');
    beltC.setPath(planar(pc, K419.Z_C), pc.map(() => v(0, 0, 1)));
    beltD.setPath(planar(pd, K419.Z_D), pd.map(() => v(0, 0, 1)));
  };
  pose();

  return {
    group: g,
    view: { pos: [0.0, 1.75, 5.6], target: [0.0, 1.72, 0] },
    notes: () => [
      { label: '바퀴 A', value: ((((st.thA * DEG) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '바퀴 B 흔들림', value: (st.phi * DEG + 27.91).toFixed(1) + '°' },
      { label: '요람 기울기', value: (st.psi * DEG).toFixed(1) + '°' },
      { label: '당기는 띠', value: dphi < 0 ? 'C(왼쪽 기둥을 당김)' : 'D(오른쪽 기둥을 당김)' },
      { label: '메모', value: '작은 바퀴 A 가 돌면 막대가 큰 바퀴 B 를 좌우로 흔든다. B 꼭대기에 감긴 띠 C·D 가 두 기둥을 번갈아 당겨, 둥근 바닥 E 의 요람이 바닥 위를 구르며 흔들린다' },
      { label: '메모', value: '바퀴 A·B 는 벽에 고정된 축에 있고 요람과 따로다(요람에 붙어 있으면 띠가 요람을 당길 수 없다)' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
