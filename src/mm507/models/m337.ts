// 337 짧은 진동 막대 평행 운동 — 빔 끝 A 에 매단 짧은 진동 막대의 아래 끝 B 를 왼쪽 반지름 막대가 잡아,
// 진동 막대 가운데 M(피스톤 막대 이음점)이 거의 곧은 세로선을 따라 오르내린다. 빔 각만 시간표, 나머지는 닫힌 식.
// 설계표 docs/mm507-sheets/337.md · 키트 kit/k337.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, bronze, castIron, ghost, paint, steel } from '../../models/materials';
import { circlePath, lathe, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import { K337, beam337, link337, post337, state337, vib337, type State337 } from '../kit/k337';
import { zExt, zHex, zRod, zTube } from '../kit/k326';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const R = K337.R;
const X0 = K337.X0;
const ZC = K337.ZC;

export default function buildM337(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const stMat = paint(0x5b6e7a);

  /** 핀 그룹: 막대 z0~z1, 와셔(있으면), 너트, 뒤 머리(있으면) */
  const makePin = (name: string, rr: number, z0: number, z1: number, washer: [number, number] | null, nut: [number, number], head: [number, number] | null): THREE.Group => {
    const p = new THREE.Group();
    p.name = name;
    const parts: THREE.Mesh[] = [mesh(zRod(rr, z0, z1, 0.003, 0.003, 32), steel()), mesh(zHex(rr * 2, nut[0], nut[1]), steel())];
    if (washer) parts.push(mesh(zTube(rr, 0.04, washer[0], washer[1], 0, 32), steel()));
    if (head) parts.push(mesh(zHex(rr * 2, head[0], head[1]), steel()));
    p.add(...parts);
    markPin(p, [0, 0, 0]);
    return p;
  };

  // ── 고정: 빔 받침·반지름 막대 받침 ──
  const beamStand = mesh(zExt(withHole(post337([[1.42, 0.18], [1.78, 0.18]], K337.OB, 0.09), K337.OB, 0.056), -0.04, 0.16, 0.004), stMat);
  beamStand.name = 'beamStand';
  const radiusPost = mesh(zExt(withHole(post337([[-1.98, 0.18], [-1.72, 0.18]], R, 0.07), R, 0.027), -0.1, 0.16, 0.004), stMat);
  radiusPost.name = 'radiusPost';
  g.add(beamStand, radiusPost);

  // ── 빔 축 핀(고정) ──
  const beamPin = new THREE.Group();
  beamPin.name = 'beamPin';
  beamPin.position.set(K337.OB[0], K337.OB[1], 0);
  beamPin.add(mesh(zRod(0.054, -0.04, 0.24, 0.003, 0, 40), steel()), mesh(zTube(0.054, 0.08, 0.16, 0.18, 0, 40), steel()), mesh(zHex(0.11, 0.24, 0.265), steel()));
  g.add(beamPin);

  // ── 빔(bronze, 그룹 회전) ──
  const beamGroup = new THREE.Group();
  beamGroup.name = 'beamGroup';
  beamGroup.position.set(K337.OB[0], K337.OB[1], 0);
  const beam = mesh(zExt(beam337(), 0.18, 0.24, 0.003, 24), bronze());
  beam.name = 'beam';
  beamGroup.add(beam);
  markPin(beamGroup, [0, 0, 0]);
  g.add(beamGroup);

  // ── 고정 핀 R ──
  const pinR = makePin('pinR', 0.025, -0.1, 0.22, [0.16, 0.18], [0.22, 0.245], null);
  pinR.position.set(R[0], R[1], 0);
  g.add(pinR);

  // ── 반지름 막대(steel) ──
  const radiusRod = mesh(zExt(link337(K337.RR), 0.18, 0.22, 0.003, 24), steel());
  radiusRod.name = 'radiusRod';
  radiusRod.position.set(R[0], R[1], 0);
  g.add(radiusRod);

  // ── 진동 막대(brass) ──
  const vibRod = mesh(zExt(vib337(), 0.12, 0.16, 0.003, 24), brass());
  vibRod.name = 'vibRod';
  g.add(vibRod);

  // ── 핀 A·B ──
  const pinA = makePin('pinA', 0.025, 0.12, 0.24, [0.16, 0.18], [0.24, 0.265], [0.095, 0.12]);
  const pinB = makePin('pinB', 0.025, 0.12, 0.22, [0.16, 0.18], [0.22, 0.245], [0.095, 0.12]);
  g.add(pinA, pinB);

  // ── 십자머리·십자머리 핀 ──
  const crossHead = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12).translate(0, 0, 0.01), steel());
  crossHead.name = 'crossHead';
  g.add(crossHead);
  const crossPin = new THREE.Group();
  crossPin.name = 'crossPin';
  crossPin.add(mesh(zRod(0.025, 0.07, 0.16, 0.003, 0.003, 32), steel()), mesh(zTube(0.025, 0.045, 0.07, 0.12, 0, 32), steel()), mesh(zHex(0.05, 0.16, 0.185), steel()));
  markPin(crossPin, [0, 0, 0]);
  g.add(crossPin);

  // ── 피스톤 막대·피스톤 ──
  const pistonRod = mesh(lathe(rodProfile(0.03, 0, K337.LP - 0.06, 0, 0), 32), steel());
  pistonRod.name = 'pistonRod';
  pistonRod.position.x = X0;
  pistonRod.position.z = ZC;
  const piston = mesh(lathe(rodProfile(0.198, 0, 0.06, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  piston.position.set(X0, 0, ZC);
  g.add(pistonRod, piston);

  // ── 실린더(고정) ──
  const cyl = new THREE.Group();
  cyl.position.set(X0, 0, ZC);
  const wall = mesh(lathe(tubeProfile(0.2, 0.22, 0.22, 1.25), 64), ghost(0x9fb4c8, 0.35));
  wall.castShadow = false;
  wall.name = 'cylinder';
  const bottom = mesh(lathe(rodProfile(0.25, 0.18, 0.22, 0, 0.008), 64), castIron());
  bottom.name = 'cylBottom';
  const top = mesh(lathe(tubeProfile(0.032, 0.25, 1.25, 1.29, 0.008), 64), castIron());
  top.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.032, 0.07, 1.29, 1.37, 0.006), 40), bronze());
  gland.name = 'gland';
  cyl.add(wall, bottom, top, gland);
  g.add(cyl);

  // ── 이름표 일곱 ──
  g.add(
    leaderTo(tag('빔', v(0.55, 3.2, 0.5)), 'beam'),
    leaderTo(tag('짧은 진동 막대', v(0.75, 2.05, 0.5)), 'vibRod'),
    leaderTo(tag('반지름 막대', v(-1.25, 1.25, 0.5)), 'radiusRod'),
    leaderTo(tag('피스톤 막대', v(0.55, 1.45, 0.5)), 'pistonRod'),
    leaderTo(tag('실린더', v(-1.25, 0.65, 0.5)), 'cylinder'),
    leaderTo(tag('십자머리', v(-1.3, 2.4, 0.5)), 'crossHead'),
    leaderTo(tag('빔 받침', v(0.9, 0.7, 0.5)), 'beamStand')
  );

  let st: State337 = state337(0);
  const apply = (): void => {
    st = state337(t);
    beamGroup.rotation.z = st.phi + Math.PI;
    pinA.position.set(st.A[0], st.A[1], 0);
    pinB.position.set(st.B[0], st.B[1], 0);
    vibRod.position.set(st.A[0], st.A[1], 0);
    vibRod.rotation.z = st.vibAng;
    radiusRod.rotation.z = st.rodAng;
    crossHead.position.set(X0, st.M[1], 0);
    crossPin.position.set(X0, st.M[1], 0);
    pistonRod.position.y = st.M[1] - K337.LP;
    piston.position.y = st.M[1] - K337.LP - 0.06;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.1, 1.65, 5.9], target: [-0.1, 1.65, 0.1] },
    notes: () => [
      { label: '빔 각', value: ((st.phi * 180) / Math.PI).toFixed(1) + '°' },
      { label: '가운데 핀 높이', value: st.M[1].toFixed(3) },
      { label: '곧은 선 편차', value: (st.M[0] - X0).toFixed(4) + ' (최대 0.0021)' },
      { label: '반지름 막대 각', value: ((st.rodAng * 180) / Math.PI).toFixed(1) + '°' },
      { label: '원리', value: '빔 끝과 반지름 막대 끝이 서로 반대쪽으로 휘는 호를 그려, 그 사이 짧은 진동 막대의 가운데가 거의 곧게 오르내린다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}

function withHole(s: THREE.Shape, c: [number, number], r: number): THREE.Shape {
  s.holes.push(circlePath(c[0], c[1], r));
  return s;
}
