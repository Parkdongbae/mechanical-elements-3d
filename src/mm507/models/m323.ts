// 323 바퀴 달린 평행자 — 자 B 밑에 같은 크기의 두 바퀴 A, A 가 축 C 하나로 이어져 있어, 자를 밀면 두 바퀴가 같이 구르며
// 자는 돌지 않고 평행하게만 움직인다. 멈출 때마다 뒤 가장자리 따라 선을 긋는다. 12 초 주기.
// 설계표 docs/mm507-sheets/323.md · 키트 kit/k323.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { drawingBoard322, flatArrow322, paper322, traceLine322 } from '../kit/k322';
import { K323, bearing323, nickedWheel323, rulerWithSlots323, state323 } from '../kit/k323';
import { paint, steel } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM323(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(drawingBoard322(), paper322());

  // 자 그룹(위치 z = d)
  const gR = new THREE.Group();
  const ruler = rulerWithSlots323();
  ruler.name = 'rulerB';
  gR.add(ruler);
  (['bearingL', 'bearingMid', 'bearingR'] as const).forEach((nm, i) => {
    const b = bearing323();
    b.name = nm;
    b.position.set([-1, 0, 1][i]!, 0, K323.Z0);
    gR.add(b);
  });
  const arrow = flatArrow322();
  arrow.name = 'arrowB';
  arrow.position.y += 0.265;
  gR.add(arrow);
  g.add(gR);

  // 축 C 그룹(위치 (0, 0.293, 0.015 + d), rotation.x = φ)
  const gA = new THREE.Group();
  const axleGeo = new THREE.CylinderGeometry(0.015, 0.015, 2.12, 20);
  axleGeo.rotateZ(Math.PI / 2);
  const axle = mesh(axleGeo, steel());
  axle.name = 'axleC';
  gA.add(axle);
  const markGeo = new THREE.BoxGeometry(0.3, 0.004, 0.006);
  const axleMark = mesh(markGeo, paint(0xf2b619));
  axleMark.name = 'axleMark';
  axleMark.position.set(0.5, 0.017, 0);
  gA.add(axleMark);
  for (const sx of [-1, 1]) {
    const capGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.02, 24);
    capGeo.rotateZ(Math.PI / 2);
    const cap = mesh(capGeo, steel());
    cap.position.x = sx * 1.037;
    gA.add(cap);
  }
  const wL = nickedWheel323('wheelL', -1);
  wL.position.x = -K323.WHEEL_X;
  const wR = nickedWheel323('wheelR', 1);
  wR.position.x = K323.WHEEL_X;
  gA.add(wL, wR);
  g.add(gA);

  // 선(종이 위)
  const base = traceLine322(2.0, 0x2f6fb0);
  base.name = 'baseLine';
  base.position.set(-1.0, 0.224, K323.LINE_Z[0]!);
  g.add(base);
  const lines: THREE.Mesh[] = [];
  for (let k = 1; k <= 4; k++) {
    const l = traceLine322(2.0, 0x333333);
    l.name = `traceLine${k}`;
    (l.material as THREE.MeshPhysicalMaterial).transparent = true;
    l.position.set(-1.0, 0.224, K323.LINE_Z[k]!);
    lines.push(l);
    g.add(l);
  }

  g.add(
    leaderTo(tag('평행선', v(-0.55, 0.70, -0.27)), 'baseLine'),
    leaderTo(tag('축 C', v(0.55, 0.72, -0.27)), 'axleC'),
    leaderTo(tag('바퀴 A', v(-0.62, 0.26, 0.95)), 'wheelL'),
    leaderTo(tag('자 B', v(0.62, 0.26, 0.95)), 'rulerB')
  );

  const apply = (): void => {
    const s = state323(t);
    gR.position.z = s.d;
    gA.position.set(0, K323.AXLE_Y, K323.Z0 + s.d);
    gA.rotation.x = s.phi;
    arrow.visible = s.rolling || s.back;
    if (s.back) {
      arrow.position.x = -0.45;
      arrow.position.z = 0.13;
      arrow.rotation.y = Math.PI / 2;
    } else {
      arrow.position.x = -0.45;
      arrow.position.z = -0.1;
      arrow.rotation.y = -Math.PI / 2;
    }
    lines.forEach((l, k) => {
      l.scale.x = Math.max(s.g[k]!, 1e-4);
      l.visible = s.g[k]! > 0 && s.opacity > 0;
      (l.material as THREE.MeshPhysicalMaterial).opacity = s.opacity;
    });
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 3.717, 2.413], target: [0, 0.24, 0.24] },
    notes: () => {
      const s = state323(t);
      return [
        { label: '단계', value: s.rolling ? '자를 미는 중 — 두 바퀴가 같이 구름' : s.back ? '되굴리는 중' : '선을 긋는 중' },
        { label: '민 거리', value: s.d.toFixed(3) },
        { label: '바퀴 각', value: ((s.phi * 180) / Math.PI).toFixed(0) + '° (왼쪽 = 오른쪽)' },
        { label: '메모', value: '두 바퀴가 한 축에 박혀 늘 같은 만큼 구르므로 자는 돌지 않고 평행하게만 움직인다. 바퀴 테의 잔 홈이 종이를 붙잡는다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
