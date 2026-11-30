// 324 가위 모양 평행자 — 두 자를 가운데에서 엇갈린 팔 둘로 이었다. 팔 한 끝은 자에 박힌 핀, 다른 끝은 다른 자의 홈 속 미끄럼 핀이라
// 뒤 자는 앞뒤로만 옮겨지고 두 자의 끝도 나란하다. 14 초 주기.
// 설계표 docs/mm507-sheets/324.md · 키트 kit/k324.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, markPin, tag } from '../kit';
import { drawingBoard322, flatArrow322, paper322, traceLine322 } from '../kit/k322';
import { K324, crossArm324, pin324, slottedRuler324, state324 } from '../kit/k324';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const PY = K324.PIN_Y;

export default function buildM324(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(drawingBoard322(), paper322());

  // 앞 자(고정)
  const front = slottedRuler324(0xc98a4b);
  front.name = 'rulerFront';
  front.position.z = K324.Z_F;
  g.add(front);

  // 뒤 자 그룹(위치 z_B) + 화살표
  const gB = new THREE.Group();
  const back = slottedRuler324(0xe2b85c);
  back.name = 'rulerBack';
  gB.add(back);
  const arrow = flatArrow322();
  arrow.name = 'arrowBack';
  arrow.position.y += 0.265;
  gB.add(arrow);
  g.add(gB);

  // 핀 다섯
  const pins = {
    P1: pin324(0.235, 0.287, false, false, 'pinP1'),
    P2: pin324(0.235, 0.309, false, true, 'pinP2'),
    S1: pin324(0.24, 0.287, true, false, 'pinS1'),
    S2: pin324(0.24, 0.309, true, true, 'pinS2'),
    C: pin324(0.268, 0.309, false, false, 'pinCenter')
  };
  for (const p of Object.values(pins)) {
    markPin(p.children[0]!);
    g.add(p);
  }

  // 팔 둘
  const arm1 = new THREE.Group();
  const m1 = crossArm324();
  m1.name = 'arm1';
  arm1.add(m1);
  const arm2 = new THREE.Group();
  const m2 = crossArm324();
  m2.name = 'arm2';
  arm2.add(m2);
  g.add(arm1, arm2);

  // 선
  const base = traceLine322(1.9, 0x2f6fb0);
  base.name = 'baseLine';
  base.position.set(-0.95, 0.224, K324.LINE_Z[0]!);
  g.add(base);
  const lines: THREE.Mesh[] = [];
  for (let k = 1; k <= 3; k++) {
    const l = traceLine322(1.9, 0x333333);
    l.name = `traceLine${k}`;
    (l.material as THREE.MeshPhysicalMaterial).transparent = true;
    l.position.set(-0.95, 0.224, K324.LINE_Z[k]!);
    lines.push(l);
    g.add(l);
  }

  g.add(
    leaderTo(tag('평행선', v(-1.25, 0.7, -0.27)), 'baseLine'),
    leaderTo(tag('자 A', v(-0.15, 0.7, -0.27)), 'rulerBack'),
    leaderTo(tag('엇갈린 팔', v(1.15, 0.7, -0.27)), 'arm2'),
    leaderTo(tag('가운데 핀', v(0.65, 1.3, -0.27)), 'pinCenter'),
    leaderTo(tag('홈과 핀 B', v(-0.75, 0.26, 0.96)), 'pinS2'),
    leaderTo(tag('고정 자 A', v(0.75, 0.26, 0.96)), 'rulerFront')
  );

  const apply = (): void => {
    const s = state324(t);
    gB.position.z = s.zB;
    arrow.visible = s.moving;
    arrow.position.x = 0.3;
    arrow.position.z = s.opening ? 0.1 : -0.1;
    arrow.rotation.y = s.opening ? Math.PI / 2 : -Math.PI / 2;
    pins.P1.position.set(K324.X_FIX, PY, K324.Z_F);
    pins.P2.position.set(K324.X_FIX, PY, s.zB);
    pins.S1.position.set(s.xS, PY, s.zB);
    pins.S2.position.set(s.xS, PY, K324.Z_F);
    pins.C.position.set(s.cx, PY, s.cz);
    arm1.position.set(s.xS, 0.277, s.zB);
    arm1.rotation.y = s.psi1;
    arm2.position.set(K324.X_FIX, 0.299, s.zB);
    arm2.rotation.y = s.psi2;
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
      const s = state324(t);
      return [
        { label: '단계', value: s.moving ? (s.opening ? '뒤 자를 벌리는 중' : '뒤 자를 미는 중 — 팔이 접힘') : '선을 긋는 중' },
        { label: '두 자 사이', value: (s.h - 0.25).toFixed(3) },
        { label: '홈 속 핀 x', value: s.xS.toFixed(3) },
        { label: '메모', value: '엇갈린 두 팔은 가운데 핀에서 서로를 반으로 나누므로 두 자는 늘 평행하고, 홈 속 핀 둘이 같이 미끄러져 두 자의 끝도 나란히 맞는다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
