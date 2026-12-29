// 193 땅 흔들림을 끊는 받침 — 정면(x 오른쪽, y 높이, z 카메라 쪽). 설계표 193.md · 식 k193.ts. 소리 없음.
// 땅판이 ±0.1 흔들리면 적층 고무 받침(고무 4 + 철판 4)이 층마다 어긋나 휘고, 건물은 1/4만 흔들린다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { boxGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k193';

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

export default function buildD193(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matGround = paint(0x6a7885, { roughness: 0.6, metalness: 0.05 });
  const matRubber = paint(0x3c4650, { roughness: 0.6, metalness: 0.05 });
  const matPlate = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBuild = paint(0xcfd8de, { roughness: 0.35, metalness: 0.3 });
  const matWin = paint(0x6a7885, { roughness: 0.3, metalness: 0.3 });

  // ───────────── 받침대(고정) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const stand = named(mesh(boxGeo(-0.45, 0.45, 0.18, 0.24, -0.18, 0.18), matBase), 'stand');
  // 흔들림 화살표(땅판 옆, 고정 — 진동 방향 표시)
  const arrow = named(new THREE.Group(), 'quakeArrow');
  arrow.add(mesh(new THREE.BoxGeometry(0.1, 0.004, 0.02), glow(0xffd24a, 0.9)));
  for (const dir of [-1, 1]) {
    const head = mesh(new THREE.ConeGeometry(0.016, 0.04, 10), glow(0xffd24a, 0.9));
    head.rotation.z = (-dir * Math.PI) / 2;
    head.position.x = dir * 0.06;
    arrow.add(head);
  }
  arrow.position.set(-0.34, 0.317, 0.2);
  fixedG.add(stand, arrow);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 땅판(움직임: 매 프레임 x ±진폭) ─────────────
  const groundG = named(new THREE.Group(), 'ground');
  groundG.position.y = 0.24;
  groundG.add(mesh(boxGeo(-0.45, 0.45, 0, 0.06, -0.2, 0.2), matGround));
  g.add(groundG);

  // ───────────── 적층 8장(층마다 x — 아래 장은 땅판, 위 장은 건물 따름) ─────────────
  const isoG = named(new THREE.Group(), 'iso');
  g.add(isoG);
  const layers: THREE.Mesh[] = [];
  for (let i = 0; i < K.LAYERS; i++) {
    const rubber = i % 2 === 0;
    const w = rubber ? K.LAYER_W_R : K.LAYER_W_S;
    const layer = named(
      mesh(boxGeo(-w / 2, w / 2, K.STACK_Y + i * K.LAYER_H, K.STACK_Y + (i + 1) * K.LAYER_H, -0.15, 0.15), rubber ? matRubber : matPlate),
      rubber ? `rubber${i}` : `plate${i}`
    );
    isoG.add(layer);
    layers.push(layer);
  }

  // ───────────── 건물(움직임: 매 프레임 x ±진폭×0.25) + 창 띠 ─────────────
  const buildG = named(new THREE.Group(), 'building');
  buildG.add(mesh(boxGeo(-0.24, 0.24, 0.58, 0.95, -0.16, 0.16), matBuild));
  for (const wy of [0.62, 0.71, 0.8]) {
    buildG.add(mesh(boxGeo(-0.245, 0.245, wy, wy + 0.03, -0.14, 0.14), matWin));
  }
  g.add(buildG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tGround = addTip('t_ground', groundG, -0.3, 0.27, 0.2);
  const tLayer = addTip('t_layer', layers[1]!, 0.12, 0.0175, 0.152);
  const tPlate = addTip('t_plate', layers[2]!, -0.12, 0.0175, 0.152);
  const tBuild = addTip('t_build', buildG, -0.2, 0.85, 0.161);
  const tArrow = addTip('t_arrow', arrow, 0, 0.002, 0.021);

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
    { st: 0, text: '땅판', target: tGround, k: 0.5, x: -0.38, y: 0.38, z: 0.3 },
    { st: 0, text: '적층 받침', target: tLayer, k: 0.5, x: 0.34, y: 0.44, z: 0.3 },
    { st: 0, text: '건물', target: tBuild, k: 0.5, x: -0.34, y: 0.8, z: 0.3 },
    { st: 1, text: '고무 층', target: tLayer, k: 0.5, x: 0.36, y: 0.38, z: 0.3 },
    { st: 1, text: '철판', target: tPlate, k: 0.5, x: -0.36, y: 0.5, z: 0.3 },
    { st: 2, text: '흔들림 비교', target: tArrow, k: 0.5, x: 0.38, y: 0.6, z: 0.3 },
    { st: 2, text: '건물', target: tBuild, k: 0.5, x: -0.36, y: 0.78, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader193');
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
  let quake = 50;   // 진동 세기(0~100, 50 = 표준 ±0.1칸)

  const apply = (): void => {
    const amp = K.ampOf(quake);
    const gx = K.groundX(tm, amp);
    const bx = K.buildX(tm, amp);
    groundG.position.x = gx;
    buildG.position.x = bx;
    for (let i = 0; i < K.LAYERS; i++) layers[i]!.position.x = K.layerX(i, tm, amp);
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const amp = K.ampOf(quake);
    const gx = K.groundX(tm, amp);
    const bx = K.buildX(tm, amp);
    const phase = quake > 0 ? '진동 중' : '멈춤';
    const out: MovementNote[] = [];
    out.push({ label: '땅 흔들림', value: `${gx.toFixed(2)}칸` });
    out.push({ label: '건물 흔들림', value: `${bx.toFixed(3)}칸` });
    out.push({ label: '흔들림 감쇠', value: '75%' });
    out.push({ label: '단계', value: phase });
    const principle = [
      '땅이 흔들려도 건물은 조금만 흔들려요.',
      '고무 층이 옆으로 휘어 흔들림을 먹어요.',
      '전달되는 흔들림은 1/4이면 충분해요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '건물 흔들림을 실제보다 크게 그렸어요(실제는 더 조금 흔들려요).' });
    out.push({ label: '메모', value: '고무와 철판을 각 4장으로 줄였어요.' });
    out.push({ label: '메모', value: '지진파를 화살표로만 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '땅이 흔들려도 건물은 조금만 흔들려요.', view: { pos: [0, 0.6, 1.6], target: [0, 0.5, 0] } },
      { id: 'bearing', label: '받침 확대', hint: '고무 층이 옆으로 휘어 흔들림을 먹어요.', view: { pos: [0.1, 0.5, 0.9], target: [0, 0.44, 0] } },
      { id: 'sway', label: '흔들림 비교', hint: '전달되는 흔들림은 1/4이면 충분해요.', view: { pos: [0, 0.55, 1.3], target: [0, 0.55, 0] } }
    ],
    setStage,
    controls: [{ id: 'quake', label: '진동', min: 0, max: 100, step: 25, value: 50, unit: '%' }],
    presets: [
      { label: '잔잔', values: { quake: 0 } },
      { label: '강진', values: { quake: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'quake') return;
      quake = K.clamp(v, 0, 100);
      apply();
    },
    resetControls(): void {
      quake = 50;
      apply();
    },
    isManual: () => quake !== 50,
    notes,
    update(dt: number, speed: number): void {
      tm += dt * speed;
      apply();
    },
    view: { pos: [0, 0.6, 1.6], target: [0, 0.5, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
