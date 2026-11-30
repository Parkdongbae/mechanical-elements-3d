// 386 접이식 서재 사다리 — 가로대 넷이 두 옆판(반원 기둥)에 핀으로 달려 평행사변형이 된다.
// 가운데 사다리의 오른쪽 옆판이 위·왼쪽으로 올라오며 닫혀 둥근 장대가 되고, 가로대는 납작한 면의 홈 속으로 들어간다.
// 왼쪽은 펼친 모양, 오른쪽은 닫은 모양(판화처럼 고정). 8 초 주기.
// 설계표 docs/mm507-sheets/386.md · 키트 kit/k386.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K386, ladder386, state386 } from '../kit/k386';
import { paint } from '../../models/materials';
import { annularSector, extrude, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const RAD = 180 / Math.PI;
const STAGE_TXT = ['펼침', '접는 중', '닫힘(둥근 장대)', '펴는 중'];

export default function buildM386(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  const [X1, X2, X3] = K386.XS as [number, number, number];
  const open = ladder386(X1, 0, {
    stileL: 'stileL_open',
    stileR: 'stileR_open',
    rung: (k) => 'rungO' + k,
    pinL: (k) => 'pinFO' + k,
    pinR: (k) => 'pinMO' + k
  });
  const mid = ladder386(X2, 0, {
    stileL: 'stileFixed',
    stileR: 'stileMoving',
    rung: (k) => 'rung' + k,
    pinL: (k) => 'pinFixed' + k,
    pinR: (k) => 'pinMoving' + k
  });
  const closed = ladder386(X3, K386.PHI_C, {
    stileL: 'stileL_closed',
    stileR: 'stileR_closed',
    rung: (k) => 'rungC' + k,
    pinL: (k) => 'pinFC' + k,
    pinR: (k) => 'pinMC' + k
  });
  g.add(open.group, mid.group, closed.group);

  // 각도 부채꼴 — 가운데 사다리 맨 아래 가로대 왼쪽 핀 둘레 0° → φ
  const fan = mesh(new THREE.BufferGeometry(), paint(0xc8553d));
  fan.name = 'angleFan';
  fan.position.set(X2 - K386.E, K386.YK[0]!, 0.12);
  fan.castShadow = false;
  g.add(fan);
  let fanPhi = -1;

  g.add(
    leaderTo(tag('펼친 모양', v(-1.15, 3.36, 0.3)), 'stileR_open'),
    leaderTo(tag('닫은 모양', v(1.95, 3.05, 0.3)), 'stileR_closed'),
    leaderTo(tag('고정 옆판', v(-0.95, 0.45, 0.3)), 'stileFixed'),
    leaderTo(tag('움직이는 옆판', v(0.85, 0.3, 0.3)), 'stileMoving'),
    leaderTo(tag('가로대', v(0.78, 1.75, 0.3)), 'rung3'),
    leaderTo(tag('핀', v(-0.72, 1.3, 0.3)), 'pinFixed2'),
    leaderTo(tag('둥근 장대', v(1.95, 1.4, 0.3)), 'stileL_closed')
  );

  const apply = (): void => {
    const s = state386(t);
    mid.right.position.set(s.dx, s.dy, 0);
    mid.rungs.forEach((r) => (r.rotation.z = s.phi));
    if (Math.abs(s.phi - fanPhi) > 1e-4) {
      fanPhi = s.phi;
      fan.geometry.dispose();
      if (s.phi < 1e-3) {
        fan.visible = false;
      } else {
        fan.geometry = extrude(annularSector(0, 0.1, 0, s.phi), 0.004, 0);
        fan.visible = true;
      }
    }
  };
  apply();

  return {
    group: g,
    view: { pos: [0, 1.8, 7.4], target: [0, 1.75, 0] },
    notes: () => {
      const s = state386(t);
      return [
        { label: '펼침 각', value: (s.phi * RAD).toFixed(1) + '°' },
        { label: '상태', value: STAGE_TXT[s.stage]! },
        { label: '옆판 사이 틈', value: (K386.L * Math.cos(s.phi) - 2 * K386.E).toFixed(3) },
        { label: '움직이는 옆판이 오른 높이', value: s.dy.toFixed(3) },
        { label: '메모', value: '가로대 양 끝이 두 옆판에 핀으로 달려 평행사변형이 된다. 한쪽 옆판을 밀어 올리면 가로대가 모두 같이 기울고 옆판이 맞붙어 둥근 장대가 되며, 가로대는 납작한 면의 홈 속으로 들어간다' },
        { label: '메모', value: '왼쪽은 펼친 모양, 오른쪽은 닫은 모양을 판화처럼 고정해 두고 가운데 사다리만 움직인다. 닫힐 때 이웃 가로대 끝이 부딪히지 않게 가로대 간격을 판화보다 조금 넓혔다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
