// 381 보워리의 목수용 조임쇠 — 긴 작업대 왼쪽 끝에 V 자로 벌어진 두 뺨(위로 갈수록 안으로 기운 제비꼬리)이 있고,
// 주황 쐐기 둘이 뺨의 빗면을 따라 왼쪽으로 미끄러지며 가운데로 다가와 대패질할 나무를 양쪽에서 문다.
// 설계표 docs/mm507-sheets/381.md · 키트 kit/k381.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K381, cheek381, state381, vin381, wedge381, type State381 } from '../kit/k381';
import { paint, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export default function buildM381(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // ── 작업대 ──
  const bed = mesh(new THREE.BoxGeometry(2.9, 0.202, 1.0).translate(0, 0.279, 0.25), wood(0xb08850));
  bed.name = 'bed';
  g.add(bed);

  // ── 뺨 둘 ──
  const cheekMat = wood(0x5e3c22);
  const bBack: [number, number][] = [[-1.45, 0.181], [-0.3375, -0.138], [-0.3375, -0.25], [-1.45, -0.25]];
  const tBack: [number, number][] = [[-1.45, 0.2346], [-0.3375, -0.0844], [-0.3375, -0.25], [-1.45, -0.25]];
  const flip = (a: [number, number][]): [number, number][] => a.map(([x, z]) => [x, 0.5 - z]);
  const cheekBack = mesh(cheek381(bBack, tBack), cheekMat);
  cheekBack.name = 'cheekBack';
  const cheekFront = mesh(cheek381(flip(bBack), flip(tBack)), cheekMat);
  cheekFront.name = 'cheekFront';
  g.add(cheekBack, cheekFront);

  // ── 쐐기 둘 ──
  const wedgeMat = paint(0xe07b2a);
  const wedgeBack = mesh(wedge381(-1), wedgeMat);
  wedgeBack.name = 'wedgeBack';
  const wedgeFront = mesh(wedge381(1), wedgeMat);
  wedgeFront.name = 'wedgeFront';
  g.add(wedgeBack, wedgeFront);

  // ── 대패질할 나무 ──
  const board = mesh(new THREE.BoxGeometry(2.41, 0.57, 0.28).translate(0.395, 0.667, 0.25), wood(0xead7a6));
  board.name = 'board';
  g.add(board);

  // ── 눈금: 앞 뺨 윗면 ──
  const marks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 13; i++) {
    const x = -0.95 + i * 0.05;
    const ze = 0.2654 + (x + 1.45) * K381.TAN_V;
    marks.push(new THREE.BoxGeometry(0.008, 0.004, 0.06).translate(x, 0.582, ze + 0.04));
  }
  const markMesh = mesh(merge(marks), paint(0xf4efe0));
  markMesh.name = 'marks';
  g.add(markMesh);

  // ── 이름표 ──
  g.add(
    leaderTo(tag('작업대', v(1.3, 0.55, 0.8)), 'bed'),
    leaderTo(tag('뒤 뺨', v(-1.2, 1.35, -0.25)), 'cheekBack'),
    leaderTo(tag('앞 뺨', v(-1.3, 0.72, 0.8)), 'cheekFront'),
    leaderTo(tag('뒤 쐐기', v(-0.4, 1.85, -0.25)), 'wedgeBack'),
    leaderTo(tag('앞 쐐기', v(-0.05, 1.42, 0.8)), 'wedgeFront'),
    leaderTo(tag('대패질할 나무', v(1.1, 1.8, 0.1)), 'board')
  );

  // ── 자세: 닫힌 식으로 매번 다시 계산 ──
  let st: State381 = state381(0);
  const apply = (): void => {
    st = state381(t);
    const vi = vin381(st.p);
    wedgeBack.position.set(st.p, 0.382, K381.ZC - vi);
    wedgeFront.position.set(st.p, 0.382, K381.ZC + vi);
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.9, 3.7, 3.6], target: [0.05, 0.45, 0.25] },
    notes: () => [
      { label: '쐐기 밀린 거리', value: (K381.P_O - st.p).toFixed(3) },
      { label: '나무와의 틈', value: st.gap.toFixed(3) },
      { label: '상태', value: st.tc < 1 ? '풀림' : st.gap < 0.0035 ? '꽉 물림' : st.tc < 3 ? '밀어 넣는 중' : '빼내는 중' },
      { label: '메모', value: '뺨 안쪽 면이 16° 비스듬해, 쐐기를 0.35 밀면 쐐기 안쪽 면이 0.10 다가와 나무를 양쪽에서 문다' },
      { label: '메모', value: '뺨 면은 위로 갈수록 안으로 15° 기운 제비꼬리라 쐐기가 위로 빠지지 않는다(왼쪽 끝면에서 보임). 판화처럼 두 쐐기를 같은 거리만큼 함께 민다' }
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
