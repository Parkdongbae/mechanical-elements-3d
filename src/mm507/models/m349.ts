// 349 가운데 막대 평행자 — 위 자 A 와 가운데 막대를 위 마디 둘이, 가운데 막대와 아래 자 B 를 아래 마디 둘이 잇는다.
// 두 마디가 같은 각으로 접혀 B 는 옆으로 밀리지 않고 곧게 다가가고, 가운데 막대만 옆으로 미끄러진다. 14 초 주기.
// 설계표 docs/mm507-sheets/349.md · 키트 kit/k349.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, markPin, tag } from '../kit';
import { drawingBoard322, flatArrow322, flatPlate322, knob322, paper322, traceLine322 } from '../kit/k322';
import { K349, link349, pin349, state349 } from '../kit/k349';
import { paint } from '../../models/materials';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PY = 0.288;

export default function buildM349(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(drawingBoard322(), paper322());

  // 자 A(고정)
  const rulerA = flatPlate322(K349.A_PTS.map((p) => [...p] as [number, number]), 0.04, 0.225, paint(0xc98a4b));
  rulerA.name = 'rulerA';
  g.add(rulerA);

  // B 그룹(위치 (0,0,zB)): 자 B + 손잡이 + 화살표
  const gB = new THREE.Group();
  const rulerB = flatPlate322(K349.B_PTS.map((p) => [...p] as [number, number]), 0.04, 0.225, paint(0xe2b85c));
  rulerB.name = 'rulerB';
  const handle = knob322(0.04, 0.265, 0.36, 0xc0392b);
  handle.name = 'handleB';
  handle.position.x = 0.75;
  const arrow = flatArrow322();
  arrow.name = 'arrowB';
  arrow.position.set(0.3, arrow.position.y + 0.265, 0.06);
  gB.add(rulerB, handle, arrow);
  g.add(gB);

  // 가운데 막대 그룹(원점 = 관절 J1)
  const gM = new THREE.Group();
  const bar = flatPlate322(K349.BAR_PTS.map((p) => [...p] as [number, number]), 0.04, 0.225, paint(0x7fa7c4));
  bar.name = 'middleBar';
  gM.add(bar);
  g.add(gM);

  // 마디 넷
  const mk = (name: string): THREE.Mesh => {
    const m = link349();
    m.name = name;
    g.add(m);
    return m;
  };
  const armU1 = mk('armU1');
  const armU2 = mk('armU2');
  const armD1 = mk('armD1');
  const armD2 = mk('armD2');

  // 핀 여섯
  const mkPin = (name: string, top: number, washer: boolean): THREE.Group => {
    const p = pin349(name, top, washer);
    markPin(p.children[0]!);
    g.add(p);
    return p;
  };
  const pT1 = mkPin('pinT1', 0.287, false);
  const pT2 = mkPin('pinT2', 0.287, false);
  const pJ1 = mkPin('pinJ1', 0.309, false);
  const pJ2 = mkPin('pinJ2', 0.309, false);
  const pB1 = mkPin('pinB1', 0.309, true);
  const pB2 = mkPin('pinB2', 0.309, true);
  pT1.position.set(K349.XT[0], PY, K349.ZA);
  pT2.position.set(K349.XT[1], PY, K349.ZA);

  // 선
  const base = traceLine322(2.1, 0x2f6fb0);
  base.name = 'baseLine';
  base.position.set(-1.05, 0.224, 0.75);
  g.add(base);
  const lines: THREE.Mesh[] = [];
  [0.675, 0.6, 0.525].forEach((z, k) => {
    const l = traceLine322(2.1, 0x333333);
    l.name = `traceLine${k + 1}`;
    (l.material as THREE.MeshPhysicalMaterial).transparent = true;
    l.position.set(-1.05, 0.224, z);
    lines.push(l);
    g.add(l);
  });

  g.add(
    leaderTo(tag('평행선', v(-1.3, 0.7, -0.3)), 'baseLine'),
    leaderTo(tag('자 A', v(-0.15, 0.7, -0.3)), 'rulerA'),
    leaderTo(tag('꺾인 팔', v(1.1, 0.7, -0.3)), 'armU2'),
    leaderTo(tag('가운데 막대', v(-0.95, 0.26, 0.98)), 'middleBar'),
    leaderTo(tag('관절 핀', v(0.25, 0.26, 0.98)), 'pinJ1'),
    leaderTo(tag('자 B', v(1.2, 0.26, 0.98)), 'rulerB')
  );

  let st = state349(0);
  const apply = (): void => {
    st = state349(t);
    const { alpha, J1x, zM, zB } = st;
    const J2x = J1x + 0.88;
    gB.position.z = zB;
    gM.position.set(J1x, 0, zM);
    arrow.visible = st.moving;
    arrow.position.z = st.opening ? -0.06 : 0.06;
    arrow.rotation.y = st.opening ? -Math.PI / 2 : Math.PI / 2;
    armU1.position.set(K349.XT[0], 0.277, K349.ZA);
    armU2.position.set(K349.XT[1], 0.277, K349.ZA);
    armU1.rotation.y = -alpha;
    armU2.rotation.y = -alpha;
    armD1.position.set(J1x, 0.299, zM);
    armD2.position.set(J2x, 0.299, zM);
    armD1.rotation.y = alpha - Math.PI;
    armD2.rotation.y = alpha - Math.PI;
    pJ1.position.set(J1x, PY, zM);
    pJ2.position.set(J2x, PY, zM);
    pB1.position.set(K349.XT[0], PY, zB);
    pB2.position.set(K349.XT[1], PY, zB);
    lines.forEach((l, k) => {
      l.scale.x = Math.max(st.g[k]!, 1e-4);
      l.visible = st.g[k]! > 0 && st.opacity > 0;
      (l.material as THREE.MeshPhysicalMaterial).opacity = st.opacity;
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 3.717, 2.423], target: [0, 0.24, 0.25] },
    notes: () => [
      { label: '단계', value: st.moving ? (st.opening ? 'B 를 벌리는 중' : 'B 를 미는 중 — 두 마디가 같은 각으로 접힘') : '선을 긋는 중' },
      { label: '마디 기울기', value: ((st.alpha * 180) / Math.PI).toFixed(1) + '°' },
      { label: '두 자 사이', value: (st.h - 0.24).toFixed(3) },
      { label: '메모', value: '위·아래 마디가 각각 평행사변형이라 세 막대가 늘 평행하고, 두 마디가 같은 각이면 B 가 옆으로 밀리지 않아 자 끝까지 나란하다. 가운데 막대만 옆으로 미끄러진다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
