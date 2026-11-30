// 430 위타식 물레방아 — 홈통 끝에서 떨어진 물이 오른쪽 위 물통에 차고, 그 무게로 바퀴가 시계로 돈다.
// 바퀴 각 θ = −22.5°·t 하나만 시간표, 물통 물은 물통 다각형 자르기 + 이분법(키트 k430 해석 식).
// 설계표 docs/mm507-sheets/430.md · 키트 kit/k430.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, rotArrow, shaftZ, tag } from '../kit';
import { extrude, mesh, shapeFrom, type V2 } from '../../models/parts/geom';
import { paint } from '../../models/materials';
import { K430, dots430, scenery430, waterPoly430, wheel430, type Water430 } from '../kit/k430';

const DEG = Math.PI / 180;
const mod = (a: number, m: number): number => ((a % m) + m) % m;
const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function waterMat(): THREE.MeshPhysicalMaterial {
  const m = paint(0x2f7fd8);
  m.transparent = true;
  m.opacity = 0.9;
  return m;
}

export default function buildM430(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());
  g.add(scenery430());

  // 굴대 축(뒤판 보스에서 앞 0.30 까지)
  const axle = shaftZ(K430.W[0], K430.W[1], 0.30, 0.06);
  axle.name = 'axle';
  g.add(axle);

  // 바퀴(회전은 apply 에서 θ 로)
  const wheel = wheel430();
  g.add(wheel);

  // 물통 속 물 12 — 한 그룹에 세계 좌표로 두고(바퀴 그룹 밖) 매 프레임 물 다각형으로 다시 만듦
  const waterGroup = new THREE.Group();
  waterGroup.name = 'bucketWater';
  g.add(waterGroup);
  const waters: THREE.Mesh[] = [];
  for (let k = 0; k < K430.NB; k++) {
    const w = mesh(new THREE.BufferGeometry(), waterMat());
    w.name = `water${k}`;
    w.castShadow = false;
    w.visible = false;
    waterGroup.add(w);
    waters.push(w);
  }

  // 프레임 사이 물 상태(쏟아짐 물방울이 읽음)
  const lastW: Water430[] = [];

  // ── 물방울 셋 묶음: 홈통 표면 · 떨어지는 물줄기 · 쏟아짐 ──
  const fl0: V2 = [-1.90, 2.955]; // 홈통 물 표면 길
  const fl1: V2 = [0.20, 2.795];
  const flLen = Math.hypot(fl1[0] - fl0[0], fl1[1] - fl0[1]);
  const flu: V2 = [(fl1[0] - fl0[0]) / flLen, (fl1[1] - fl0[1]) / flLen];
  const dotsFlume = dots430(
    (tt, j) => {
      const s = mod(0.21 * j + 0.6 * tt, flLen);
      return [fl0[0] + flu[0] * s, fl0[1] + flu[1] * s];
    },
    10,
    0x9fd3ff,
    0.02
  );
  dotsFlume.group.name = 'dotsFlume';

  const J = K430.JET;
  const dotsJet = dots430(
    (tt, j) => {
      const tau = mod(0.0315 * j + tt, J.tEnd);
      return [J.x0 + J.vx * tau, J.y0 - 0.5 * J.g * tau * tau];
    },
    8,
    0x9fd3ff,
    0.03
  );
  dotsJet.group.name = 'dotsJet';

  // 쏟아짐: 넘치는 물통마다 물방울 4 개 — 입술 L_k 오른쪽 0.03 에서 수직으로, 아래 물 0.40 에서 사라짐
  const dotsSpill = dots430(
    (tt, j) => {
      const w = lastW[j >> 2];
      if (w === undefined || !w.spilling) return null;
      const fall = mod(0.25 * (j % 4) + 1.6 * tt, w.Lk[1] - K430.TAIL_Y);
      return [w.Lk[0] + 0.03, w.Lk[1] - fall];
    },
    K430.NB * 4,
    0x9fd3ff,
    0.03
  );
  dotsSpill.group.name = 'dotsSpill';
  g.add(dotsFlume.group, dotsJet.group, dotsSpill.group);

  // 회전 화살표(시계)
  const arrow = rotArrow(0.55, false);
  arrow.name = 'rotArrow';
  arrow.position.set(K430.W[0], K430.W[1], 0.30);
  g.add(arrow);

  // 이름표 여덟(이름표 표 그대로)
  g.add(
    leaderTo(tag('물길 홈통', v(-1.20, 3.20, 0.3)), 'flume'),
    leaderTo(tag('떨어지는 물', v(1.00, 2.95, 0.3)), 'jet'),
    leaderTo(tag('물통 버킷', v(1.45, 2.20, 0.3)), 'boards'),
    leaderTo(tag('바퀴살', v(-0.55, 1.95, 0.3)), 'spokes'),
    leaderTo(tag('굴대', v(0.35, 1.35, 0.3)), 'hub'),
    leaderTo(tag('쏟아지는 물', v(1.50, 1.20, 0.3)), 'spillSheet'),
    leaderTo(tag('아랫물길', v(1.30, 0.55, 0.3)), 'tailWater'),
    leaderTo(tag('돌 벽', v(-1.55, 1.05, 0.3)), 'masonry')
  );

  // ── 자세: θ 하나에서 매번 다시 계산(결정적) ──
  let theta = 0;
  let filled = 0;
  let rightPct = 0;
  const apply = (): void => {
    theta = K430.OMEGA * DEG * t;
    wheel.rotation.z = theta;
    filled = 0;
    let total = 0;
    let right = 0;
    for (let k = 0; k < K430.NB; k++) {
      const w = waterPoly430(theta, k);
      lastW[k] = w;
      const wm = waters[k]!;
      if (w.area > 1e-6 && w.pts.length >= 3) {
        const old = wm.geometry;
        wm.geometry = extrude(shapeFrom(w.pts), 0.36); // z −0.18~0.18(앞 투명판 뒤)
        wm.visible = true;
        old.dispose();
      } else {
        wm.visible = false;
      }
      if (w.area > 0.001) filled++;
      total += w.area;
      let sx = 0;
      for (const p of w.pts) sx += p[0];
      if (w.pts.length > 0 && sx / w.pts.length > K430.W[0]) right += w.area;
    }
    rightPct = total > 1e-9 ? Math.round((right / total) * 100) : 0;
    dotsFlume.place(t);
    dotsJet.place(t);
    dotsSpill.place(t);
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.6, 5.4], target: [0, 1.6, 0] },
    notes: () => [
      { label: '바퀴 각', value: mod(-theta / DEG, 360).toFixed(0) + '°' },
      { label: '물이 찬 물통', value: `${filled} 칸 / ${K430.NB} 칸` },
      { label: '오른쪽 물 무게 몫', value: `${rightPct} 퍼센트` },
      { label: '메모', value: '물은 바퀴 꼭대기 오른쪽 물통에 담기고, 그 무게로 바퀴가 시계 방향으로 돈다' },
      { label: '메모', value: '물통이 바닥 가까이에서 기울면 물을 아래 물길로 쏟고 빈 채로 왼쪽을 올라간다' },
    ],
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    },
  };
}
