// 196 큰북 발판 — 옆모습(x 오른쪽 = 발판, y 높이, z 카메라 쪽). 설계표 196.md · 식 k196.ts. 소리 없음.
// 발판을 밟으면 사슬이 도르래를 당겨 채가 휙 앞으로 쏠려 북면을 친다.
import * as THREE from 'three';
import type { MovementNote } from '../../mm507/types';
import { displayStand, leaderTo, setMM, tag } from '../../mm507/kit';
import { glow, paint } from '../../models/materials';
import { DEG, cylGeo, named } from '../kit/k001b';
import { mesh } from '../../models/parts/geom';
import type { ModernModel } from '../types';
import * as K from '../kit/k196';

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

export default function buildD196(): ModernModel {
  const g = new THREE.Group();
  g.add(displayStand());

  // ───────────── 재질 ─────────────
  const matBase = paint(0x4a5560, { roughness: 0.55, metalness: 0.1 });
  const matSteel = paint(0x8a95a0, { roughness: 0.4, metalness: 0.3 });
  const matBody = paint(0x3c4650, { roughness: 0.45, metalness: 0.15 });
  const matWood = paint(0x9a6a3f, { roughness: 0.6, metalness: 0.05 });
  const matSkin = paint(0xd8cfc0, { roughness: 0.7, metalness: 0.0 });
  const matRod = paint(0x6a7885, { roughness: 0.45, metalness: 0.2 });

  // ───────────── 고정 부품(받침대 · 북통 · 북면 · 북테 · 받침탑 · 발판 받침) ─────────────
  const fixedG = named(new THREE.Group(), 'fixedG');
  const stand = named(mesh(new THREE.BoxGeometry(0.9, 0.06, 0.32), matBase), 'stand');
  stand.position.set(-0.05, 0.21, 0);
  const shell = named(mesh(cylGeo('x', 0.22, -0.46, -0.02, 0.46, 0), matWood), 'shell');
  const rimL = named(mesh(new THREE.TorusGeometry(0.222, 0.012, 10, 32), matSteel), 'rimL');
  rimL.position.set(-0.46, 0.46, 0);
  rimL.rotation.y = Math.PI / 2;
  const rimR = named(mesh(new THREE.TorusGeometry(0.222, 0.012, 10, 32), matSteel), 'rimR');
  rimR.position.set(-0.02, 0.46, 0);
  rimR.rotation.y = Math.PI / 2;
  const head = named(mesh(cylGeo('x', 0.215, -0.02, -0.016, 0.46, 0), matSkin), 'head');
  const capL = named(mesh(cylGeo('x', 0.215, -0.46, -0.456, 0.46, 0), matSkin), 'capL');
  const tower = named(mesh(new THREE.BoxGeometry(0.02, 0.36, 0.04), matBase), 'tower');
  tower.position.set(0.06, 0.42, -0.06);
  const heel = named(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.1), matBase), 'heel');
  heel.position.set(0.33, 0.27, 0);
  fixedG.add(stand, shell, rimL, rimR, head, capL, tower, heel);
  setMM(fixedG, { kind: 'block' });
  g.add(fixedG);

  // ───────────── 채(축 두레 rotation.z: 축대·도르래·채대·채머리) ─────────────
  const beaterG = named(new THREE.Group(), 'beaterG');
  beaterG.position.set(K.AX.x, K.AX.y, 0);
  setMM(beaterG, { kind: 'wheel', axis: 'z' });
  beaterG.add(mesh(cylGeo('z', 0.01, -0.06, 0.06, 0, 0), matSteel));
  const pulley = named(mesh(cylGeo('z', 0.03, -0.02, 0.02, 0, 0), matSteel), 'pulley');
  beaterG.add(pulley);
  const pulleyDot = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 10), glow(0xe0392e, 0.9));
  pulleyDot.rotation.x = Math.PI / 2;
  pulleyDot.position.set(0.02, 0, 0.021);
  pulley.add(pulleyDot);
  const rod = mesh(cylGeo('y', 0.007, -K.ROD, 0, 0, 0), matRod);
  beaterG.add(rod);
  const ball = named(mesh(new THREE.SphereGeometry(0.03, 14, 12), matSkin), 'ball');
  ball.position.set(0, -K.ROD, 0);
  beaterG.add(ball);
  g.add(beaterG);

  // ───────────── 발판(경첩 두레 rotation.z = +16°·q: 판·끝 못) ─────────────
  const pedalG = named(new THREE.Group(), 'pedalG');
  pedalG.position.set(0.34, 0.325, 0);
  setMM(pedalG, { kind: 'wheel', axis: 'z' });
  const board = named(mesh(new THREE.BoxGeometry(0.24, 0.025, 0.1), matBody), 'board');
  board.position.set(-0.12, 0, 0);
  pedalG.add(board);
  const peg = named(mesh(cylGeo('y', 0.006, 0.008, 0.028, -0.23, 0), matSteel), 'peg');
  pedalG.add(peg);
  g.add(pedalG);

  // ───────────── 사슬(도르래 옆점 ↔ 발판 못, 매 프레임) ─────────────
  const chainG = named(new THREE.Group(), 'chainG');
  const chainMesh = mesh(cylGeo('y', 0.004, -0.5, 0.5, 0, 0), matSteel);
  chainG.add(chainMesh);
  setMM(chainG, { kind: 'rope', path: [{ x: K.CHAIN_TOP.x, y: K.CHAIN_TOP.y, z: 0 }, { x: K.PEG.x, y: K.PEG.y, z: 0 }], radius: 0.004 });
  g.add(chainG);

  // ───────────── 지시선 끝 표식 ─────────────
  const tDrum = addTip('t_drum', shell, -0.05, 0.5, 0.19);
  const tBall = addTip('t_ball', ball, 0, 0.026, 0);
  const tPulley = addTip('t_pulley', pulley, 0.02, 0.02, 0.021);
  const tPedal = addTip('t_pedal', board, -0.06, 0.0125, 0.05);
  const tChain = addTip('t_chain', chainG, 0.09, 0.48, 0);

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
    { st: 0, text: '큰북', target: tDrum, k: 0.5, x: -0.44, y: 0.8, z: 0.3 },
    { st: 0, text: '채', target: tBall, k: 0.5, x: 0.34, y: 0.74, z: 0.3 },
    { st: 0, text: '발판', target: tPedal, k: 0.5, x: 0.44, y: 0.4, z: 0.3 },
    { st: 1, text: '채', target: tBall, k: 0.5, x: 0.34, y: 0.78, z: 0.3 },
    { st: 1, text: '캠', target: tPulley, k: 0.5, x: -0.12, y: 0.8, z: 0.3 },
    { st: 1, text: '사슬', target: tChain, k: 0.5, x: 0.24, y: 0.54, z: 0.3 },
    { st: 2, text: '발판', target: tPedal, k: 0.5, x: 0.44, y: 0.38, z: 0.3 },
    { st: 2, text: '사슬', target: tChain, k: 0.5, x: 0.16, y: 0.52, z: 0.3 },
    { st: 2, text: '채', target: tBall, k: 0.5, x: 0.0, y: 0.6, z: 0.3 },
  ];
  const noLeader = named(new THREE.Group(), 'noLeader196');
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
  let pedalV = 0; // 슬라이더 값(0 자동 시연 ~ 100 끝까지 밟음)

  const apply = (dt: number): void => {
    tm += dt;
    const q = pedalV !== 0 ? pedalV / 100 : K.qOf(tm);
    pedalG.rotation.z = K.pedalDeg(q) * DEG;
    beaterG.rotation.z = K.beaterDeg(q) * DEG;
    const peg = K.pegPos(q);
    const dx = K.CHAIN_TOP.x - peg[0];
    const dy = K.CHAIN_TOP.y - peg[1];
    const len = Math.max(0.05, Math.hypot(dx, dy));
    const ux = dx / len;
    const uy = dy / len;
    const bx = peg[0] + ux * 0.014;
    const by = peg[1] + uy * 0.014;
    chainMesh.position.set((bx + K.CHAIN_TOP.x) / 2, (by + K.CHAIN_TOP.y) / 2, 0);
    chainMesh.scale.y = Math.max(0.02, Math.hypot(K.CHAIN_TOP.x - bx, K.CHAIN_TOP.y - by));
    chainMesh.rotation.z = Math.atan2(-(K.CHAIN_TOP.x - bx), K.CHAIN_TOP.y - by);
    const path = chainG.userData.mm.path as Array<{ x: number; y: number; z: number }>;
    path[0]!.x = K.CHAIN_TOP.x;
    path[0]!.y = K.CHAIN_TOP.y;
    path[0]!.z = 0;
    path[1]!.x = bx;
    path[1]!.y = by;
    path[1]!.z = 0;
    for (let i = 0; i < TAGS.length; i++) wraps[i]!.visible = TAGS[i]!.st === stage;
  };

  const setStage = (i: number): void => {
    stage = Math.max(0, Math.min(2, Math.round(i)));
    apply(0);
  };
  setStage(0);

  // ───────────── 화면 문구 ─────────────
  const notes = (): MovementNote[] => {
    const q = pedalV !== 0 ? pedalV / 100 : K.qOf(tm);
    const phase = pedalV !== 0 ? (q > 0 ? '밟는 중' : '기다림') : K.phaseOf(tm);
    const out: MovementNote[] = [];
    out.push({ label: '발판 각', value: `${Math.round(K.pedalDeg(q))}°` });
    out.push({ label: '채 각', value: `${Math.round(K.beaterDeg(q))}°` });
    out.push({ label: '사슬', value: `+${Math.round(K.chainStretch(q) * 100)}%` });
    out.push({ label: '단계', value: phase });
    const principle = [
      '발판을 밟으면 채가 휙 휘둘려 북을 쳐요.',
      '발판이 기울면 사슬이 도르래를 당겨 채가 앞으로 쏠려요.',
      '발판을 떼면 채가 제자리로 돌아와요.'
    ];
    out.push({ label: '원리', value: principle[stage]! });
    out.push({ label: '메모', value: '되돌아오는 스프링을 그리지 않았어요(채가 알아서 돌아와요).' });
    out.push({ label: '메모', value: '북통의 장식 몇 개를 뺐어요.' });
    out.push({ label: '메모', value: '사슬을 한 줄로 줄였어요.' });
    return out;
  };

  return {
    group: g,
    stages: [
      { id: 'look', label: '겉모습', hint: '발판을 밟으면 채가 휙 휘둘려 북을 쳐요.', view: { pos: [0, 0.55, 1.6], target: [-0.1, 0.42, 0] } },
      { id: 'beater', label: '채와 캠', hint: '발판이 기울면 사슬이 도르래를 당겨 채가 앞으로 쏠려요.', view: { pos: [0.3, 0.82, 0.8], target: [0.05, 0.56, 0] } },
      { id: 'pedal', label: '발판', hint: '발판을 떼면 채가 제자리로 돌아와요.', view: { pos: [0.32, 0.52, 0.75], target: [0.22, 0.34, 0] } }
    ],
    setStage,
    controls: [{ id: 'pedal', label: '밟음', min: 0, max: 100, step: 25, value: 0, unit: '%' }],
    presets: [
      { label: '뗌', values: { pedal: 0 } },
      { label: '밟음', values: { pedal: 100 } }
    ],
    setControl(id: string, v: number): void {
      if (id !== 'pedal') return;
      pedalV = K.clamp(v, 0, 100);
      apply(0);
    },
    resetControls(): void {
      pedalV = 0;
      apply(0);
    },
    isManual: () => pedalV !== 0,
    notes,
    update(dt: number, speed: number): void {
      apply(dt * speed);
    },
    view: { pos: [0, 0.55, 1.6], target: [-0.1, 0.42, 0] },
    dispose(): void {
      g.traverse((o) => {
        const s = o as THREE.Sprite;
        if (s.isSprite === true) s.material.map?.dispose();
      });
    }
  };
}
