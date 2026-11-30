// 322 삼각자 평행자 — 사각형을 대각선으로 자른 두 삼각자. B 를 누른 채 A 를 빗변 따라 밀면 A 는 돌지 않고 옮겨지고,
// A 윗변을 따라 그은 선은 모두 처음 선과 평행하다. 받침 위에 눕힌 제도판 위에서 12 초 주기.
// 설계표 docs/mm507-sheets/322.md · 키트 kit/k322.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K322, drawingBoard322, flatArrow322, flatPlate322, knob322, paper322, state322, traceLine322 } from '../kit/k322';
import { paint } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const D_HYP = Math.hypot(K322.W, K322.H);

export default function buildM322(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(drawingBoard322(), paper322());

  // 삼각자 B(고정) + 손잡이 + 붉은 빗변 띠
  const triB = flatPlate322(K322.B_PTS as unknown as [number, number][], K322.RULER_T, K322.RULER_Y0, paint(0xc98a4b));
  triB.name = 'triB';
  const knobB = knob322(0.05, 0.26, 0.31, 0x6b3f22);
  knobB.name = 'knobB';
  knobB.position.x = 0.48096;
  knobB.position.z = 0.335;
  const strip = mesh(new THREE.BoxGeometry(1.25, 0.002, 0.012), paint(0xc8553d));
  strip.name = 'hypStrip';
  strip.position.set(0.1867, 0.261, 0.155);
  strip.rotation.y = 0.588;
  g.add(triB, knobB, strip);

  // A 그룹(위치 (−1.5 d, 0, d))
  const gA = new THREE.Group();
  const triA = flatPlate322(K322.A_PTS as unknown as [number, number][], K322.RULER_T, K322.RULER_Y0, paint(0xe2b85c));
  triA.name = 'triA';
  const knobA = knob322(0.05, 0.26, 0.31, 0x6b3f22);
  knobA.name = 'knobA';
  knobA.position.x = -0.12096;
  knobA.position.z = -0.02296;
  const arrowA = flatArrow322();
  arrowA.name = 'arrowA';
  arrowA.position.x = -0.1;
  arrowA.position.y += 0.26;
  arrowA.position.z = 0.1;
  gA.add(triA, knobA, arrowA);
  g.add(gA);

  // 선 셋
  const base = traceLine322(K322.LINE_L, 0x2f6fb0);
  base.name = 'baseLine';
  base.position.set(-0.33, 0.224, -0.241);
  const line2 = traceLine322(K322.LINE_L, 0x333333);
  line2.name = 'traceLine2';
  line2.position.set(-0.51, 0.224, -0.121);
  const line3 = traceLine322(K322.LINE_L, 0x333333);
  line3.name = 'traceLine3';
  line3.position.set(-0.69, 0.224, -0.001);
  const mat2 = line2.material as THREE.MeshPhysicalMaterial;
  const mat3 = line3.material as THREE.MeshPhysicalMaterial;
  mat2.transparent = true;
  mat3.transparent = true;
  g.add(base, line2, line3);

  // 이름표 4(이름표 표 그대로)
  g.add(
    leaderTo(tag('평행선', v(-0.62, 0.62, -0.27)), 'baseLine'),
    leaderTo(tag('빗변', v(0.66, 0.62, -0.27)), 'hypStrip'),
    leaderTo(tag('A 삼각자', v(-0.72, 0.24, 0.98)), 'triA'),
    leaderTo(tag('B 삼각자', v(0.72, 0.24, 0.98)), 'triB')
  );

  const apply = (): void => {
    const s = state322(t);
    gA.position.set(-1.5 * s.d, 0, s.d);
    arrowA.visible = s.sliding || s.back;
    arrowA.rotation.y = s.back ? 0.588 : -2.5536;
    line2.scale.x = Math.max(s.g2, 1e-4);
    line2.visible = s.g2 > 0 && s.opacity > 0;
    line3.scale.x = Math.max(s.g3, 1e-4);
    line3.visible = s.g3 > 0 && s.opacity > 0;
    mat2.opacity = s.opacity;
    mat3.opacity = s.opacity;
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 3.358, 2.04], target: [0, 0.24, 0.24] },
    notes: () => {
      const s = state322(t);
      return [
        { label: '단계', value: s.sliding ? 'A 를 빗변 따라 미는 중' : s.back ? '되돌리는 중' : '선을 긋는 중' },
        { label: 'A 가 옮긴 거리', value: ((s.d * D_HYP) / K322.H).toFixed(3) },
        { label: '평행선 사이', value: '0.12' },
        { label: '메모', value: 'B 를 누른 채 A 를 빗변 따라 밀면 A 는 돌지 않고 옮겨지기만 하므로, A 윗변을 따라 그은 선은 모두 처음 선과 평행하다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
