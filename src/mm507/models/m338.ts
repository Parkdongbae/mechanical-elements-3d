// 338 반지름 막대가 위에 있는 평행 운동 — 빔 끝 E 에 진동 막대를 꿰고 그 위 끝 Q 를 빔 위쪽의 반지름 막대가 잡아,
// 진동 막대를 빔 아래로 늘인 끝 P(피스톤 막대 이음점)가 곧은 세로선을 따라 오르내린다. 빔 각만 시간표, 나머지는 닫힌 식.
// 설계표 docs/mm507-sheets/338.md · 키트 kit/k338.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { markPin } from '../kit/mm';
import { brass, bronze, castIron, ghost, paint, steel } from '../../models/materials';
import { lathe, mesh, rodProfile, tubeProfile } from '../../models/parts/geom';
import { K338, beam338, link338, post338, state338, vib338, type State338 } from '../kit/k338';
import { zExt, zHex, zRod, zTube } from '../kit/k326';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const R = K338.R;
const O = K338.O;
const X0 = K338.X0;
const ZC = K338.ZC;

export default function buildM338(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  const stMat = paint(0x5b6e7a);

  /** 핀 그룹: 막대 z0~z1, 와셔(있으면), 너트, 뒤 머리(있으면) */
  const makePin = (name: string, z0: number, z1: number, washer: [number, number] | null, nut: [number, number], head: [number, number] | null): THREE.Group => {
    const p = new THREE.Group();
    p.name = name;
    p.add(mesh(zRod(0.025, z0, z1, 0.003, 0.003, 32), steel()), mesh(zHex(0.05, nut[0], nut[1]), steel()));
    if (washer) p.add(mesh(zTube(0.025, 0.04, washer[0], washer[1], 0, 32), steel()));
    if (head) p.add(mesh(zHex(0.05, head[0], head[1]), steel()));
    markPin(p, [0, 0, 0]);
    return p;
  };

  // ── 고정: 빔 받침·반지름 막대 받침(빔 뒤) ──
  const beamStand = mesh(zExt(post338([[-1.38, 0.18], [-0.94, 0.18]], O, 0.09, 0.056), -0.08, 0.1, 0.004), stMat);
  beamStand.name = 'beamStand';
  const radiusPost = mesh(zExt(post338([[0, 0.18], [0.22, 0.18]], R, 0.06, 0.027), -0.1, 0.1, 0.004), stMat);
  radiusPost.name = 'radiusPost';
  g.add(beamStand, radiusPost);

  // ── 빔 축 핀(고정) ──
  const beamPin = new THREE.Group();
  beamPin.name = 'beamPin';
  beamPin.position.set(O[0], O[1], 0);
  beamPin.add(mesh(zRod(0.054, -0.08, 0.2, 0.003, 0, 40), steel()), mesh(zTube(0.054, 0.08, 0.1, 0.12, 0, 40), steel()), mesh(zHex(0.11, 0.2, 0.225), steel()));
  g.add(beamPin);

  // ── 빔(bronze) ──
  const beamGroup = new THREE.Group();
  beamGroup.name = 'beamGroup';
  beamGroup.position.set(O[0], O[1], 0);
  const beam = mesh(zExt(beam338(), 0.12, 0.2, 0.003, 24), bronze());
  beam.name = 'beam';
  beamGroup.add(beam);
  markPin(beamGroup, [0, 0, 0]);
  g.add(beamGroup);

  // ── 고정 핀 R(받침 기둥 → 슬리브 → 반지름 막대) ──
  const pinR = new THREE.Group();
  pinR.name = 'pinR';
  pinR.position.set(R[0], R[1], 0);
  pinR.add(mesh(zRod(0.025, -0.1, 0.32, 0.003, 0.003, 32), steel()), mesh(zTube(0.025, 0.04, 0.1, 0.28, 0, 32), steel()), mesh(zHex(0.05, 0.32, 0.345), steel()));
  markPin(pinR, [0, 0, 0]);
  g.add(pinR);

  // ── 반지름 막대(steel, 맨 앞 층) ──
  const radiusRod = mesh(zExt(link338(K338.RR), 0.28, 0.32, 0.003, 24), steel());
  radiusRod.name = 'radiusRod';
  radiusRod.position.set(R[0], R[1], 0);
  g.add(radiusRod);

  // ── 진동 막대(brass) ──
  const vibRod = mesh(zExt(vib338(), 0.22, 0.26, 0.003, 24), brass());
  vibRod.name = 'vibRod';
  g.add(vibRod);

  // ── 핀 E·Q ──
  const pinE = makePin('pinE', 0.12, 0.26, [0.2, 0.22], [0.26, 0.285], [0.095, 0.12]);
  const pinQ = makePin('pinQ', 0.22, 0.32, [0.26, 0.28], [0.32, 0.345], [0.195, 0.22]);
  g.add(pinE, pinQ);

  // ── 십자머리·십자머리 핀 ──
  const crossHead = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12).translate(0, 0, 0.01), steel());
  crossHead.name = 'crossHead';
  g.add(crossHead);
  const crossPin = new THREE.Group();
  crossPin.name = 'crossPin';
  crossPin.add(mesh(zRod(0.025, 0.07, 0.26, 0.003, 0.003, 32), steel()), mesh(zTube(0.025, 0.045, 0.07, 0.22, 0, 32), steel()), mesh(zHex(0.05, 0.26, 0.285), steel()));
  markPin(crossPin, [0, 0, 0]);
  g.add(crossPin);

  // ── 피스톤 막대·피스톤 ──
  const pistonRod = mesh(lathe(rodProfile(0.03, 0, K338.LP - 0.06, 0, 0), 32), steel());
  pistonRod.name = 'pistonRod';
  pistonRod.position.set(X0, 0, ZC);
  const piston = mesh(lathe(rodProfile(0.198, 0, 0.06, 0.006, 0.006), 64), brass());
  piston.name = 'piston';
  piston.position.set(X0, 0, ZC);
  g.add(pistonRod, piston);

  // ── 실린더(고정) ──
  const cyl = new THREE.Group();
  cyl.position.set(X0, 0, ZC);
  const wall = mesh(lathe(tubeProfile(0.2, 0.22, 0.22, 1.17), 64), ghost(0x9fb4c8, 0.35));
  wall.castShadow = false;
  wall.name = 'cylinder';
  const bottom = mesh(lathe(rodProfile(0.25, 0.18, 0.22, 0, 0.008), 64), castIron());
  bottom.name = 'cylBottom';
  const top = mesh(lathe(tubeProfile(0.032, 0.25, 1.17, 1.21, 0.008), 64), castIron());
  top.name = 'cylTop';
  const gland = mesh(lathe(tubeProfile(0.032, 0.07, 1.21, 1.29, 0.006), 40), bronze());
  gland.name = 'gland';
  cyl.add(wall, bottom, top, gland);
  g.add(cyl);

  // ── 이름표 일곱 ──
  g.add(
    leaderTo(tag('빔', v(-0.3, 1.5, 0.4)), 'beam'),
    leaderTo(tag('반지름 막대', v(0.55, 3.15, 0.4)), 'radiusRod'),
    leaderTo(tag('진동 막대', v(1.88, 2.45, 0.4)), 'vibRod'),
    leaderTo(tag('피스톤 막대', v(1.8, 1.15, 0.4)), 'pistonRod'),
    leaderTo(tag('실린더', v(0.35, 0.4, 0.4)), 'cylinder'),
    leaderTo(tag('빔 받침', v(-0.4, 0.95, 0.4)), 'beamStand'),
    leaderTo(tag('반지름 막대 받침', v(-0.95, 2.66, 0.4)), 'radiusPost')
  );

  let st: State338 = state338(0);
  const apply = (): void => {
    st = state338(t);
    beamGroup.rotation.z = st.phi;
    pinE.position.set(st.E[0], st.E[1], 0);
    pinQ.position.set(st.Q[0], st.Q[1], 0);
    vibRod.position.set(st.Q[0], st.Q[1], 0);
    vibRod.rotation.z = st.vibAng;
    radiusRod.rotation.z = st.rodAng;
    crossHead.position.set(X0, st.P[1], 0);
    crossPin.position.set(X0, st.P[1], 0);
    pistonRod.position.y = st.P[1] - K338.LP;
    piston.position.y = st.P[1] - K338.LP - 0.06;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.3, 1.72, 5.2], target: [0.3, 1.72, 0.1] },
    notes: () => [
      { label: '빔 각', value: ((st.phi * 180) / Math.PI).toFixed(1) + '°' },
      { label: '피스톤 이음점 높이', value: st.P[1].toFixed(3) },
      { label: '곧은 선 편차', value: (st.P[0] - X0).toFixed(4) + ' (최대 0.0002)' },
      { label: '반지름 막대 각', value: ((st.rodAng * 180) / Math.PI).toFixed(1) + '°' },
      { label: '원리', value: '빔 끝과 반지름 막대 끝이 같은 쪽 축을 중심으로 호를 그리고, 진동 막대를 빔 아래로 늘인 끝에서 두 휨이 상쇄되어 곧게 움직인다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
