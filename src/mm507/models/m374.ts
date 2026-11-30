// 374 발판에서 축 돌리기 — 발판 끝 롤러에서 축의 편심까지 끝없는 띠가 이어져, 발판을 밟으면 띠가 편심을 돌린다.
// 띠는 늘지 않으므로 편심 중심과 롤러 중심의 거리가 늘 같다. 판화에 플라이휠이 없어 축을 일정한 빠르기로 돌리고 발판·띠가 따라온다.
// 설계표 docs/mm507-sheets/374.md · 시간표는 kit/k374
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { Belt, displayStand, leaderTo, openBeltPath, planar, rotArrow, shaftZ, tag } from '../kit';
import { K374, markPose374, state374, type State374 } from '../kit/k374';
import { castIron, paint, steel, wood } from '../../models/materials';
import { lathe, merge, mesh, rodProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const DEG = 180 / Math.PI;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry => {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return geo;
};

/** z 축 방향 원기둥(반지름 r, z0~z1), 중심 (cx, cy) */
const zCyl = (r: number, z0: number, z1: number, cx = 0, cy = 0): THREE.BufferGeometry => {
  const geo = lathe(rodProfile(r, z0, z1), 40);
  geo.rotateX(Math.PI / 2);
  geo.translate(cx, cy, 0);
  return geo;
};

/** 테두리 달린 납작 림 바퀴(회전체, z 축): 몸통 반지름 r z 0.06~0.14, 테두리 rf z 0.05~0.06·0.14~0.15 */
const flatRim = (rIn: number, r: number, rf: number, cx: number, cy: number): THREE.BufferGeometry => {
  const geo = lathe(
    [[rIn, 0.05], [rf, 0.05], [rf, 0.06], [r, 0.06], [r, 0.14], [rf, 0.14], [rf, 0.15], [rIn, 0.15], [rIn, 0.05]],
    72
  );
  geo.rotateX(Math.PI / 2);
  geo.translate(cx, cy, 0);
  return geo;
};

export default function buildM374(): MovementModel {
  const g = new THREE.Group();
  g.add(displayStand());
  const [SX, SY] = K374.S;
  const [OX, OY] = K374.O;

  // ── 축(뒤판 보스에서 앞까지) ──
  const shaft = shaftZ(SX, SY, 0.2, 0.05);
  (shaft.children[0] as THREE.Mesh).name = 'shaft';

  // ── 편심: 원판(파랑) + 축 통 + 노란 표시 ──
  const eccG = new THREE.Group();
  eccG.position.set(SX, SY, 0);
  const blue = paint(0x4f8fc0);
  const disk = mesh(flatRim(0, 0.55, 0.57, K374.ECC, 0), blue);
  disk.name = 'eccentric';
  const hub = mesh(zCyl(0.09, -0.02, 0.16), blue);
  hub.name = 'eccentricHub';
  const eccMark = mesh(box(-0.06, 0.06, -0.015, 0.015, 0.148, 0.158), paint(0xf2b619));
  eccMark.name = 'eccentricMark';
  eccMark.position.set(K374.ECC + 0.42, 0, 0);
  eccG.add(disk, hub, eccMark);

  // ── 발판: 막대 + 보스 + 디딤판 ──
  const treadleG = new THREE.Group();
  treadleG.position.set(OX, OY, 0);
  const bar = mesh(box(-0.06, 2.3, -0.03, 0.03, -0.04, 0.02), wood(0xb08850));
  bar.name = 'treadle';
  const boss = mesh(zCyl(0.05, -0.052, 0.032), wood(0xb08850));
  boss.name = 'treadleBoss';
  const pad = mesh(box(2.0, 2.302, 0.028, 0.05, -0.1, 0.08), wood(0x9a7448));
  pad.name = 'treadlePad';
  const rollerPin = mesh(zCyl(0.02, 0.01, 0.16, K374.ELL, 0), steel());
  rollerPin.name = 'rollerPin';
  const spacer = mesh(zCyl(0.035, 0.016, 0.052, K374.ELL, 0), steel());
  spacer.name = 'rollerSpacer';
  treadleG.add(bar, boss, pad, rollerPin, spacer);

  // ── 롤러(빨강) + 흰 줄 ──
  const rollerG = new THREE.Group();
  const roller = mesh(flatRim(0.019, 0.15, 0.17, 0, 0), paint(0xd8432f));
  roller.name = 'roller';
  const stripe = mesh(box(-0.12, 0.12, -0.01, 0.01, 0.149, 0.155), paint(0xf4f1e6));
  stripe.name = 'rollerStripe';
  rollerG.add(roller, stripe);

  // ── 발판 축 받이(앞뒤 볼) + 축 핀 ──
  const bracket = mesh(merge([box(0.89, 1.01, 0.17, 0.56, -0.1, -0.05), box(0.89, 1.01, 0.17, 0.56, 0.03, 0.08)]), castIron());
  bracket.name = 'treadleBracket';
  const treadlePin = mesh(zCyl(0.02, -0.102, 0.09, OX, OY), steel());
  treadlePin.name = 'treadlePin';

  // ── 끝없는 띠(밝은 베이지, 폭은 z) + 띠 위 파란 표시 ──
  const st0 = state374(0);
  const pathAt = (s: State374) => openBeltPath(s.E, K374.RB, s.P, K374.RR, 24);
  const path0 = pathAt(st0);
  const wd = path0.map(() => v(0, 0, 1));
  const belt = new Belt(planar(path0, K374.Z_BAND), { style: 'flat', width: 0.06, thickness: 0.012, closed: true, marks: 0, widthDirs: wd });
  belt.group.name = 'beltGroup';
  const strip = belt.group.children[0] as THREE.Mesh;
  strip.name = 'band';
  const bandMat = strip.material as THREE.MeshStandardMaterial;
  bandMat.color.set(0xe8d9a8);
  bandMat.roughness = 0.7;
  const bandMark = mesh(box(-0.03, 0.03, -0.008, 0.008, -0.033, 0.033), paint(0x2f6db5));
  bandMark.name = 'bandMark';

  const arrow = rotArrow(0.2, true);
  arrow.position.set(0.95, 2.95, 0.15);

  g.add(shaft, eccG, treadleG, rollerG, bracket, treadlePin, belt.group, bandMark, arrow);

  // ── 이름표 일곱(이름표 표대로) ──
  g.add(
    leaderTo(tag('편심', v(-1.25, 3.0, 0.3)), 'eccentric'),
    leaderTo(tag('축', v(1.05, 2.95, 0.3)), 'shaft'),
    leaderTo(tag('끝없는 띠', v(-1.15, 1.75, 0.3)), 'band'),
    leaderTo(tag('롤러', v(-1.05, 0.35, 0.3)), 'roller'),
    leaderTo(tag('발판', v(-1.8, 1.15, 0.3)), 'treadle'),
    leaderTo(tag('발판 축', v(1.4, 0.85, 0.3)), 'treadlePin'),
    leaderTo(tag('받침대', v(1.4, 0.3, 0.3)), 'treadleBracket')
  );

  let t = 0;
  let st = st0;
  const pose = (): void => {
    st = state374(t);
    shaft.rotation.z = st.th;
    eccG.rotation.z = st.th;
    treadleG.rotation.z = st.gamma;
    rollerG.position.set(st.P[0], st.P[1], 0);
    rollerG.rotation.z = st.roller;
    const path = pathAt(st);
    belt.setPath(planar(path, K374.Z_BAND), wd);
    const m = markPose374(path, st.u);
    bandMark.position.set(m.x, m.y, K374.Z_BAND);
    bandMark.rotation.z = m.ang;
  };
  pose();

  return {
    group: g,
    view: { pos: [-0.3, 1.8, 5.8], target: [-0.2, 1.75, 0.0] },
    notes: () => [
      { label: '축', value: ((((st.th * DEG) % 360) + 360) % 360).toFixed(0) + '°' },
      { label: '발판', value: (st.gamma * DEG - 180).toFixed(1) + '°' },
      { label: '띠', value: '두 중심 거리 1.64 늘 같음(띠 길이 5.615)' },
      { label: '상태', value: st.torque > 0 ? '발판을 밟아 축을 미는 중' : '관성으로 발판을 들어 올리는 중' },
      { label: '메모', value: '발판을 밟으면 롤러가 띠를 끌어내려 편심을 돌린다. 띠는 늘지 않으므로 편심 중심과 롤러 중심의 거리가 늘 같다' },
      { label: '메모', value: '편심·축·롤러가 한 줄이 되는 두 곳(사점)에서는 띠가 축을 돌리지 못해, 실제로는 플라이휠의 관성으로 넘긴다. 여기서는 축을 일정한 빠르기로 돌렸다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      pose();
    }
  };
}
