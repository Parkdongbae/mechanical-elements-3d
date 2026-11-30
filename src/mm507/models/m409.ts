// 409 비례 컴퍼스 — 눕힌 제도판 위에 두 다리가 축에서 X 로 엇갈린다.
// 축 나사가 홈을 따라 옮겨 가며(비 r 1→2) 긴 끝 벌림이 0.45·r 로 벌어지고,
// 붉은 옮긴 선을 0.45·1·1.5·2 길이로 세 번 남긴 뒤 지운다. 주기 12 s.
// 설계표 docs/mm507-sheets/409.md · 키트 kit/k409.ts
import * as THREE from 'three';
import { type MovementModel } from '../types';
import { displayStand, leaderTo, tag } from '../kit';
import { K409, leg409, needle409, state409 } from '../kit/k409';
import { paint, steel, wood } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
const Y_TIP = 0.222; // 바늘 끝·종이 윗면

/** 옮긴 선 한 줄(점 둘 + 띠) — 세계 (x, z0)~(x, z1), y 0.222~0.226 */
function copyLine409(x: number, z0: number, z1: number): THREE.Mesh {
  const geos: THREE.BufferGeometry[] = [];
  for (const z of [z0, z1]) {
    const dot = new THREE.CylinderGeometry(0.012, 0.012, 0.004, 20);
    dot.translate(x, 0.224, z);
    geos.push(dot);
  }
  const strip = new THREE.BoxGeometry(0.006, 0.004, z1 - z0);
  strip.translate(x, 0.224, (z0 + z1) / 2);
  geos.push(strip);
  const m = mesh(merge(geos), paint(0xc8553d));
  m.castShadow = false;
  (m.material as THREE.MeshPhysicalMaterial).transparent = true;
  return m;
}

