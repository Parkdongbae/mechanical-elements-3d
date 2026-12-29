// 192 회전문 — 위에서 내려다보는 구성(x 오른쪽, y 높이, z 카메라 쪽). 설계표 192.md · 식 k192.ts. 소리 없음.
// 둥근 벽(두 호, 틈 2 × 70°) 안을 날개 3(120° 간격)이 36°/초로 돈다 — 날개 끝이 늘 벽에 닿아 직통 통로가 없다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, boxGeo, cylGeo, named } from '../kit/k001b';
import { annularSector, extrude, mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k192';

const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

function addTip(name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Mesh {
  const t = named(
    new THREE.Mesh(
      new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.002, 0, 0, 0, 0.002, 0], 3)),
      new THREE.MeshBasicMaterial({ visible: false })
    ),
    name
  );
  t.position.set(x, y, z);
  parent.add(t);
  return t;
}

export default function buildD192(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matWall = paint(0x8a95a0, { roughness: 0.5, metalness: 0.1 });
  const matBody = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });

  // ───────────── 고정 부품(노트판 · 둥근 바닥 · 둥근 벽 2 · 중앙 축 · 흐름 화살표) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const base = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.22, -0.18, 0.18), matBase), 'base');
  const floor = named(mesh(cylGeo('y', 0.42, 0.22, 0.26, 0, 0), matWall), 'floor');
  // 둥근 벽: 부채꼴 고리(r 0.36~0.40)를 z로 압출해 눕힌다 — 호 A 125°~235° · B 305°~55°(각 110°)
  const mkWall = (name: string, a0: number, a1: number): THREE.Mesh => {
    const wall = mesh(extrude(annularSector(K.R_IN, K.R_IN + 0.04, a0 * DEG, a1 * DEG), 0.4), matWall);
    wall.rotation.x = -Math.PI / 2;
    wall.position.y = 0.66;
    return named(wall, name);
  };
  const wallA = mkWall('wallA', 125, 235);
  const wallB = mkWall('wallB', 305, 415);
  const shaft = named(mesh(cylGeo('y', 0.03, 0.26, 0.66, 0, 0), matBody), 'shaft');
  fixedG.add(base, floor, wallA, wallB, shaft);
  // 흐름 화살표(바닥 위 납작 화살표): 들어가는 문(z +0.3, 안쪽으로) · 나가는 문(z −0.3, 바깥으로)
  const mkArrow = (name: string, z: number, dir: number): THREE.Group => {
    const a = named(new THREE.Group(), name);
    a.add(mesh(new THREE.BoxGeometry(0.16, 0.004, 0.02), glow(0xffd24a, 0.9)));
    const head = mesh(new THREE.ConeGeometry(0.02, 0.05, 10), glow(0xffd24a, 0.9));
    head.rotation.z = (dir * Math.PI) / 2;
    head.position.x = dir * 0.09;
    a.add(head);
    a.rotation.y = Math.PI / 2;
    a.position.set(0, 0.264, z);
    return a;
  };
  const arrowIn = named(mkArrow('arrowIn', 0.3, 1), 'arrowIn');
  const arrowOut = named(mkArrow('arrowOut', -0.3, -1), 'arrowOut');
  fixedG.add(arrowIn, arrowOut);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 날개 3(중앙 축 두레 rotation.y = θ) + 밑바닥 링(트랙) ─────────────
  const bladesG = named(new THREE.Group(), 'blades');
  setMM(bladesG, { kind: 'wheel', axis: 'y' });
  for (let k = 0; k < 3; k++) {
    const blade = mesh(boxGeo(0.03, 0.36, 0.26, 0.66, -0.0075, 0.0075), matBody);
    blade.rotation.y = (k * 120 * DEG);
    bladesG.add(blade);
  }
  const ring = mesh(extrude(annularSector(0.03, 0.36, 0, Math.PI * 2), 0.004), matWall);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.264;
  bladesG.add(ring);
  g.add(bladesG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tBlade = addTip('t_blade', bladesG, 0.2, 0.42, 0.01);
  const tShaft = addTip('t_shaft', fixedG, 0, 0.5, 0.032);
  const tWall = addTip('t_wall', wallA, -0.19, 0.42, 0);
  const tTip = addTip('t_tip', fixedG, 0.35, 0.45, 0.06);
  const tGap = addTip('t_gap', fixedG, 0, 0.4, 0.3);
  const tArrow = addTip('t_arrow', arrowIn, 0, 0.004, 0.02);

  // ───────────── 이름표 ─────────────
  interface TagDef {
    st: number;
    text: string;
    target: THREE.Object3D | null;
    k: number;
    x: number;
    y: number;
    z: number;
  }
  const TAGS: TagDef[] = [
    { st: 0, text: '회전 날개', target: tBlade, k: 0.5, x: 0.3, y: 0.9, z: 0.3 },
    { st: 0, text: '중앙 축', target: tShaft, k: 0.5, x: -0.3, y: 0.9, z: 0.3 },
    { st: 0, text: '둥근 벽', target: tWall, k: 0.5, x: 0.45, y: 0.6, z: 0.3 },
    { st: 1, text: '날개', target: tBlade, k: 0.5, x: 0.45, y: 0.72, z: 0.3 },
    { st: 1, text: '중앙 축', target: tShaft, k: 0.5, x: -0.28, y: 0.9, z: 0.3 },
    { st: 1, text: '날개 끝', target: tTip, k: 0.5, x: 0.45, y: 0.9, z: 0.3 },
    { st: 2, text: '둥근 벽', target: tWall, k: 0.5, x: 0.45, y: 0.68, z: 0.3 },
    { st: 2, text: '출입구', target: tGap, k: 0.5, x: -0.42, y: 0.9, z: 0.3 },
    { st: 2, text: '흐름 화살표', target: tArrow, k: 0.5, x: 0.42, y: 0.9, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader192');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const td of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${td.st}_${td.text}`;
    const sp = tag(td.text, v3(0, 0, 0));
    w.add(leaderTo(sp, td.target ?? noLeader));
    w.scale.set(td.k, td.k, 1);
    w.position.set(td.x, td.y, td.z);
    g.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;
  let auto = true;    // 처음 = 자동 시연(36°/초), resetControls로 돌아옴
  let turnV = 50;     // 슬라이더 값(0 정지 ~ 100 빠르게, 50 = 자동과 같은 속도)
  let thDeg = 0;      // 누적 각(도)

  const apply = (dt: number): void => {
    const speedDeg = auto ? K.SPEED : K.speedOf(turnV);
    thDeg += speedDeg * dt;
    bladesG.rotation.y = thDeg * DEG;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const speedDeg = auto ? K.SPEED : K.speedOf(turnV);
    const phase = speedDeg > 0 ? '회전 중' : '정지';
    const out: MovementNote[] = [];
    out.push({ label: '회전 속도', value: `${Math.round(speedDeg)}°/초` });
    out.push({ label: '누적 각', value: `${Math.round(((thDeg % 360) + 360) % 360)}°` });
    out.push({ label: '날개', value: '3개' });
    out.push({ label: '단계', value: phase });
    const principle = [
      '날개가 돌면 방이 돌아 사람을 실어 나르세요.',
      '날개 끝은 항상 벽에 닿아 있어요.',
      '벽과 날개가 막아 있어 바깥 공기가 곧장 들어오지 못해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '유리를 빼고 살(패널)만 그렸어요.' });
    out.push({ label: '메모', value: '회전 속도를 아주 느리게 그렸어요(실제는 사람 걸음 속도에 맞춰요).' });
    out.push({ label: '메모', value: '천장과 바닥 무늬를 생략했어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'top', label: '위에서', hint: '날개가 돌면 방이 돌아 사람을 실어 나르세요.', view: { pos: [0, 1.5, 0.45], target: [0, 0.4, 0] } },
      { id: 'blade', label: '날개와 축', hint: '날개 끝은 항상 벽에 닿아 있어요.', view: { pos: [0.5, 0.9, 0.55], target: [0.05, 0.45, 0] } },
      { id: 'wall', label: '벽과 출입문', hint: '벽과 날개가 막아 있어 바깥 공기가 곧장 들어오지 못해요.', view: { pos: [0, 0.75, 1.35], target: [0, 0.4, 0] } }
    ],
    setStage,
    controls: [{ id: 'turn', label: '회전', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '정지', values: { turn: 0 } },
      { label: '빠르게', values: { turn: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'turn') return;
      auto = false;
      turnV = K.clamp(v, 0, 100);
      apply(0);
    },
    resetControls(): void {
      auto = true;
      turnV = 50;
      apply(0);
    },
    isManual: () => !auto,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply(dt * speed);
    },
    view: { pos: [0, 1.5, 0.45], target: [0, 0.4, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
