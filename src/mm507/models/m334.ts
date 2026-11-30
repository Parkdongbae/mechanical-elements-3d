// 334 랙과 부채꼴 톱니 평행 운동 — 옛 단동식 빔 기관의 평행 운동. 빔 끝의 톱니 부채꼴(빔 중심 F 를 중심으로 한 원호)이 세로 랙(피스톤 막대)과 맞물려
// 빔이 흔들려도 랙은 곧게만 오르내리고, 랙 뒷면은 롤러 A 가 받친다. 빔 아래 활꼴 머리 D 에서 사슬이 풀리고 감기며 펌프 막대를 움직인다.
// 모든 움직임은 빔 각 φ 에서 나온다. 설계표 docs/mm507-sheets/334.md · 키트 kit/k334.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, shaftZ, tag } from '../kit';
import { setMM } from '../kit/mm';
import { K334, beam334, chain334, rack334, rackOutline334, sector334, sectorOutline334, state334, type State334 } from '../kit/k334';
import { brass, bronze, castIron, darkSteel, paint, steel, wood } from '../../models/materials';
import { annularSector, extrude, lathe, merge, mesh, rodProfile, shapeFrom, stadiumShape, tubeProfile } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const K = K334;
const PI = Math.PI;
const DEG = PI / 180;
type V2 = [number, number];