export default function buildM409(): MovementModel {
  const g = new THREE.Group();
  let t = 0;
  g.add(displayStand());

  // 제도판·종이
  const board = mesh(new THREE.BoxGeometry(3.2, 0.04, 1.08), wood(0x9a6a40));
  board.name = 'drawingBoard';
  board.position.set(0, 0.2, 0.26);
  g.add(board);
  const paper = mesh(new THREE.BoxGeometry(3.0, 0.002, 1.05), paint(0xf4efe2));
  paper.name = 'paper';
  paper.position.set(0, 0.221, 0.255);
  g.add(paper);

  // 주어진 선(검정): 세로 줄 + 양 끝 가로 눈금 — 짧은 바늘 자리 S1·S2 와 한 변수
  const z1 = K409.Z0 - K409.M / 2;
  const z2 = K409.Z0 + K409.M / 2;
  const mainGeo = new THREE.BoxGeometry(0.004, 0.002, K409.M);
  mainGeo.translate(K409.XS, 0.223, K409.Z0);
  const endGeoA = new THREE.BoxGeometry(0.06, 0.002, 0.004);
  endGeoA.translate(K409.XS, 0.223, z1);
  const endGeoB = new THREE.BoxGeometry(0.06, 0.002, 0.004);
  endGeoB.translate(K409.XS, 0.223, z2);
  const givenLine = mesh(merge([mainGeo, endGeoA, endGeoB]), paint(0x222222));
  givenLine.name = 'givenLine';
  givenLine.castShadow = false;
  g.add(givenLine);

  // 다리 A(아래층, 황동) — 그룹 원점 = 짧은 끝 S1
  const legA = new THREE.Group();
  legA.name = 'legA';
  legA.position.set(K409.XS, 0.243, z1);
  legA.add(leg409(0xa8781e)); // Opus 판정: 흰 종이와 대비되게 짙은 놋쇠
  const tipShortA = needle409(0.006, 0.006);
  tipShortA.name = 'tipShortA';
  tipShortA.position.set(0, Y_TIP - 0.243, 0);
  const tipLongA = needle409(0.006, 0.006);
  tipLongA.name = 'tipLongA';
  tipLongA.position.set(K409.L, Y_TIP - 0.243, 0);
  legA.add(tipShortA, tipLongA);
  g.add(legA);

  // 다리 B(위층, 강철 — A 와 색을 확실히 달리) + 비례 눈금
  const legB = new THREE.Group();
  legB.name = 'legB';
  legB.position.set(K409.XS, 0.277, z2);
  legB.add(leg409(0x5f7f9c));
  const tickGeos: THREE.BufferGeometry[] = [];
  const tickDots: THREE.BufferGeometry[] = [];
  for (const [r, s] of K409.TICKS) {
    const tick = new THREE.BoxGeometry(0.004, 0.002, 0.02);
    tick.translate(s, 0.016, 0.035);
    tickGeos.push(tick);
    if (r === 1 || r === 1.5 || r === 2) {
      const dot = new THREE.CylinderGeometry(0.005, 0.005, 0.002, 12);
      dot.translate(s, 0.018, 0.045);
      tickDots.push(dot);
    }
  }
  const scaleTicks = mesh(merge(tickGeos), paint(0x222222));
  scaleTicks.name = 'scaleTicks';
  legB.add(scaleTicks, mesh(merge(tickDots), paint(0xc8553d)));
  const tipShortB = needle409(0.04, 0.008);
  tipShortB.name = 'tipShortB';
  tipShortB.position.set(0, Y_TIP - 0.277, 0);
  const tipLongB = needle409(0.04, 0.008);
  tipLongB.name = 'tipLongB';
  tipLongB.position.set(K409.L, Y_TIP - 0.277, 0);
  legB.add(tipShortB, tipLongB);
  g.add(legB);

  // 축 나사 — 그룹 원점 = 축 O, y 0.228. 몸통이 두 홈을 지나고 머리가 다리 B 윗면에 얹힘
  const pivotScrew = new THREE.Group();
  pivotScrew.name = 'pivotScrew';
  const body = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.064, 24), steel());
  body.position.y = 0.032;
  const head = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 24), steel());
  head.position.y = 0.07;
  const indexGeo = new THREE.BoxGeometry(0.004, 0.002, 0.045);
  indexGeo.translate(0, 0, 0.0225);
  const scaleIndex = mesh(indexGeo, paint(0xc8553d));
  scaleIndex.name = 'scaleIndex';
  scaleIndex.position.y = 0.077;
  pivotScrew.add(body, head, scaleIndex);
  pivotScrew.position.set(0, 0.228, K409.Z0);
  g.add(pivotScrew);

  // 옮긴 선 셋(구동 표 시각의 LA·LB 자리 그대로)
  const copyLines = new THREE.Group();
  copyLines.name = 'copyLines';
  const copyMeshes = [
    ...[0, 3.5, 6.5].map((tt) => {
      const c = state409(tt);
      return copyLine409(c.LA[0], c.LB[1], c.LA[1]);
    })
  ];
  copyLines.add(...copyMeshes);
  g.add(copyLines);

  // 이름표 7 — 이름표 표 자리 그대로
  const copyTag = leaderTo(tag('옮긴 길이', v(0.75, 0.35, 0.85)), 'copyLines');
  g.add(
    leaderTo(tag('짧은 끝', v(-0.95, 0.35, -0.15)), 'tipShortB'),
    leaderTo(tag('비례 눈금', v(0.1, 0.35, -0.15)), 'scaleTicks'),
    leaderTo(tag('긴 끝', v(1.05, 0.35, -0.15)), 'tipLongB'),
    leaderTo(tag('다리 A', v(-0.5, 0.75, -0.2)), 'legA'),
    leaderTo(tag('다리 B', v(0.75, 0.75, -0.2)), 'legB'),
    leaderTo(tag('축 나사', v(-0.45, 0.35, 0.85)), 'pivotScrew'),
    copyTag
  );

  const apply = (): void => {
    const s = state409(t);
    legA.rotation.y = -s.alpha;
    legB.rotation.y = s.alpha;
    pivotScrew.position.x = s.O[0];
    scaleIndex.rotation.y = s.alpha; // 다리 B 의 +w 방향
    copyMeshes.forEach((m, k) => {
      m.visible = s.copies > k;
      (m.material as THREE.MeshPhysicalMaterial).opacity = s.fade;
    });
    copyTag.visible = s.copies > 0;
  };
  apply();

  return {
    group: g,
    view: { pos: [0.05, 3.0, 1.45], target: [0.05, 0.24, 0.27] },
    notes: () => {
      const s = state409(t);
      return [
        { label: '눈금 비', value: s.r.toFixed(2) },
        { label: '짧은 끝 벌림', value: K409.M.toFixed(3) },
        { label: '긴 끝 벌림', value: (K409.M * s.r).toFixed(3) },
        { label: '축→짧은 끝 / 축→긴 끝', value: s.b.toFixed(3) + ' / ' + s.a.toFixed(3) },
        { label: '메모', value: '두 다리는 곧아서 축을 꼭짓점으로 닮은 삼각형 둘이 생긴다. 긴 끝 벌림 ÷ 짧은 끝 벌림 = 축에서 긴 끝까지 ÷ 축에서 짧은 끝까지' },
        { label: '메모', value: '축을 홈에서 옮겨 비를 정하고 멈춤 나사로 잡는다. 눈금이 그 비를 가리킨다' }
      ];
    },
    update(dt: number, speed: number): void {
      t += dt * speed;
      apply();
    }
  };
}
