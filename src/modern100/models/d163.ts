// 163 노트북의 식힘 날개 — 칩의 열 점이 히트파이프를 따라 날개로 이동하고, 팬 바람이 날개 사이를 지나
// 열을 옆으로 내보낸다. 팬은 계속 3 회전/초. 설계표 docs/modern100-sheets/163.md · 식 kit/k163.ts. 소리 없음.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { merge, mesh } from '../../models/parts/geom';
import { boxGeo, cylGeo, named } from '../kit/k001b';
import type { ModernModel } from '../types';
import * as K from '../kit/k163';

const DEG = Math.PI / 180;
const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** 지시선 끝의 보이지 않는 작은 삼각형(d107 과 같은 방법) */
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

/** 바람 화살표(d151 과 같은 모양)를 오른쪽으로 눕힌 것 */
function makeWindArrow(name: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  const m = glow(0x2f7fd8, 0.9);
  m.depthTest = false;
  m.depthWrite = false;
  const shaft = named(mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 10), m), `${name}Shaft`);
  const head = named(mesh(new THREE.ConeGeometry(0.036, 1, 12), m), `${name}Head`);
  for (const me of [shaft, head]) {
    me.castShadow = false;
    me.receiveShadow = false;
    me.renderOrder = 8;
    grp.add(me);
  }
  grp.traverse((o) => {
    o.layers.set(1);
    o.userData.noAO = true;
  });
  setMM(grp, { kind: 'arrow' });
  grp.rotation.z = -Math.PI / 2; // 세로 화살표를 오른쪽으로 눕힌다
  const len = 0.12;
  shaft.scale.set(1, len - 0.05, 1);
  shaft.position.y = (len - 0.05) / 2;
  head.scale.set(1, 0.05, 1);
  head.position.y = len - 0.025;
  return grp;
}

