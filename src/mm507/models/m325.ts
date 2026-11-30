// 325 평행사변형 평행자 — 길이가 같은 두 흔들 팔 C, C 가 두 자의 핀 넷을 평행사변형으로 이어, 팔이 기울어도 두 자는 늘 평행하다.
// B 를 누른 채 A 를 밀면 A 는 원호를 따라(앞으로, 왼쪽으로 조금) 평행하게 옮겨진다. 14 초 주기.
// 설계표 docs/mm507-sheets/325.md · 키트 kit/k325.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, markPin, tag } from '../kit';
import { drawingBoard322, flatArrow322, flatPlate322, paper322, traceLine322 } from '../kit/k322';
import { K325, pin325, state325, swingArm325 } from '../kit/k325';
import { paint } from '../../models/materials';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PY = K325.PIN_Y;
const RAD = 180 / Math.PI;

export default function buildM325(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(drawingBoard322(), paper322());

  // 자 B(고정)
  const rulerB = flatPlate322([[-1.08, 0.42], [-1.08, 0.68], [0.92, 0.68], [0.92, 0.42]], 0.04, 0.225, paint(0xc98a4b));
  rulerB.name = 'rulerB';
  g.add(rulerB);

  // A 그룹(위치 (x_A, 0, z_A)) — 자 + 화살표
  const gA = new THREE.Group();
  const rulerA = flatPlate322([[-1, -0.13], [-1, 0.13], [1, 0.13], [1, -0.13]], 0.04, 0.225, paint(0xe2b85c));
  rulerA.name = 'rulerA';
  gA.add(rulerA);
  const arrow = flatArrow322();
  arrow.name = 'arrowA';
  arrow.position.y += 0.265;
  gA.add(arrow);
  g.add(gA);

  // 핀 넷
  const pinA1 = pin325('pinA1');
  const pinA2 = pin325('pinA2');
  const pinB1 = pin325('pinB1');
  const pinB2 = pin325('pinB2');
  for (const p of [pinA1, pinA2, pinB1, pinB2]) {
    markPin(p.children[0]!);
    g.add(p);
  }
  pinB1.position.set(K325.B_PINS[0]![0], PY, K325.B_PINS[0]![1]);
  pinB2.position.set(K325.B_PINS[1]![0], PY, K325.B_PINS[1]![1]);

  // 팔 둘
  const armC1 = new THREE.Group();
  const mC1 = swingArm325();
  mC1.name = 'armC1';
  armC1.add(mC1);
  const armC2 = new THREE.Group();
  const mC2 = swingArm325();
  mC2.name = 'armC2';
  armC2.add(mC2);
  g.add(armC1, armC2);

  // 선
  const base = traceLine322(1.9, 0x2f6fb0);
  base.name = 'baseLine';
  base.position.set(-0.8725, 0.224, K325.LINE_Z[0]!);
  g.add(base);
  const lineX = [-0.9368, -0.9863, -1.0228];
  const lines: THREE.Mesh[] = [];
  for (let k = 1; k <= 3; k++) {
    const l = traceLine322(1.9, 0x333333);
    l.name = `traceLine${k}`;
    (l.material as THREE.MeshPhysicalMaterial).transparent = true;
    l.position.set(lineX[k - 1]!, 0.224, K325.LINE_Z[k]!);
    lines.push(l);
    g.add(l);
  }

  g.add(
    leaderTo(tag('평행선', v(-1.3, 0.7, -0.27)), 'baseLine'),
    leaderTo(tag('자 A', v(-0.25, 0.7, -0.27)), 'rulerA'),
    leaderTo(tag('흔들 팔 C', v(1.08, 0.7, -0.27)), 'armC2'),
    leaderTo(tag('돌쩌귀 핀', v(-0.7, 0.26, 0.96)), 'pinB1'),
    leaderTo(tag('자 B', v(0.7, 0.26, 0.96)), 'rulerB')
  );

  const apply = (): void => {
    const s = state325(t);
    gA.position.set(s.xA, 0, s.zA);
    arrow.visible = s.moving;
    arrow.position.x = 0.4;
    arrow.position.z = s.opening ? 0.1 : -0.1;
    arrow.rotation.y = s.opening ? Math.PI / 2 - s.theta : -(Math.PI / 2 + s.theta);
    pinA1.position.set(s.xA - 0.875, PY, s.zA);
    pinA2.position.set(s.xA - 0.25, PY, s.zA);
    armC1.position.set(s.xA - 0.875, 0.277, s.zA);
    armC1.rotation.y = -s.theta;
    armC2.position.set(s.xA - 0.25, 0.277, s.zA);
    armC2.rotation.y = -s.theta;
    lines.forEach((l, k) => {
      l.scale.x = Math.max(s.g[k]!, 1e-4);
      l.visible = s.g[k]! > 0 && s.opacity > 0;
      (l.material as THREE.MeshPhysicalMaterial).opacity = s.opacity;
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 3.717, 2.423], target: [0, 0.24, 0.25] },
    notes: () => {
      const s = state325(t);
      return [
        { label: '단계', value: s.moving ? (s.opening ? 'A 를 벌리는 중' : 'A 를 미는 중 — 팔이 누움') : '선을 긋는 중' },
        { label: '팔 기울기', value: (s.theta * RAD).toFixed(1) + '°' },
        { label: '두 자 사이', value: (s.h - 0.26).toFixed(3) },
        { label: '메모', value: '두 팔의 길이가 같고 두 자 위 핀 사이도 같아 네 핀이 평행사변형을 이루므로, 팔이 기울어도 두 자는 늘 평행하다. A 는 원호를 따라 옆으로도 조금 밀린다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