/** 상자(월드 좌표 범위) 지오메트리 */
function boxGeo(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
function boxMesh(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: THREE.Material, name: string): THREE.Mesh {
  const m = mesh(boxGeo(x0, x1, y0, y1, z0, z1), mat);
  m.name = name;
  return m;
}
/** 평면 Shape 를 z0~z1 로 압출한 지오메트리 */
function extZ(shape: THREE.Shape, z0: number, z1: number): THREE.BufferGeometry {
  const g = extrude(shape, z1 - z0, 0);
  g.translate(0, 0, (z0 + z1) / 2);
  return g;
}

export default function buildM334(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const [FX, FY] = K.F;

  // ── 고정: 빔 축 F + F 받침 + 바닥 들보 ──
  const axle = shaftZ(FX, FY, 0.109, 0.06);
  axle.children[0]!.name = 'axleF';
  g.add(axle);

  // F 받침: 아래 반원판 + 밑 발(한 윤곽, 반시계). 반원 밑 = 바닥 윗면 1.35
  const R1 = 0.2;
  const R0 = 0.062;
  const footTop = 1.37;
  const xo = Math.sqrt(R1 * R1 - (FY - footTop) * (FY - footTop));
  const aOut = Math.atan2(footTop - FY, xo); // 발 윗면과 바깥 원이 만나는 점의 극각(약 −64°)
  const ped: V2[] = [[FX - R1, 1.35], [FX + R1, 1.35], [FX + R1, footTop], [FX + xo, footTop]];
  for (let i = 0; i <= 12; i++) {
    const a = aOut + ((0 - aOut) * i) / 12;
    ped.push([FX + R1 * Math.cos(a), FY + R1 * Math.sin(a)]);
  }
  for (let i = 0; i <= 24; i++) ped.push([FX + R0 * Math.cos(-(PI * i) / 24), FY + R0 * Math.sin(-(PI * i) / 24)]);
  for (let i = 0; i <= 12; i++) {
    const a = PI + (-aOut * i) / 12;
    ped.push([FX + R1 * Math.cos(a), FY + R1 * Math.sin(a)]);
  }
  ped.push([FX - R1, footTop]);
  const fPed = mesh(extZ(shapeFrom(ped), -0.2, -0.1), castIron());
  fPed.name = 'fPedestal';
  const floorBeam = boxMesh(-1.95, 1.95, 1.15, 1.35, -0.3, -0.1, wood(), 'floorBeam');
  g.add(fPed, floorBeam);

  // ── 빔 묶음(F 둘레로 흔들림) ──
  const beamGroup = new THREE.Group();
  beamGroup.name = 'beamGroup';
  beamGroup.position.set(FX, FY, 0);
  const beam = mesh(beam334(), paint(0x7a8a96));
  beam.name = 'beam';
  const sector = mesh(extrude(sector334(), 0.12, 0, 24), brass());
  sector.name = 'sector';
  sector.userData.outline = sectorOutline334();
  setMM(sector, { kind: 'gear', fn: 'sector334', teeth: 12, module: K.MODULE, internal: false, noncircular: true, rp: K.RS, ra: 1.53, rf: 1.4625, width: 0.12, axis: 'z' });
  const archShape = annularSector(0.6, 0.66, 145 * DEG, 215 * DEG);
  const archGeo = merge([
    extZ(archShape, 0.056, 0.136),
    extZ(stadiumShape(-0.516, 0.361, -0.42, 0.1, 0.025), 0.056, 0.134),
    extZ(stadiumShape(-0.516, -0.361, -0.25, -0.04, 0.025), 0.056, 0.134)
  ]);
  const archHead = mesh(archGeo, bronze());
  archHead.name = 'archHead';
  const lug = mesh(extZ(annularSector(0.66, 0.7, 147 * DEG, 151 * DEG), 0.066, 0.126), darkSteel());
  lug.name = 'chainLug';
  beamGroup.add(beam, sector, archHead, lug);
  g.add(beamGroup);

  // ── 랙 B(피스톤 막대) + 안내 ──
  const rack = mesh(extrude(rack334(), 0.09, 0, 24), steel());
  rack.name = 'rack';
  rack.userData.outline = rackOutline334();
  setMM(rack, { kind: 'rack', fn: 'rack334', module: K.MODULE, pitch: K.PITCH, axis: 'y' });
  g.add(rack);

  const guideGeo = merge([
    // 앞뒤 판은 랙 몸통까지만(x −0.645) — 부채꼴 이 끝(약 −0.634)이 지나는 자리에 닿지 않게(사용자 지적: 이가 지지대를 뚫음)
    boxGeo(-0.7695, -0.645, 1.0, 1.12, 0.047, 0.077),
    boxGeo(-0.7695, -0.645, 1.0, 1.12, -0.077, -0.047),
    boxGeo(-0.7695, -0.7395, 1.0, 1.12, -0.047, 0.047),
    boxGeo(-0.7, -0.61, 1.02, 1.1, -0.3, -0.077)
  ]);
  const rackGuide = mesh(guideGeo, castIron());
  rackGuide.name = 'rackGuide';
  g.add(rackGuide);

  // ── 롤러 A + 축 ──
  const rGeo = lathe(tubeProfile(0.031, K.ROLLER_R, -0.045, 0.045, 0.006), 48);
  rGeo.rotateX(PI / 2);
  const roller = mesh(rGeo, steel());
  roller.name = 'rollerA';
  roller.position.set(K.ROLLER_C[0], K.ROLLER_C[1], 0);
  const rMark = mesh(new THREE.BoxGeometry(0.06, 0.02, 0.004), paint(0xf2b619));
  rMark.position.set(0.09, 0, 0.047);
  roller.add(rMark);
  const rAxle = shaftZ(K.ROLLER_C[0], K.ROLLER_C[1], 0.072, 0.03);
  rAxle.children[0]!.name = 'rollerAxle';
  g.add(roller, rAxle);

  // ── 사슬 · 펌프 막대 · 부시 ──
  const chain = mesh(chain334(0), darkSteel());
  chain.name = 'chain';
  chain.position.set(FX, FY, 0.096);
  const rodGeo = lathe(rodProfile(0.03, -0.8, -0.06, 0.003, 0), 40);
  rodGeo.translate(0, 0, 0.096);
  const pumpRod = mesh(merge([boxGeo(-0.045, 0.045, -0.06, 0, 0.066, 0.126), rodGeo]), steel());
  pumpRod.name = 'pumpRod';
  const bushTube = lathe(tubeProfile(0.032, 0.06, 0.8, 0.92, 0.003), 40);
  bushTube.translate(K.PUMP_X, 0, 0.096);
  const pumpBush = mesh(merge([bushTube, boxGeo(0.19, 0.26, 0.82, 0.9, -0.3, 0.037)]), bronze());
  pumpBush.name = 'pumpBush';
  g.add(chain, pumpRod, pumpBush);

  // ── 이름표 8(이름표 표 그대로) ──
  g.add(
    leaderTo(tag('랙(피스톤 막대) B', v(-1.25, 3.1, 0.35)), 'rack'),
    leaderTo(tag('톱니 부채꼴 C', v(0.45, 2.75, 0.35)), 'sector'),
    leaderTo(tag('롤러 A', v(-1.6, 1.95, 0.35)), 'rollerA'),
    leaderTo(tag('빔', v(1.65, 2.3, 0.35)), 'beam'),
    leaderTo(tag('빔 중심 F', v(1.8, 1.02, 0.35)), 'fPedestal'),
    leaderTo(tag('활꼴 머리 D', v(1.05, 0.65, 0.35)), 'archHead'),
    leaderTo(tag('사슬', v(-0.15, 0.85, 0.35)), 'chain'),
    leaderTo(tag('펌프 막대', v(1.0, 0.3, 0.35)), 'pumpRod')
  );

  let st: State334 = state334(0);
  const apply = (): void => {
    st = state334(t);
    beamGroup.rotation.z = st.phi;
    rack.position.set(K.RACK_X, FY + st.yr, 0);
    roller.rotation.z = st.rollerAngle;
    const old = chain.geometry;
    chain.geometry = chain334(st.phi);
    old.dispose();
    pumpRod.position.set(K.PUMP_X, FY - st.h, 0);
  };
  apply();

  return {
    group: g,
    view: { pos: [0.3, 1.6, 6.0], target: [0.3, 1.6, 0] },
    notes: () => [
      { label: '빔 각', value: `${((st.phi * 180) / PI).toFixed(1)}°` },
      { label: '랙(피스톤) 위치', value: st.yr.toFixed(3) },
      { label: '펌프 막대 위치', value: (-K.RD * st.phi).toFixed(3) },
      { label: '롤러 각', value: `${((st.rollerAngle * 180) / PI).toFixed(0)}°` },
      { label: '원리', value: '부채꼴의 이가 빔 중심 F 를 중심으로 한 원 위에 있어, 빔이 흔들려도 랙은 곧은 선으로만 오르내린다 — 이동 = 반지름 1.50 × 빔 각' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