export default function buildD163(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x3c4650, { roughness: 0.5, metalness: 0.15 });
  const matChip = paint(0x2a3138, { roughness: 0.4, metalness: 0.1 });
  const matMetal = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matPipe = paint(0xb87333, { roughness: 0.35, metalness: 0.4 });
  const matFin = paint(0x9aa6b1, { roughness: 0.35, metalness: 0.3 });
  const matFan = paint(0x4d5a64, { roughness: 0.5, metalness: 0.1 });
  const matDot = paint(0xe0392e, { roughness: 0.3, metalness: 0 });

  // ───────────── 밑판 · 칩 · 스프레더(고정) ─────────────
  const base = named(mesh(boxGeo(-0.4, 0.6, 0.18, 0.3, -0.15, 0.15), matBase), 'base');
  const chip = named(mesh(boxGeo(-0.16, -0.04, 0.3, 0.335, -0.07, 0.07), matChip), 'chip');
  const spreader = named(mesh(boxGeo(-0.16, 0.36, 0.335, 0.36, -0.07, 0.07), matMetal), 'spreader');
  g.add(base, chip, spreader);

  // ───────────── 히트파이프(고정) ─────────────
  const pipeG = named(new THREE.Group(), 'pipeG');
  const pipe = named(mesh(cylGeo('x', K.PIPE_R, -0.1, 0.36, K.PIPE_Y, 0), matPipe), 'pipe');
  pipeG.add(pipe);
  g.add(pipeG);

  // ───────────── 날개 7장(한 덩이, 고정) ─────────────
  const finGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 7; k++) {
    const x = 0.36 + k * 0.016;
    finGeos.push(boxGeo(x - 0.0015, x + 0.0015, 0.3, 0.5, -0.045, 0.045));
  }
  const fins = named(mesh(merge(finGeos), matFin), 'fins');
  g.add(fins);

  // ───────────── 팬(파이프·날개 뒤판, 계속 돈다) ─────────────
  const fanG = named(new THREE.Group(), 'fanG');
  fanG.position.set(0.26, 0.4, -0.09);
  const bladeGeos: THREE.BufferGeometry[] = [cylGeo('z', 0.025, -0.01, 0.01, 0, 0)];
  for (let k = 0; k < 5; k++) {
    const b = boxGeo(-0.008, 0.099, -0.014, 0.014, -0.01, 0.01); // 끝 x 0.099 — 모서리가 반지름 √(0.099²+0.014²)≈0.100 으로 설계표의 날 반지름 0.10
    b.rotateZ((k * 72) * DEG);
    bladeGeos.push(b);
  }
  const fan = named(mesh(merge(bladeGeos), matFan), 'fan');
  fanG.add(fan);
  setMM(fanG, { kind: 'wheel', axis: 'z' });
  g.add(fanG);

  // ───────────── 열 점 3(파이프 위 면을 따라 이동) ─────────────
  const dots: THREE.Mesh[] = [];
  for (let k = 0; k < 3; k++) {
    const d = named(mesh(new THREE.SphereGeometry(K.DOT_R, 16, 12), matDot), `heatDot${k}`);
    pipeG.add(d);
    dots.push(d);
  }

  // ───────────── 바람 화살표 2 ─────────────
  const wind0 = makeWindArrow('windArrow0');
  wind0.position.set(0.5, 0.38, 0.2);
  const wind1 = makeWindArrow('windArrow1');
  wind1.position.set(0.5, 0.45, 0.2);
  g.add(wind0, wind1);

  // ───────────── 지시선 끝 표식 ─────────────
  const tBase = addTip('t_base', base, -0.3, 0.24, 0.15);
  const tChip = addTip('t_chip', chip, -0.1, 0.318, 0.07);
  const tWind = addTip('t_wind', g, 0.53, 0.41, 0.2);
  const tPipe = addTip('t_pipe', pipe, -0.1, K.PIPE_Y + K.PIPE_R, 0);
  const tDot = addTip('t_dot', dots[0]!, 0, 0, 0);
  const tFin = addTip('t_fin', fins, 0.42, 0.3, 0.045);
  const tFan = addTip('t_fan', fanG, 0, 0.02, -0.005); // 돌지 않는 fanG 위 허브 — 지시선 끝이 팬과 함께 빙글 돌지 않게 한다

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
    { st: 0, text: '밑판', target: tBase, k: 0.55, x: -0.55, y: 0.24, z: 0.5 },
    { st: 0, text: '칩', target: tChip, k: 0.55, x: -0.35, y: 0.4, z: 0.5 },
    { st: 0, text: '바람', target: tWind, k: 0.55, x: 0.62, y: 0.44, z: 0.5 },
    { st: 1, text: '히트파이프', target: tPipe, k: 0.5, x: -0.35, y: 0.46, z: 0.5 },
    { st: 1, text: '열(점)', target: tDot, k: 0.5, x: 0.15, y: 0.46, z: 0.5 },
    { st: 1, text: '날개', target: tFin, k: 0.5, x: 0.55, y: 0.32, z: 0.5 },
    { st: 2, text: '팬', target: tFan, k: 0.46, x: 0.55, y: 0.52, z: 0.5 },
    { st: 2, text: '날개', target: tFin, k: 0.46, x: 0.6, y: 0.3, z: 0.5 },
    { st: 2, text: '히트파이프', target: tPipe, k: 0.46, x: -0.22, y: 0.46, z: 0.5 }
  ];
  const tagRoot = new THREE.Group();
  tagRoot.name = 'tags';
  g.add(tagRoot);
  const noLeader = named(new THREE.Group(), 'noLeader163');
  g.add(noLeader);
  const wraps: THREE.Group[] = [];
  for (const d of TAGS) {
    const w = new THREE.Group();
    w.name = `label_${d.st}_${d.text}`;
    const sp = tag(d.text, v3(0, 0, 0));
    const target = d.target ?? noLeader;
    w.add(leaderTo(sp, target));
    w.scale.set(d.k, d.k, 1);
    w.position.set(d.x, d.y, d.z);
    tagRoot.add(w);
    wraps.push(w);
  }

  // ───────────── 상태와 그리기 ─────────────
  let tm = 0;
  let stage = 0;

  const apply = (): void => {
    fanG.rotation.z = K.fanAngle(tm) * K.DEG;
    for (let k = 0; k < dots.length; k++) {
      const p = K.dotPos(tm, k);
      dots[k]!.position.set(p[0], p[1], 0);
    }
    for (let i = 0; i < TAGS.length; i++) {
      wraps[i]!.visible = TAGS[i]!.st === stage;
    }
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply();
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const out: MovementNote[] = [];
    out.push({ label: '팬', value: '3.00 회전/초' });
    out.push({ label: '열 점', value: `${K.DOT_SPEED.toFixed(2)} 칸/초` });
    out.push({ label: '날개', value: '7장' });
    out.push({ label: '단계', value: '냉각 중' });
    const principle = [
      '칩의 열이 파이프를 따라 날개 쪽으로 옮겨가요.',
      '여러 장의 날개가 열을 식히는 면적을 넓혀요.',
      '팬 바람이 날개 사이를 지나며 열을 옆으로 내보내요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '팬을 정면을 보는 날개로 그렸어요(실물은 옆으로 누운 송풍기).' });
    out.push({ label: '메모', value: '관 안의 증발·응축은 생략하고 관 위를 이동하는 점으로 줄였어요.' });
    out.push({ label: '메모', value: '노트북은 밑판 한 장만 그렸어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '칩의 열이 파이프를 따라 날개 쪽으로 옮겨가요.', view: { pos: [0.1, 0.45, 1.9], target: [0.1, 0.33, 0] } },
      { id: 'pipe', label: '속 보기', hint: '빨간 점은 칩의 열이 관을 따라 이동하는 모습이에요.', view: { pos: [0.0, 0.5, 1.0], target: [0.05, 0.38, 0] } },
      { id: 'fan', label: '팬과 날개', hint: '팬 바람이 날개 사이를 지나며 열을 옆으로 내보내요.', view: { pos: [0.35, 0.5, 0.7], target: [0.35, 0.4, 0] } }
    ],
    setStage,
    controls: [],
    presets: [],
    notes,
    update(_dt: number, _speed: number): void {
      tm += _dt * _speed;
      apply();
    },
    view: { pos: [0.1, 0.45, 1.9], target: [0.1, 0.33, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
