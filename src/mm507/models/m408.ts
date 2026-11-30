// 408 원점 모으기 자(센트로리니어드) — 두 다리의 등이 두 핀에 기대어 미끄러지면 관절은 두 핀과 먼 점 V 를 지나는 원 위를 돈다.
// 날과 다리 사이 각이 일정하니 날의 그리는 가장자리 연장선은 늘 V 를 지난다. 연필이 날을 따라 선 다섯을 긋고, 연장 점선이 V 에서 만난다. 12 초 주기.
// 설계표 docs/mm507-sheets/408.md · 키트 kit/k408.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import {
  K408,
  centrolinead408,
  dashesInto408,
  drawnLines408,
  geoFromPos408,
  linePt408,
  pin408,
  state408,
  stripInto408,
  updateDrawnLines408
} from '../kit/k408';
import { paint, wood } from '../../models/materials';
import { mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const RAD = 180 / Math.PI;

export default function buildM408(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 제도판·종이
  const board = mesh(new THREE.BoxGeometry(3.8, 0.04, 1.08), wood(0x9a6a40));
  board.name = 'drawingBoard';
  board.position.set(0, 0.2, 0.26);
  g.add(board);
  const paper = mesh(new THREE.BoxGeometry(3.7, 0.002, 1.05), paint(0xf4efe2));
  paper.name = 'paper';
  paper.position.set(0, 0.221, 0.255);
  g.add(paper);

  // 먼 점 표시(붉은 원판 + 십자)
  const mark = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.004, 28), paint(0xc8553d));
  mark.name = 'vanishMark';
  mark.position.set(K408.V[0], 0.224, K408.V[1]);
  g.add(mark);
  const crossArr: number[] = [];
  stripInto408(crossArr, [K408.V[0] - 0.05, K408.V[1]], [K408.V[0] + 0.05, K408.V[1]], 0.004, 0.222, 0.2258);
  stripInto408(crossArr, [K408.V[0], K408.V[1] - 0.05], [K408.V[0], K408.V[1] + 0.05], 0.004, 0.222, 0.2258);
  const cross = mesh(geoFromPos408(crossArr), paint(0xc8553d));
  cross.castShadow = false;
  g.add(cross);

  // 가운데 선(V → 핀 선)·가로지르는 선(P1 → P2) 점선
  const guideArr: number[] = [];
  dashesInto408(guideArr, [K408.V[0], K408.V[1]], [-0.6, K408.V[1]], 0.04, 0.03, 0.004, 0.222, 0.224);
  dashesInto408(guideArr, [K408.P1[0], K408.P1[1]], [K408.P2[0], K408.P2[1]], 0.04, 0.03, 0.004, 0.222, 0.2235);
  const guides = mesh(geoFromPos408(guideArr), paint(0x8a8a8a));
  guides.name = 'guideLines';
  guides.castShadow = false;
  g.add(guides);

  // 핀 둘(고정)
  const pinUpper = pin408('pinUpper');
  pinUpper.position.set(K408.P1[0], 0, K408.P1[1]);
  const pinLower = pin408('pinLower');
  pinLower.position.set(K408.P2[0], 0, K408.P2[1]);
  g.add(pinUpper, pinLower);

  // 연장 점선(각 선의 시작 → V)
  const extArr: number[] = [];
  for (let k = 0; k < 5; k++) {
    dashesInto408(extArr, linePt408(k, K408.S0), [K408.V[0], K408.V[1]], 0.05, 0.04, 0.004, 0.222, 0.2225);
  }
  const ext = mesh(geoFromPos408(extArr), paint(0x4a74c0));
  ext.name = 'extLines';
  ext.castShadow = false;
  const extMat = ext.material as THREE.MeshPhysicalMaterial;
  extMat.transparent = true;
  extMat.opacity = 0;
  g.add(ext);

  // 그은 선
  const lines = drawnLines408();
  g.add(lines);

  // 기구
  const tool = new THREE.Group();
  tool.name = 'centrolinead';
  tool.add(centrolinead408());
  g.add(tool);

  // 연필(그룹 원점 = 끝)
  const pencil = new THREE.Group();
  pencil.name = 'pencil';
  const cone = mesh(new THREE.CylinderGeometry(0.012, 0, 0.074, 20), paint(0x333333));
  cone.position.y = 0.037;
  const body = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.326, 20), paint(0xf2c230));
  body.name = 'pencilBody';
  body.position.y = 0.237;
  pencil.add(cone, body);
  g.add(pencil);

  const tags = [
    leaderTo(tag('먼 점', v(-1.4, 0.3, -0.1)), 'vanishMark'),
    leaderTo(tag('다리', v(-0.55, 0.35, -0.15)), 'legUpper'),
    leaderTo(tag('연필', v(1.2, 0.4, -0.15)), 'pencilBody'),
    leaderTo(tag('그은 선', v(0.5, 0.35, -0.2)), 'drawnLines'),
    leaderTo(tag('고정 핀', v(-0.85, 0.3, 0.72)), 'pinLower'),
    leaderTo(tag('관절판', v(0.15, 0.3, 0.72)), 'jointDisc'),
    leaderTo(tag('날', v(1.1, 0.3, 0.72)), 'blade')
  ];
  g.add(...tags);
  const lineTag = tags[3]!;

  const apply = (): void => {
    const s = state408(t);
    tool.position.set(s.J[0], 0.243, s.J[1]);
    tool.rotation.y = -(s.beta / RAD);
    pencil.position.set(s.pen[0], 0.226 + s.penUp, s.pen[1]);
    updateDrawnLines408(lines, s);
    extMat.opacity = s.extOpacity;
    ext.visible = s.extOpacity > 0.001;
    lineTag.visible = s.done > 0 || s.partial >= 0;
  };
  apply();

  return {
    group: g,
    view: { pos: [-0.07, 3.55, 1.85], target: [-0.07, 0.24, 0.27] },
    notes: () => {
      const s = state408(t);
      return [
        { label: '관절 각', value: s.phi.toFixed(1) + '°' },
        { label: '날 기울기', value: s.beta.toFixed(1) + '°' },
        { label: '그은 선', value: s.done + ' / 5' },
        { label: '메모', value: '두 다리가 두 핀에 기대어 움직이면 다리 사이 각이 일정해 관절은 원 위를 돈다. 날과 다리 사이 각도 일정하니 날 가장자리 연장선은 늘 원 위의 한 점(먼 점)을 지난다' },
        { label: '메모', value: '모이는 선을 늘일 수 없으면 각 선에 나란한 선을 안쪽으로 그어 그 모임으로 기구를 맞춘다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
